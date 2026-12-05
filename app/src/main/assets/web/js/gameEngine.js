import {
  BOSS_KINDS,
  CORE_ELEMENT_POOL,
  DALTON_SHIELD_COOLDOWN_MS,
  ENEMY_KINDS,
  EXTENDED_ELEMENT_POOL,
  HERO_STYLE_THEMES,
  JUNGLE_DECOR,
  LAB_DEFINITIONS,
  PLAYABLE_HEROES,
  PLAYER_SPAWN_X,
  PLAYER_SPAWN_Y,
  UPGRADE_RARITIES,
  UPGRADE_STAT_KINDS,
  WEAPON_TYPES,
  WORLD_HEIGHT,
  WORLD_OBSTACLES,
  WORLD_WIDTH,
  bossForWave,
  factionForBossCount,
  maxAtomicNumberForBossTier,
} from './constants.js';
import { ALL_ELEMENTS, ELEMENTS_BY_SYMBOL } from './elements.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hypot(dx, dy) {
  return Math.hypot(dx, dy);
}

export const UPGRADE_ALERT_DURATION_MS = 1600;

export function waveZombieTarget(wave) {
  return Math.min(110, 6 + wave * 3 + Math.floor((wave * wave) / 3));
}

export function resolveObstacleCollision(x, y, radius, obstacles) {
  let rx = x;
  let ry = y;
  for (const obs of obstacles) {
    const halfW = obs.width / 2;
    const halfH = obs.height / 2;
    const closestX = clamp(rx, obs.x - halfW, obs.x + halfW);
    const closestY = clamp(ry, obs.y - halfH, obs.y + halfH);
    const dx = rx - closestX;
    const dy = ry - closestY;
    const dist = hypot(dx, dy);
    if (dist < radius) {
      if (dist > 0.001) {
        const push = radius - dist;
        rx += (dx / dist) * push;
        ry += (dy / dist) * push;
      } else {
        rx += radius;
      }
    }
  }
  return [rx, ry];
}

export function hitsObstacle(x, y, radius, obstacles) {
  for (const obs of obstacles) {
    const halfW = obs.width / 2;
    const halfH = obs.height / 2;
    const closestX = clamp(x, obs.x - halfW, obs.x + halfW);
    const closestY = clamp(y, obs.y - halfH, obs.y + halfH);
    if (hypot(x - closestX, y - closestY) < radius) return true;
  }
  return false;
}

export function serializeUpgradeCard(card) {
  return [card.rarity.id, card.statKind, card.title, card.badgeText, card.description].join('|');
}

export function deserializeUpgradeCard(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw.split('|');
  if (parts.length < 5) return null;
  const [rarityId, statKind, title, badgeText, ...descParts] = parts;
  const rarity = UPGRADE_RARITIES[rarityId];
  if (!rarity || !UPGRADE_STAT_KINDS.includes(statKind)) return null;
  return {
    id: `restored_${Math.abs(hashCode(raw))}`,
    rarity,
    statKind,
    title,
    badgeText,
    description: descParts.join('|'),
  };
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}

export class GameSimulation {
  constructor({
    initialSettings = {},
    onPlaySfx = () => {},
    onTrackModeChange = () => {},
    onSaveProgress = () => {},
    onSyncRanking = () => {},
    onCoopShotsFired = () => {},
    onCoopPickupClaimed = () => {},
    rng = Math.random,
    nowFn = () => Date.now(),
  } = {}) {
    this.onPlaySfx = onPlaySfx;
    this.onTrackModeChange = onTrackModeChange;
    this.onSaveProgress = onSaveProgress;
    this.onSyncRanking = onSyncRanking;
    this.onCoopShotsFired = onCoopShotsFired;
    this.onCoopPickupClaimed = onCoopPickupClaimed;
    this.rng = rng;
    this.nowFn = nowFn;

    this.nextEntityId = 1000;
    this.pressedKeys = new Set();
    this.joystickVec = { x: 0, y: 0 };
    this.isFiringHeld = false;
    this.manualAimAngleRad = null;
    this.lastShotTimeMs = 0;
    this.bannerClearAtMs = 0;
    this.streamSpawnTimerMs = 0;
    this._soloSnapshot = null;

    this.settings = {
      controlMode: initialSettings.controlMode === 'PC' ? 'PC' : 'CELULAR',
      musicEnabled: initialSettings.musicEnabled ?? true,
      musicVolume: clamp(Number(initialSettings.musicVolume ?? 0.65), 0, 1),
      sfxEnabled: initialSettings.sfxEnabled ?? true,
      sfxVolume: clamp(Number(initialSettings.sfxVolume ?? 0.75), 0, 1),
      buttonScale: clamp(Number(initialSettings.buttonScale ?? 1.0), 0.7, 1.5),
      pcCameraZoom: clamp(Number(initialSettings.pcCameraZoom ?? 1.0), 0.60, 1.50),
      mobileCameraZoom: clamp(Number(initialSettings.mobileCameraZoom ?? 1.0), 0.70, 1.40),
      pcHudScale: clamp(Number(initialSettings.pcHudScale ?? 1.0), 0.80, 1.25),
      mobileHudScale: clamp(Number(initialSettings.mobileHudScale ?? 0.90), 0.75, 1.15),
      pcAimMode: initialSettings.pcAimMode === 'AUTO' ? 'AUTO' : 'MOUSE',
      pcManualFire: initialSettings.pcManualFire ?? true,
      mobileManualFire: initialSettings.mobileManualFire ?? true,
      pcShowHints: initialSettings.pcShowHints ?? true,
      heroStyle: HERO_STYLE_THEMES[initialSettings.heroStyle] ? initialSettings.heroStyle : 'CLASSIC',
    };

    this.state = this._createInitialState('BRIEFING');
  }

  _nextId() {
    this.nextEntityId += 1;
    return this.nextEntityId;
  }

  _createPlayerState(overrides = {}) {
    const heroId = overrides.hero && PLAYABLE_HEROES[overrides.hero] ? overrides.hero : 'COMMANDO';
    const isDalton = heroId === 'DALTON';
    const maxShieldHp = overrides.heroShieldMaxHp ?? 120;
    return {
      x: PLAYER_SPAWN_X,
      y: PLAYER_SPAWN_Y,
      vx: 0,
      vy: 0,
      aimAngleRad: 0,
      facingRight: true,
      hp: 100,
      maxHp: 100,
      shield: 0,
      weapon: 'PISTOL',
      invulnMs: 0,
      slowMs: 0,
      muzzleFlashMs: 0,
      walkAnimPhase: 0,
      speedMultiplier: 1.0,
      damageMultiplier: 1.0,
      fireRateMultiplier: 1.0,
      luckBonus: 0.0,
      // Commando-only shot modifiers
      bulletSizeMultiplier: 1.0,
      multiShotCount: 1,
      pierceChance: 0.0,
      // Boss-hero exclusive upgrade stats
      daltonShotCount: 3,
      daltonShieldCooldownReductionMs: 0,
      schroCatCount: 1,
      schroBlastScale: 1.0,
      schroTrackingBoost: 1.0,
      bohrElectronCount: 4,
      bohrSpinBoost: 1.0,
      bohrBoltCount: 2,
      nobelVolleyCount: 1,
      nobelBlastScale: 1.0,
      ferHeartCount: 3,
      ferHeartPower: 1.0,
      // Hero & shield runtime state
      hero: heroId,
      heroShieldActive: isDalton,
      heroShieldHp: isDalton ? maxShieldHp : 0,
      heroShieldMaxHp: maxShieldHp,
      heroShieldRechargeMs: 0,
      heroAbilityTimerMs: 0,
      heroOrbitAngle: 0,
      heroOrbitHitCooldownMs: 0,
      ...overrides,
    };
  }

  _createInitialState(phase = 'BRIEFING') {
    const wave1 = this.buildWaveInitialBatch(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0);
    const total1 = waveZombieTarget(1);
    const normalCount = wave1.filter((e) => e.kind !== 'BOSS').length;
    return {
      phase,
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
      player: this._createPlayerState(),
      labs: LAB_DEFINITIONS.map((l) => ({ ...l, visited: false })),
      obstacles: WORLD_OBSTACLES.map((o) => ({ ...o })),
      jungleDecor: JUNGLE_DECOR.map((d) => ({ ...d })),
      enemies: wave1,
      projectiles: [],
      hazards: [],
      pickups: [],
      explosions: [],
      nearbyLab: null,
      lockedTargetEnemyId: null,
      activeLab: null,
      showFullMap: false,
      showRegistry: false,
      showSettings: false,
      showHeroSelect: false,
      showCoopModal: false,
      coopActive: false,
      coopRole: null,
      coopRoomStatus: 'LOBBY',
      coopRemotePlayers: [],
      coopDownedMs: 0,
      coopUpgradePaused: false,
      coopWaitingNames: [],
      teamUpgradeRound: 0,
      heroStyle: this.settings.heroStyle,
      newlyUnlockedBoss: null,
      unlockedBossHeroes: new Set(),
      waveNumber: 1,
      waveRemainingToSpawn: Math.max(0, total1 - normalCount),
      waveCooldownMs: 0,
      bossesDefeatedCount: 0,
      lastClearedBossWave: 0,
      diedAgainstBoss: false,
      score: 0,
      enemiesDefeated: 0,
      collectedElements: new Set(),
      pendingUpgradeCount: 0,
      pendingUpgradeChoices: [],
      upgradeAlertTimerMs: 0,
      acquiredUpgrades: [],
      nextUpgradeKillsTarget: 12,
      upgradeTier: 0,
      hasSavedProgress: false,
      bannerAnnouncement: phase === 'PLAYING' ? '¡OLEADA 1! SOBREVIVE Y DESBLOQUEA ELEMENTOS' : null,
    };
  }

  getCheckpointWave() {
    return this.state.lastClearedBossWave <= 0 ? 1 : this.state.lastClearedBossWave + 1;
  }

  applySavedProgress(saved) {
    if (!saved) return;
    const validCollected = new Set(
      (saved.collectedElements || []).filter((sym) => ELEMENTS_BY_SYMBOL.has(sym))
    );
    const restoredUpgrades = (saved.acquiredUpgrades || [])
      .map(deserializeUpgradeCard)
      .filter(Boolean);
    const restoredWave = Math.max(1, Number(saved.currentWave || 1));
    const restoredBossCount = Math.max(0, Number(saved.bossesDefeatedCount || 0));
    const restoredLastBossWave = Math.max(0, Number(saved.lastClearedBossWave || 0));

    const restoredHeroes = new Set(
      (saved.unlockedBossHeroes || []).filter((h) => Boolean(BOSS_KINDS[h]))
    );
    if (restoredBossCount >= 1) restoredHeroes.add('DALTON');
    if (restoredBossCount >= 2) restoredHeroes.add('SCHRODINGER');
    if (restoredBossCount >= 3) restoredHeroes.add('BOHR');
    if (restoredBossCount >= 4) restoredHeroes.add('ALFRED_NOBEL');
    if (restoredBossCount >= 5) restoredHeroes.add('PROFE_FER');

    const candidateHero = PLAYABLE_HEROES[saved.activeHero] ? saved.activeHero : 'COMMANDO';
    const heroDef = PLAYABLE_HEROES[candidateHero];
    const activeHero = !heroDef.unlockBoss || restoredHeroes.has(heroDef.unlockBoss) ? candidateHero : 'COMMANDO';

    const bonusMaxHp = clamp(Number(saved.bonusMaxHp || 0), 0, 500);
    const maxHp = 100 + bonusMaxHp;

    const restoredPlayer = this._createPlayerState({
      hp: maxHp,
      maxHp,
      shield: clamp(Number(saved.shield || 0), 0, 120),
      speedMultiplier: clamp(Number(saved.speedMultiplier || 1), 1.0, 1.75),
      damageMultiplier: clamp(Number(saved.damageMultiplier || 1), 0.7, 2.5),
      fireRateMultiplier: clamp(Number(saved.fireRateMultiplier || 1), 0.45, 1.85),
      luckBonus: clamp(Number(saved.luckBonus || 0), 0.0, 0.35),
      bulletSizeMultiplier: clamp(Number(saved.bulletSizeMultiplier || 1), 1.0, 2.4),
      multiShotCount: clamp(Number(saved.multiShotCount || 1), 1, 5),
      pierceChance: clamp(Number(saved.pierceChance || 0), 0, 0.85),
      daltonShotCount: clamp(Number(saved.daltonShotCount || 3), 3, 5),
      daltonShieldCooldownReductionMs: clamp(Number(saved.daltonShieldCooldownReductionMs || 0), 0, 20000),
      schroCatCount: clamp(Number(saved.schroCatCount || 1), 1, 3),
      schroBlastScale: clamp(Number(saved.schroBlastScale || 1), 1, 2.1),
      schroTrackingBoost: clamp(Number(saved.schroTrackingBoost || 1), 1, 1.85),
      bohrElectronCount: clamp(Number(saved.bohrElectronCount || 4), 4, 7),
      bohrSpinBoost: clamp(Number(saved.bohrSpinBoost || 1), 1, 1.85),
      bohrBoltCount: clamp(Number(saved.bohrBoltCount || 2), 2, 4),
      nobelVolleyCount: clamp(Number(saved.nobelVolleyCount || 1), 1, 3),
      nobelBlastScale: clamp(Number(saved.nobelBlastScale || 1), 1, 1.9),
      ferHeartCount: clamp(Number(saved.ferHeartCount || 3), 3, 5),
      ferHeartPower: clamp(Number(saved.ferHeartPower || 1), 1, 1.8),
      hero: activeHero,
      heroShieldActive: activeHero === 'DALTON',
      heroShieldHp: activeHero === 'DALTON' ? 120 : 0,
      heroShieldMaxHp: 120,
      heroShieldRechargeMs: 0,
    });

    const batch = this.buildWaveInitialBatch(restoredWave, restoredPlayer.x, restoredPlayer.y, restoredBossCount);
    const total = waveZombieTarget(restoredWave);
    const normalCount = batch.filter((e) => e.kind !== 'BOSS').length;

    if (this.state.phase === 'BRIEFING') {
      this.state.player = restoredPlayer;
      this.state.enemies = batch;
      this.state.waveNumber = restoredWave;
      this.state.waveRemainingToSpawn = Math.max(0, total - normalCount);
      this.state.bossesDefeatedCount = restoredBossCount;
      this.state.lastClearedBossWave = restoredLastBossWave;
      this.state.unlockedBossHeroes = restoredHeroes;
      this.state.score = Math.max(0, Number(saved.score || 0));
      this.state.enemiesDefeated = Math.max(0, Number(saved.enemiesDefeated || 0));
      this.state.collectedElements = validCollected;
      this.state.upgradeTier = Math.max(0, Number(saved.upgradeTier || 0));
      this.state.pendingUpgradeCount = Math.max(0, Number(saved.pendingUpgradeCount || 0));
      this.state.nextUpgradeKillsTarget = Math.max(12, Number(saved.nextUpgradeKillsTarget || 12));
      this.state.acquiredUpgrades = restoredUpgrades;
      this.state.hasSavedProgress =
        validCollected.size > 0 ||
        restoredWave > 1 ||
        this.state.enemiesDefeated > 0 ||
        restoredBossCount > 0;
    }
  }

  pickDistantSpawnCoords(playerX, playerY, minDist, maxDist) {
    let bestX = playerX;
    let bestY = playerY;
    let bestDist = 0;
    for (let i = 0; i < 8; i++) {
      const angle = this.rng() * 2 * Math.PI;
      const dist = this.rng() * (maxDist - minDist) + minDist;
      const cx = clamp(playerX + Math.cos(angle) * dist, 80, WORLD_WIDTH - 80);
      const cy = clamp(playerY + Math.sin(angle) * dist, 80, WORLD_HEIGHT - 80);
      const d = hypot(cx - playerX, cy - playerY);
      if (d >= 700) return [cx, cy];
      if (d > bestDist) {
        bestDist = d;
        bestX = cx;
        bestY = cy;
      }
    }
    return [bestX, bestY];
  }

