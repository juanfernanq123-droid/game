// Real-time Co-op Room Synchronization Manager
// Supports Firebase Firestore, zero-config Cross-Device WSS Relay (iOS/Android/PC), and BroadcastChannel

import { MqttWssRelay } from './mqttRelay.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function generateRoomCode(rng = Math.random) {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += ROOM_CODE_CHARS[Math.floor(rng() * ROOM_CODE_CHARS.length)];
  }
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

export function encodeCompactEnemies(enemies) {
  return (enemies || []).slice(0, 60).map((e) => ({
    id: e.id,
    k: e.kind,
    f: e.faction || 'ZOMBIE',
    b: e.bossKind || null,
    x: round1(e.x),
    y: round1(e.y),
    vx: Math.round(e.vx || 0),
    vy: Math.round(e.vy || 0),
    hp: Math.round(e.hp),
    mh: Math.round(e.maxHp),
    fr: Boolean(e.facingRight),
    sc: Math.round(e.shootCooldownMs || 0),
    wp: round2(e.walkPhase || 0),
    hf: Math.round(e.hitFlashMs || 0),
    fa: Boolean(e.forceFieldActive),
    fh: Math.round(e.forceFieldHp || 0),
    fm: Math.round(e.forceFieldMaxHp || 0),
    sr: Math.round(e.shieldRechargeMs || 0),
    at: Math.round(e.abilityTimerMs || 0),
    bo: round2(e.bohrOrbitAngle || 0),
  }));
}

export function serializeEnemies(enemies) {
  return JSON.stringify(encodeCompactEnemies(enemies));
}

