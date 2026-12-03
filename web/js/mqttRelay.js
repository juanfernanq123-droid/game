// Lightweight MQTT 3.1.1 over WebSocket (WSS) relay for zero-config cross-device Co-op
// Works natively in Safari iOS, Android Chrome, and Desktop browsers without external SDKs.

const DEFAULT_BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeUtf8String(str) {
  const bytes = encoder.encode(String(str || ''));
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(len) {
  const bytes = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    bytes.push(encodedByte);
  } while (x > 0);
  return new Uint8Array(bytes);
}

function buildPacket(headerByte, bodyChunks) {
  let totalLen = 0;
  for (const c of bodyChunks) totalLen += c.length;
  const rem = encodeRemainingLength(totalLen);
  const packet = new Uint8Array(1 + rem.length + totalLen);
  packet[0] = headerByte;
  packet.set(rem, 1);
  let offset = 1 + rem.length;
  for (const c of bodyChunks) {
    packet.set(c, offset);
    offset += c.length;
  }
  return packet;
}

export function buildMqttConnectPacket(clientId, keepAliveSec = 30) {
  const varHeader = new Uint8Array([
    0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, // "MQTT"
    0x04, // MQTT 3.1.1
    0x02, // CleanSession
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const payload = encodeUtf8String(clientId);
  return buildPacket(0x10, [varHeader, payload]);
}

export function buildMqttSubscribePacket(packetId, topicFilter) {
  const varHeader = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeUtf8String(topicFilter);
  const qos = new Uint8Array([0x00]);
  return buildPacket(0x82, [varHeader, topicBytes, qos]);
}

export function buildMqttPublishPacket(topic, payloadText) {
  const topicBytes = encodeUtf8String(topic);
  const payloadBytes = encoder.encode(String(payloadText || ''));
  return buildPacket(0x30, [topicBytes, payloadBytes]);
}

export function parseMqttFrames(buffer) {
  const packets = [];
  let offset = 0;

  while (offset < buffer.length) {
    if (offset + 2 > buffer.length) break;
    const header = buffer[offset];
    let multiplier = 1;
    let remainingLength = 0;
    let pos = offset + 1;
    let completeHeader = false;

    while (pos < buffer.length) {
      const encodedByte = buffer[pos];
      remainingLength += (encodedByte & 127) * multiplier;
      pos += 1;
      if ((encodedByte & 128) === 0) {
        completeHeader = true;
        break;
      }
      multiplier *= 128;
      if (multiplier > 128 * 128 * 128) {
        return { packets, consumed: buffer.length };
      }
    }

    if (!completeHeader || pos + remainingLength > buffer.length) break;

    const payloadStart = pos;
    const payloadEnd = pos + remainingLength;
    const type = header & 0xf0;

    if (type === 0x20 && remainingLength >= 2) {
      packets.push({ type: 'CONNACK', returnCode: buffer[payloadStart + 1] });
    } else if (type === 0x90) {
      packets.push({ type: 'SUBACK' });
    } else if (type === 0xd0) {
      packets.push({ type: 'PINGRESP' });
    } else if (type === 0x30 && remainingLength >= 2) {
      const topicLen = (buffer[payloadStart] << 8) | buffer[payloadStart + 1];
      let dataOffset = payloadStart + 2 + topicLen;
      const topic = decoder.decode(buffer.subarray(payloadStart + 2, dataOffset));
      const qos = (header >> 1) & 0x03;
      if (qos > 0) dataOffset += 2;
      if (dataOffset <= payloadEnd) {
        const text = decoder.decode(buffer.subarray(dataOffset, payloadEnd));
        packets.push({ type: 'PUBLISH', topic, payloadText: text });
      }
    }

    offset = payloadEnd;
  }

  return { packets, consumed: offset };
}

export class MqttWssRelay {
  constructor({ roomCode, clientId, onMessage = () => {}, onDisconnect = () => {}, brokerUrls = DEFAULT_BROKER_URLS } = {}) {
    this.roomCode = roomCode;
    this.clientId = String(clientId || `mc_${Math.random().toString(36).slice(2, 10)}`).slice(0, 23);
    this.topic = `metalchem/coop/v1/${roomCode}`;
    this.onMessage = onMessage;
    this.onDisconnect = onDisconnect;
    this.brokerUrls = brokerUrls;

    this.connected = false;
    this._closed = false;
    this._ws = null;
    this._rxBuf = new Uint8Array(0);
    this._pingTimer = null;
  }

  async connect(timeoutMs = 2400) {
    if (typeof WebSocket === 'undefined') return false;
    for (const url of this.brokerUrls) {
      if (this._closed) return false;
      const ok = await this._tryConnectUrl(url, timeoutMs);
      if (ok) return true;
    }
    return false;
  }

  _tryConnectUrl(url, timeoutMs) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!ok && ws) {
          try { ws.close(); } catch {}
        }
        resolve(ok);
      };

      let ws;
      try {
        ws = new WebSocket(url, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch {
        finish(false);
        return;
      }

      const timer = setTimeout(() => finish(false), timeoutMs);

      ws.onopen = () => {
        if (this._closed) {
          finish(false);
          return;
        }
        this._ws = ws;
        this._rxBuf = new Uint8Array(0);
        try {
          ws.send(buildMqttConnectPacket(this.clientId, 30));
        } catch {
          finish(false);
        }
      };

      ws.onmessage = (event) => {
        if (!(event.data instanceof ArrayBuffer)) return;
        const chunk = new Uint8Array(event.data);
        const merged = new Uint8Array(this._rxBuf.length + chunk.length);
        merged.set(this._rxBuf, 0);
        merged.set(chunk, this._rxBuf.length);

        const { packets, consumed } = parseMqttFrames(merged);
        this._rxBuf = merged.subarray(consumed);

        for (const pkt of packets) {
          if (pkt.type === 'CONNACK') {
            if (pkt.returnCode === 0) {
              this.connected = true;
              try {
                ws.send(buildMqttSubscribePacket(1, this.topic));
              } catch {}
              this._startKeepAlive();
              finish(true);
            } else {
              finish(false);
            }
          } else if (pkt.type === 'PUBLISH') {
            try {
              const parsed = JSON.parse(pkt.payloadText);
              this.onMessage(parsed);
            } catch {
              // Ignore malformed JSON frames
            }
          }
        }
      };

      ws.onerror = () => finish(false);

      ws.onclose = () => {
        const wasConnected = this.connected;
        this.connected = false;
        this._stopKeepAlive();
        if (!settled) {
          finish(false);
        } else if (wasConnected && !this._closed) {
          this.onDisconnect();
        }
      };
    });
  }

  _startKeepAlive() {
    this._stopKeepAlive();
    this._pingTimer = setInterval(() => {
      if (this._ws && this._ws.readyState === 1) {
        try {
          this._ws.send(new Uint8Array([0xc0, 0x00]));
        } catch {}
      }
    }, 18000);
  }

  _stopKeepAlive() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
  }

  publish(msgObj) {
    if (!this.connected || !this._ws || this._ws.readyState !== 1) return false;
    try {
      const json = JSON.stringify(msgObj);
      this._ws.send(buildMqttPublishPacket(this.topic, json));
      return true;
    } catch {
      return false;
    }
  }

  close() {
    this._closed = true;
    this.connected = false;
    this._stopKeepAlive();
    if (this._ws) {
      try {
        if (this._ws.readyState === 1) {
          this._ws.send(new Uint8Array([0xe0, 0x00]));
        }
        this._ws.close();
      } catch {}
      this._ws = null;
    }
  }
}