  spawnSingleZombieForWave(wave, playerX, playerY, bossesDefeatedCount = this.state?.bossesDefeatedCount || 0) {
    const [sx, sy] = this.pickDistantSpawnCoords(playerX, playerY, 780, 1180);
    const roll = this.rng();
    const kamikazeChance = wave >= 2 ? Math.min(0.16, 0.08 + wave * 0.005) : 0.05;
    let kind = 'ZOMBIE_SOLDIER';
    if (roll < kamikazeChance) kind = 'KAMIKAZE_ZOMBIE';
    else if (wave >= 4 && roll < kamikazeChance + Math.min(0.20, 0.08 + wave * 0.012)) kind = 'ZOMBIE_BRUTE';
    else if (wave >= 3 && roll < kamikazeChance + 0.34) kind = 'HAZMAT_BOMBER';
    else if (wave >= 2 && roll < kamikazeChance + 0.50) kind = 'FROST_ZOMBIE';
    else if (roll < kamikazeChance + 0.68) kind = 'SPITTER_ZOMBIE';
    else if (roll < kamikazeChance + 0.85) kind = 'TOXIC_ZOMBIE';

    const def = ENEMY_KINDS[kind];
    const faction = factionForBossCount(bossesDefeatedCount);
    const factionHpMult = faction === 'ROBOT' ? 1.34 : faction === 'VAMPIRE' ? 1.24 : faction === 'ALIEN' ? 1.12 : 1.0;
    const scaledHp = Math.floor(def.maxHp * factionHpMult * (1 + (wave - 1) * 0.10));
    return {
      id: this._nextId(),
      kind,
      faction,
      bossKind: null,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      hp: scaledHp,
      maxHp: scaledHp,
      facingRight: false,
      shootCooldownMs: 700 + Math.floor(this.rng() * 900),
      patrolOriginX: sx,
      patrolOriginY: sy,
      patrolAngle: this.rng() * 6.28,
      walkPhase: this.rng() * 6.28,
      hitFlashMs: 0,
      forceFieldActive: false,
      forceFieldHp: 0,
      forceFieldMaxHp: 0,
      shieldRechargeMs: 0,
      abilityTimerMs: 0,
      bohrOrbitAngle: 0,
    };
  }

  spawnBoss(bossKindId, playerX, playerY, wave) {
    const [sx, sy] = this.pickDistantSpawnCoords(playerX, playerY, 820, 1100);
    const boss = BOSS_KINDS[bossKindId];
    const cycle = Math.max(0, Math.floor(wave / 10) - 1);
    const scaledHp = Math.floor(boss.maxHp * (1 + cycle * 0.22));
    const daltonShieldMax = bossKindId === 'DALTON' ? 520 + cycle * 180 : 0;
    return {
      id: this._nextId(),
      kind: 'BOSS',
      faction: 'BOSS',
      bossKind: bossKindId,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      hp: scaledHp,
      maxHp: scaledHp,
      facingRight: false,
      shootCooldownMs: 900,
      patrolOriginX: sx,
      patrolOriginY: sy,
      patrolAngle: 0,
      walkPhase: 0,
      hitFlashMs: 0,
      forceFieldActive: bossKindId === 'DALTON',
      forceFieldHp: daltonShieldMax,
      forceFieldMaxHp: daltonShieldMax,
      shieldRechargeMs: 0,
      abilityTimerMs: 0,
      bohrOrbitAngle: 0,
    };
  }

  buildWaveInitialBatch(wave, playerX, playerY, bossesDefeatedCount = 0) {
    const total = waveZombieTarget(wave);
    const initialCount = Math.min(total, 8 + wave);
    const list = [];
    for (let i = 0; i < initialCount; i++) {
      list.push(this.spawnSingleZombieForWave(wave, playerX, playerY, bossesDefeatedCount));
    }
    const bossKindId = bossForWave(wave);
    if (bossKindId) {
      list.push(this.spawnBoss(bossKindId, playerX, playerY, wave));
    }
    return list;
  }

  clearMovementAndFire() {
    this.pressedKeys.clear();
    this.joystickVec = { x: 0, y: 0 };
    this.isFiringHeld = false;
  }

  setJoystickVector(dx, dy) {
    this.joystickVec.x = clamp(dx, -1, 1);
    this.joystickVec.y = clamp(dy, -1, 1);
  }

  setMoveKey(key, pressed) {
    if (pressed) this.pressedKeys.add(key);
    else this.pressedKeys.delete(key);
  }

  setFiring(firing) {
    this.isFiringHeld = Boolean(firing);
  }

  setManualAimAngle(angleRad) {
    this.manualAimAngleRad = typeof angleRad === 'number' && Number.isFinite(angleRad) ? angleRad : null;
  }

  startMission() {
    this.clearMovementAndFire();
    this.bannerClearAtMs = this.nowFn() + 3600;
    if (this.state.hasSavedProgress) {
      const wave = Math.max(1, this.state.waveNumber);
      const batch = this.buildWaveInitialBatch(wave, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, this.state.bossesDefeatedCount);
      const total = waveZombieTarget(wave);
      const normalCount = batch.filter((e) => e.kind !== 'BOSS').length;
      const boss = batch.find((e) => e.kind === 'BOSS')?.bossKind;

      this.state.phase = 'PLAYING';
      this.state.player.x = PLAYER_SPAWN_X;
      this.state.player.y = PLAYER_SPAWN_Y;
      this.state.player.hp = this.state.player.maxHp;
      this.state.player.invulnMs = 0;
      this.state.player.slowMs = 0;
      if (this.state.player.hero === 'DALTON') {
        this.state.player.heroShieldActive = true;
        this.state.player.heroShieldHp = this.state.player.heroShieldMaxHp;
        this.state.player.heroShieldRechargeMs = 0;
      }
      this.state.enemies = batch;
      this.state.projectiles = [];
      this.state.hazards = [];
      this.state.pickups = [];
      this.state.explosions = [];
      this.state.waveRemainingToSpawn = Math.max(0, total - normalCount);
      this.state.waveCooldownMs = 0;
      this.state.diedAgainstBoss = false;
      this.state.pendingUpgradeChoices = [];
      this.state.upgradeAlertTimerMs = this.state.pendingUpgradeCount > 0 ? UPGRADE_ALERT_DURATION_MS : 0;
      if (this.state.upgradeAlertTimerMs > 0) this.onPlaySfx('UPGRADE_ALARM');
      this.state.showFullMap = false;
      this.state.showSettings = false;
      this.state.showHeroSelect = false;
      this.state.bannerAnnouncement = boss
        ? `¡CONTINUANDO OLEADA ${wave} — ${BOSS_KINDS[boss].displayName}!`
        : `¡PROGRESO CARGADO — OLEADA ${wave}!`;
    } else {
      this.state = this._createInitialState('PLAYING');
    }
    this._syncAudioTrack();
  }

  restartMission() {
    this.clearMovementAndFire();
    const targetWave = this.getCheckpointWave();
    const batch = this.buildWaveInitialBatch(targetWave, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, this.state.bossesDefeatedCount);
    const total = waveZombieTarget(targetWave);
    const normalCount = batch.filter((e) => e.kind !== 'BOSS').length;
    this.bannerClearAtMs = this.nowFn() + 3600;

    this.state.phase = 'PLAYING';
    this.state.player.x = PLAYER_SPAWN_X;
    this.state.player.y = PLAYER_SPAWN_Y;
    this.state.player.vx = 0;
    this.state.player.vy = 0;
    this.state.player.hp = this.state.player.maxHp;
    this.state.player.invulnMs = 0;
    this.state.player.slowMs = 0;
    if (this.state.player.hero === 'DALTON') {
      this.state.player.heroShieldActive = true;
      this.state.player.heroShieldHp = this.state.player.heroShieldMaxHp;
      this.state.player.heroShieldRechargeMs = 0;
    }
    this.state.enemies = batch;
    this.state.projectiles = [];
    this.state.hazards = [];
    this.state.pickups = [];
    this.state.explosions = [];
    this.state.waveNumber = targetWave;
    this.state.waveRemainingToSpawn = Math.max(0, total - normalCount);
    this.state.waveCooldownMs = 0;
    this.state.diedAgainstBoss = false;
    this.state.pendingUpgradeChoices = [];
    this.state.upgradeAlertTimerMs = this.state.pendingUpgradeCount > 0 ? UPGRADE_ALERT_DURATION_MS : 0;
    if (this.state.upgradeAlertTimerMs > 0) this.onPlaySfx('UPGRADE_ALARM');
    this.state.showFullMap = false;
    this.state.showSettings = false;
    this.state.showHeroSelect = false;
    this.state.bannerAnnouncement = `¡OLEADA ${targetWave} INICIADA!`;

    this._syncAudioTrack();
    if (!this.state.coopActive) this.onSaveProgress(this.state, true);
  }

  startFreshWaveOne() {
    this.clearMovementAndFire();
    const prevUnlocked = new Set(this.state.unlockedBossHeroes);
    const prevHero = this.state.player.hero;
    this.bannerClearAtMs = this.nowFn() + 3600;
    this.state = this._createInitialState('PLAYING');
    this.state.unlockedBossHeroes = prevUnlocked;
    this.state.player = this._createPlayerState({ hero: prevHero });
    this._syncAudioTrack();
    if (!this.state.coopActive) this.onSaveProgress(this.state, true);
  }

  _saveProgressIfSolo(immediate = false) {
    if (!this.state.coopActive) {
      this.onSaveProgress(this.state, immediate);
    }
  }

  _syncRankingIfSolo(immediate = false) {
    if (!this.state.coopActive) {
      this.onSyncRanking(this.state, immediate);
    }
  }

  captureSoloSnapshot() {
    if (this._soloSnapshot || this.state.coopActive) return;
    const s = this.state;
    this._soloSnapshot = {
      phase: s.phase === 'GAME_OVER' ? 'BRIEFING' : s.phase,
      player: { ...s.player },
      labs: s.labs.map((l) => ({ ...l })),
      enemies: s.enemies.map((e) => ({ ...e })),
      waveNumber: s.waveNumber,
      waveRemainingToSpawn: s.waveRemainingToSpawn,
      waveCooldownMs: s.waveCooldownMs,
      bossesDefeatedCount: s.bossesDefeatedCount,
      lastClearedBossWave: s.lastClearedBossWave,
      score: s.score,
      enemiesDefeated: s.enemiesDefeated,
      collectedElements: new Set(s.collectedElements),
      unlockedBossHeroes: new Set(s.unlockedBossHeroes),
      pendingUpgradeCount: s.pendingUpgradeCount,
      acquiredUpgrades: [...s.acquiredUpgrades],
      nextUpgradeKillsTarget: s.nextUpgradeKillsTarget,
      upgradeTier: s.upgradeTier,
      hasSavedProgress: s.hasSavedProgress,
    };
  }

  restoreSoloSnapshot() {
    const snap = this._soloSnapshot;
    if (!snap) return;
    this._soloSnapshot = null;
    this.clearMovementAndFire();
    const restored = this._createInitialState('BRIEFING');
    restored.player = this._createPlayerState({ ...snap.player, vx: 0, vy: 0, invulnMs: 0, slowMs: 0 });
    restored.labs = snap.labs.map((l) => ({ ...l }));
    restored.enemies = snap.enemies.map((e) => ({ ...e }));
    restored.waveNumber = snap.waveNumber;
    restored.waveRemainingToSpawn = snap.waveRemainingToSpawn;
    restored.waveCooldownMs = snap.waveCooldownMs;
    restored.bossesDefeatedCount = snap.bossesDefeatedCount;
    restored.lastClearedBossWave = snap.lastClearedBossWave;
    restored.score = snap.score;
    restored.enemiesDefeated = snap.enemiesDefeated;
    restored.collectedElements = new Set(snap.collectedElements);
    restored.unlockedBossHeroes = new Set(snap.unlockedBossHeroes);
    restored.pendingUpgradeCount = snap.pendingUpgradeCount;
    restored.acquiredUpgrades = [...snap.acquiredUpgrades];
    restored.nextUpgradeKillsTarget = snap.nextUpgradeKillsTarget;
    restored.upgradeTier = snap.upgradeTier;
    restored.hasSavedProgress = snap.hasSavedProgress;
    this.state = restored;
    this._syncAudioTrack();
  }

  resetUnauthenticatedProgress() {
    this._soloSnapshot = null;
    this.clearMovementAndFire();
    this.state = this._createInitialState('BRIEFING');
    this._syncAudioTrack();
  }

  resetToStartScreen() {
    this._soloSnapshot = null;
    this.clearMovementAndFire();
    const hadSaved = Boolean(this.state.hasSavedProgress);
    const prevUnlocked = new Set(this.state.unlockedBossHeroes);
    const prevHero = this.state.player.hero;
    const wasCoop = Boolean(this.state.coopActive);
    const fresh = this._createInitialState('BRIEFING');
    if (!wasCoop) {
      fresh.hasSavedProgress = hadSaved;
      fresh.unlockedBossHeroes = prevUnlocked;
      fresh.player = this._createPlayerState({ hero: prevHero });
    }
    this.state = fresh;
    this._syncAudioTrack();
  }

  startCoopMatch(role = this.state.coopRole || 'HOST') {
    this.captureSoloSnapshot();
    this.clearMovementAndFire();
    this.bannerClearAtMs = this.nowFn() + 3600;
    const fresh = this._createInitialState('PLAYING');
    if (role === 'GUEST') {
      // Guest starts cleanly at Wave 1 with no local enemies until Host snapshot arrives
      fresh.enemies = [];
      fresh.waveRemainingToSpawn = 0;
    }
    fresh.coopActive = true;
    fresh.coopRole = role;
    fresh.coopRoomStatus = 'PLAYING';
    fresh.coopRemotePlayers = [...(this.state.coopRemotePlayers || [])];
    fresh.coopUpgradePaused = false;
    fresh.coopWaitingNames = [];
    fresh.teamUpgradeRound = 0;
    fresh.activeLab = null;
    fresh.nearbyLab = null;
    fresh.showCoopModal = false;
    fresh.hasSavedProgress = false;
    fresh.bannerAnnouncement = '¡PARTIDA CO-OP INICIADA — OLEADA 1 (DESDE CERO)!';
    this.state = fresh;
    this._syncAudioTrack();
  }

  interactWithNearbyLab() {
    const st = this.state;
    if (st.coopActive || st.phase !== 'PLAYING' || st.activeLab || st.pendingUpgradeChoices.length > 0 || st.coopUpgradePaused) return false;
    const lab = st.nearbyLab;
    if (!lab) return false;
    this.clearMovementAndFire();
    if (!lab.visited) {
      lab.visited = true;
      st.score += 250;
    }
    st.activeLab = lab.type;
    st.showFullMap = false;
    st.showRegistry = false;
    this._syncAudioTrack();
    return true;
  }

  closeActiveLab() {
    this.state.activeLab = null;
    this._syncAudioTrack();
    this._saveProgressIfSolo(false);
  }

  toggleSettings(open) {
    this.clearMovementAndFire();
    this.state.showSettings = Boolean(open);
    if (open) this.state.showFullMap = false;
    this._syncAudioTrack();
  }

  toggleCoopModal(open) {
    this.clearMovementAndFire();
    this.state.showCoopModal = Boolean(open);
    if (open) this.state.showFullMap = false;
    this._syncAudioTrack();
  }

  isAwaitingLocalUpgrade() {
    const st = this.state;
    return (
      st.phase === 'PLAYING' &&
      (st.pendingUpgradeChoices.length > 0 || (st.pendingUpgradeCount > 0 && st.upgradeAlertTimerMs <= 0))
    );
  }

  _syncCoopUpgradePauseState() {
    const st = this.state;
    if (!st.coopActive || st.coopRoomStatus !== 'PLAYING' || st.phase !== 'PLAYING') {
      st.coopUpgradePaused = false;
      st.coopWaitingNames = [];
      return;
    }
    if (st.coopRole === 'HOST') {
      const waiting = [];
      if (this.isAwaitingLocalUpgrade()) {
        waiting.push('Anfitrión');
      }
      for (const rp of st.coopRemotePlayers) {
        if (rp.awaitingUpgrade) {
          waiting.push(String(rp.playerName || 'Aliado'));
        }
      }
      st.coopUpgradePaused = waiting.length > 0;
      st.coopWaitingNames = waiting;
    } else {
      const waiting = new Set();
      if (this.isAwaitingLocalUpgrade()) waiting.add('Tú');
      for (const rp of st.coopRemotePlayers) {
        if (rp.awaitingUpgrade) waiting.add(String(rp.playerName || 'Aliado'));
      }
      const snapNames = Array.isArray(st._coopSnapshotWaitingNames) ? st._coopSnapshotWaitingNames : [];
      for (const n of snapNames) waiting.add(String(n));
      st.coopUpgradePaused =
        Boolean(st._coopSnapshotUpgradePaused) ||
        this.isAwaitingLocalUpgrade() ||
        st.coopRemotePlayers.some((rp) => Boolean(rp.awaitingUpgrade));
      st.coopWaitingNames = st.coopUpgradePaused ? [...waiting] : [];
    }
  }