export function deserializeEnemies(rawInput) {
  try {
    const arr = Array.isArray(rawInput) ? rawInput : JSON.parse(rawInput || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.map((e) => ({
      id: Number(e.id),
      kind: e.k || 'ZOMBIE_SOLDIER',
      faction: e.f || 'ZOMBIE',
      bossKind: e.b || null,
      x: Number(e.x || 0),
      y: Number(e.y || 0),
      vx: Number(e.vx || 0),
      vy: Number(e.vy || 0),
      hp: Number(e.hp || 1),
      maxHp: Number(e.mh || 1),
      facingRight: Boolean(e.fr),
      shootCooldownMs: Number(e.sc || 0),
      patrolOriginX: Number(e.x || 0),
      patrolOriginY: Number(e.y || 0),
      patrolAngle: 0,
      walkPhase: Number(e.wp || 0),
      hitFlashMs: Number(e.hf || 0),
      forceFieldActive: Boolean(e.fa),
      forceFieldHp: Number(e.fh || 0),
      forceFieldMaxHp: Number(e.fm || 0),
      shieldRechargeMs: Number(e.sr || 0),
      abilityTimerMs: Number(e.at || 0),
      bohrOrbitAngle: Number(e.bo || 0),
    }));
  } catch {
    return [];
  }
}

export function encodeCompactProjectiles(projectiles) {
  return (projectiles || []).slice(0, 140).map((p) => {
    const out = {
      id: p.id,
      x: round1(p.x),
      y: round1(p.y),
      vx: Math.round(p.vx || 0),
      vy: Math.round(p.vy || 0),
      fp: Boolean(p.fromPlayer),
      d: Math.round(p.damage || 1),
      c: p.color || '#FFD54F',
      r: round1(p.radius || 6),
      l: Math.round(p.lifeMs || 0),
      k: p.kind || 'STANDARD',
      pc: round2(p.pierceChance || 0),
      oid: p.ownerId || null,
    };
    if (p.csid) out.csid = p.csid;
    return out;
  });
}

export function serializeProjectiles(projectiles) {
  return JSON.stringify(encodeCompactProjectiles(projectiles));
}

export function deserializeProjectiles(rawInput) {
  try {
    const arr = Array.isArray(rawInput) ? rawInput : JSON.parse(rawInput || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.map((p) => ({
      id: Number(p.id),
      x: Number(p.x || 0),
      y: Number(p.y || 0),
      vx: Number(p.vx || 0),
      vy: Number(p.vy || 0),
      fromPlayer: Boolean(p.fp),
      damage: Number(p.d || 1),
      color: p.c || '#FFD54F',
      radius: Number(p.r || 6),
      lifeMs: Number(p.l || 0),
      kind: p.k || 'STANDARD',
      pierceChance: Number(p.pc || 0),
      ownerId: p.oid || null,
      csid: p.csid || null,
    }));
  } catch {
    return [];
  }
}

export function encodeCompactPickups(pickups) {
  return (pickups || []).slice(0, 50).map((p) => ({
    id: p.id,
    x: round1(p.x),
    y: round1(p.y),
    k: p.kind,
    s: p.elementSymbol || null,
    a: Math.round(p.ageMs || 0),
  }));
}

export function serializePickups(pickups) {
  return JSON.stringify(encodeCompactPickups(pickups));
}

export function deserializePickups(rawInput) {
  try {
    const arr = Array.isArray(rawInput) ? rawInput : JSON.parse(rawInput || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.map((p) => ({
      id: Number(p.id),
      x: Number(p.x || 0),
      y: Number(p.y || 0),
      kind: p.k || 'MEDKIT',
      elementSymbol: p.s || null,
      ageMs: Number(p.a || 0),
    }));
  } catch {
    return [];
  }
}

export function encodeCompactExplosions(explosions) {
  return (explosions || []).slice(0, 30).map((e) => ({
    id: e.id,
    x: round1(e.x),
    y: round1(e.y),
    c: e.color || '#FF5722',
    mr: Math.round(e.maxRadius || 32),
    a: Math.round(e.ageMs || 0),
    dm: Math.round(e.durationMs || 280),
  }));
}

export function serializeExplosions(explosions) {
  return JSON.stringify(encodeCompactExplosions(explosions));
}

export function deserializeExplosions(rawInput) {
  try {
    const arr = Array.isArray(rawInput) ? rawInput : JSON.parse(rawInput || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.map((e) => ({
      id: Number(e.id),
      x: Number(e.x || 0),
      y: Number(e.y || 0),
      color: e.c || '#FF5722',
      maxRadius: Number(e.mr || 32),
      ageMs: Number(e.a || 0),
      durationMs: Number(e.dm || 280),
    }));
  } catch {
    return [];
  }
}

export function encodeCompactHazards(hazards) {
  return (hazards || []).slice(0, 24).map((h) => ({
    id: h.id,
    sx: round1(h.startX),
    sy: round1(h.startY),
    tx: round1(h.targetX),
    ty: round1(h.targetY),
    r: Math.round(h.radius || 120),
    fm: Math.round(h.fuseMs || 0),
    tf: Math.round(h.totalFuseMs || 1400),
    d: Math.round(h.damage || 25),
    c: h.color || '#FF7043',
    fp: Boolean(h.fromPlayer),
  }));
}

export function serializeHazards(hazards) {
  return JSON.stringify(encodeCompactHazards(hazards));
}

export function deserializeHazards(rawInput) {
  try {
    const arr = Array.isArray(rawInput) ? rawInput : JSON.parse(rawInput || '[]');
    if (!Array.isArray(arr)) return [];
    return arr.map((h) => ({
      id: Number(h.id),
      startX: Number(h.sx || 0),
      startY: Number(h.sy || 0),
      targetX: Number(h.tx || 0),
      targetY: Number(h.ty || 0),
      radius: Number(h.r || 120),
      fuseMs: Number(h.fm || 0),
      totalFuseMs: Number(h.tf || 1400),
      damage: Number(h.d || 25),
      color: h.c || '#FF7043',
      fromPlayer: Boolean(h.fp),
    }));
  } catch {
    return [];
  }
}

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class CoopManager {
  constructor(cloudService, {
    onWorldSnapshot = () => {},
    onGuestEvents = () => {},
    onStatusChange = () => {},
    relayFactory = null,
    rtcEnabled = true,
  } = {}) {
    this.cloud = cloudService;
    this.onWorldSnapshot = onWorldSnapshot;
    this.onGuestEvents = onGuestEvents;
    this.onStatusChange = onStatusChange;
    this._relayFactory = relayFactory;
    this._rtcEnabled = rtcEnabled && typeof RTCPeerConnection !== 'undefined';

    this.active = false;
    this.transport = null; // 'firebase' | 'relay' | 'broadcast'
    this.roomCode = null;
    this.role = null; // 'HOST' | 'GUEST'
    this.hostId = null;
    this.hostName = '';
    this.status = 'LOBBY'; // 'LOBBY' | 'PLAYING' | 'GAME_OVER'
    this.ready = true;
    this.worldTick = 1;
    this.createdAtServerValue = null;
    this.error = null;
    this.p2pConnected = false;
    this.rttMs = null;

    this.playersById = new Map();
    this.pendingShotsQueue = []; // Guest outgoing shots waiting to be acked by host
    this.pendingClaimIds = []; // Guest outgoing pickup claims
    this.processedGuestShotIds = new Set();
    this.processedGuestClaimIds = new Set();
    this.shotSeq = 0;

    this._unsubRoom = null;
    this._unsubPlayers = null;
    this._bc = null;
    this._relay = null;
    this._relayConnected = false;
    this._peers = new Map();
    this._rttTimer = null;
    this._lastPlayerPushMs = 0;
    this._lastWorldPushMs = 0;
    this._lastRoomCreatedAt = null;
    this._lastHostSnapshot = null;
    this._pendingPingResolve = null;
    this._lastSentElemCount = -1;
    this._lastSentWave = -1;
    this._lastSentUpgradePaused = false;
    this._lastSentAwaitingUpgrade = false;
    this._lastSentAlive = true;
    this._lastWorldTickSeen = 0;
    this._lastPlayerName = '';
  }

  isHost() {
    return this.active && this.role === 'HOST';
  }

  isGuest() {
    return this.active && this.role === 'GUEST';
  }

  isLobby() {
    return this.active && this.status === 'LOBBY';
  }

  setReady(isReady) {
    this.ready = Boolean(isReady);
    this._lastPlayerPushMs = 0;
    const me = this.playersById.get(this.getMyId());
    if (me) {
      me.ready = this.ready;
    }
    this.onStatusChange();
  }

  getMyId() {
    return typeof this.cloud.getCoopPlayerId === 'function'
      ? this.cloud.getCoopPlayerId()
      : this.cloud.getActiveUserId();
  }

  getActiveTransportLabel() {
    if (!this.active) {
      if (this.cloud.mode === 'firebase' && this.cloud.currentUser) {
        return 'Firebase Nube (cualquier dispositivo)';
      }
      if (typeof window !== 'undefined' && typeof WebSocket !== 'undefined') {
        return 'Multi-Dispositivo (En Línea)';
      }
      return 'Modo Local (pestañas del mismo navegador)';
    }
    if (this.transport === 'firebase') return 'Firebase Nube (Tiempo Real)';
    if (this.p2pConnected) {
      return this.rttMs != null ? `P2P Directo (${this.rttMs} ms)` : 'P2P Directo (Ultra Rápido)';
    }
    if (this._relayConnected) {
      const rtt = this.rttMs ?? this._relay?.brokerRttMs;
      return rtt != null ? `Multi-Dispositivo (${rtt} ms)` : 'Multi-Dispositivo (En Línea)';
    }
    return 'Sala Local (Pestañas)';
  }

  getAllPlayers(nowMs = Date.now()) {
    const myId = this.getMyId();
    const out = [];
    for (const p of this.playersById.values()) {
      if (p.userId !== myId && p.localSeenAtMs && nowMs - p.localSeenAtMs > 18000) continue;
      out.push(p);
    }
    return out;
  }

  getRemotePlayers(nowMs = Date.now()) {
    const myId = this.getMyId();
    return this.getAllPlayers(nowMs).filter((p) => p.userId !== myId);
  }

  queueGuestShots(shots) {
    if (!this.isGuest() || this.status !== 'PLAYING' || !shots?.length) return;
    const myId = this.getMyId().slice(0, 6);
    const now = Date.now();
    const freshBatch = [];
    for (const s of shots) {
      this.shotSeq += 1;
      const item = {
        sid: `${myId}_${this.shotSeq}`,
        csid: s.csid || null,
        ts: now,
        x: round1(s.x),
        y: round1(s.y),
        vx: Math.round(s.vx),
        vy: Math.round(s.vy),
        d: Math.round(s.damage),
        c: s.color || '#FFD54F',
        r: round1(s.radius || 6),
        k: s.kind || 'STANDARD',
        pc: round2(s.pierceChance || 0),
        bs: round2(s.blastScale || 1),
        tb: round2(s.trackingBoost || 1),
      };
      this.pendingShotsQueue.push(item);
      freshBatch.push(item);
    }
    this.pendingShotsQueue = this.pendingShotsQueue.filter((s) => now - s.ts < 1100).slice(-24);
    this._lastPlayerPushMs = 0;

    if (this.transport !== 'firebase') {
      this._postRealtimeMsg({
        type: 'GUEST_EVENTS',
        payload: {
          userId: this.getMyId(),
          playerName: this._lastPlayerName || 'Aliado',
          shots: freshBatch,
          claims: [],
        },
      });
    }
  }

  queueGuestPickupClaim(pickupId) {
    if (!this.isGuest() || this.status !== 'PLAYING' || pickupId == null) return;
    if (!this.pendingClaimIds.includes(pickupId)) {
      this.pendingClaimIds.push(pickupId);
      if (this.pendingClaimIds.length > 20) this.pendingClaimIds.shift();
      this._lastPlayerPushMs = 0;
      if (this.transport !== 'firebase') {
        this._postRealtimeMsg({
          type: 'GUEST_EVENTS',
          payload: {
            userId: this.getMyId(),
            playerName: this._lastPlayerName || 'Aliado',
            shots: [],
            claims: [pickupId],
          },
        });
      }
    }
  }

  async createRoom(simState, playerName) {
    await this.leaveRoom();
    const code = generateRoomCode();
    const uid = this.getMyId();
    const cleanName = String(playerName || '').trim().slice(0, 40) || `Anfitrión ${uid.slice(-4)}`;
    this._lastPlayerName = cleanName;

    this.error = null;
    this.roomCode = code;
    this.role = 'HOST';
    this.hostId = uid;
    this.hostName = cleanName;
    this.status = 'LOBBY';
    this.ready = true;
    this.worldTick = 1;
    this.p2pConnected = false;
    this.rttMs = null;
    this._lastSentElemCount = -1;
    this._lastSentWave = -1;
    this._lastSentUpgradePaused = false;
    this._lastSentAwaitingUpgrade = false;
    this._lastSentAlive = true;
    this._lastWorldTickSeen = 0;
    this.processedGuestShotIds.clear();
    this.processedGuestClaimIds.clear();
    this.playersById.clear();

    const lobbyPreviewState = {
      ...simState,
      waveNumber: 1,
      waveRemainingToSpawn: 0,
      bossesDefeatedCount: 0,
      lastClearedBossWave: 0,
      enemiesDefeated: 0,
      score: 0,
      teamUpgradeRound: 0,
      coopUpgradePaused: false,
      coopWaitingNames: [],
      collectedElements: new Set(),
      unlockedBossHeroes: new Set(),
      enemies: [],
      projectiles: [],
      hazards: [],
      pickups: [],
      explosions: [],
      bannerAnnouncement: `SALA ${code} EN ESPERA`,
    };

    const useFirebase = this.cloud.mode === 'firebase' && this.cloud.currentUser && this.cloud._db && this.cloud._fb;
    if (useFirebase) {
      try {
        const { doc, setDoc, serverTimestamp } = this.cloud._fb.fsMod;
        const db = this.cloud._db;
        const roomRef = doc(db, 'coop_rooms', code);
        const roomPayload = this._buildRoomPayload(lobbyPreviewState, cleanName, true, serverTimestamp, 'LOBBY');
        await setDoc(roomRef, roomPayload);
        this.transport = 'firebase';
        this.active = true;
        this._attachFirebaseListeners(code);
        await this.publishLocalPlayer(lobbyPreviewState, cleanName, true);
        this.onStatusChange();
        return { ok: true, roomCode: code, transport: 'firebase', status: 'LOBBY' };
      } catch (err) {
        this.error = err?.message || 'Error creando sala en Firebase';
        this.active = false;
        this.roomCode = null;
        this.role = null;
        this.onStatusChange();
        return { ok: false, error: this.error };
      }
    }

    // Cross-device MQTT-over-WSS relay + same-browser BroadcastChannel + WebRTC upgrade
    this.transport = 'relay';
    this.active = true;
    this._attachBroadcastChannel(code);
    await this._attachRelay(code);
    this._startRttLoop();
    this._lastHostSnapshot = this._buildRoomPayload(lobbyPreviewState, cleanName, true, null, 'LOBBY');
    await this.publishLocalPlayer(lobbyPreviewState, cleanName, true);
    this._postRealtimeMsg({ type: 'WORLD_STATE', payload: this._buildRealtimeWorldPayload(lobbyPreviewState, true, 'LOBBY') });
    this.onStatusChange();
    return {
      ok: true,
      roomCode: code,
      transport: this._relayConnected ? 'relay' : 'broadcast',
      status: 'LOBBY',
    };
  }

  async joinRoom(rawCode, simState, playerName) {
    const code = normalizeRoomCode(rawCode);
    if (code.length < 4 || code.length > 12) {
      return { ok: false, error: 'El código debe tener entre 4 y 12 letras o números.' };
    }
    await this.leaveRoom();

    const uid = this.getMyId();
    const cleanName = String(playerName || '').trim().slice(0, 40) || `Aliado ${uid.slice(-4)}`;
    this._lastPlayerName = cleanName;
    this.error = null;
    this.roomCode = code;
    this.role = 'GUEST';
    this.ready = true;
    this.p2pConnected = false;
    this.rttMs = null;
    this._lastSentAwaitingUpgrade = false;
    this._lastSentAlive = true;
    this._lastWorldTickSeen = 0;
    this.playersById.clear();
    this.pendingShotsQueue = [];
    this.pendingClaimIds = [];

    const useFirebase = this.cloud.mode === 'firebase' && this.cloud.currentUser && this.cloud._db && this.cloud._fb;
    if (useFirebase) {
      try {
        const { doc, getDoc } = this.cloud._fb.fsMod;
        const roomRef = doc(this.cloud._db, 'coop_rooms', code);
        const snap = await getDoc(roomRef);
        if (!snap.exists()) {
          this.roomCode = null;
          this.role = null;
          return { ok: false, error: `No existe ninguna sala activa con el código ${code}.` };
        }
        const data = snap.data();
        this.transport = 'firebase';
        this.active = true;
        this.hostId = data.hostId;
        this.hostName = data.hostName || 'Anfitrión';
        this.status = data.status || 'LOBBY';
        this._attachFirebaseListeners(code);
        this._emitRoomSnapshot(data);
        await this.publishLocalPlayer(simState, cleanName, true);
        this.onStatusChange();
        return { ok: true, roomCode: code, transport: 'firebase', status: this.status };
      } catch (err) {
        this.error = err?.message || 'Error al unirse a la sala';
        this.active = false;
        this.roomCode = null;
        this.role = null;
        this.onStatusChange();
        return { ok: false, error: this.error };
      }
    }

    const canBroadcast = typeof BroadcastChannel !== 'undefined';
    const canRelay = Boolean(this._relayFactory) || (typeof window !== 'undefined' && typeof WebSocket !== 'undefined');
    if (!canBroadcast && !canRelay) {
      this.roomCode = null;
      this.role = null;
      return { ok: false, error: 'Este navegador no soporta salas en tiempo real.' };
    }

    this.transport = 'relay';
    this.active = true;
    this._attachBroadcastChannel(code);
    await this._attachRelay(code);
    this._startRttLoop();

    const waitMs = this._relayConnected ? 2600 : 800;
    const handshake = await new Promise((resolve) => {
      let retryTimer = null;
      const timer = setTimeout(() => {
        if (retryTimer) clearTimeout(retryTimer);
        this._pendingPingResolve = null;
        resolve(null);
      }, waitMs);
      this._pendingPingResolve = (welcomeMsg) => {
        clearTimeout(timer);
        if (retryTimer) clearTimeout(retryTimer);
        this._pendingPingResolve = null;
        resolve(welcomeMsg);
      };
      this._postRealtimeMsg({ type: 'PING_ROOM', roomCode: code });
      if (this._relayConnected) {
        retryTimer = setTimeout(() => {
          if (this._pendingPingResolve) {
            this._postRealtimeMsg({ type: 'PING_ROOM', roomCode: code });
          }
        }, 420);
      }
    });

    if (!handshake || !handshake.room) {
      await this.leaveRoom();
      return {
        ok: false,
        error: `No se encontró ninguna sala activa con código ${code}. Asegúrate de que el anfitrión tenga la sala abierta e internet activo.`,
      };
    }

    if (Array.isArray(handshake.players)) {
      for (const pl of handshake.players) {
        this._ingestRemotePlayer(pl);
      }
    }
    this._emitRoomSnapshot(handshake.room);
    await this.publishLocalPlayer(simState, cleanName, true);
    this.onStatusChange();
    return {
      ok: true,
      roomCode: code,
      transport: this._relayConnected ? 'relay' : 'broadcast',
      status: this.status,
    };
  }

  async startMatch(simState) {
    if (!this.isHost() || !this.roomCode) return;
    this.status = 'PLAYING';
    this.worldTick = 1;
    this._lastWorldTickSeen = 0;
    this.processedGuestShotIds.clear();
    this.processedGuestClaimIds.clear();
    await this.publishLocalPlayer(simState, this.hostName, true);
    await this.publishHostWorld(simState, true);
    if (this.transport !== 'firebase' && this._lastHostSnapshot) {
      this._postRealtimeMsg({ type: 'MATCH_START', payload: this._lastHostSnapshot });
    }
    this.onStatusChange();
  }

  async leaveRoom() {
    const prevCode = this.roomCode;
    const prevTransport = this.transport;
    const prevRole = this.role;
    const uid = this.getMyId();

    if (this._pendingPingResolve) {
      this._pendingPingResolve(null);
      this._pendingPingResolve = null;
    }
    if (this._unsubRoom) {
      this._unsubRoom();
      this._unsubRoom = null;
    }
    if (this._unsubPlayers) {
      this._unsubPlayers();
      this._unsubPlayers = null;
    }
    if (this._rttTimer) {
      clearInterval(this._rttTimer);
      this._rttTimer = null;
    }
    if (this._bc || this._relay || this._peers.size) {
      try {
        this._postRealtimeMsg({ type: 'PLAYER_LEFT', userId: uid });
      } catch {
        // Ignore send errors
      }
    }
    this._closeAllPeers();
    if (this._bc) {
      try { this._bc.close(); } catch {}
      this._bc = null;
    }
    if (this._relay) {
      try { this._relay.close(); } catch {}
      this._relay = null;
    }
    this._relayConnected = false;
    this.p2pConnected = false;
    this.rttMs = null;

    if (prevCode && prevTransport === 'firebase' && this.cloud._db && this.cloud._fb && this.cloud.currentUser) {
      try {
        const { doc, deleteDoc } = this.cloud._fb.fsMod;
        await deleteDoc(doc(this.cloud._db, 'coop_rooms', prevCode, 'players', uid));
        if (prevRole === 'HOST') {
          await deleteDoc(doc(this.cloud._db, 'coop_rooms', prevCode));
        }
      } catch {
        // Ignore cleanup errors on unload
      }
    }

    this.active = false;
    this.transport = null;
    this.roomCode = null;
    this.role = null;
    this.hostId = null;
    this.hostName = '';
    this.status = 'LOBBY';
    this.ready = true;
    this.playersById.clear();
    this.pendingShotsQueue = [];
    this.pendingClaimIds = [];
    this.processedGuestShotIds.clear();
    this.processedGuestClaimIds.clear();
    this._lastRoomCreatedAt = null;
    this._lastHostSnapshot = null;
    this.onStatusChange();
  }

  _buildRoomPayload(simState, hostName, isCreate, serverTimestampFn, forcedStatus = null) {
    const status = forcedStatus || (this.status === 'LOBBY' ? 'LOBBY' : simState.phase === 'GAME_OVER' ? 'GAME_OVER' : 'PLAYING');
    const payload = {
      roomCode: this.roomCode,
      hostId: this.getMyId(),
      hostName: String(hostName || this.hostName || 'Anfitrión').slice(0, 40),
      status,
      waveNumber: Math.max(1, Math.round(simState.waveNumber || 1)),
      waveRemainingToSpawn: clamp(Math.round(simState.waveRemainingToSpawn || 0), 0, 500),
      bossesDefeatedCount: clamp(Math.round(simState.bossesDefeatedCount || 0), 0, 1000),
      lastClearedBossWave: clamp(Math.round(simState.lastClearedBossWave || 0), 0, 10000),
      enemiesDefeated: clamp(Math.round(simState.enemiesDefeated || 0), 0, 1000000),
      score: clamp(Math.round(simState.score || 0), 0, 100000000),
      worldTick: Math.max(1, Math.round(this.worldTick)),
      teamUpgradeRound: Math.max(0, Math.round(simState.teamUpgradeRound || 0)),
      coopUpgradePaused: Boolean(simState.coopUpgradePaused),
      coopWaitingNames: Array.isArray(simState.coopWaitingNames) ? simState.coopWaitingNames.slice(0, 6) : [],
      collectedElements: [...(simState.collectedElements || [])].slice(0, 118),
      unlockedBossHeroes: [...(simState.unlockedBossHeroes || [])].slice(0, 10),
      bannerAnnouncement: String(simState.bannerAnnouncement || '').slice(0, 180),
      enemiesJson: serializeEnemies(simState.enemies),
      projectilesJson: serializeProjectiles(simState.projectiles),
      hazardsJson: serializeHazards(simState.hazards),
      pickupsJson: serializePickups(simState.pickups),
      explosionsJson: serializeExplosions(simState.explosions),
      updatedAt: serverTimestampFn ? serverTimestampFn() : Date.now(),
    };
    if (isCreate) {
      payload.createdAt = serverTimestampFn ? serverTimestampFn() : Date.now();
    } else if (this._lastRoomCreatedAt) {
      payload.createdAt = this._lastRoomCreatedAt;
    }
    return payload;
  }

  _buildRealtimeWorldPayload(simState, includeFullCollections = false, forcedStatus = null) {
    const status = forcedStatus || (this.status === 'LOBBY' ? 'LOBBY' : simState.phase === 'GAME_OVER' ? 'GAME_OVER' : 'PLAYING');
    const elemsSize = simState.collectedElements?.size || 0;
    const sendElems = includeFullCollections || elemsSize !== this._lastSentElemCount || (this.worldTick % 16 === 0);
    if (sendElems) this._lastSentElemCount = elemsSize;

    const payload = {
      roomCode: this.roomCode,
      hostId: this.getMyId(),
      hostName: String(this.hostName || 'Anfitrión').slice(0, 40),
      status,
      waveNumber: Math.max(1, Math.round(simState.waveNumber || 1)),
      waveRemainingToSpawn: clamp(Math.round(simState.waveRemainingToSpawn || 0), 0, 500),
      bossesDefeatedCount: clamp(Math.round(simState.bossesDefeatedCount || 0), 0, 1000),
      lastClearedBossWave: clamp(Math.round(simState.lastClearedBossWave || 0), 0, 10000),
      enemiesDefeated: clamp(Math.round(simState.enemiesDefeated || 0), 0, 1000000),
      score: clamp(Math.round(simState.score || 0), 0, 100000000),
      worldTick: Math.max(1, Math.round(this.worldTick)),
      teamUpgradeRound: Math.max(0, Math.round(simState.teamUpgradeRound || 0)),
      coopUpgradePaused: Boolean(simState.coopUpgradePaused),
      coopWaitingNames: Array.isArray(simState.coopWaitingNames) ? simState.coopWaitingNames.slice(0, 6) : [],
      unlockedBossHeroes: [...(simState.unlockedBossHeroes || [])].slice(0, 10),
      bannerAnnouncement: simState.bannerAnnouncement ? String(simState.bannerAnnouncement).slice(0, 180) : null,
      enemies: encodeCompactEnemies(simState.enemies),
      projectiles: encodeCompactProjectiles(simState.projectiles),
      hazards: encodeCompactHazards(simState.hazards),
      pickups: encodeCompactPickups(simState.pickups),
      explosions: encodeCompactExplosions(simState.explosions),
      updatedAt: Date.now(),
    };
    if (sendElems) {
      payload.collectedElements = [...(simState.collectedElements || [])].slice(0, 118);
    }
    return payload;
  }

  _buildPlayerPayload(simState, playerName, serverTimestampFn, compactRealtime = false) {
    const p = simState.player;
    const uid = this.getMyId();
    const alive = this.status === 'LOBBY'
      ? true
      : simState.phase !== 'GAME_OVER' && p.hp > 0 && !simState.coopDownedMs;
    const awaitingUpgrade =
      this.status === 'PLAYING' &&
      simState.phase === 'PLAYING' &&
      (
        (simState.pendingUpgradeChoices && simState.pendingUpgradeChoices.length > 0) ||
        ((simState.pendingUpgradeCount || 0) > 0 && (simState.upgradeAlertTimerMs || 0) <= 0)
      );

    const base = {
      userId: uid,
      playerName: String(playerName || '').trim().slice(0, 40) || `Soldado ${uid.slice(-4)}`,
      hero: String(p.hero || 'COMMANDO').slice(0, 32),
      heroStyle: String(simState.heroStyle || 'CLASSIC').slice(0, 32),
      x: clamp(round1(p.x), 0, 3600),
      y: clamp(round1(p.y), 0, 2400),
      vx: clamp(Math.round(p.vx || 0), -1500, 1500),
      vy: clamp(Math.round(p.vy || 0), -1500, 1500),
      aimAngleRad: clamp(round2(p.aimAngleRad || 0), -10, 10),
      facingRight: Boolean(p.facingRight),
      hp: clamp(Math.round(p.hp || 0), 0, 2000),
      maxHp: clamp(Math.round(p.maxHp || 100), 1, 2000),
      shield: clamp(Math.round(p.shield || 0), 0, 500),
      heroShieldActive: Boolean(p.heroShieldActive),
      heroShieldHp: clamp(Math.round(p.heroShieldHp || 0), 0, 1000),
      heroShieldMaxHp: clamp(Math.round(p.heroShieldMaxHp || 0), 0, 1000),
      muzzleFlashMs: clamp(Math.round(p.muzzleFlashMs || 0), 0, 1000),
      walkAnimPhase: round2(p.walkAnimPhase || 0),
      kills: clamp(Math.round(simState.enemiesDefeated || 0), 0, 1000000),
      alive,
      ready: this.isHost() ? true : Boolean(this.ready),
      awaitingUpgrade,
      pendingUpgradeCount: Math.max(0, Math.round(simState.pendingUpgradeCount || 0)),
      updatedAt: serverTimestampFn ? serverTimestampFn() : Date.now(),
    };
    if (compactRealtime) {
      if (this.pendingShotsQueue.length) base.pendingShots = this.pendingShotsQueue;
      if (this.pendingClaimIds.length) base.claimPickupIds = this.pendingClaimIds;
    } else {
      base.pendingShotsJson = JSON.stringify(this.pendingShotsQueue).slice(0, 31900);
      base.claimPickupIdsJson = JSON.stringify(this.pendingClaimIds).slice(0, 7900);
    }
    return base;
  }

  _ingestGuestShotsAndClaims(playerId, playerName, rawShots, rawClaims) {
    if (!this.isHost() || this.status !== 'PLAYING' || !playerId || playerId === this.getMyId()) return;
    const freshShots = [];
    const freshClaims = [];
    try {
      const shots = Array.isArray(rawShots) ? rawShots : JSON.parse(rawShots || '[]');
      if (Array.isArray(shots)) {
        for (const s of shots) {
          if (!s?.sid || this.processedGuestShotIds.has(s.sid)) continue;
          this.processedGuestShotIds.add(s.sid);
          if (this.processedGuestShotIds.size > 600) {
            const first = this.processedGuestShotIds.values().next().value;
            this.processedGuestShotIds.delete(first);
          }
          freshShots.push({
            x: Number(s.x),
            y: Number(s.y),
            vx: Number(s.vx),
            vy: Number(s.vy),
            damage: Number(s.d || 20),
            color: s.c || '#FFD54F',
            radius: Number(s.r || 6),
            kind: s.k || 'STANDARD',
            pierceChance: Number(s.pc || 0),
            blastScale: Number(s.bs || 1),
            trackingBoost: Number(s.tb || 1),
            ownerId: playerId,
            csid: s.csid || null,
          });
        }
      }
    } catch {
      // Ignore malformed guest shots
    }
    try {
      const claims = Array.isArray(rawClaims) ? rawClaims : JSON.parse(rawClaims || '[]');
      if (Array.isArray(claims)) {
        for (const pid of claims) {
          if (this.processedGuestClaimIds.has(pid)) continue;
          this.processedGuestClaimIds.add(pid);
          freshClaims.push(Number(pid));
        }
      }
    } catch {
      // Ignore malformed claims
    }
    if (freshShots.length || freshClaims.length) {
      this.onGuestEvents({
        playerId,
        playerName,
        shots: freshShots,
        claimPickupIds: freshClaims,
      });
    }
  }

  _ingestRemotePlayer(data) {
    if (!data || !data.userId) return;
    const prev = this.playersById.get(data.userId);
    const now = Date.now();
    const record = {
      ...data,
      awaitingUpgrade: Boolean(data.awaitingUpgrade),
      displayX: prev ? prev.displayX : data.x,
      displayY: prev ? prev.displayY : data.y,
      localSeenAtMs: now,
    };
    this.playersById.set(data.userId, record);

    if (data.userId !== this.getMyId()) {
      if (this.isHost() && this._rtcEnabled && !this._peers.has(data.userId) && this.transport !== 'firebase') {
        this._ensurePeerConnection(data.userId, true);
      }
      if (this.isHost() && this.status === 'PLAYING') {
        this._ingestGuestShotsAndClaims(
          data.userId,
          data.playerName,
          data.pendingShots ?? data.pendingShotsJson,
          data.claimPickupIds ?? data.claimPickupIdsJson
        );
      }
    }
  }

  _emitRoomSnapshot(roomData) {
    if (!roomData) return;
    if (roomData.createdAt) this._lastRoomCreatedAt = roomData.createdAt;
    this.hostId = roomData.hostId || this.hostId;
    this.hostName = roomData.hostName || this.hostName;
    this.status = roomData.status || 'LOBBY';

    if (this.isGuest()) {
      const tick = Number(roomData.worldTick || 0);
      if (this.status === 'PLAYING' && tick > 0 && tick < this._lastWorldTickSeen && this._lastWorldTickSeen - tick < 500) {
        return; // Drop out-of-order stale UDP/WebRTC world frame
      }
      if (tick > 0) this._lastWorldTickSeen = tick;

      this.onWorldSnapshot({
        status: this.status,
        waveNumber: Number(roomData.waveNumber || 1),
        waveRemainingToSpawn: Number(roomData.waveRemainingToSpawn || 0),
        bossesDefeatedCount: Number(roomData.bossesDefeatedCount || 0),
        lastClearedBossWave: Number(roomData.lastClearedBossWave || 0),
        enemiesDefeated: Math.max(0, Number(roomData.enemiesDefeated || 0)),
        score: Math.max(0, Number(roomData.score || 0)),
        worldTick: tick,
        teamUpgradeRound: Number(roomData.teamUpgradeRound || 0),
        coopUpgradePaused: Boolean(roomData.coopUpgradePaused),
        coopWaitingNames: Array.isArray(roomData.coopWaitingNames) ? roomData.coopWaitingNames : [],
        collectedElements: Array.isArray(roomData.collectedElements) ? roomData.collectedElements : null,
        unlockedBossHeroes: Array.isArray(roomData.unlockedBossHeroes) ? roomData.unlockedBossHeroes : [],
        bannerAnnouncement: roomData.bannerAnnouncement || null,
        enemies: deserializeEnemies(roomData.enemies ?? roomData.enemiesJson),
        projectiles: deserializeProjectiles(roomData.projectiles ?? roomData.projectilesJson),
        hazards: deserializeHazards(roomData.hazards ?? roomData.hazardsJson),
        pickups: deserializePickups(roomData.pickups ?? roomData.pickupsJson),
        explosions: deserializeExplosions(roomData.explosions ?? roomData.explosionsJson),
      });
    }
  }

  _attachFirebaseListeners(code) {
    const { doc, collection, onSnapshot } = this.cloud._fb.fsMod;
    const db = this.cloud._db;

    this._unsubRoom = onSnapshot(
      doc(db, 'coop_rooms', code),
      (snap) => {
        if (!snap.exists()) {
          if (this.isGuest()) {
            this.error = 'El anfitrión cerró la sala cooperativa.';
            this.leaveRoom();
          }
          return;
        }
        this._emitRoomSnapshot(snap.data());
        this.onStatusChange();
      },
      (err) => {
        this.error = err?.message || 'Se perdió la conexión con la sala.';
        this.onStatusChange();
      }
    );

    this._unsubPlayers = onSnapshot(
      collection(db, 'coop_rooms', code, 'players'),
      (snap) => {
        const seenIds = new Set();
        for (const d of snap.docs) {
          seenIds.add(d.id);
          this._ingestRemotePlayer(d.data());
        }
        for (const existingId of [...this.playersById.keys()]) {
          if (!seenIds.has(existingId) && existingId !== this.getMyId()) {
            this.playersById.delete(existingId);
          }
        }
        this.onStatusChange();
      }
    );
  }

  _updateP2pConnectedFlag() {
    let anyOpen = false;
    for (const peer of this._peers.values()) {
      if (peer.dcFast?.readyState === 'open' || peer.dcReliable?.readyState === 'open') {
        anyOpen = true;
        break;
      }
    }
    if (anyOpen !== this.p2pConnected) {
      this.p2pConnected = anyOpen;
      this.onStatusChange();
    }
  }

  _wireDataChannel(peer, channel, kind) {
    if (kind === 'fast') peer.dcFast = channel;
    else peer.dcReliable = channel;

    channel.onopen = () => {
      this._updateP2pConnectedFlag();
    };
    channel.onclose = () => {
      this._updateP2pConnectedFlag();
    };
    channel.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        this._handleRealtimeMsg(parsed);
      } catch {
        // Ignore malformed frame
      }
    };
  }

  async _ensurePeerConnection(peerId, isOfferer) {
    if (!this._rtcEnabled || !peerId || peerId === this.getMyId()) return null;
    if (this._peers.has(peerId)) return this._peers.get(peerId);

    let pc;
    try {
      pc = new RTCPeerConnection(RTC_CONFIG);
    } catch {
      return null;
    }

    const peer = {
      id: peerId,
      pc,
      dcFast: null,
      dcReliable: null,
      pendingIce: [],
    };
    this._peers.set(peerId, peer);

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this._postSignalingMsg({
          type: 'RTC_ICE',
          targetId: peerId,
          candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'failed' || st === 'closed') {
        this._closePeer(peerId);
      }
    };

    if (isOfferer) {
      const dcRel = pc.createDataChannel('mc-rel', { ordered: true });
      const dcFast = pc.createDataChannel('mc-fast', { ordered: false, maxRetransmits: 0 });
      this._wireDataChannel(peer, dcRel, 'reliable');
      this._wireDataChannel(peer, dcFast, 'fast');
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        this._postSignalingMsg({
          type: 'RTC_OFFER',
          targetId: peerId,
          sdp: pc.localDescription,
        });
      } catch {
        this._closePeer(peerId);
        return null;
      }
    } else {
      pc.ondatachannel = (event) => {
        const ch = event.channel;
        this._wireDataChannel(peer, ch, ch.label === 'mc-fast' ? 'fast' : 'reliable');
      };
    }

    return peer;
  }

  _closePeer(peerId) {
    const peer = this._peers.get(peerId);
    if (!peer) return;
    this._peers.delete(peerId);
    try { peer.dcFast?.close(); } catch {}
    try { peer.dcReliable?.close(); } catch {}
    try { peer.pc?.close(); } catch {}
    this._updateP2pConnectedFlag();
  }

  _closeAllPeers() {
    for (const peerId of [...this._peers.keys()]) {
      this._closePeer(peerId);
    }
  }

  _startRttLoop() {
    if (this._rttTimer) clearInterval(this._rttTimer);
    if (this.transport === 'firebase') return;
    this._rttTimer = setInterval(() => {
      if (!this.active) return;
      if (this.getRemotePlayers().length > 0) {
        this._postRealtimeMsg({ type: 'RTT_PING', ts: Date.now() }, { preferFast: true });
      }
    }, 1500);
  }

  _postSignalingMsg(msg) {
    const envelope = { ...msg, senderId: this.getMyId() };
    if (this._bc) {
      try { this._bc.postMessage(envelope); } catch {}
    }
    if (this._relay && this._relay.connected) {
      this._relay.publish(envelope);
    }
  }

  _postRealtimeMsg(msg, { preferFast = false } = {}) {
    const envelope = { ...msg, senderId: this.getMyId() };
    const isHighFreq = preferFast || msg.type === 'WORLD_STATE' || msg.type === 'PLAYER_STATE' || msg.type === 'RTT_PING' || msg.type === 'RTT_PONG';

    let deliveredToAllViaP2p = false;
    if (this.p2pConnected && this._peers.size > 0) {
      const json = JSON.stringify(envelope);
      const remotes = this.getRemotePlayers();
      let sentCount = 0;
      for (const peer of this._peers.values()) {
        const ch = isHighFreq
          ? (peer.dcFast?.readyState === 'open' ? peer.dcFast : peer.dcReliable)
          : (peer.dcReliable?.readyState === 'open' ? peer.dcReliable : peer.dcFast);
        if (ch && ch.readyState === 'open') {
          try {
            ch.send(json);
            sentCount += 1;
          } catch {}
        }
      }
      deliveredToAllViaP2p = remotes.length > 0 && sentCount >= remotes.length;
    }

    if (!deliveredToAllViaP2p) {
      if (this._bc) {
        try { this._bc.postMessage(envelope); } catch {}
      }
      if (this._relay && this._relay.connected) {
        this._relay.publish(envelope);
      }
    }
  }

  async _handleRtcSignal(msg) {
    if (!this._rtcEnabled || msg.targetId !== this.getMyId()) return;
    if (msg.type === 'RTC_OFFER' && msg.sdp) {
      if (this._peers.has(msg.senderId)) {
        this._closePeer(msg.senderId);
      }
      const peer = await this._ensurePeerConnection(msg.senderId, false);
      if (!peer) return;
      try {
        await peer.pc.setRemoteDescription(msg.sdp);
        for (const cand of peer.pendingIce) {
          await peer.pc.addIceCandidate(cand).catch(() => {});
        }
        peer.pendingIce = [];
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this._postSignalingMsg({
          type: 'RTC_ANSWER',
          targetId: msg.senderId,
          sdp: peer.pc.localDescription,
        });
      } catch {
        this._closePeer(msg.senderId);
      }
    } else if (msg.type === 'RTC_ANSWER' && msg.sdp) {
      const peer = this._peers.get(msg.senderId);
      if (!peer) return;
      try {
        await peer.pc.setRemoteDescription(msg.sdp);
        for (const cand of peer.pendingIce) {
          await peer.pc.addIceCandidate(cand).catch(() => {});
        }
        peer.pendingIce = [];
      } catch {}
    } else if (msg.type === 'RTC_ICE' && msg.candidate) {
      const peer = this._peers.get(msg.senderId);
      if (!peer) return;
      if (peer.pc.remoteDescription) {
        peer.pc.addIceCandidate(msg.candidate).catch(() => {});
      } else {
        peer.pendingIce.push(msg.candidate);
      }
    }
  }

  _handleRealtimeMsg(msg) {
    if (!msg || !this.active) return;
    const myId = this.getMyId();
    if (msg.senderId && msg.senderId === myId) return;

    if (msg.type === 'RTC_OFFER' || msg.type === 'RTC_ANSWER' || msg.type === 'RTC_ICE') {
      this._handleRtcSignal(msg);
      return;
    }

    if (msg.type === 'RTT_PING' && msg.ts) {
      this._postRealtimeMsg({ type: 'RTT_PONG', ts: msg.ts, targetId: msg.senderId }, { preferFast: true });
      return;
    }
    if (msg.type === 'RTT_PONG' && msg.ts && (!msg.targetId || msg.targetId === myId)) {
      this.rttMs = clamp(Math.round(Date.now() - Number(msg.ts)), 1, 9999);
      return;
    }

    if (msg.type === 'PLAYER_STATE') {
      this._ingestRemotePlayer(msg.payload);
      this.onStatusChange();
    } else if (msg.type === 'GUEST_EVENTS' && msg.payload) {
      if (this.isHost() && this.status === 'PLAYING') {
        this._ingestGuestShotsAndClaims(
          msg.payload.userId || msg.senderId,
          msg.payload.playerName || 'Aliado',
          msg.payload.shots,
          msg.payload.claims
        );
      }
    } else if (msg.type === 'WORLD_STATE' || msg.type === 'MATCH_START') {
      this._emitRoomSnapshot(msg.payload);
      this.onStatusChange();
    } else if (msg.type === 'PLAYER_LEFT' && msg.userId) {
      this._closePeer(msg.userId);
      if (msg.userId === this.hostId && this.isGuest()) {
        this.error = 'El anfitrión cerró la sala cooperativa.';
        this.leaveRoom();
        return;
      }
      this.playersById.delete(msg.userId);
      this.onStatusChange();
    } else if (msg.type === 'PING_ROOM' && this.isHost() && msg.roomCode === this.roomCode) {
      this._postSignalingMsg({
        type: 'ROOM_WELCOME',
        roomCode: this.roomCode,
        room: this._lastHostSnapshot,
        players: this.getAllPlayers(),
      });
    } else if (msg.type === 'ROOM_WELCOME' && msg.roomCode === this.roomCode && this._pendingPingResolve) {
      this._pendingPingResolve(msg);
    } else if (msg.type === 'REQUEST_WORLD' && this.isHost() && this._lastHostSnapshot) {
      this._postSignalingMsg({ type: 'WORLD_STATE', payload: this._lastHostSnapshot });
    }
  }

  _attachBroadcastChannel(code) {
    if (typeof BroadcastChannel === 'undefined') return;
    this._bc = new BroadcastChannel(`metalchem_coop_${code}`);
    this._bc.onmessage = (event) => this._handleRealtimeMsg(event.data);
  }

  async _attachRelay(code) {
    const shouldCreate = Boolean(this._relayFactory) || (typeof window !== 'undefined' && typeof WebSocket !== 'undefined');
    if (!shouldCreate) return false;

    const uid = this.getMyId().replace(/[^a-zA-Z0-9_]/g, '').slice(-8);
    const clientId = `mc_${uid}_${Math.random().toString(36).slice(2, 6)}`;
    const opts = {
      roomCode: code,
      clientId,
      onMessage: (msg) => this._handleRealtimeMsg(msg),
      onDisconnect: () => {
        this._relayConnected = false;
        this.onStatusChange();
      },
      onReconnect: () => {
        this._relayConnected = true;
        if (this.isHost() && this._lastHostSnapshot) {
          this._postSignalingMsg({ type: 'WORLD_STATE', payload: this._lastHostSnapshot });
        } else if (this.isGuest()) {
          this._postSignalingMsg({ type: 'REQUEST_WORLD', roomCode: this.roomCode });
        }
        this.onStatusChange();
      },
    };
    this._relay = this._relayFactory ? this._relayFactory(opts) : new MqttWssRelay(opts);
    const ok = await this._relay.connect(2200);
    this._relayConnected = Boolean(ok);
    return this._relayConnected;
  }

  interpolateRemotePlayers(dtMs) {
    const safeDtMs = clamp(dtMs, 1, 60);
    const alpha = 1 - Math.exp(-safeDtMs / 40);
    const leadSec = 0.032;
    const myId = this.getMyId();
    for (const p of this.playersById.values()) {
      if (p.userId === myId) continue;
      const targetX = clamp((p.x || 0) + (p.vx || 0) * leadSec, 0, 3600);
      const targetY = clamp((p.y || 0) + (p.vy || 0) * leadSec, 0, 2400);
      const curX = p.displayX ?? targetX;
      const curY = p.displayY ?? targetY;
      if (Math.hypot(targetX - curX, targetY - curY) > 240) {
        p.displayX = targetX;
        p.displayY = targetY;
      } else {
        p.displayX = curX + (targetX - curX) * alpha;
        p.displayY = curY + (targetY - curY) * alpha;
      }
    }
  }

  async publishLocalPlayer(simState, playerName, force = false) {
    if (!this.active || !this.roomCode) return;
    if (playerName) this._lastPlayerName = String(playerName).trim().slice(0, 40);
    const compact = this.transport !== 'firebase';
    const payload = this._buildPlayerPayload(simState, playerName || this._lastPlayerName, null, compact);

    const stateFlipped =
      payload.awaitingUpgrade !== this._lastSentAwaitingUpgrade ||
      payload.alive !== this._lastSentAlive;

    const now = Date.now();
    const minInterval = this.status === 'LOBBY'
      ? 260
      : this.transport === 'firebase'
        ? 95
        : this.p2pConnected
          ? 33
          : 50;

    if (!force && !stateFlipped && now - this._lastPlayerPushMs < minInterval) return;
    this._lastPlayerPushMs = now;
    this._lastSentAwaitingUpgrade = payload.awaitingUpgrade;
    this._lastSentAlive = payload.alive;

    if (this.transport === 'firebase' && this.cloud._db && this.cloud._fb && this.cloud.currentUser) {
      const { doc, setDoc, serverTimestamp } = this.cloud._fb.fsMod;
      const fbPayload = this._buildPlayerPayload(simState, playerName || this._lastPlayerName, serverTimestamp, false);
      this._ingestRemotePlayer({ ...fbPayload, updatedAt: now });
      try {
        await setDoc(doc(this.cloud._db, 'coop_rooms', this.roomCode, 'players', this.getMyId()), fbPayload);
      } catch {
        // Non-fatal network jitter
      }
      return;
    }

    if (this.transport === 'relay' || this.transport === 'broadcast') {
      this._ingestRemotePlayer(payload);
      this._postRealtimeMsg({ type: 'PLAYER_STATE', payload }, { preferFast: !stateFlipped });
    }
  }

  async publishHostWorld(simState, force = false) {
    if (!this.isHost() || !this.roomCode) return;
    const now = Date.now();
    const importantFlip =
      Boolean(simState.coopUpgradePaused) !== this._lastSentUpgradePaused ||
      (simState.waveNumber || 1) !== this._lastSentWave;

    const minInterval = this.transport === 'firebase'
      ? 110
      : this.p2pConnected
        ? 33
        : 50;

    if (!force && !importantFlip && now - this._lastWorldPushMs < minInterval) return;
    this._lastWorldPushMs = now;
    this._lastSentUpgradePaused = Boolean(simState.coopUpgradePaused);
    this._lastSentWave = simState.waveNumber || 1;
    this.worldTick += 1;

    if (this.transport === 'firebase' && this.cloud._db && this.cloud._fb && this.cloud.currentUser) {
      const { doc, setDoc, serverTimestamp } = this.cloud._fb.fsMod;
      const payload = this._buildRoomPayload(simState, this.hostName, !this._lastRoomCreatedAt, serverTimestamp);
      try {
        await setDoc(doc(this.cloud._db, 'coop_rooms', this.roomCode), payload, { merge: Boolean(this._lastRoomCreatedAt) });
      } catch {
        // Ignore transient write conflict
      }
      return;
    }

    if (this.transport === 'relay' || this.transport === 'broadcast') {
      if (force || importantFlip || this.worldTick % 12 === 0) {
        this._lastHostSnapshot = this._buildRoomPayload(simState, this.hostName, true, null);
      }
      const realtimePayload = this._buildRealtimeWorldPayload(simState, force || importantFlip);
      this._postRealtimeMsg({ type: 'WORLD_STATE', payload: realtimePayload }, { preferFast: !force && !importantFlip });
    }
  }
}
