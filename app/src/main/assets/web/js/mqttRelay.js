// Lightweight MQTT 3.1.1 over WebSocket (WSS) relay for zero-config cross-device Co-op
// Works natively in Safari iOS, Android Chrome, and Desktop browsers without external SDKs.

const DEFAULT_BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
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

export function buildMqttConnectPacket(clientId, keepAliveSec = 25) {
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
  constructor({
    roomCode,
    clientId,
    onMessage = () => {},
    onDisconnect = () => {},
    onReconnect = () => {},
    brokerUrls = DEFAULT_BROKER_URLS,
  } = {}) {
    this.roomCode = roomCode;
    this.clientId = String(clientId || `mc_${Math.random().toString(36).slice(2, 10)}`).slice(0, 23);
    this.topic = `metalchem/coop/v1/${roomCode}`;
    this.onMessage = onMessage;
    this.onDisconnect = onDisconnect;
    this.onReconnect = onReconnect;
    this.brokerUrls = brokerUrls;

    this.connected = false;
    this.brokerRttMs = null;
    this._closed = false;
    this._ws = null;
    this._activeBrokerUrl = null;
    this._rxBuf = new Uint8Array(0);
    this._pingTimer = null;
    this._reconnectTimer = null;
    this._reconnectAttempts = 0;
    this._lastPingSentAt = 0;
  }

  async connect(timeoutMs = 2200) {
    if (typeof WebSocket === 'undefined' || this._closed) return false;
    return this._connectOrdered(this.brokerUrls, timeoutMs);
  }

  async _connectOrdered(urls, timeoutMs) {
    if (!urls.length || this._closed) return false;
    const candidates = urls.map((url) => this._openCandidate(url, timeoutMs));
    let winner = null;

    for (let i = 0; i < candidates.length; i++) {
      const res = await candidates[i].promise;
      if (this._closed) break;
      if (res && res.ok && !winner) {
        winner = res;
        // Close remaining candidates cleanly
        for (let j = i + 1; j < candidates.length; j++) {
          candidates[j].abort();
        }
        break;
      }
    }

    if (!winner || this._closed) {
      for (const c of candidates) c.abort();
      return false;
    }

    this._activateSocket(winner);
    return true;
  }

  _openCandidate(url, timeoutMs) {
    let ws = null;
    let settled = false;
    let timer = null;
    let candidateBuf = new Uint8Array(0);
    let resolveFn = null;

    const finish = (ok, bufferedPackets = []) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!ok && ws) {
        try { ws.close(); } catch {}
        ws = null;
      }
      resolveFn?.(ok ? { ok: true, ws, url, rxBuf: candidateBuf, bufferedPackets } : { ok: false });
    };

    const promise = new Promise((resolve) => {
      resolveFn = resolve;
      try {
        ws = new WebSocket(url, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch {
        finish(false);
        return;
      }

      timer = setTimeout(() => finish(false), timeoutMs);

      ws.onopen = () => {
        if (this._closed || settled) {
          finish(false);
          return;
        }
        try {
          ws.send(buildMqttConnectPacket(this.clientId, 25));
        } catch {
          finish(false);
        }
      };

      ws.onmessage = (event) => {
        if (!(event.data instanceof ArrayBuffer)) return;
        const chunk = new Uint8Array(event.data);
        const merged = new Uint8Array(candidateBuf.length + chunk.length);
        merged.set(candidateBuf, 0);
        merged.set(chunk, candidateBuf.length);
        const { packets, consumed } = parseMqttFrames(merged);
        candidateBuf = merged.subarray(consumed);

        const extraPackets = [];
        let connackOk = false;
        let connackFail = false;
        for (const pkt of packets) {
          if (pkt.type === 'CONNACK') {
            if (pkt.returnCode === 0) connackOk = true;
            else connackFail = true;
          } else {
            extraPackets.push(pkt);
          }
        }
        if (connackFail) finish(false);
        else if (connackOk) finish(true, extraPackets);
      };

      ws.onerror = () => finish(false);
      ws.onclose = () => finish(false);
    });

    const abort = () => {
      if (!settled) {
        finish(false);
      } else if (ws && ws !== this._ws) {
        try { ws.close(); } catch {}
        ws = null;
      }
    };

    return { promise, abort };
  }

  _handleParsedPackets(packets) {
    for (const pkt of packets) {
      if (pkt.type === 'PINGRESP') {
        if (this._lastPingSentAt > 0) {
          this.brokerRttMs = Math.max(1, Date.now() - this._lastPingSentAt);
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
  }

  _activateSocket({ ws, url, rxBuf, bufferedPackets }) {
    this._ws = ws;
    this._activeBrokerUrl = url;
    this._rxBuf = rxBuf || new Uint8Array(0);
    this.connected = true;
    this._reconnectAttempts = 0;

    ws.onmessage = (event) => {
      if (!(event.data instanceof ArrayBuffer)) return;
      const chunk = new Uint8Array(event.data);
      const merged = new Uint8Array(this._rxBuf.length + chunk.length);
      merged.set(this._rxBuf, 0);
      merged.set(chunk, this._rxBuf.length);
      const { packets, consumed } = parseMqttFrames(merged);
      this._rxBuf = merged.subarray(consumed);
      this._handleParsedPackets(packets);
    };

    ws.onerror = () => {
      // onclose handles state transition and reconnect
    };

    ws.onclose = () => {
      const wasActive = this._ws === ws;
      if (!wasActive) return;
      this.connected = false;
      this._ws = null;
      this._stopKeepAlive();
      if (!this._closed) {
        this.onDisconnect();
        this._scheduleReconnect();
      }
    };

    try {
      ws.send(buildMqttSubscribePacket(1, this.topic));
      this._lastPingSentAt = Date.now();
      ws.send(new Uint8Array([0xc0, 0x00]));
    } catch {}
    this._startKeepAlive();
    if (bufferedPackets?.length) {
      this._handleParsedPackets(bufferedPackets);
    }
  }

  _scheduleReconnect() {
    if (this._closed || this._reconnectTimer) return;
    const delay = Math.min(5000, Math.round(650 * Math.pow(1.6, this._reconnectAttempts)));
    this._reconnectAttempts += 1;
    this._reconnectTimer = setTimeout(async () => {
      this._reconnectTimer = null;
      if (this._closed || this.connected) return;
      const prioritized = this._activeBrokerUrl
        ? [this._activeBrokerUrl, ...this.brokerUrls.filter((u) => u !== this._activeBrokerUrl)]
        : this.brokerUrls;
      const ok = await this._connectOrdered(prioritized, 2000);
      if (ok && !this._closed) {
        this.onReconnect();
      } else if (!this._closed) {
        this._scheduleReconnect();
      }
    }, delay);
  }

  _startKeepAlive() {
    this._stopKeepAlive();
    this._pingTimer = setInterval(() => {
      if (this._ws && this._ws.readyState === 1) {
        try {
          this._lastPingSentAt = Date.now();
          this._ws.send(new Uint8Array([0xc0, 0x00]));
        } catch {}
      }
    }, 12000);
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
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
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