  setCoopSession({ active, role, status = 'LOBBY' }) {
    if (!active) {
      this.state.coopActive = false;
      this.state.coopRole = null;
      this.state.coopRoomStatus = 'LOBBY';
      this.state.coopDownedMs = 0;
      this.state.coopRemotePlayers = [];
      this.state.coopUpgradePaused = false;
      this.state.coopWaitingNames = [];
      this.state.teamUpgradeRound = 0;
      if (this._soloSnapshot) {
        this.restoreSoloSnapshot();
      } else {
        this._syncAudioTrack();
      }
      return;
    }

    this.captureSoloSnapshot();
    this.clearMovementAndFire();
    this.state.coopActive = true;
    this.state.coopRole = role || 'GUEST';
    this.state.coopRoomStatus = status || 'LOBBY';
    this.state.coopDownedMs = 0;
    this.state.coopUpgradePaused = false;
    this.state.coopWaitingNames = [];
    this.state.teamUpgradeRound = 0;
    this.state.activeLab = null;
    this.state.nearbyLab = null;
    if (this.state.coopRoomStatus === 'LOBBY') {
      // Keep world frozen cleanly in LOBBY with zero combat or damage until Host clicks Start
      this.state.phase = 'BRIEFING';
      this.state.player = this._createPlayerState();
      this.state.enemies = [];
      this.state.projectiles = [];
      this.state.hazards = [];
      this.state.pickups = [];
      this.state.explosions = [];
      this.state.waveNumber = 1;
      this.state.waveRemainingToSpawn = 0;
      this.state.bossesDefeatedCount = 0;
      this.state.lastClearedBossWave = 0;
      this.state.score = 0;
      this.state.enemiesDefeated = 0;
      this.state.collectedElements = new Set();
      this.state.unlockedBossHeroes = new Set();
      this.state.pendingUpgradeCount = 0;
      this.state.pendingUpgradeChoices = [];
      this.state.upgradeAlertTimerMs = 0;
      this.state.acquiredUpgrades = [];
      this.state.nextUpgradeKillsTarget = 12;
      this.state.upgradeTier = 0;
    }
    this._syncAudioTrack();
  }

  setCoopRemotePlayers(players) {
    this.state.coopRemotePlayers = Array.isArray(players) ? players : [];
    this._syncCoopUpgradePauseState();
    this._syncAudioTrack();
  }

  ingestCoopGuestEvents({ shots = [], claimPickupIds = [] } = {}) {
    const st = this.state;
    if (!st.coopActive || st.coopRole !== 'HOST' || st.coopRoomStatus !== 'PLAYING') return;
    for (const s of shots) {
      st.projectiles.push({
        id: this._nextId(),
        x: s.x,
        y: s.y,
        vx: s.vx,
        vy: s.vy,
        fromPlayer: true,
        damage: s.damage,
        color: s.color || '#FFD54F',
        radius: s.radius || 6,
        lifeMs: 1450,
        kind: s.kind || 'STANDARD',
        pierceChance: s.pierceChance || 0,
        piercesLeft: (s.pierceChance || 0) > 0 ? 3 : 0,
        blastScale: s.blastScale || 1,
        trackingBoost: s.trackingBoost || 1,
        hitEnemyIds: [],
        ownerId: s.ownerId || null,
        csid: s.csid || null,
      });
    }
    if (claimPickupIds.length) {
      const claimSet = new Set(claimPickupIds);
      const kept = [];
      for (const p of st.pickups) {
        if (claimSet.has(p.id)) {
          if (p.kind === 'ELEMENT_CAPSULE' && p.elementSymbol && !st.collectedElements.has(p.elementSymbol)) {
            st.collectedElements.add(p.elementSymbol);
            st.score += 100;
            st.bannerAnnouncement = `EQUIPO DESBLOQUEÓ [${p.elementSymbol}] (${st.collectedElements.size}/118)`;
            this.bannerClearAtMs = this.nowFn() + 2600;
          }
        } else {
          kept.push(p);
        }
      }
      st.pickups = kept;
    }
  }

  applyCoopWorldSnapshot(snapshot) {
    const st0 = this.state;
    if (!snapshot || !st0.coopActive || st0.coopRole !== 'GUEST') return;
    const now = this.nowFn();
    const prevRoomStatus = st0.coopRoomStatus;
    const nextStatus = snapshot.status || 'LOBBY';
    st0.coopRoomStatus = nextStatus;

    if (nextStatus === 'LOBBY') {
      // Waiting room: do not start combat, do not deal damage, reset cleanly to Wait state
      st0.phase = 'BRIEFING';
      st0.waveNumber = 1;
      st0.waveRemainingToSpawn = 0;
      st0.enemies = [];
      st0.projectiles = [];
      st0.hazards = [];
      st0.pickups = [];
      st0.explosions = [];
      st0.enemiesDefeated = 0;
      st0.score = 0;
      st0.player.hp = st0.player.maxHp;
      st0.coopDownedMs = 0;
      st0.coopUpgradePaused = false;
      st0.coopWaitingNames = [];
      st0.teamUpgradeRound = 0;
      this._syncAudioTrack();
      return;
    }

    if (nextStatus === 'PLAYING' && (st0.phase !== 'PLAYING' || prevRoomStatus === 'LOBBY') && st0.phase !== 'GAME_OVER') {
      this.startCoopMatch('GUEST');
    }

    const st = this.state;
    st.coopRoomStatus = nextStatus;

    const prevWave = st.waveNumber;
    const prevBosses = st.bossesDefeatedCount;
    st.waveNumber = Math.max(1, snapshot.waveNumber || 1);
    st.waveRemainingToSpawn = Math.max(0, snapshot.waveRemainingToSpawn || 0);
    st.bossesDefeatedCount = Math.max(0, snapshot.bossesDefeatedCount || 0);
    st.lastClearedBossWave = Math.max(0, snapshot.lastClearedBossWave || 0);
    st.enemiesDefeated = Math.max(0, Number(snapshot.enemiesDefeated ?? st.enemiesDefeated));
    st.score = Math.max(0, Number(snapshot.score ?? st.score));

    // Shared team upgrades: use teamUpgradeRound when provided, else fall back to kill targets
    let earnedNow = false;
    const snapRound = Number(snapshot.teamUpgradeRound || 0);
    if (snapRound > (st.teamUpgradeRound || 0) && st.phase === 'PLAYING') {
      const diff = snapRound - (st.teamUpgradeRound || 0);
      st.pendingUpgradeCount += diff;
      st.teamUpgradeRound = snapRound;
      earnedNow = true;
      while (st.enemiesDefeated >= st.nextUpgradeKillsTarget) {
        const projectedTier = st.upgradeTier + st.pendingUpgradeCount;
        st.nextUpgradeKillsTarget += 14 + projectedTier * 10;
      }
    } else {
      while (st.phase === 'PLAYING' && st.player.hp > 0 && st.enemiesDefeated >= st.nextUpgradeKillsTarget) {
        st.pendingUpgradeCount += 1;
        earnedNow = true;
        const projectedTier = st.upgradeTier + st.pendingUpgradeCount;
        st.nextUpgradeKillsTarget += 14 + projectedTier * 10;
      }
    }
    if (earnedNow && st.pendingUpgradeChoices.length === 0 && st.upgradeAlertTimerMs <= 0) {
      st.upgradeAlertTimerMs = UPGRADE_ALERT_DURATION_MS;
      this.onPlaySfx('UPGRADE_ALARM');
    }

    st._coopSnapshotUpgradePaused = Boolean(snapshot.coopUpgradePaused);
    st._coopSnapshotWaitingNames = Array.isArray(snapshot.coopWaitingNames) ? snapshot.coopWaitingNames : [];
    this._syncCoopUpgradePauseState();

    if (Array.isArray(snapshot.collectedElements)) {
      for (const sym of snapshot.collectedElements) {
        if (ELEMENTS_BY_SYMBOL.has(sym)) st.collectedElements.add(sym);
      }
    }
    if (Array.isArray(snapshot.unlockedBossHeroes)) {
      for (const h of snapshot.unlockedBossHeroes) {
        if (BOSS_KINDS[h]) st.unlockedBossHeroes.add(h);
      }
    }
    if (st.bossesDefeatedCount > prevBosses && st.bossesDefeatedCount >= 1) {
      this.onPlaySfx('BOSS_ALERT');
    }

    // Smoothly reconcile Host enemies with local extrapolated state
    const incomingEnemies = Array.isArray(snapshot.enemies) ? snapshot.enemies : [];
    const prevById = new Map((st.enemies || []).map((e) => [e.id, e]));
    st.enemies = incomingEnemies.map((ne) => {
      const pe = prevById.get(ne.id);
      if (pe && Math.hypot(ne.x - pe.x, ne.y - pe.y) < 75) {
        return {
          ...ne,
          x: pe.x + (ne.x - pe.x) * 0.55,
          y: pe.y + (ne.y - pe.y) * 0.55,
        };
      }
      return ne;
    });
    st.pickups = Array.isArray(snapshot.pickups) ? snapshot.pickups : [];
    st.hazards = Array.isArray(snapshot.hazards) ? snapshot.hazards : [];
    st.explosions = Array.isArray(snapshot.explosions) ? snapshot.explosions : [];
    st.bannerAnnouncement = snapshot.bannerAnnouncement || null;

    const hostProjectiles = Array.isArray(snapshot.projectiles) ? snapshot.projectiles : [];
    const hostCsids = new Set(hostProjectiles.map((p) => p.csid).filter(Boolean));
    const recentLocal = (st.projectiles || []).filter(
      (p) => p.localPredicted && (!p.csid || !hostCsids.has(p.csid)) && now - (p.createdAtMs || 0) < 260
    );
    st.projectiles = [...hostProjectiles, ...recentLocal];

    if (st.waveNumber > prevWave && st.coopDownedMs > 0) {
      st.coopDownedMs = 0;
      st.player.hp = Math.round(st.player.maxHp * 0.75);
      st.player.invulnMs = 2400;
      st.player.x = PLAYER_SPAWN_X;
      st.player.y = PLAYER_SPAWN_Y;
    }

    if (nextStatus === 'GAME_OVER' && st.phase !== 'GAME_OVER') {
      st.phase = 'GAME_OVER';
      this.clearMovementAndFire();
    } else if (nextStatus === 'PLAYING' && st.phase === 'GAME_OVER') {
      st.phase = 'PLAYING';
      st.coopDownedMs = 0;
      st.player.hp = st.player.maxHp;
      st.player.x = PLAYER_SPAWN_X;
      st.player.y = PLAYER_SPAWN_Y;
      st.player.invulnMs = 2000;
    }
    this._syncAudioTrack();
  }

  toggleHeroSelect(open) {
    this.clearMovementAndFire();
    this.state.showHeroSelect = Boolean(open);
    if (!open) this.state.newlyUnlockedBoss = null;
    if (open) this.state.showFullMap = false;
    this._syncAudioTrack();
  }

  toggleRegistry(open) {
    this.clearMovementAndFire();
    this.state.showRegistry = Boolean(open);
    this.state.showFullMap = false;
    this._syncAudioTrack();
    if (open) this._syncRankingIfSolo(true);
  }

  toggleFullMap() {
    this.clearMovementAndFire();
    const st = this.state;
    if (!st.activeLab && st.phase === 'PLAYING' && !st.showRegistry && !st.showSettings && !st.showHeroSelect && !st.showCoopModal && st.pendingUpgradeChoices.length === 0) {
      st.showFullMap = !st.showFullMap;
    }
    this._syncAudioTrack();
  }

  openNextUpgradeDraft() {
    const st = this.state;
    if (st.phase !== 'PLAYING' || st.pendingUpgradeCount <= 0) return false;
    st.upgradeAlertTimerMs = 0;
    if (st.pendingUpgradeChoices.length > 0) {
      this._syncCoopUpgradePauseState();
      return true;
    }
    this.clearMovementAndFire();
    st.showFullMap = false;
    st.showRegistry = false;
    st.showSettings = false;
    st.showHeroSelect = false;
    st.pendingUpgradeChoices = this.generateThreeUpgradeCards(st.player.luckBonus, st.player);
    this._syncCoopUpgradePauseState();
    this._syncAudioTrack();
    return true;
  }

  cancelUpgradeDraft() {
    this.state.pendingUpgradeChoices = [];
    this._syncCoopUpgradePauseState();
    this._syncAudioTrack();
  }

  selectPlayableHero(heroId) {
    const hero = PLAYABLE_HEROES[heroId];
    if (!hero) return false;
    if (hero.unlockBoss && !this.state.unlockedBossHeroes.has(hero.unlockBoss)) return false;
    this.clearMovementAndFire();
    this.bannerClearAtMs = this.nowFn() + 2600;
    this.state.player.hero = heroId;
    this.state.player.heroShieldActive = heroId === 'DALTON';
    this.state.player.heroShieldHp = heroId === 'DALTON' ? this.state.player.heroShieldMaxHp : 0;
    this.state.player.heroShieldRechargeMs = 0;
    this.state.player.heroAbilityTimerMs = 0;
    this.state.player.heroOrbitHitCooldownMs = 0;
    this.state.showHeroSelect = false;
    this.state.newlyUnlockedBoss = null;
    this.state.bannerAnnouncement = `¡PERSONAJE ACTIVO: ${hero.displayName}!`;
    this._syncAudioTrack();
    this._saveProgressIfSolo(true);
    return true;
  }

  rewardChallengeSuccess(isFinalTier) {
    this.bannerClearAtMs = this.nowFn() + 3400;
    this.state.score += 400;
    this.state.player.hp = Math.min(this.state.player.maxHp, this.state.player.hp + 25);
    this.state.player.shield = Math.min(120, this.state.player.shield + (isFinalTier ? 30 : 18));
    if (isFinalTier) {
      this.state.pendingUpgradeCount += 1;
      if (this.state.pendingUpgradeChoices.length === 0 && this.state.upgradeAlertTimerMs <= 0) {
        this.state.upgradeAlertTimerMs = UPGRADE_ALERT_DURATION_MS;
        this.onPlaySfx('UPGRADE_ALARM');
      }
      this.state.bannerAnnouncement = '¡RECOMPENSA: +1 MEJORA ENTRANTE Y ESCUDO!';
    } else {
      this.state.bannerAnnouncement = '¡ACIERTO QUÍMICO: +ESCUDO Y SALUD!';
    }
    this._saveProgressIfSolo(false);
  }

  selectUpgradeCard(card) {
    if (!card) return;
    this.onPlaySfx('UPGRADE_PICKED');
    this.bannerClearAtMs = this.nowFn() + 2600;
    const p = this.state.player;
    const r = card.rarity.id;

    switch (card.statKind) {
      case 'SPEED': {
        const d = r === 'COMUN' ? 0.05 : r === 'RARO' ? 0.09 : 0.14;
        p.speedMultiplier = Math.min(1.75, p.speedMultiplier + d);
        break;
      }
      case 'DAMAGE': {
        const d = r === 'COMUN' ? 0.07 : r === 'RARO' ? 0.13 : 0.21;
        p.damageMultiplier = Math.min(2.40, p.damageMultiplier + d);
        break;
      }
      case 'LUCK': {
        const d = r === 'COMUN' ? 0.02 : r === 'RARO' ? 0.05 : 0.08;
        p.luckBonus = Math.min(0.35, p.luckBonus + d);
        break;
      }
      case 'FIRE_RATE': {
        const d = r === 'COMUN' ? 0.05 : r === 'RARO' ? 0.09 : 0.15;
        p.fireRateMultiplier = Math.min(1.85, p.fireRateMultiplier + d);
        break;
      }
      case 'ARMOR': {
        const canHeal = p.hp > 0;
        if (r === 'COMUN') {
          p.maxHp = Math.min(350, p.maxHp + 10);
          if (canHeal) p.hp = Math.min(p.maxHp, p.hp + 15);
        } else if (r === 'RARO') {
          p.maxHp = Math.min(350, p.maxHp + 18);
          if (canHeal) p.hp = Math.min(p.maxHp, p.hp + 25);
          p.shield = Math.min(120, p.shield + 15);
        } else {
          p.maxHp = Math.min(350, p.maxHp + 28);
          if (canHeal) p.hp = Math.min(p.maxHp, p.hp + 40);
          p.shield = Math.min(120, p.shield + 28);
        }
        break;
      }
      // Commando-only weapon style upgrades
      case 'HEAVY_CALIBER': {
        const dmgBoost = r === 'COMUN' ? 0.14 : r === 'RARO' ? 0.23 : 0.34;
        const sizeBoost = r === 'COMUN' ? 0.22 : r === 'RARO' ? 0.34 : 0.48;
        const rofPenalty = r === 'COMUN' ? 0.08 : r === 'RARO' ? 0.11 : 0.14;
        p.damageMultiplier = Math.min(2.50, p.damageMultiplier + dmgBoost);
        p.bulletSizeMultiplier = Math.min(2.40, p.bulletSizeMultiplier + sizeBoost);
        p.fireRateMultiplier = Math.max(0.45, p.fireRateMultiplier - rofPenalty);
        break;
      }
      case 'MULTISHOT': {
        p.multiShotCount = Math.min(5, p.multiShotCount + 1);
        break;
      }
      case 'PIERCE': {
        const pBoost = r === 'COMUN' ? 0.12 : r === 'RARO' ? 0.20 : 0.30;
        p.pierceChance = Math.min(0.85, p.pierceChance + pBoost);
        break;
      }
      // Dalton exclusive upgrades
      case 'DALTON_SPREAD': {
        p.daltonShotCount = Math.min(5, p.daltonShotCount + 1);
        break;
      }
      case 'DALTON_SHIELD_REGEN': {
        const red = r === 'COMUN' ? 3500 : r === 'RARO' ? 6000 : 9000;
        p.daltonShieldCooldownReductionMs = Math.min(20000, p.daltonShieldCooldownReductionMs + red);
        p.heroShieldMaxHp = Math.min(220, p.heroShieldMaxHp + (r === 'COMUN' ? 15 : r === 'RARO' ? 25 : 40));
        if (p.heroShieldActive) p.heroShieldHp = p.heroShieldMaxHp;
        break;
      }
      case 'DALTON_CORE': {
        const d = r === 'COMUN' ? 0.10 : r === 'RARO' ? 0.18 : 0.28;
        p.damageMultiplier = Math.min(2.40, p.damageMultiplier + d);
        break;
      }
      // Schrödinger exclusive upgrades
      case 'SCHRO_SWARM': {
        p.schroCatCount = Math.min(3, p.schroCatCount + 1);
        break;
      }
      case 'SCHRO_BLAST': {
        const b = r === 'COMUN' ? 0.18 : r === 'RARO' ? 0.30 : 0.45;
        p.schroBlastScale = Math.min(2.10, p.schroBlastScale + b);
        break;
      }
      case 'SCHRO_TRACKING': {
        const tr = r === 'COMUN' ? 0.14 : r === 'RARO' ? 0.24 : 0.36;
        p.schroTrackingBoost = Math.min(1.85, p.schroTrackingBoost + tr);
        break;
      }
      // Bohr exclusive upgrades
      case 'BOHR_ELECTRON': {
        p.bohrElectronCount = Math.min(7, p.bohrElectronCount + 1);
        break;
      }
      case 'BOHR_SPIN': {
        const sp = r === 'COMUN' ? 0.15 : r === 'RARO' ? 0.25 : 0.38;
        p.bohrSpinBoost = Math.min(1.85, p.bohrSpinBoost + sp);
        break;
      }
      case 'BOHR_BOLT': {
        p.bohrBoltCount = Math.min(4, p.bohrBoltCount + 1);
        break;
      }
      // Alfred Nobel exclusive upgrades
      case 'NOBEL_RADIUS': {
        const b = r === 'COMUN' ? 0.14 : r === 'RARO' ? 0.24 : 0.36;
        p.nobelBlastScale = Math.min(1.90, p.nobelBlastScale + b);
        break;
      }
      case 'NOBEL_VOLLEY': {
        p.nobelVolleyCount = Math.min(3, p.nobelVolleyCount + 1);
        break;
      }
      // Profe Fer exclusive upgrades
      case 'FER_HEART_WAVE': {
        p.ferHeartCount = Math.min(5, p.ferHeartCount + 1);
        break;
      }
      case 'FER_AURA': {
        const fp = r === 'COMUN' ? 0.12 : r === 'RARO' ? 0.22 : 0.32;
        p.ferHeartPower = Math.min(1.80, p.ferHeartPower + fp);
        break;
      }
    }

    this.state.pendingUpgradeCount = Math.max(0, this.state.pendingUpgradeCount - 1);
    this.state.upgradeTier += 1;
    this.state.pendingUpgradeChoices = [];
    this.state.upgradeAlertTimerMs = 0;
    this.state.acquiredUpgrades.push(card);
    if (!this.state.coopActive) this.state.hasSavedProgress = true;
    this.state.bannerAnnouncement = `MEJORA [${card.rarity.label}]: ${card.title}`;

    if (this.state.pendingUpgradeCount > 0 && this.state.phase === 'PLAYING') {
      this.openNextUpgradeDraft();
    } else {
      this._syncCoopUpgradePauseState();
      this._syncAudioTrack();
    }
    this._saveProgressIfSolo(true);
  }

  _rollRarity(luckBonus) {
    const legProb = Math.min(0.14, UPGRADE_RARITIES.LEGENDARIO.baseWeight + luckBonus * 0.18);
    const rareProb = Math.min(0.34, UPGRADE_RARITIES.RARO.baseWeight + luckBonus * 0.25);
    const r = this.rng();
    if (r < legProb) return UPGRADE_RARITIES.LEGENDARIO;
    if (r < legProb + rareProb) return UPGRADE_RARITIES.RARO;
    return UPGRADE_RARITIES.COMUN;
  }

  _getEligibleStatKinds(player = this.state.player) {
    const pool = ['SPEED', 'LUCK', 'FIRE_RATE', 'ARMOR'];
    if (player.hero === 'COMMANDO') {
      pool.push('HEAVY_CALIBER', 'DAMAGE');
      if (player.multiShotCount < 5) pool.push('MULTISHOT');
      if (player.pierceChance < 0.85) pool.push('PIERCE');
    } else if (player.hero === 'DALTON') {
      pool.push('DALTON_CORE');
      if (player.daltonShotCount < 5) pool.push('DALTON_SPREAD');
      if (player.daltonShieldCooldownReductionMs < 20000) pool.push('DALTON_SHIELD_REGEN');
    } else if (player.hero === 'SCHRODINGER') {
      pool.push('SCHRO_BLAST', 'SCHRO_TRACKING');
      if (player.schroCatCount < 3) pool.push('SCHRO_SWARM');
    } else if (player.hero === 'BOHR') {
      pool.push('BOHR_SPIN');
      if (player.bohrElectronCount < 7) pool.push('BOHR_ELECTRON');
      if (player.bohrBoltCount < 4) pool.push('BOHR_BOLT');
    } else if (player.hero === 'ALFRED_NOBEL') {
      pool.push('NOBEL_RADIUS', 'DAMAGE');
      if (player.nobelVolleyCount < 3) pool.push('NOBEL_VOLLEY');
    } else if (player.hero === 'PROFE_FER') {
      pool.push('FER_AURA', 'DAMAGE');
      if (player.ferHeartCount < 5) pool.push('FER_HEART_WAVE');
    }
    return pool;
  }

  _buildUpgradeCard(idx, statKind, rarity) {
    const r = rarity.id;
    let title = '';
    let description = '';
    let badgeText = '';
    switch (statKind) {
      case 'SPEED':
        if (r === 'COMUN') [title, description, badgeText] = ['Botas Tácticas', '+5% Velocidad de movimiento', '+5% VEL'];
        else if (r === 'RARO') [title, description, badgeText] = ['Propulsor Ligero', '+9% Velocidad de movimiento', '+9% VEL'];
        else [title, description, badgeText] = ['Turbo Adrenalina', '+14% Velocidad de movimiento', '+14% VEL'];
        break;
      case 'DAMAGE':
        if (r === 'COMUN') [title, description, badgeText] = ['Pólvora Reforzada', '+7% Daño de disparo', '+7% DAÑO'];
        else if (r === 'RARO') [title, description, badgeText] = ['Núcleo Corrosivo', '+13% Daño de disparo', '+13% DAÑO'];
        else [title, description, badgeText] = ['Munición Antimateria', '+21% Daño de disparo', '+21% DAÑO'];
        break;
      case 'LUCK':
        if (r === 'COMUN') [title, description, badgeText] = ['Radar de Botín', '+2% Suerte en cápsulas y cartas', '+2% SUERTE'];
        else if (r === 'RARO') [title, description, badgeText] = ['Imán Químico', '+5% Suerte en botín y rarezas', '+5% SUERTE'];
        else [title, description, badgeText] = ['Factor Cuántico', '+8% Suerte de cápsulas y legendarias', '+8% SUERTE'];
        break;
      case 'FIRE_RATE':
        if (r === 'COMUN') [title, description, badgeText] = ['Gatillo Ágil', '+5% Cadencia de disparo', '+5% CAD'];
        else if (r === 'RARO') [title, description, badgeText] = ['Recámara Rápida', '+9% Cadencia de disparo', '+9% CAD'];
        else [title, description, badgeText] = ['Sobrecarga Láser', '+15% Cadencia de disparo', '+15% CAD'];
        break;
      case 'ARMOR':
        if (r === 'COMUN') [title, description, badgeText] = ['Chaleco Kevlar', '+10 Salud Máxima y +15 curación', '+10 HP'];
        else if (r === 'RARO') [title, description, badgeText] = ['Placa Compuesta', '+18 Salud Máx, +25 cura y +15 Escudo', '+18 HP / ESC'];
        else [title, description, badgeText] = ['Exoesqueleto Alfa', '+28 Salud Máx, +40 cura y +28 Escudo', '+28 HP / +28 ESC'];
        break;
      case 'HEAVY_CALIBER':
        if (r === 'COMUN') [title, description, badgeText] = ['Calibre Pesado I', 'Balas +22% más grandes y +14% daño (-8% cadencia)', '+DAÑO / -CAD'];
        else if (r === 'RARO') [title, description, badgeText] = ['Calibre Pesado II', 'Balas +34% más grandes y +23% daño (-11% cadencia)', '+DAÑO / -CAD'];
        else [title, description, badgeText] = ['Munición Colosal', 'Balas +48% más grandes y +34% daño (-14% cadencia)', 'BALA XL'];
        break;
      case 'MULTISHOT':
        [title, description, badgeText] = [
          'Disparo Múltiple',
          'Dispara +1 bala adicional (hasta máx. 5) con ligera dispersión fija',
          '+1 BALA',
        ];
        break;
      case 'PIERCE':
        if (r === 'COMUN') [title, description, badgeText] = ['Punta Perforante I', '+12% prob. de que tus balas atraviesen enemigos', '+12% PERF'];
        else if (r === 'RARO') [title, description, badgeText] = ['Punta Perforante II', '+20% prob. de atravesar hacia el enemigo detrás', '+20% PERF'];
        else [title, description, badgeText] = ['Proyectil Espectral', '+30% prob. de atravesar múltiples enemigos', '+30% PERF'];
        break;
      case 'DALTON_SPREAD':
        [title, description, badgeText] = ['Enlace Multiatómico', '+1 esfera atómica extra por ráfaga (máx. 5)', '+1 ESFERA'];
        break;
      case 'DALTON_SHIELD_REGEN':
        if (r === 'COMUN') [title, description, badgeText] = ['Estabilizador de Campo I', '+15 escudo máx y -3.5s recarga tras romperse', '-3.5s ESCUDO'];
        else if (r === 'RARO') [title, description, badgeText] = ['Estabilizador de Campo II', '+25 escudo máx y -6s recarga tras romperse', '-6s ESCUDO'];
        else [title, description, badgeText] = ['Núcleo de Dalton', '+40 escudo máx y -9s recarga tras romperse', '-9s ESCUDO'];
        break;
      case 'DALTON_CORE':
        if (r === 'COMUN') [title, description, badgeText] = ['Fisión Estable', '+10% daño de esferas atómicas', '+10% ÁTOMO'];
        else if (r === 'RARO') [title, description, badgeText] = ['Isótopo Cargado', '+18% daño de esferas atómicas', '+18% ÁTOMO'];
        else [title, description, badgeText] = ['Fusión Crítica', '+28% daño de esferas atómicas', '+28% ÁTOMO'];
        break;
      case 'SCHRO_SWARM':
        [title, description, badgeText] = ['Paradoja Felina', 'Lanza +1 Gato Cuántico extra por ataque (máx. 3)', '+1 GATO'];
        break;
      case 'SCHRO_BLAST':
        if (r === 'COMUN') [title, description, badgeText] = ['Caja Inestable', '+18% radio y daño en área al detonar gatos', '+18% ÁREA'];
        else if (r === 'RARO') [title, description, badgeText] = ['Superposición Crítica', '+30% radio y daño en área al detonar gatos', '+30% ÁREA'];
        else [title, description, badgeText] = ['Colapso de Onda', '+45% radio y daño explosivo cuántico', '+45% ÁREA'];
        break;
      case 'SCHRO_TRACKING':
        if (r === 'COMUN') [title, description, badgeText] = ['Rastreo Cuántico I', '+14% velocidad y giro teledirigido de gatos', '+14% RASTREO'];
        else if (r === 'RARO') [title, description, badgeText] = ['Rastreo Cuántico II', '+24% velocidad y giro teledirigido de gatos', '+24% RASTREO'];
        else [title, description, badgeText] = ['Instinto Entrelazado', '+36% velocidad y seguimiento cuántico', '+36% RASTREO'];
        break;
      case 'BOHR_ELECTRON':
        [title, description, badgeText] = ['Nivel Energético +1', 'Agrega +1 electrón orbital alrededor de Bohr (máx. 7)', '+1 ELECTRÓN'];
        break;
      case 'BOHR_SPIN':
        if (r === 'COMUN') [title, description, badgeText] = ['Salto Cuántico I', '+15% velocidad de giro orbital y daño', '+15% GIRO'];
        else if (r === 'RARO') [title, description, badgeText] = ['Salto Cuántico II', '+25% velocidad de giro orbital y daño', '+25% GIRO'];
        else [title, description, badgeText] = ['Resonancia Orbital', '+38% velocidad de giro orbital y daño', '+38% GIRO'];
        break;
      case 'BOHR_BOLT':
        [title, description, badgeText] = ['Emisión de Fotones', '+1 rayo orbital extra por disparo (máx. 4)', '+1 RAYO'];
        break;
      case 'NOBEL_RADIUS':
        if (r === 'COMUN') [title, description, badgeText] = ['Carga Estabilizada I', '+14% radio explosivo de dinamita', '+14% ÁREA'];
        else if (r === 'RARO') [title, description, badgeText] = ['Carga Estabilizada II', '+24% radio explosivo de dinamita', '+24% ÁREA'];
        else [title, description, badgeText] = ['Nitroglicerina Pura', '+36% radio y potencia explosiva', '+36% ÁREA'];
        break;
      case 'NOBEL_VOLLEY':
        [title, description, badgeText] = ['Doble Mecha', 'Lanza +1 cartucho de dinamita adicional por tiro (máx. 3)', '+1 DINAMITA'];
        break;
      case 'FER_HEART_WAVE':
        [title, description, badgeText] = ['Pulso Magistral', '+1 corazón energético adicional por ráfaga (máx. 5)', '+1 CORAZÓN'];
        break;
      case 'FER_AURA':
        if (r === 'COMUN') [title, description, badgeText] = ['Lección Magistral', '+12% potencia y tamaño de corazones', '+12% PODER'];
        else if (r === 'RARO') [title, description, badgeText] = ['Cátedra Química', '+22% potencia y tamaño de corazones', '+22% PODER'];
        else [title, description, badgeText] = ['Autoridad Absoluta', '+32% potencia de corazones de Profe Fer', '+32% PODER'];
        break;
    }
    return {
      id: `card_${statKind}_${r}_${idx}`,
      rarity,
      statKind,
      title,
      description,
      badgeText,
    };
  }

  generateThreeUpgradeCards(luckBonus, player = this.state.player) {
    const pool = this._getEligibleStatKinds(player);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3).map((statKind, idx) => this._buildUpgradeCard(idx, statKind, this._rollRarity(luckBonus)));
  }

  _applyDamageToPlayer(player, dmg) {
    if (player.hero === 'DALTON' && player.heroShieldActive && player.heroShieldHp > 0) {
      const remaining = player.heroShieldHp - dmg;
      if (remaining <= 0) {
        player.heroShieldHp = 0;
        player.heroShieldActive = false;
        player.heroShieldRechargeMs = Math.max(15000, DALTON_SHIELD_COOLDOWN_MS - player.daltonShieldCooldownReductionMs);
        player.invulnMs = 600;
        return 'DALTON_SHIELD_BROKEN';
      }
      player.heroShieldHp = remaining;
      player.invulnMs = 450;
      return 'DALTON_SHIELD_ABSORBED';
    }

    const absorbed = Math.min(player.shield, dmg);
    const hpDamage = dmg - absorbed;
    player.shield -= absorbed;
    player.hp = Math.max(0, player.hp - hpDamage);
    player.invulnMs = 550;
    return 'HP_OR_SHIELD';
  }

  pickUndiscoveredElement(excluded, maxAllowedAtomicNumber) {
    const allowedSet = new Set(
      ALL_ELEMENTS.filter((e) => e.atomicNumber <= maxAllowedAtomicNumber).map((e) => e.symbol)
    );
    const core = CORE_ELEMENT_POOL.filter((s) => allowedSet.has(s) && !excluded.has(s));
    if (core.length) return core[Math.floor(this.rng() * core.length)];
    const ext = EXTENDED_ELEMENT_POOL.filter((s) => allowedSet.has(s) && !excluded.has(s));
    if (ext.length) return ext[Math.floor(this.rng() * ext.length)];
    const rest = ALL_ELEMENTS
      .filter((e) => e.atomicNumber <= maxAllowedAtomicNumber && !excluded.has(e.symbol))
      .map((e) => e.symbol);
    if (!rest.length) return null;
    return rest[Math.floor(this.rng() * rest.length)];
  }

  _maybeSpawnDrop(enemy, collected, luckBonus, maxAllowedAtomicNumber, pickups) {
    const excluded = new Set(collected);
    for (const p of pickups) {
      if (p.kind === 'ELEMENT_CAPSULE' && p.elementSymbol) excluded.add(p.elementSymbol);
    }

    if (enemy.kind === 'BOSS') {
      const localExcluded = new Set(excluded);
      for (let idx = 0; idx < 3; idx++) {
        const sym = this.pickUndiscoveredElement(localExcluded, maxAllowedAtomicNumber);
        if (sym) {
          localExcluded.add(sym);
          pickups.push({
            id: this._nextId(),
            x: enemy.x + (idx - 1) * 34,
            y: enemy.y,
            kind: 'ELEMENT_CAPSULE',
            elementSymbol: sym,
            ageMs: 0,
          });
        }
      }
      if (this.rng() < 0.70) {
        pickups.push({ id: this._nextId(), x: enemy.x, y: enemy.y - 30, kind: 'MEDKIT', elementSymbol: null, ageMs: 0 });
      }
      return;
    }

    const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
    const elementChance = isBrute
      ? Math.min(0.36, 0.22 + luckBonus * 0.35)
      : Math.min(0.19, 0.08 + luckBonus * 0.35);
    const medkitChance = isBrute
      ? 0.035
      : Math.min(0.04, 0.015 + luckBonus * 0.06);

    const roll = this.rng();
    if (roll < elementChance) {
      const sym = this.pickUndiscoveredElement(excluded, maxAllowedAtomicNumber);
      if (sym) {
        pickups.push({
          id: this._nextId(),
          x: enemy.x,
          y: enemy.y,
          kind: 'ELEMENT_CAPSULE',
          elementSymbol: sym,
          ageMs: 0,
        });
      }
    } else if (roll < elementChance + medkitChance) {
      pickups.push({ id: this._nextId(), x: enemy.x, y: enemy.y, kind: 'MEDKIT', elementSymbol: null, ageMs: 0 });
    }
  }

  _syncAudioTrack() {
    const st = this.state;
    const activeGameplay = st.phase === 'PLAYING' && !this.isPaused();

    if (!activeGameplay) {
      this.onTrackModeChange('SILENT');
    } else if (st.enemies.some((e) => e.kind === 'BOSS')) {
      this.onTrackModeChange('BOSS_THREAT');
    } else {
      this.onTrackModeChange('JUNGLE_COMBAT');
    }
  }

  isLocalInputBlocked() {
    const st = this.state;
    return (
      st.phase !== 'PLAYING' ||
      (st.coopActive && st.coopRoomStatus !== 'PLAYING') ||
      Boolean(st.activeLab) ||
      st.showFullMap ||
      st.showRegistry ||
      st.showSettings ||
      st.showHeroSelect ||
      st.showCoopModal ||
      st.pendingUpgradeChoices.length > 0 ||
      Boolean(st.coopUpgradePaused) ||
      st.coopDownedMs > 0
    );
  }

  isPaused() {
    const st = this.state;
    if (st.coopActive) {
      if (st.phase !== 'PLAYING' || st.coopRoomStatus !== 'PLAYING') return true;
      return (
        this.isAwaitingLocalUpgrade() ||
        Boolean(st.coopUpgradePaused) ||
        st.coopRemotePlayers.some((rp) => Boolean(rp.awaitingUpgrade))
      );
    }
    return (
      st.phase !== 'PLAYING' ||
      Boolean(st.activeLab) ||
      st.showFullMap ||
      st.showRegistry ||
      st.showSettings ||
      st.showHeroSelect ||
      st.showCoopModal ||
      st.pendingUpgradeChoices.length > 0
    );
  }

  step(rawDtMs, nowMs = this.nowFn()) {
    const st = this.state;
    st.heroStyle = this.settings.heroStyle;
    const dtMs = clamp(rawDtMs, 1, 48);
    const dtSec = dtMs / 1000;
    const player = st.player;

    // Pre-opening upgrade alarm countdown runs even if a teammate already paused Co-op to choose
    if (
      st.phase === 'PLAYING' &&
      (!st.coopActive || st.coopRoomStatus === 'PLAYING') &&
      player.hp > 0 &&
      st.pendingUpgradeCount > 0 &&
      st.pendingUpgradeChoices.length === 0 &&
      !st.activeLab &&
      !st.showFullMap &&
      !st.showRegistry &&
      !st.showSettings &&
      !st.showHeroSelect &&
      !st.showCoopModal
    ) {
      if (st.upgradeAlertTimerMs > 0) {
        st.upgradeAlertTimerMs = Math.max(0, st.upgradeAlertTimerMs - dtMs);
        if (st.upgradeAlertTimerMs === 0) {
          this.onPlaySfx('UPGRADE_READY');
          this.openNextUpgradeDraft();
        }
      } else {
        st.upgradeAlertTimerMs = UPGRADE_ALERT_DURATION_MS;
        this.onPlaySfx('UPGRADE_ALARM');
      }
    }

    this._syncCoopUpgradePauseState();
    this._syncAudioTrack();
    if (this.isPaused()) return;

    let banner = st.bannerAnnouncement;

    // Co-op downed respawn countdown
    if (st.coopActive && st.coopDownedMs > 0) {
      st.coopDownedMs = Math.max(0, st.coopDownedMs - dtMs);
      if (st.coopDownedMs === 0) {
        player.hp = Math.max(1, Math.round(player.maxHp * 0.65));
        player.invulnMs = 2400;
        player.x = PLAYER_SPAWN_X;
        player.y = PLAYER_SPAWN_Y;
        banner = '¡REAPARECISTE JUNTO A TU ESCUADRÓN!';
        this.bannerClearAtMs = nowMs + 2500;
      }
    }

    const inputBlocked = this.isLocalInputBlocked();

    // 1. Player Movement
    let dx = inputBlocked ? 0 : this.joystickVec.x;
    let dy = inputBlocked ? 0 : this.joystickVec.y;
    if (!inputBlocked) {
      if (this.pressedKeys.has('A')) dx -= 1;
      if (this.pressedKeys.has('D')) dx += 1;
      if (this.pressedKeys.has('W')) dy -= 1;
      if (this.pressedKeys.has('S')) dy += 1;
    }

    const inputMag = hypot(dx, dy);
    player.slowMs = Math.max(0, player.slowMs - dtMs);
    const slowFactor = player.slowMs > 0 ? 0.65 : 1.0;
    const moveSpeed = 315 * player.speedMultiplier * slowFactor;

    if (inputMag > 0.08) {
      const clampedMag = Math.min(1, inputMag);
      const normX = dx / inputMag;
      const normY = dy / inputMag;
      const nextX = clamp(player.x + normX * moveSpeed * clampedMag * dtSec, 48, st.worldWidth - 48);
      const nextY = clamp(player.y + normY * moveSpeed * clampedMag * dtSec, 48, st.worldHeight - 48);
      const [rx, ry] = resolveObstacleCollision(nextX, nextY, 22, st.obstacles);
      player.x = rx;
      player.y = ry;
      player.vx = normX * moveSpeed * clampedMag;
      player.vy = normY * moveSpeed * clampedMag;
      if (normX > 0.05) player.facingRight = true;
      else if (normX < -0.05) player.facingRight = false;
      player.walkAnimPhase += dtSec * 12 * clampedMag;
    } else {
      player.vx = 0;
      player.vy = 0;
    }

    // Hero passives & Dalton 45s Shield regeneration
    player.heroAbilityTimerMs += dtMs;
    if (player.hero === 'DALTON') {
      if (!player.heroShieldActive && player.heroShieldRechargeMs > 0) {
        player.heroShieldRechargeMs = Math.max(0, player.heroShieldRechargeMs - dtMs);
        if (player.heroShieldRechargeMs === 0) {
          player.heroShieldActive = true;
          player.heroShieldHp = player.heroShieldMaxHp;
          banner = '¡TU ESCUDO ATÓMICO SE HA REGENERADO!';
          this.bannerClearAtMs = nowMs + 2500;
        }
      }
    } else {
      player.heroShieldActive = false;
    }
    if (player.hero === 'BOHR') player.heroOrbitAngle += dtSec * 4.6 * player.bohrSpinBoost;
    player.heroOrbitHitCooldownMs = Math.max(0, player.heroOrbitHitCooldownMs - dtMs);

    // 2. Aiming & Target selection
    let nearestEnemy = null;
    let nearestDist = 640;
    for (const enemy of st.enemies) {
      const d = hypot(enemy.x - player.x, enemy.y - player.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestEnemy = enemy;
      }
    }

    const useMouseAim =
      this.settings.controlMode === 'PC' &&
      this.settings.pcAimMode === 'MOUSE' &&
      this.manualAimAngleRad !== null;

    const aimAngle = useMouseAim
      ? this.manualAimAngleRad
      : nearestEnemy
        ? Math.atan2(nearestEnemy.y - player.y, nearestEnemy.x - player.x)
        : inputMag > 0.1
          ? Math.atan2(dy, dx)
          : player.facingRight ? 0 : Math.PI;

    player.aimAngleRad = aimAngle;
    player.facingRight = Math.cos(aimAngle) >= 0;
    player.invulnMs = Math.max(0, player.invulnMs - dtMs);
    player.muzzleFlashMs = Math.max(0, player.muzzleFlashMs - dtMs);

    const projectiles = st.projectiles;
    const explosions = [];
    for (const exp of st.explosions) {
      const nextAge = exp.ageMs + dtMs;
      if (nextAge < exp.durationMs) {
        explosions.push({ ...exp, ageMs: nextAge });
      }
    }

    // 3. Player Shooting (Manual or Auto-Fire based on settings)
    const manualFireEnabled = this.settings.controlMode === 'PC'
      ? this.settings.pcManualFire
      : this.settings.mobileManualFire;
    const autoFireWanted = !manualFireEnabled && (Boolean(nearestEnemy) || useMouseAim || inputMag > 0.1);
    const shouldFire = !inputBlocked && (this.isFiringHeld || autoFireWanted);

    const weaponDef = WEAPON_TYPES.PISTOL;
    const baseFireMs =
      player.hero === 'COMMANDO' ? weaponDef.fireIntervalMs :
      player.hero === 'DALTON' ? 255 :
      player.hero === 'SCHRODINGER' ? 305 :
      player.hero === 'BOHR' ? 225 :
      player.hero === 'ALFRED_NOBEL' ? 430 : 265;
    const fireInterval = Math.max(60, Math.floor(baseFireMs / player.fireRateMultiplier));

    if (shouldFire && nowMs - this.lastShotTimeMs >= fireInterval) {
      this.lastShotTimeMs = nowMs;
      const spawnedShots = [];
      const pushShot = (shotObj) => {
        if (st.coopActive && st.coopRole === 'GUEST') {
          const csid = `g_${this._nextId()}_${nowMs}`;
          const withCsid = { ...shotObj, csid };
          projectiles.push({ ...withCsid, localPredicted: true, createdAtMs: nowMs });
          spawnedShots.push(withCsid);
        } else {
          projectiles.push(shotObj);
          spawnedShots.push(shotObj);
        }
      };
      if (player.hero === 'COMMANDO') {
        const count = clamp(player.multiShotCount, 1, 5);
        const dmgScale = count === 1 ? 1.0 : count === 2 ? 0.88 : count === 3 ? 0.78 : count === 4 ? 0.72 : 0.68;
        const dmg = Math.max(1, Math.floor(weaponDef.damage * player.damageMultiplier * dmgScale));
        const bRadius = Math.round(6.5 * player.bulletSizeMultiplier);
        const angleStep = 0.095;
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * angleStep;
          const shotAngle = aimAngle + offset;
          pushShot({
            id: this._nextId(),
            x: player.x + Math.cos(shotAngle) * 28,
            y: player.y + Math.sin(shotAngle) * 28,
            vx: Math.cos(shotAngle) * weaponDef.bulletSpeed,
            vy: Math.sin(shotAngle) * weaponDef.bulletSpeed,
            fromPlayer: true,
            damage: dmg,
            color: player.bulletSizeMultiplier > 1.25 ? '#FF9800' : weaponDef.color,
            radius: bRadius,
            lifeMs: 1450,
            kind: 'STANDARD',
            pierceChance: player.pierceChance,
            piercesLeft: 3,
            hitEnemyIds: [],
          });
        }
        this.onPlaySfx(player.bulletSizeMultiplier > 1.25 ? 'SHOOT_PLASMA' : 'SHOOT_PISTOL');
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'DALTON') {
        const count = clamp(player.daltonShotCount, 3, 5);
        const dmgScale = count === 3 ? 1.0 : count === 4 ? 0.86 : 0.76;
        const dmg = Math.max(1, Math.floor(23 * player.damageMultiplier * dmgScale));
        const stepA = 0.14;
        for (let i = 0; i < count; i++) {
          const a = aimAngle + (i - (count - 1) / 2) * stepA;
          pushShot({
            id: this._nextId(),
            x: player.x + Math.cos(a) * 28,
            y: player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 900,
            vy: Math.sin(a) * 900,
            fromPlayer: true,
            damage: dmg,
            color: '#00E5FF',
            radius: 9,
            lifeMs: 1350,
            kind: 'ATOMIC_SPHERE',
          });
        }
        this.onPlaySfx('SHOOT_PLASMA');
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'SCHRODINGER') {
        const count = clamp(player.schroCatCount, 1, 3);
        const dmgScale = count === 1 ? 1.0 : count === 2 ? 0.76 : 0.64;
        const dmg = Math.max(1, Math.floor(40 * player.damageMultiplier * dmgScale));
        const speed = 620 * player.schroTrackingBoost;
        for (let i = 0; i < count; i++) {
          const a = aimAngle + (i - (count - 1) / 2) * 0.22;
          pushShot({
            id: this._nextId(),
            x: player.x + Math.cos(a) * 28,
            y: player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            fromPlayer: true,
            damage: dmg,
            color: '#FF78C4',
            radius: 14,
            lifeMs: 2100,
            kind: 'QUANTUM_CAT',
            blastScale: player.schroBlastScale,
            trackingBoost: player.schroTrackingBoost,
          });
        }
        this.onPlaySfx('SHOOT_PLASMA');
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'BOHR') {
        const count = clamp(player.bohrBoltCount, 2, 4);
        const dmgScale = count === 2 ? 1.0 : count === 3 ? 0.82 : 0.72;
        const dmg = Math.max(1, Math.floor(21 * player.damageMultiplier * dmgScale));
        for (let i = 0; i < count; i++) {
          const a = aimAngle + (i - (count - 1) / 2) * 0.14;
          pushShot({
            id: this._nextId(),
            x: player.x + Math.cos(a) * 28,
            y: player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 940,
            vy: Math.sin(a) * 940,
            fromPlayer: true,
            damage: dmg,
            color: '#FFB300',
            radius: 8,
            lifeMs: 1350,
            kind: 'ORBIT_BOLT',
          });
        }
        this.onPlaySfx('SHOOT_MG');
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'ALFRED_NOBEL') {
        const count = clamp(player.nobelVolleyCount || 1, 1, 3);
        const dmgScale = count === 1 ? 1.0 : count === 2 ? 0.80 : 0.68;
        const dmg = Math.max(1, Math.floor(46 * player.damageMultiplier * dmgScale));
        for (let i = 0; i < count; i++) {
          const a = aimAngle + (i - (count - 1) / 2) * 0.20;
          pushShot({
            id: this._nextId(),
            x: player.x + Math.cos(a) * 28,
            y: player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 690,
            vy: Math.sin(a) * 690,
            fromPlayer: true,
            damage: dmg,
            color: '#FF7043',
            radius: 11,
            lifeMs: 920,
            kind: 'HERO_DYNAMITE',
            blastScale: player.nobelBlastScale || 1.0,
          });
        }
        this.onPlaySfx('DYNAMITE_THROW');
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'PROFE_FER') {
        const count = clamp(player.ferHeartCount, 3, 5);
        const dmgScale = count === 3 ? 1.0 : count === 4 ? 0.84 : 0.74;
        const dmg = Math.max(1, Math.floor(27 * player.damageMultiplier * player.ferHeartPower * dmgScale));
        for (let i = 0; i < count; i++) {
          const a = aimAngle + (i - (count - 1) / 2) * 0.15;
          pushShot({
            id: this._nextId(),
            x: player.x + Math.cos(a) * 28,
            y: player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 860,
            vy: Math.sin(a) * 860,
            fromPlayer: true,
            damage: dmg,
            color: '#FF4F9A',
            radius: Math.round(11 * Math.sqrt(player.ferHeartPower)),
            lifeMs: 1450,
            kind: 'HERO_HEART',
          });
        }
        this.onPlaySfx('SHOOT_PLASMA');
        player.muzzleFlashMs = 75;
      }
      if (st.coopActive && st.coopRole === 'GUEST' && spawnedShots.length) {
        this.onCoopShotsFired(spawnedShots);
      }
    }

    // 3b. Co-op GUEST fast 60fps client loop with velocity extrapolation (Host simulates authoritatively)
    if (st.coopActive && st.coopRole === 'GUEST') {
      st.enemies = (st.enemies || []).map((enemy) => {
        const eDef = ENEMY_KINDS[enemy.kind];
        const eVx = enemy.vx || 0;
        const eVy = enemy.vy || 0;
        let nx = enemy.x;
        let ny = enemy.y;
        if (eDef && (eVx !== 0 || eVy !== 0)) {
          const [rx, ry] = resolveObstacleCollision(
            clamp(enemy.x + eVx * dtSec, 50, st.worldWidth - 50),
            clamp(enemy.y + eVy * dtSec, 50, st.worldHeight - 50),
            eDef.radius,
            st.obstacles
          );
          nx = rx;
          ny = ry;
        }
        const moving = Math.hypot(eVx, eVy) > 5;
        return {
          ...enemy,
          x: nx,
          y: ny,
          walkPhase: enemy.walkPhase + dtSec * (moving ? 8 : 2),
          hitFlashMs: Math.max(0, (enemy.hitFlashMs || 0) - dtMs),
          bohrOrbitAngle: enemy.bossKind === 'BOHR'
            ? (enemy.bohrOrbitAngle || 0) + dtSec * 4.3
            : enemy.bossKind === 'PROFE_FER'
              ? (enemy.bohrOrbitAngle || 0) + dtSec * 2.8
              : (enemy.bohrOrbitAngle || 0),
        };
      });

      const survivingLocal = [];
      for (const proj of projectiles) {
        const nx = proj.x + proj.vx * dtSec;
        const ny = proj.y + proj.vy * dtSec;
        const nextLife = proj.lifeMs - dtMs;
        if (nextLife <= 0 || nx < 0 || nx > st.worldWidth || ny < 0 || ny > st.worldHeight) continue;
        if (!proj.fromPlayer && player.hp > 0 && st.coopDownedMs === 0 && hypot(nx - player.x, ny - player.y) <= 22 + proj.radius && player.invulnMs === 0) {
          if (proj.kind === 'LETHAL_HEART') {
            const hasShield = player.shield > 0 || (player.hero === 'DALTON' && player.heroShieldActive && player.heroShieldHp > 0);
            if (hasShield) {
              player.shield = 0;
              if (player.hero === 'DALTON' && player.heroShieldActive) {
                player.heroShieldActive = false;
                player.heroShieldHp = 0;
                player.heroShieldRechargeMs = Math.max(15000, DALTON_SHIELD_COOLDOWN_MS - player.daltonShieldCooldownReductionMs);
              }
              player.invulnMs = 1100;
            } else {
              player.hp = 0;
            }
          } else {
            this._applyDamageToPlayer(player, proj.damage);
            if (proj.kind === 'FROST_BOLT') player.slowMs = 1600;
          }
          continue;
        }
        survivingLocal.push({ ...proj, x: nx, y: ny, lifeMs: nextLife });
      }
      if (player.hp > 0 && st.coopDownedMs === 0) {
        for (const enemy of st.enemies) {
          const eDef = ENEMY_KINDS[enemy.kind];
          if (eDef && hypot(player.x - enemy.x, player.y - enemy.y) < eDef.radius + 20 && player.invulnMs === 0) {
            const touchDmg = enemy.kind === 'BOSS' ? 22 : enemy.kind === 'KAMIKAZE_ZOMBIE' ? 24 : enemy.kind === 'ZOMBIE_BRUTE' ? 14 : 10;
            this._applyDamageToPlayer(player, touchDmg);
          }
        }
        for (const p of st.pickups) {
          if (hypot(p.x - player.x, p.y - player.y) <= 38) {
            this.onPlaySfx('CAPSULE_PICKUP');
            this.onCoopPickupClaimed(p.id);
            if (p.kind === 'MEDKIT') {
              player.hp = Math.min(player.maxHp, player.hp + 24);
              banner = '+24 SALUD (VENDAJE)';
              this.bannerClearAtMs = nowMs + 2000;
            } else if (p.kind === 'ELEMENT_CAPSULE' && p.elementSymbol && !st.collectedElements.has(p.elementSymbol)) {
              st.collectedElements.add(p.elementSymbol);
              st.score += 100;
              banner = `ELEMENTO DESBLOQUEADO: [${p.elementSymbol}]`;
              this.bannerClearAtMs = nowMs + 2600;
            }
          }
        }
      }
      if (player.hp <= 0 && st.coopDownedMs === 0) {
        const anyRemoteAlive = st.coopRemotePlayers.some((rp) => rp.alive && rp.hp > 0);
        if (anyRemoteAlive) {
          st.coopDownedMs = 12000;
          banner = '💀 CAÍSTE — REAPARECES EN 12s';
          this.bannerClearAtMs = nowMs + 3000;
        }
      }
      let nearbyLab = null;
      if (!st.coopActive) {
        let minLabDist = 145;
        for (const lab of st.labs) {
          const d = hypot(lab.x - player.x, lab.y - player.y);
          if (d <= minLabDist) { minLabDist = d; nearbyLab = lab; }
        }
      }
      // Guest visual hazard fuse ticking + local hazard damage check
      const survivingGuestHazards = [];
      for (const hz of (st.hazards || [])) {
        const nextFuse = (hz.fuseMs || 0) - dtMs;
        if (nextFuse <= 0) {
          this.onPlaySfx('KAMIKAZE_BOOM');
          explosions.push({
            id: this._nextId(),
            x: hz.targetX,
            y: hz.targetY,
            color: hz.color || '#FF7043',
            maxRadius: hz.radius || 132,
            ageMs: 0,
            durationMs: 460,
          });
          if (!hz.fromPlayer && player.hp > 0 && st.coopDownedMs === 0 && player.invulnMs === 0) {
            if (hypot(player.x - hz.targetX, player.y - hz.targetY) <= (hz.radius || 132) + 18) {
              this._applyDamageToPlayer(player, hz.damage || 28);
            }
          }
        } else {
          survivingGuestHazards.push({ ...hz, fuseMs: nextFuse });
        }
      }
      st.projectiles = survivingLocal;
      st.hazards = survivingGuestHazards;
      st.explosions = explosions;
      st.activeLab = st.coopActive ? null : st.activeLab;
      st.nearbyLab = nearbyLab;
      st.lockedTargetEnemyId = nearestEnemy ? nearestEnemy.id : null;
      if (banner && nowMs > this.bannerClearAtMs) banner = null;
      st.bannerAnnouncement = banner;
      return;
    }

    const hazards = (st.hazards || []).map((hz) => ({ ...hz }));

    // 4. Update Enemies & Bosses (Multi-target in Co-op Host mode)
    const aliveTargets = [];
    if (player.hp > 0 && st.coopDownedMs === 0) {
      aliveTargets.push({ x: player.x, y: player.y, isLocal: true });
    }
    if (st.coopActive && st.coopRemotePlayers.length) {
      for (const rp of st.coopRemotePlayers) {
        if (rp.alive && rp.hp > 0) {
          aliveTargets.push({
            x: rp.displayX ?? rp.x,
            y: rp.displayY ?? rp.y,
            isLocal: false,
          });
        }
      }
    }
    const pickNearestTarget = (x, y) => {
      if (!aliveTargets.length) return { x: player.x, y: player.y, isLocal: true };
      let best = aliveTargets[0];
      let bestD = hypot(best.x - x, best.y - y);
      for (let i = 1; i < aliveTargets.length; i++) {
        const d = hypot(aliveTargets[i].x - x, aliveTargets[i].y - y);
        if (d < bestD) { bestD = d; best = aliveTargets[i]; }
      }
      return best;
    };
    const updatedEnemies = [];
    for (const enemy of st.enemies) {
      const enemyDef = ENEMY_KINDS[enemy.kind];
      const tgt = pickNearestTarget(enemy.x, enemy.y);
      const distToTarget = hypot(tgt.x - enemy.x, tgt.y - enemy.y);
      const distToPlayer = hypot(player.x - enemy.x, player.y - enemy.y);
      let ex = enemy.x;
      let ey = enemy.y;
      let cooldown = Math.max(0, enemy.shootCooldownMs - dtMs);
      let walkPhase = enemy.walkPhase + dtSec * 6;
      let forceField = enemy.forceFieldActive;
      let forceFieldHp = enemy.forceFieldHp;
      let shieldRechargeMs = enemy.shieldRechargeMs;
      const prevAbility = enemy.abilityTimerMs;
      const abilityTimer = prevAbility + dtMs;
      let orbitAngle = enemy.bohrOrbitAngle;
      let kamikazeDetonatedOnPlayer = false;

      if (enemy.kind === 'BOSS' && enemy.bossKind) {
        const boss = BOSS_KINDS[enemy.bossKind];
        const safeDist = Math.max(1, distToTarget);
        const dirX = (tgt.x - enemy.x) / safeDist;
        const dirY = (tgt.y - enemy.y) / safeDist;
        if (distToTarget > 170) {
          ex += dirX * boss.speed * dtSec;
          ey += dirY * boss.speed * dtSec;
        }

        if (enemy.bossKind === 'DALTON') {
          if (!forceField && shieldRechargeMs > 0) {
            shieldRechargeMs = Math.max(0, shieldRechargeMs - dtMs);
            if (shieldRechargeMs === 0) {
              forceField = true;
              forceFieldHp = Math.max(520, enemy.forceFieldMaxHp);
              banner = '¡DALTON REACTIVÓ SU ESCUDO ATÓMICO!';
              this.bannerClearAtMs = nowMs + 2800;
            }
          }
          if (Math.floor(abilityTimer / 5200) > Math.floor(prevAbility / 5200) && st.enemies.length < 18) {
            const escortKind = this.rng() < 0.5 ? 'TOXIC_ZOMBIE' : 'HAZMAT_BOMBER';
            const escortDef = ENEMY_KINDS[escortKind];
            const [esx, esy] = this.pickDistantSpawnCoords(tgt.x, tgt.y, 720, 960);
            const escortHp = escortDef.maxHp + st.waveNumber * 5;
            updatedEnemies.push({
              id: this._nextId(),
              kind: escortKind,
              faction: factionForBossCount(st.bossesDefeatedCount),
              bossKind: null,
              x: esx,
              y: esy,
              hp: escortHp,
              maxHp: escortHp,
              facingRight: false,
              shootCooldownMs: 900,
              patrolOriginX: esx,
              patrolOriginY: esy,
              patrolAngle: 0,
              walkPhase: 0,
              hitFlashMs: 0,
              forceFieldActive: false,
              forceFieldHp: 0,
              forceFieldMaxHp: 0,
              shieldRechargeMs: 0,
              abilityTimerMs: 0,
              bohrOrbitAngle: 0,
            });
          }
          if (cooldown === 0) {
            const baseAngle = Math.atan2(tgt.y - ey, tgt.x - ex);
            for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
              const a = baseAngle + off;
              projectiles.push({
                id: this._nextId(),
                x: ex + Math.cos(a) * 48,
                y: ey + Math.sin(a) * 48,
                vx: Math.cos(a) * 430,
                vy: Math.sin(a) * 430,
                fromPlayer: false,
                damage: 17,
                color: '#00E5FF',
                radius: 11,
                lifeMs: 2300,
                kind: 'ATOMIC_SPHERE',
              });
            }
            cooldown = 1250;
          }
        } else if (enemy.bossKind === 'SCHRODINGER') {
          if (cooldown === 0) {
            const baseAngle = Math.atan2(tgt.y - ey, tgt.x - ex);
            for (const off of [-0.26, 0, 0.26]) {
              const a = baseAngle + off;
              projectiles.push({
                id: this._nextId(),
                x: ex + Math.cos(a) * 48,
                y: ey + Math.sin(a) * 48,
                vx: Math.cos(a) * 450,
                vy: Math.sin(a) * 450,
                fromPlayer: false,
                damage: 20,
                color: '#FF78C4',
                radius: 16,
                lifeMs: 2600,
                kind: 'QUANTUM_CAT',
              });
            }
            cooldown = 1150;
          }
        } else if (enemy.bossKind === 'BOHR') {
          orbitAngle += dtSec * 4.3;
          const electronPositions = [
            [ex + Math.cos(orbitAngle) * 78, ey + Math.sin(orbitAngle) * 78],
            [ex + Math.cos(orbitAngle + 2.09) * 78, ey + Math.sin(orbitAngle + 2.09) * 78],
            [ex + Math.cos(orbitAngle + 4.18) * 78, ey + Math.sin(orbitAngle + 4.18) * 78],
            [ex + Math.cos(orbitAngle * 1.55 + 0.8) * 124, ey + Math.sin(orbitAngle * 1.55 + 0.8) * 124],
            [ex + Math.cos(orbitAngle * 1.55 + 2.9) * 124, ey + Math.sin(orbitAngle * 1.55 + 2.9) * 124],
            [ex + Math.cos(orbitAngle * 1.55 + 5.0) * 124, ey + Math.sin(orbitAngle * 1.55 + 5.0) * 124],
          ];
          if (player.invulnMs === 0 && player.hp > 0 && st.coopDownedMs === 0) {
            for (const [epx, epy] of electronPositions) {
              if (hypot(epx - player.x, epy - player.y) < 34) {
                const res = this._applyDamageToPlayer(player, 20);
                if (res === 'DALTON_SHIELD_BROKEN') {
                  banner = '¡TU ESCUDO SE ROMPIÓ — 45s PARA RECARGA!';
                  this.bannerClearAtMs = nowMs + 2800;
                }
                explosions.push({ id: this._nextId(), x: player.x, y: player.y, color: '#FFB300', maxRadius: 38, ageMs: 0, durationMs: 380 });
                break;
              }
            }
          }
          if (cooldown === 0) {
            for (let i = 0; i < 8; i++) {
              const a = orbitAngle + i * (Math.PI / 4);
              projectiles.push({
                id: this._nextId(),
                x: ex + Math.cos(a) * 52,
                y: ey + Math.sin(a) * 52,
                vx: Math.cos(a) * 395,
                vy: Math.sin(a) * 395,
                fromPlayer: false,
                damage: 16,
                color: '#FFB300',
                radius: 9,
                lifeMs: 2100,
                kind: 'ORBIT_BOLT',
              });
            }
            cooldown = 1150;
          }
        } else if (enemy.bossKind === 'ALFRED_NOBEL') {
          if (cooldown === 0) {
            const volley = enemy.hp < enemy.maxHp * 0.55 ? 3 : 2;
            const totalFuseMs = 1450;
            const blastRadius = 132;
            for (let i = 0; i < volley; i++) {
              const spreadAngle = i === 0 ? 0 : (i === 1 ? 1.05 : -1.05);
              const spreadDist = i === 0 ? 0 : 120;
              const baseAngle = Math.atan2(tgt.y - ey, tgt.x - ex);
              const tx = clamp(tgt.x + Math.cos(baseAngle + spreadAngle) * spreadDist, 90, st.worldWidth - 90);
              const ty = clamp(tgt.y + Math.sin(baseAngle + spreadAngle) * spreadDist, 90, st.worldHeight - 90);
              hazards.push({
                id: this._nextId(),
                startX: ex,
                startY: ey - 16,
                targetX: tx,
                targetY: ty,
                radius: blastRadius,
                fuseMs: totalFuseMs,
                totalFuseMs,
                damage: 28,
                color: '#FF7043',
                fromPlayer: false,
              });
            }
            this.onPlaySfx('DYNAMITE_THROW');
            cooldown = enemy.hp < enemy.maxHp * 0.55 ? 1850 : 2150;
          }
        } else if (enemy.bossKind === 'PROFE_FER') {
          orbitAngle += dtSec * 2.8;
          if (cooldown === 0) {
            const baseAngle = Math.atan2(tgt.y - ey, tgt.x - ex);
            for (const off of [-0.32, -0.16, 0, 0.16, 0.32]) {
              const a = baseAngle + off;
              projectiles.push({
                id: this._nextId(),
                x: ex + Math.cos(a) * 50,
                y: ey + Math.sin(a) * 50,
                vx: Math.cos(a) * 390,
                vy: Math.sin(a) * 390,
                fromPlayer: false,
                damage: 99999,
                color: '#FF4F9A',
                radius: 15,
                lifeMs: 2900,
                kind: 'LETHAL_HEART',
              });
            }
            cooldown = 1480;
          }
        }
      } else {
        const speedBoost = 1 + (st.waveNumber - 1) * 0.032;
        const safeDist = Math.max(1, distToTarget);
        const dirX = (tgt.x - enemy.x) / safeDist;
        const dirY = (tgt.y - enemy.y) / safeDist;
        const preferredDist =
          enemy.kind === 'KAMIKAZE_ZOMBIE' ? 18 :
          enemy.kind === 'TOXIC_ZOMBIE' || enemy.kind === 'HAZMAT_BOMBER' ? 34 :
          enemy.kind === 'FROST_ZOMBIE' ? 165 :
          enemy.kind === 'SPITTER_ZOMBIE' ? 275 :
          enemy.kind === 'ZOMBIE_SOLDIER' ? 195 : 230;

        if (distToTarget > preferredDist) {
          ex += dirX * enemyDef.speed * speedBoost * dtSec;
          ey += dirY * enemyDef.speed * speedBoost * dtSec;
          walkPhase += dtSec * (enemy.kind === 'KAMIKAZE_ZOMBIE' ? 9 : 4);
        }

        if (cooldown === 0 && distToTarget < 580 && enemy.kind !== 'TOXIC_ZOMBIE' && enemy.kind !== 'KAMIKAZE_ZOMBIE') {
          const shotAngle = Math.atan2(tgt.y - enemy.y, tgt.x - enemy.x);
          if (enemy.kind === 'SPITTER_ZOMBIE') {
            for (const off of [-0.14, 0.14]) {
              const a = shotAngle + off;
              projectiles.push({
                id: this._nextId(),
                x: enemy.x + Math.cos(a) * 24,
                y: enemy.y + Math.sin(a) * 24,
                vx: Math.cos(a) * 350,
                vy: Math.sin(a) * 350,
                fromPlayer: false,
                damage: 8,
                color: '#CE93D8',
                radius: 6,
                lifeMs: 1750,
                kind: 'STANDARD',
              });
            }
            cooldown = 1550 + Math.floor(this.rng() * 650);
          } else if (enemy.kind === 'FROST_ZOMBIE') {
            projectiles.push({
              id: this._nextId(),
              x: enemy.x + Math.cos(shotAngle) * 24,
              y: enemy.y + Math.sin(shotAngle) * 24,
              vx: Math.cos(shotAngle) * 365,
              vy: Math.sin(shotAngle) * 365,
              fromPlayer: false,
              damage: 8,
              color: '#00E5FF',
              radius: 7,
              lifeMs: 1650,
              kind: 'FROST_BOLT',
            });
            cooldown = 1600 + Math.floor(this.rng() * 700);
          } else if (enemy.kind === 'HAZMAT_BOMBER') {
            projectiles.push({
              id: this._nextId(),
              x: enemy.x + Math.cos(shotAngle) * 26,
              y: enemy.y + Math.sin(shotAngle) * 26,
              vx: Math.cos(shotAngle) * 310,
              vy: Math.sin(shotAngle) * 310,
              fromPlayer: false,
              damage: 14,
              color: '#FF6D00',
              radius: 9,
              lifeMs: 1350,
              kind: 'VOLATILE_FLASK',
            });
            cooldown = 1800 + Math.floor(this.rng() * 700);
          } else {
            const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
            const pSpeed = isBrute ? 390 : 330;
            const spitColor = isBrute ? '#FF5252' : '#76FF03';
            projectiles.push({
              id: this._nextId(),
              x: enemy.x + Math.cos(shotAngle) * (enemyDef.radius + 6),
              y: enemy.y + Math.sin(shotAngle) * (enemyDef.radius + 6),
              vx: Math.cos(shotAngle) * pSpeed,
              vy: Math.sin(shotAngle) * pSpeed,
              fromPlayer: false,
              damage: isBrute ? 13 : 9,
              color: spitColor,
              radius: isBrute ? 8 : 6,
              lifeMs: 1650,
              kind: 'STANDARD',
            });
            cooldown = isBrute ? 1600 + Math.floor(this.rng() * 700) : 1450 + Math.floor(this.rng() * 700);
          }
        }
      }

      const [rx, ry] = resolveObstacleCollision(
        clamp(ex, 50, st.worldWidth - 50),
        clamp(ey, 50, st.worldHeight - 50),
        enemyDef.radius,
        st.obstacles
      );

      if (player.hp > 0 && st.coopDownedMs === 0 && distToPlayer < enemyDef.radius + 20) {
        if (enemy.kind === 'KAMIKAZE_ZOMBIE') {
          kamikazeDetonatedOnPlayer = true;
          this.onPlaySfx('KAMIKAZE_BOOM');
          explosions.push({ id: this._nextId(), x: rx, y: ry, color: '#FF3D57', maxRadius: 110, ageMs: 0, durationMs: 420 });
          if (player.invulnMs === 0) {
            const res = this._applyDamageToPlayer(player, 24);
            if (res === 'DALTON_SHIELD_BROKEN') {
              banner = '¡TU ESCUDO SE ROMPIÓ — 45s PARA RECARGA!';
              this.bannerClearAtMs = nowMs + 2800;
            }
          }
        } else if (player.invulnMs === 0) {
          const touchDmg =
            enemy.kind === 'BOSS' ? 22 :
            enemy.kind === 'ZOMBIE_BRUTE' ? 14 :
            enemy.kind === 'HAZMAT_BOMBER' ? 15 : 10;
          const res = this._applyDamageToPlayer(player, touchDmg);
          if (res === 'DALTON_SHIELD_BROKEN') {
            banner = '¡TU ESCUDO SE ROMPIÓ — 45s PARA RECARGA!';
            this.bannerClearAtMs = nowMs + 2800;
          }
        }
      } else if (enemy.kind === 'KAMIKAZE_ZOMBIE' && !tgt.isLocal && distToTarget < enemyDef.radius + 20) {
        kamikazeDetonatedOnPlayer = true;
        this.onPlaySfx('KAMIKAZE_BOOM');
        explosions.push({ id: this._nextId(), x: rx, y: ry, color: '#FF3D57', maxRadius: 110, ageMs: 0, durationMs: 420 });
      }

      if (!kamikazeDetonatedOnPlayer) {
        updatedEnemies.push({
          ...enemy,
          x: rx,
          y: ry,
          vx: (rx - enemy.x) / dtSec,
          vy: (ry - enemy.y) / dtSec,
          facingRight: tgt.x >= rx,
          shootCooldownMs: cooldown,
          walkPhase,
          hitFlashMs: Math.max(0, enemy.hitFlashMs - dtMs),
          forceFieldActive: forceField,
          forceFieldHp,
          shieldRechargeMs,
          abilityTimerMs: abilityTimer,
          bohrOrbitAngle: orbitAngle,
        });
      }
    }

    // 5. Projectiles, Bohr Electrons & Hit Resolution
    const survivingProjectiles = [];
    const pickups = st.pickups.map((p) => ({ ...p, ageMs: p.ageMs + dtMs }));
    let scoreDelta = 0;
    let killsDelta = 0;
    let nextBossesDefeated = st.bossesDefeatedCount;
    let nextLastClearedBossWave = st.lastClearedBossWave;
    const nextUnlockedHeroes = new Set(st.unlockedBossHeroes);
    let newlyUnlockedBossThisTick = null;

    const handleEnemyHit = (enemyId, hitX, hitY, hitDmg, hitColor) => {
      const enemyIdx = updatedEnemies.findIndex((item) => item.id === enemyId);
      if (enemyIdx === -1) return;
      const e = updatedEnemies[enemyIdx];

      if (e.bossKind === 'DALTON' && e.forceFieldActive) {
        const remainingShield = Math.max(0, e.forceFieldHp - hitDmg);
        if (remainingShield === 0) {
          e.forceFieldActive = false;
          e.forceFieldHp = 0;
          e.shieldRechargeMs = DALTON_SHIELD_COOLDOWN_MS;
          e.hitFlashMs = 130;
          explosions.push({ id: this._nextId(), x: e.x, y: e.y, color: '#00E5FF', maxRadius: 88, ageMs: 0, durationMs: 360 });
          this.onPlaySfx('ENEMY_HIT');
          banner = '¡ESCUDO DE DALTON ROTO — TIENES 45s ANTES DE QUE RECARGUE!';
          this.bannerClearAtMs = nowMs + 3200;
        } else {
          e.forceFieldHp = remainingShield;
          e.hitFlashMs = 55;
          explosions.push({ id: this._nextId(), x: hitX, y: hitY, color: '#00E5FF', maxRadius: 22, ageMs: 0, durationMs: 150 });
        }
        return;
      }

      const newHp = e.hp - hitDmg;
      if (newHp <= 0) {
        const def = ENEMY_KINDS[e.kind];
        scoreDelta += def.scoreValue;
        killsDelta += 1;
        this.onPlaySfx(e.kind === 'KAMIKAZE_ZOMBIE' ? 'KAMIKAZE_BOOM' : 'ENEMY_HIT');
        const expColor = e.bossKind
          ? BOSS_KINDS[e.bossKind].accentColor
          : e.kind === 'KAMIKAZE_ZOMBIE' ? '#FF3D57'
          : e.kind === 'HAZMAT_BOMBER' ? '#FF6D00' : '#76FF03';
        const expRadius = e.kind === 'BOSS' ? 96 : e.kind === 'KAMIKAZE_ZOMBIE' ? 135 : (e.kind === 'ZOMBIE_BRUTE' || e.kind === 'HAZMAT_BOMBER') ? 64 : 42;
        explosions.push({ id: this._nextId(), x: e.x, y: e.y, color: expColor, maxRadius: expRadius, ageMs: 0, durationMs: 380 });

        if (e.kind === 'HAZMAT_BOMBER' && hypot(player.x - e.x, player.y - e.y) < 95 && player.invulnMs === 0) {
          this._applyDamageToPlayer(player, 14);
        }
        if (e.kind === 'BOSS') {
          nextBossesDefeated += 1;
          nextLastClearedBossWave = st.waveNumber;
          if (e.bossKind && !nextUnlockedHeroes.has(e.bossKind)) {
            nextUnlockedHeroes.add(e.bossKind);
            newlyUnlockedBossThisTick = e.bossKind;
          }
          const newCap = maxAtomicNumberForBossTier(nextBossesDefeated);
          const bossTitle = e.bossKind ? BOSS_KINDS[e.bossKind].displayName : 'JEFE';
          banner = e.bossKind === 'PROFE_FER'
            ? `¡VICTORIA TOTAL! DERROTASTE A ${bossTitle} (JEFE FINAL)`
            : `¡${bossTitle} DERROTADO! Personaje desbloqueado • Z=${newCap}`;
          this.bannerClearAtMs = nowMs + 4200;
        }
        const currentCap = maxAtomicNumberForBossTier(nextBossesDefeated);
        this._maybeSpawnDrop(e, st.collectedElements, player.luckBonus, currentCap, pickups);

        const deadX = e.x;
        const deadY = e.y;
        const wasKamikaze = e.kind === 'KAMIKAZE_ZOMBIE';
        updatedEnemies.splice(enemyIdx, 1);

        // Kamikaze chain-reaction damages nearby enemies when defeated before touching player
        if (wasKamikaze) {
          const splashDmg = Math.floor(78 + st.waveNumber * 8);
          const neighborIds = updatedEnemies
            .filter((other) => hypot(other.x - deadX, other.y - deadY) <= 165)
            .map((other) => other.id);
          for (const nId of neighborIds) {
            handleEnemyHit(nId, deadX, deadY, splashDmg, '#FF5722');
          }
        }
      } else {
        e.hp = newHp;
        e.hitFlashMs = 90;
        explosions.push({ id: this._nextId(), x: hitX, y: hitY, color: hitColor, maxRadius: 18, ageMs: 0, durationMs: 160 });
      }
    };

    // Playable Bohr Hero orbital melee electrons (supports 4..7 electrons)
    if (player.hero === 'BOHR' && player.heroOrbitHitCooldownMs === 0 && updatedEnemies.length > 0) {
      const eCount = clamp(player.bohrElectronCount, 4, 7);
      const ePositions = [];
      for (let i = 0; i < eCount; i++) {
        const inner = i < 3;
        const orbitR = inner ? 74 : 108;
        const phase = inner
          ? player.heroOrbitAngle + (i * Math.PI * 2) / Math.min(3, eCount)
          : player.heroOrbitAngle * 1.4 + ((i - 3) * Math.PI * 2) / Math.max(1, eCount - 3);
        ePositions.push([player.x + Math.cos(phase) * orbitR, player.y + Math.sin(phase) * orbitR]);
      }
      const orbitDmg = Math.max(1, Math.floor(20 * player.damageMultiplier * player.bohrSpinBoost));
      let didZap = false;
      const snapshotIds = updatedEnemies.map((item) => item.id);
      for (const eId of snapshotIds) {
        const e = updatedEnemies.find((item) => item.id === eId);
        if (!e) continue;
        const eRad = ENEMY_KINDS[e.kind].radius;
        const hitPos = ePositions.find(([epx, epy]) => hypot(epx - e.x, epy - e.y) <= eRad + 20);
        if (hitPos) {
          handleEnemyHit(e.id, hitPos[0], hitPos[1], orbitDmg, '#FFB300');
          didZap = true;
        }
      }
      if (didZap) player.heroOrbitHitCooldownMs = Math.max(160, Math.round(300 / player.bohrSpinBoost));
    }

    for (const proj of projectiles) {
      let vx = proj.vx;
      let vy = proj.vy;
      if (proj.kind === 'QUANTUM_CAT') {
        if (proj.fromPlayer) {
          let target = null;
          let minD = 580;
          for (const e of updatedEnemies) {
            const d = hypot(e.x - proj.x, e.y - proj.y);
            if (d < minD) {
              minD = d;
              target = e;
            }
          }
          if (target) {
            const desiredAngle = Math.atan2(target.y - proj.y, target.x - proj.x);
            const curSpeed = Math.max(1, hypot(vx, vy));
            const turnWeight = Math.min(0.24, 0.12 * (proj.trackingBoost || 1));
            vx = vx * (1 - turnWeight) + Math.cos(desiredAngle) * curSpeed * turnWeight;
            vy = vy * (1 - turnWeight) + Math.sin(desiredAngle) * curSpeed * turnWeight;
          }
        } else {
          const desiredAngle = Math.atan2(player.y - proj.y, player.x - proj.x);
          const curSpeed = Math.max(1, hypot(vx, vy));
          vx = vx * 0.94 + Math.cos(desiredAngle) * curSpeed * 0.06;
          vy = vy * 0.94 + Math.sin(desiredAngle) * curSpeed * 0.06;
        }
      }

      const nx = proj.x + vx * dtSec;
      const ny = proj.y + vy * dtSec;
      const nextLife = proj.lifeMs - dtMs;
      if (nextLife <= 0 || nx < 0 || nx > st.worldWidth || ny < 0 || ny > st.worldHeight) {
        if (proj.kind === 'HERO_DYNAMITE' && proj.fromPlayer) {
          const blastRadius = Math.round(92 * (proj.blastScale || 1.0));
          this.onPlaySfx('KAMIKAZE_BOOM');
          explosions.push({ id: this._nextId(), x: proj.x, y: proj.y, color: '#FF7043', maxRadius: blastRadius, ageMs: 0, durationMs: 360 });
          const splashIds = updatedEnemies
            .filter((other) => hypot(other.x - proj.x, other.y - proj.y) <= blastRadius + (ENEMY_KINDS[other.kind]?.radius || 22))
            .map((other) => other.id);
          for (const sId of splashIds) {
            handleEnemyHit(sId, proj.x, proj.y, proj.damage, '#FF7043');
          }
        }
        continue;
      }

      if (proj.kind !== 'QUANTUM_CAT' && hitsObstacle(nx, ny, proj.radius, st.obstacles)) {
        if (proj.kind === 'HERO_DYNAMITE' && proj.fromPlayer) {
          const blastRadius = Math.round(92 * (proj.blastScale || 1.0));
          this.onPlaySfx('KAMIKAZE_BOOM');
          explosions.push({ id: this._nextId(), x: nx, y: ny, color: '#FF7043', maxRadius: blastRadius, ageMs: 0, durationMs: 360 });
          const splashIds = updatedEnemies
            .filter((other) => hypot(other.x - nx, other.y - ny) <= blastRadius + (ENEMY_KINDS[other.kind]?.radius || 22))
            .map((other) => other.id);
          for (const sId of splashIds) {
            handleEnemyHit(sId, nx, ny, proj.damage, '#FF7043');
          }
        } else {
          explosions.push({ id: this._nextId(), x: nx, y: ny, color: proj.color, maxRadius: 20, ageMs: 0, durationMs: 200 });
        }
        continue;
      }

      let consumed = false;
      const hitEnemyIds = proj.hitEnemyIds ? [...proj.hitEnemyIds] : [];
      let piercesLeft = proj.piercesLeft ?? 0;

      if (proj.fromPlayer) {
        for (let idx = 0; idx < updatedEnemies.length; idx++) {
          const e = updatedEnemies[idx];
          if (hitEnemyIds.includes(e.id)) continue;
          const eRad = ENEMY_KINDS[e.kind].radius;
          if (hypot(nx - e.x, ny - e.y) <= eRad + proj.radius) {
            const hitTargetId = e.id;
            const targetX = e.x;
            const targetY = e.y;
            handleEnemyHit(hitTargetId, nx, ny, proj.damage, proj.color);
            hitEnemyIds.push(hitTargetId);

            if (proj.kind === 'QUANTUM_CAT') {
              const bScale = proj.blastScale || 1.0;
              const blastRadius = 56 * bScale;
              explosions.push({ id: this._nextId(), x: nx, y: ny, color: '#FF78C4', maxRadius: blastRadius, ageMs: 0, durationMs: 280 });
              if (bScale > 1.01) {
                const splashDmg = Math.max(4, Math.floor(proj.damage * 0.42 * bScale));
                const splashIds = updatedEnemies
                  .filter((other) => other.id !== hitTargetId && hypot(other.x - targetX, other.y - targetY) <= blastRadius + 16)
                  .map((other) => other.id);
                for (const sId of splashIds) {
                  handleEnemyHit(sId, nx, ny, splashDmg, '#FF78C4');
                }
              }
            } else if (proj.kind === 'HERO_DYNAMITE') {
              const blastRadius = Math.round(92 * (proj.blastScale || 1.0));
              this.onPlaySfx('KAMIKAZE_BOOM');
              explosions.push({ id: this._nextId(), x: nx, y: ny, color: '#FF7043', maxRadius: blastRadius, ageMs: 0, durationMs: 360 });
              const splashDmg = Math.max(8, Math.floor(proj.damage * 0.65));
              const splashIds = updatedEnemies
                .filter((other) => other.id !== hitTargetId && hypot(other.x - targetX, other.y - targetY) <= blastRadius + (ENEMY_KINDS[other.kind]?.radius || 22))
                .map((other) => other.id);
              for (const sId of splashIds) {
                handleEnemyHit(sId, nx, ny, splashDmg, '#FF7043');
              }
            }

            if ((proj.pierceChance || 0) > 0 && piercesLeft > 0 && this.rng() < proj.pierceChance) {
              piercesLeft -= 1;
              consumed = false;
            } else {
              consumed = true;
            }
            break;
          }
        }
      } else {
        if (hypot(nx - player.x, ny - player.y) <= 22 + proj.radius && player.invulnMs === 0) {
          if (proj.kind === 'LETHAL_HEART') {
            const hasShield =
              player.shield > 0 ||
              (player.hero === 'DALTON' && player.heroShieldActive && player.heroShieldHp > 0);
            if (hasShield) {
              player.shield = 0;
              if (player.hero === 'DALTON' && player.heroShieldActive) {
                player.heroShieldActive = false;
                player.heroShieldHp = 0;
                player.heroShieldRechargeMs = Math.max(15000, DALTON_SHIELD_COOLDOWN_MS - player.daltonShieldCooldownReductionMs);
              }
              player.invulnMs = 1100;
              banner = '¡TU ESCUDO TE SALVÓ DEL CORAZÓN DE Profe Fer!';
              this.bannerClearAtMs = nowMs + 3200;
            } else {
              player.hp = 0;
            }
          } else {
            const res = this._applyDamageToPlayer(player, proj.damage);
            if (res === 'DALTON_SHIELD_BROKEN') {
              banner = '¡TU ESCUDO SE ROMPIÓ — 45s PARA RECARGA!';
              this.bannerClearAtMs = nowMs + 2800;
            }
            if (proj.kind === 'FROST_BOLT') player.slowMs = 1600;
          }
          explosions.push({
            id: this._nextId(),
            x: nx,
            y: ny,
            color: proj.color,
            maxRadius: proj.kind === 'LETHAL_HEART' || proj.kind === 'QUANTUM_CAT' ? 48 : 24,
            ageMs: 0,
            durationMs: 240,
          });
          consumed = true;
        }
      }

      if (!consumed) {
        survivingProjectiles.push({
          ...proj,
          x: nx,
          y: ny,
          vx,
          vy,
          lifeMs: nextLife,
          hitEnemyIds,
          piercesLeft,
        });
      }
    }

    // 5b. Telegraphed Dynamite Hazards (Alfred Nobel)
    const survivingHazards = [];
    for (const hz of hazards) {
      const nextFuse = (hz.fuseMs || 0) - dtMs;
      if (nextFuse <= 0) {
        this.onPlaySfx('KAMIKAZE_BOOM');
        explosions.push({
          id: this._nextId(),
          x: hz.targetX,
          y: hz.targetY,
          color: hz.color || '#FF7043',
          maxRadius: hz.radius || 132,
          ageMs: 0,
          durationMs: 460,
        });
        if (hz.fromPlayer) {
          const splashIds = updatedEnemies
            .filter((other) => hypot(other.x - hz.targetX, other.y - hz.targetY) <= (hz.radius || 100) + (ENEMY_KINDS[other.kind]?.radius || 22))
            .map((other) => other.id);
          for (const sId of splashIds) {
            handleEnemyHit(sId, hz.targetX, hz.targetY, hz.damage || 40, '#FF7043');
          }
        } else if (player.hp > 0 && st.coopDownedMs === 0 && player.invulnMs === 0) {
          if (hypot(player.x - hz.targetX, player.y - hz.targetY) <= (hz.radius || 132) + 18) {
            const res = this._applyDamageToPlayer(player, hz.damage || 28);
            if (res === 'DALTON_SHIELD_BROKEN') {
              banner = '¡TU ESCUDO SE ROMPIÓ — 45s PARA RECARGA!';
              this.bannerClearAtMs = nowMs + 2800;
            }
          }
        }
      } else {
        survivingHazards.push({ ...hz, fuseMs: nextFuse });
      }
    }

    // 6. Pickups Collection
    const newElements = new Set(st.collectedElements);
    const remainingPickups = [];
    for (const p of pickups) {
      if (hypot(p.x - player.x, p.y - player.y) <= 38) {
        this.onPlaySfx('CAPSULE_PICKUP');
        if (p.kind === 'MEDKIT') {
          player.hp = Math.min(player.maxHp, player.hp + 24);
          banner = '+24 SALUD (VENDAJE)';
          this.bannerClearAtMs = nowMs + 2000;
        } else if (p.kind === 'ELEMENT_CAPSULE') {
          const sym = p.elementSymbol;
          if (sym && !newElements.has(sym)) {
            newElements.add(sym);
            scoreDelta += 100;
            banner = `ELEMENTO DESBLOQUEADO: [${sym}] (${newElements.size}/118)`;
            this.bannerClearAtMs = nowMs + 2600;
          }
        }
      } else {
        remainingPickups.push(p);
      }
    }

    // 7. Horde Wave Streaming & Next Wave
    let wave = st.waveNumber;
    let remainingToSpawn = st.waveRemainingToSpawn;
    let waveCooldown = st.waveCooldownMs;

    if (remainingToSpawn > 0 && updatedEnemies.length < 22) {
      this.streamSpawnTimerMs += dtMs;
      if (this.streamSpawnTimerMs >= 850) {
        this.streamSpawnTimerMs = 0;
        const batch = Math.min(remainingToSpawn, 22 - updatedEnemies.length, 3);
        for (let i = 0; i < batch; i++) {
          updatedEnemies.push(this.spawnSingleZombieForWave(wave, player.x, player.y, nextBossesDefeated));
        }
        remainingToSpawn -= batch;
      }
    } else if (remainingToSpawn === 0 && updatedEnemies.length === 0) {
      if (waveCooldown === 0) {
        waveCooldown = 2600;
        banner = `¡OLEADA ${wave} COMPLETADA!`;
        this.bannerClearAtMs = nowMs + 2500;
      } else {
        waveCooldown = Math.max(0, waveCooldown - dtMs);
        if (waveCooldown === 0) {
          wave += 1;
          const batch = this.buildWaveInitialBatch(wave, player.x, player.y, nextBossesDefeated);
          const totalForWave = waveZombieTarget(wave);
          updatedEnemies.push(...batch);
          const normalSpawned = batch.filter((e) => e.kind !== 'BOSS').length;
          remainingToSpawn = Math.max(0, totalForWave - normalSpawned);
          const boss = batch.find((e) => e.kind === 'BOSS')?.bossKind;
          if (boss) this.onPlaySfx('BOSS_ALERT');
          banner = boss
            ? `¡OLEADA ${wave} — ${BOSS_KINDS[boss].displayName} HA APARECIDO!`
            : `¡OLEADA ${wave} INICIADA (${totalForWave} ENEMIGOS)!`;
          this.bannerClearAtMs = nowMs + 3400;
        }
      }
    }

    // 8. Trigger Pre-Opening Upgrade Alarm & Queued Upgrades
    const totalDefeated = st.enemiesDefeated + killsDelta;
    let queuedUpgrades = st.pendingUpgradeCount;
    let nextKillTarget = st.nextUpgradeKillsTarget;
    let newlyEarnedUpgrade = false;
    while (player.hp > 0 && totalDefeated >= nextKillTarget) {
      queuedUpgrades += 1;
      newlyEarnedUpgrade = true;
      const projectedTier = st.upgradeTier + queuedUpgrades;
      nextKillTarget += 14 + projectedTier * 10;
    }
    if (newlyEarnedUpgrade) {
      st.teamUpgradeRound = (st.teamUpgradeRound || 0) + 1;
    }
    if (newlyEarnedUpgrade && st.pendingUpgradeChoices.length === 0 && st.upgradeAlertTimerMs <= 0) {
      st.upgradeAlertTimerMs = UPGRADE_ALERT_DURATION_MS;
      this.onPlaySfx('UPGRADE_ALARM');
      if (!banner) {
        banner = `🚨 ¡MEJORA ENTRANTE (×${queuedUpgrades})! PREPARANDO CARTAS...`;
        this.bannerClearAtMs = nowMs + UPGRADE_ALERT_DURATION_MS + 200;
      }
    }

    let nearbyLab = null;
    if (!st.coopActive) {
      let minLabDist = 145;
      for (const lab of st.labs) {
        const d = hypot(lab.x - player.x, lab.y - player.y);
        if (d <= minLabDist) {
          minLabDist = d;
          nearbyLab = lab;
        }
      }
    }

    if (banner && nowMs > this.bannerClearAtMs) {
      banner = null;
    }

    let died = player.hp <= 0;
    if (died && st.coopActive) {
      const anyRemoteAlive = st.coopRemotePlayers.some((rp) => rp.alive && rp.hp > 0);
      if (anyRemoteAlive) {
        if (st.coopDownedMs === 0) {
          st.coopDownedMs = 12000;
          banner = '💀 CAÍSTE — REAPARECES EN 12s';
          this.bannerClearAtMs = nowMs + 3000;
        }
        died = false;
      }
    }
    const bossWasAliveOnDeath = died && updatedEnemies.some((e) => e.kind === 'BOSS');
    const unlockedNewElement = newElements.size > st.collectedElements.size;
    const advancedWave = wave !== st.waveNumber;
    if (advancedWave && st.coopActive && st.coopDownedMs > 0) {
      st.coopDownedMs = 0;
      player.hp = Math.max(1, Math.round(player.maxHp * 0.75));
      player.invulnMs = 2400;
      player.x = PLAYER_SPAWN_X;
      player.y = PLAYER_SPAWN_Y;
    }
    const beatBoss = nextBossesDefeated > st.bossesDefeatedCount;
    const openHeroModalNow = !died && newlyUnlockedBossThisTick !== null;
    if (openHeroModalNow) this.clearMovementAndFire();

    st.phase = died ? 'GAME_OVER' : 'PLAYING';
    st.enemies = updatedEnemies;
    st.projectiles = survivingProjectiles;
    st.hazards = survivingHazards;
    st.pickups = remainingPickups;
    st.explosions = explosions;
    if (st.coopActive) st.activeLab = null;
    st.nearbyLab = nearbyLab;
    st.lockedTargetEnemyId = nearestEnemy ? nearestEnemy.id : null;
    st.waveNumber = wave;
    st.waveRemainingToSpawn = remainingToSpawn;
    st.waveCooldownMs = waveCooldown;
    st.bossesDefeatedCount = nextBossesDefeated;
    st.lastClearedBossWave = nextLastClearedBossWave;
    st.unlockedBossHeroes = nextUnlockedHeroes;
    if (openHeroModalNow) st.showHeroSelect = true;
    if (newlyUnlockedBossThisTick) st.newlyUnlockedBoss = newlyUnlockedBossThisTick;
    if (died || openHeroModalNow) st.showFullMap = false;
    st.diedAgainstBoss = died ? bossWasAliveOnDeath : false;
    st.score += scoreDelta;
    st.enemiesDefeated = totalDefeated;
    st.collectedElements = newElements;
    st.pendingUpgradeCount = queuedUpgrades;
    st.nextUpgradeKillsTarget = nextKillTarget;
    st.hasSavedProgress = st.coopActive
      ? st.hasSavedProgress
      : (st.hasSavedProgress || unlockedNewElement || advancedWave || beatBoss || totalDefeated > 0);
    st.bannerAnnouncement = banner;

    this._syncAudioTrack();

    if (died) {
      this.clearMovementAndFire();
      this._saveProgressIfSolo(true);
      this._syncRankingIfSolo(true);
    } else {
      if (unlockedNewElement || advancedWave || beatBoss || newlyEarnedUpgrade) {
        this._saveProgressIfSolo(beatBoss);
      }
      if (killsDelta > 0 || beatBoss || advancedWave) {
        this._syncRankingIfSolo(beatBoss);
      }
    }
  }
}
