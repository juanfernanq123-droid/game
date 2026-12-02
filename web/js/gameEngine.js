import {
  BOSS_KINDS,
  BOSS_ORDER,
  CORE_ELEMENT_POOL,
  ENEMY_KINDS,
  EXTENDED_ELEMENT_POOL,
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
  maxAtomicNumberForBossTier,
} from './constants.js';
import { ALL_ELEMENTS, ELEMENTS_BY_SYMBOL } from './elements.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hypot(dx, dy) {
  return Math.hypot(dx, dy);
}

export function waveZombieTarget(wave) {
  return Math.min(95, 6 + wave * 3 + Math.floor((wave * wave) / 3));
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
    rng = Math.random,
    nowFn = () => Date.now(),
  } = {}) {
    this.onPlaySfx = onPlaySfx;
    this.onTrackModeChange = onTrackModeChange;
    this.onSaveProgress = onSaveProgress;
    this.onSyncRanking = onSyncRanking;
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
      pcAimMode: initialSettings.pcAimMode === 'MOUSE' ? 'MOUSE' : 'AUTO',
      pcShowHints: initialSettings.pcShowHints ?? true,
      mobileShowOrientationTip: initialSettings.mobileShowOrientationTip ?? true,
    };

    this.state = this._createInitialState('BRIEFING');
  }

  _nextId() {
    this.nextEntityId += 1;
    return this.nextEntityId;
  }

  _createPlayerState(overrides = {}) {
    const heroId = overrides.hero && PLAYABLE_HEROES[overrides.hero] ? overrides.hero : 'COMMANDO';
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
      specialAmmo: 0,
      invulnMs: 0,
      slowMs: 0,
      muzzleFlashMs: 0,
      walkAnimPhase: 0,
      speedMultiplier: 1.0,
      damageMultiplier: 1.0,
      fireRateMultiplier: 1.0,
      luckBonus: 0.0,
      hero: heroId,
      heroShieldActive: heroId === 'DALTON',
      heroAbilityTimerMs: 0,
      heroOrbitAngle: 0,
      heroOrbitHitCooldownMs: 0,
      ...overrides,
    };
  }

  _createInitialState(phase = 'BRIEFING') {
    const wave1 = this.buildWaveInitialBatch(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y);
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
      pickups: [],
      explosions: [],
      nearbyLab: null,
      lockedTargetEnemyId: null,
      activeLab: null,
      showFullMap: false,
      showRegistry: false,
      showSettings: false,
      showHeroSelect: false,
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
      pendingUpgradeChoices: [],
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

    const candidateHero = PLAYABLE_HEROES[saved.activeHero] ? saved.activeHero : 'COMMANDO';
    const heroDef = PLAYABLE_HEROES[candidateHero];
    const activeHero = !heroDef.unlockBoss || restoredHeroes.has(heroDef.unlockBoss) ? candidateHero : 'COMMANDO';

    const bonusMaxHp = clamp(Number(saved.bonusMaxHp || 0), 0, 500);
    const maxHp = 100 + bonusMaxHp;

    const restoredPlayer = this._createPlayerState({
      hp: maxHp,
      maxHp,
      shield: clamp(Number(saved.shield || 0), 0, 100),
      speedMultiplier: clamp(Number(saved.speedMultiplier || 1), 1.0, 1.65),
      damageMultiplier: clamp(Number(saved.damageMultiplier || 1), 1.0, 2.2),
      fireRateMultiplier: clamp(Number(saved.fireRateMultiplier || 1), 1.0, 1.75),
      luckBonus: clamp(Number(saved.luckBonus || 0), 0.0, 0.3),
      hero: activeHero,
      heroShieldActive: activeHero === 'DALTON',
    });

    const batch = this.buildWaveInitialBatch(restoredWave, restoredPlayer.x, restoredPlayer.y);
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

  spawnSingleZombieForWave(wave, playerX, playerY) {
    const [sx, sy] = this.pickDistantSpawnCoords(playerX, playerY, 780, 1180);
    const roll = this.rng();
    let kind = 'ZOMBIE_SOLDIER';
    if (wave >= 4 && roll < Math.min(0.22, 0.08 + wave * 0.015)) kind = 'ZOMBIE_BRUTE';
    else if (wave >= 3 && roll < 0.34) kind = 'HAZMAT_BOMBER';
    else if (wave >= 2 && roll < 0.50) kind = 'FROST_ZOMBIE';
    else if (roll < 0.68) kind = 'SPITTER_ZOMBIE';
    else if (roll < 0.85) kind = 'TOXIC_ZOMBIE';

    const def = ENEMY_KINDS[kind];
    const scaledHp = Math.floor(def.maxHp * (1 + (wave - 1) * 0.09));
    return {
      id: this._nextId(),
      kind,
      bossKind: null,
      x: sx,
      y: sy,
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
    const scaledHp = Math.floor(boss.maxHp * (1 + cycle * 0.28));
    const daltonShieldMax = bossKindId === 'DALTON' ? 520 + cycle * 220 : 0;
    return {
      id: this._nextId(),
      kind: 'BOSS',
      bossKind: bossKindId,
      x: sx,
      y: sy,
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

  buildWaveInitialBatch(wave, playerX, playerY) {
    const total = waveZombieTarget(wave);
    const initialCount = Math.min(total, 8 + wave);
    const list = [];
    for (let i = 0; i < initialCount; i++) {
      list.push(this.spawnSingleZombieForWave(wave, playerX, playerY));
    }
    if (wave % 10 === 0) {
      const bossIdx = (Math.floor(wave / 10) - 1) % 3;
      list.push(this.spawnBoss(BOSS_ORDER[bossIdx], playerX, playerY, wave));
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
      const batch = this.buildWaveInitialBatch(wave, PLAYER_SPAWN_X, PLAYER_SPAWN_Y);
      const total = waveZombieTarget(wave);
      const normalCount = batch.filter((e) => e.kind !== 'BOSS').length;
      const boss = batch.find((e) => e.kind === 'BOSS')?.bossKind;

      this.state.phase = 'PLAYING';
      this.state.player.x = PLAYER_SPAWN_X;
      this.state.player.y = PLAYER_SPAWN_Y;
      this.state.player.hp = this.state.player.maxHp;
      this.state.player.invulnMs = 0;
      this.state.player.slowMs = 0;
      this.state.enemies = batch;
      this.state.projectiles = [];
      this.state.pickups = [];
      this.state.explosions = [];
      this.state.waveRemainingToSpawn = Math.max(0, total - normalCount);
      this.state.waveCooldownMs = 0;
      this.state.diedAgainstBoss = false;
      this.state.showFullMap = false;
      this.state.showSettings = false;
      this.state.showHeroSelect = false;
      this.state.bannerAnnouncement = boss
        ? `¡CONTINUANDO OLEADA ${wave} — JEFE ${BOSS_KINDS[boss].displayName}!`
        : `¡PROGRESO CARGADO — OLEADA ${wave}!`;
    } else {
      this.state = this._createInitialState('PLAYING');
    }
    this._syncAudioTrack();
  }

  restartMission() {
    this.clearMovementAndFire();
    const targetWave = this.getCheckpointWave();
    const batch = this.buildWaveInitialBatch(targetWave, PLAYER_SPAWN_X, PLAYER_SPAWN_Y);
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
    this.state.enemies = batch;
    this.state.projectiles = [];
    this.state.pickups = [];
    this.state.explosions = [];
    this.state.waveNumber = targetWave;
    this.state.waveRemainingToSpawn = Math.max(0, total - normalCount);
    this.state.waveCooldownMs = 0;
    this.state.diedAgainstBoss = false;
    this.state.pendingUpgradeChoices = [];
    this.state.showFullMap = false;
    this.state.showSettings = false;
    this.state.showHeroSelect = false;
    this.state.bannerAnnouncement = `¡OLEADA ${targetWave} INICIADA!`;

    this._syncAudioTrack();
    this.onSaveProgress(this.state, true);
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
    this.onSaveProgress(this.state, true);
  }

  interactWithNearbyLab() {
    const st = this.state;
    if (st.phase !== 'PLAYING' || st.activeLab || st.pendingUpgradeChoices.length > 0) return false;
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
    this.onSaveProgress(this.state, false);
  }

  toggleSettings(open) {
    this.clearMovementAndFire();
    this.state.showSettings = Boolean(open);
    if (open) this.state.showFullMap = false;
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
    if (open) this.onSyncRanking(this.state, true);
  }

  toggleFullMap() {
    this.clearMovementAndFire();
    const st = this.state;
    if (!st.activeLab && st.phase === 'PLAYING' && !st.showRegistry && !st.showSettings && !st.showHeroSelect && st.pendingUpgradeChoices.length === 0) {
      st.showFullMap = !st.showFullMap;
    }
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
    this.state.player.heroAbilityTimerMs = 0;
    this.state.player.heroOrbitHitCooldownMs = 0;
    this.state.showHeroSelect = false;
    this.state.newlyUnlockedBoss = null;
    this.state.bannerAnnouncement = `¡PERSONAJE ACTIVO: ${hero.displayName}!`;
    this._syncAudioTrack();
    this.onSaveProgress(this.state, true);
    return true;
  }

  rewardChallengeSuccess(isFinalTier) {
    this.bannerClearAtMs = this.nowFn() + 3400;
    const weaponId = isFinalTier ? 'PLASMA' : 'HEAVY_MG';
    const ammo = isFinalTier ? 60 : 95;
    this.state.score += 400;
    this.state.player.weapon = weaponId;
    this.state.player.specialAmmo = ammo;
    this.state.player.hp = Math.min(this.state.player.maxHp, this.state.player.hp + 25);
    this.state.player.shield = Math.min(100, this.state.player.shield + 20);
    this.state.bannerAnnouncement = `¡RECOMPENSA: ${WEAPON_TYPES[weaponId].label} + ESCUDO QUÍMICO!`;
    this.onSaveProgress(this.state, false);
  }

  selectUpgradeCard(card) {
    if (!card) return;
    this.onPlaySfx('UPGRADE_PICKED');
    this.bannerClearAtMs = this.nowFn() + 2600;
    const p = this.state.player;
    const r = card.rarity.id;

    switch (card.statKind) {
      case 'SPEED': {
        const d = r === 'COMUN' ? 0.05 : r === 'RARO' ? 0.10 : 0.16;
        p.speedMultiplier = Math.min(1.65, p.speedMultiplier + d);
        break;
      }
      case 'DAMAGE': {
        const d = r === 'COMUN' ? 0.08 : r === 'RARO' ? 0.15 : 0.25;
        p.damageMultiplier = Math.min(2.20, p.damageMultiplier + d);
        break;
      }
      case 'LUCK': {
        const d = r === 'COMUN' ? 0.02 : r === 'RARO' ? 0.05 : 0.09;
        p.luckBonus = Math.min(0.30, p.luckBonus + d);
        break;
      }
      case 'FIRE_RATE': {
        const d = r === 'COMUN' ? 0.05 : r === 'RARO' ? 0.10 : 0.18;
        p.fireRateMultiplier = Math.min(1.75, p.fireRateMultiplier + d);
        break;
      }
      case 'ARSENAL': {
        if (r === 'COMUN') {
          p.weapon = 'HEAVY_MG';
          p.specialAmmo += 40;
        } else if (r === 'RARO') {
          p.weapon = 'HEAVY_MG';
          p.specialAmmo += 85;
        } else {
          p.weapon = 'PLASMA';
          p.specialAmmo += 50;
        }
        break;
      }
      case 'ARMOR': {
        if (r === 'COMUN') {
          p.maxHp = Math.min(350, p.maxHp + 10);
          p.hp = Math.min(p.maxHp, p.hp + 15);
        } else if (r === 'RARO') {
          p.maxHp = Math.min(350, p.maxHp + 18);
          p.hp = Math.min(p.maxHp, p.hp + 25);
          p.shield = Math.min(100, p.shield + 15);
        } else {
          p.maxHp = Math.min(350, p.maxHp + 30);
          p.hp = Math.min(p.maxHp, p.hp + 40);
          p.shield = Math.min(100, p.shield + 30);
        }
        break;
      }
    }

    const nextTier = this.state.upgradeTier + 1;
    const nextKillsNeeded = this.state.enemiesDefeated + 14 + nextTier * 10;
    this.state.pendingUpgradeChoices = [];
    this.state.acquiredUpgrades.push(card);
    this.state.upgradeTier = nextTier;
    this.state.nextUpgradeKillsTarget = nextKillsNeeded;
    this.state.hasSavedProgress = true;
    this.state.bannerAnnouncement = `MEJORA [${card.rarity.label}]: ${card.title}`;

    this._syncAudioTrack();
    this.onSaveProgress(this.state, true);
  }

  _rollRarity(luckBonus) {
    const legProb = Math.min(0.14, UPGRADE_RARITIES.LEGENDARIO.baseWeight + luckBonus * 0.18);
    const rareProb = Math.min(0.34, UPGRADE_RARITIES.RARO.baseWeight + luckBonus * 0.25);
    const r = this.rng();
    if (r < legProb) return UPGRADE_RARITIES.LEGENDARIO;
    if (r < legProb + rareProb) return UPGRADE_RARITIES.RARO;
    return UPGRADE_RARITIES.COMUN;
  }

  _buildUpgradeCard(idx, statKind, rarity) {
    const r = rarity.id;
    let title = '';
    let description = '';
    let badgeText = '';
    switch (statKind) {
      case 'SPEED':
        if (r === 'COMUN') [title, description, badgeText] = ['Botas Tácticas', '+5% Velocidad de movimiento', '+5% VEL'];
        else if (r === 'RARO') [title, description, badgeText] = ['Propulsor Ligero', '+10% Velocidad de movimiento', '+10% VEL'];
        else [title, description, badgeText] = ['Turbo Adrenalina', '+16% Velocidad de movimiento', '+16% VEL'];
        break;
      case 'DAMAGE':
        if (r === 'COMUN') [title, description, badgeText] = ['Pólvora Reforzada', '+8% Daño de disparo', '+8% DAÑO'];
        else if (r === 'RARO') [title, description, badgeText] = ['Núcleo Corrosivo', '+15% Daño de disparo', '+15% DAÑO'];
        else [title, description, badgeText] = ['Munición Antimateria', '+25% Daño de disparo', '+25% DAÑO'];
        break;
      case 'LUCK':
        if (r === 'COMUN') [title, description, badgeText] = ['Radar de Botín', '+2% Suerte en cápsulas y cartas', '+2% SUERTE'];
        else if (r === 'RARO') [title, description, badgeText] = ['Imán Químico', '+5% Suerte en botín y rarezas', '+5% SUERTE'];
        else [title, description, badgeText] = ['Factor Cuántico', '+9% Suerte de cápsulas y legendarias', '+9% SUERTE'];
        break;
      case 'FIRE_RATE':
        if (r === 'COMUN') [title, description, badgeText] = ['Gatillo Ágil', '+5% Cadencia de disparo', '+5% CAD'];
        else if (r === 'RARO') [title, description, badgeText] = ['Recámara Rápida', '+10% Cadencia de disparo', '+10% CAD'];
        else [title, description, badgeText] = ['Sobrecarga Láser', '+18% Cadencia de disparo', '+18% CAD'];
        break;
      case 'ARSENAL':
        if (r === 'COMUN') [title, description, badgeText] = ['Caja Heavy MG', 'Equipa Heavy MG (+40 balas)', 'HMG +40'];
        else if (r === 'RARO') [title, description, badgeText] = ['Arsenal Pesado', 'Equipa Heavy MG (+85 balas)', 'HMG +85'];
        else [title, description, badgeText] = ['Núcleo de Plasma', 'Equipa Cañón Plasma (+50 cargas)', 'PLASMA +50'];
        break;
      case 'ARMOR':
        if (r === 'COMUN') [title, description, badgeText] = ['Chaleco Kevlar', '+10 Salud Máxima y +15 curación', '+10 HP'];
        else if (r === 'RARO') [title, description, badgeText] = ['Placa Compuesta', '+18 Salud Máx, +25 cura y +15 Escudo', '+18 HP / ESC'];
        else [title, description, badgeText] = ['Exoesqueleto Alfa', '+30 Salud Máx, +40 cura y +30 Escudo', '+30 HP / +30 ESC'];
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

  generateThreeUpgradeCards(luckBonus) {
    const pool = [...UPGRADE_STAT_KINDS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3).map((statKind, idx) => this._buildUpgradeCard(idx, statKind, this._rollRarity(luckBonus)));
  }

  _applyDamageToPlayer(player, dmg) {
    const mitigated = player.hero === 'DALTON' && player.heroShieldActive
      ? Math.max(1, Math.floor(dmg * 0.35))
      : dmg;
    const absorbed = Math.min(player.shield, mitigated);
    const hpDamage = mitigated - absorbed;
    player.shield -= absorbed;
    player.hp = Math.max(0, player.hp - hpDamage);
    player.invulnMs = 550;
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
      pickups.push({ id: this._nextId(), x: enemy.x, y: enemy.y + 30, kind: 'PLASMA', elementSymbol: null, ageMs: 0 });
      if (this.rng() < 0.65) {
        pickups.push({ id: this._nextId(), x: enemy.x, y: enemy.y - 30, kind: 'MEDKIT', elementSymbol: null, ageMs: 0 });
      }
      return;
    }

    const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
    const elementChance = isBrute
      ? Math.min(0.35, 0.20 + luckBonus * 0.35)
      : Math.min(0.18, 0.075 + luckBonus * 0.35);
    const medkitChance = isBrute
      ? 0.03
      : Math.min(0.038, 0.015 + luckBonus * 0.06);
    const weaponChance = isBrute
      ? 0.065
      : Math.min(0.09, 0.035 + luckBonus * 0.14);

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
    } else if (roll < elementChance + medkitChance + weaponChance) {
      const weaponDrop = this.rng() < 0.5 ? 'HEAVY_MG' : 'PLASMA';
      pickups.push({ id: this._nextId(), x: enemy.x, y: enemy.y, kind: weaponDrop, elementSymbol: null, ageMs: 0 });
    }
  }

  _syncAudioTrack() {
    const st = this.state;
    const activeGameplay =
      st.phase === 'PLAYING' &&
      !st.activeLab &&
      !st.showFullMap &&
      !st.showRegistry &&
      !st.showSettings &&
      !st.showHeroSelect &&
      st.pendingUpgradeChoices.length === 0;

    if (!activeGameplay) {
      this.onTrackModeChange('SILENT');
    } else if (st.enemies.some((e) => e.kind === 'BOSS')) {
      this.onTrackModeChange('BOSS_THREAT');
    } else {
      this.onTrackModeChange('JUNGLE_COMBAT');
    }
  }

  isPaused() {
    const st = this.state;
    return (
      st.phase !== 'PLAYING' ||
      Boolean(st.activeLab) ||
      st.showFullMap ||
      st.showRegistry ||
      st.showSettings ||
      st.showHeroSelect ||
      st.pendingUpgradeChoices.length > 0
    );
  }

  step(rawDtMs, nowMs = this.nowFn()) {
    const st = this.state;
    this._syncAudioTrack();
    if (this.isPaused()) return;

    const dtMs = clamp(rawDtMs, 1, 48);
    const dtSec = dtMs / 1000;
    const player = st.player;

    // 1. Player Movement
    let dx = this.joystickVec.x;
    let dy = this.joystickVec.y;
    if (this.pressedKeys.has('A')) dx -= 1;
    if (this.pressedKeys.has('D')) dx += 1;
    if (this.pressedKeys.has('W')) dy -= 1;
    if (this.pressedKeys.has('S')) dy += 1;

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

    // Hero passives
    player.heroAbilityTimerMs += dtMs;
    player.heroShieldActive = player.hero === 'DALTON' && (player.heroAbilityTimerMs % 9000) < 3500;
    if (player.hero === 'BOHR') player.heroOrbitAngle += dtSec * 4.6;
    player.heroOrbitHitCooldownMs = Math.max(0, player.heroOrbitHitCooldownMs - dtMs);

    // 2. Auto-target nearest enemy within 580px
    let nearestEnemy = null;
    let nearestDist = 580;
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

    // 3. Player Shooting
    const weaponDef = WEAPON_TYPES[player.weapon];
    const baseFireMs =
      player.hero === 'COMMANDO' ? weaponDef.fireIntervalMs :
      player.hero === 'DALTON' ? 240 :
      player.hero === 'SCHRODINGER' ? 290 : 210;
    const fireInterval = Math.max(55, Math.floor(baseFireMs / player.fireRateMultiplier));

    if (this.isFiringHeld && nowMs - this.lastShotTimeMs >= fireInterval) {
      this.lastShotTimeMs = nowMs;
      if (player.hero === 'COMMANDO') {
        const spread = player.weapon === 'HEAVY_MG' ? (this.rng() - 0.5) * 0.14 : 0;
        const shotAngle = aimAngle + spread;
        const dmg = Math.max(1, Math.floor(weaponDef.damage * player.damageMultiplier));
        projectiles.push({
          id: this._nextId(),
          x: player.x + Math.cos(shotAngle) * 28,
          y: player.y + Math.sin(shotAngle) * 28,
          vx: Math.cos(shotAngle) * weaponDef.bulletSpeed,
          vy: Math.sin(shotAngle) * weaponDef.bulletSpeed,
          fromPlayer: true,
          damage: dmg,
          color: weaponDef.color,
          radius: player.weapon === 'PLASMA' ? 9 : 6,
          lifeMs: 1400,
          kind: 'STANDARD',
        });
        this.onPlaySfx(
          player.weapon === 'PISTOL' ? 'SHOOT_PISTOL' :
          player.weapon === 'HEAVY_MG' ? 'SHOOT_MG' : 'SHOOT_PLASMA'
        );
        if (player.weapon !== 'PISTOL') {
          player.specialAmmo = Math.max(0, player.specialAmmo - 1);
          if (player.specialAmmo === 0) player.weapon = 'PISTOL';
        }
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'DALTON') {
        const dmg = Math.max(1, Math.floor(24 * player.damageMultiplier));
        for (const off of [-0.15, 0, 0.15]) {
          const a = aimAngle + off;
          projectiles.push({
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
        const dmg = Math.max(1, Math.floor(42 * player.damageMultiplier));
        projectiles.push({
          id: this._nextId(),
          x: player.x + Math.cos(aimAngle) * 28,
          y: player.y + Math.sin(aimAngle) * 28,
          vx: Math.cos(aimAngle) * 620,
          vy: Math.sin(aimAngle) * 620,
          fromPlayer: true,
          damage: dmg,
          color: '#FF78C4',
          radius: 14,
          lifeMs: 2000,
          kind: 'QUANTUM_CAT',
        });
        this.onPlaySfx('SHOOT_PLASMA');
        player.muzzleFlashMs = 75;
      } else if (player.hero === 'BOHR') {
        const dmg = Math.max(1, Math.floor(22 * player.damageMultiplier));
        for (const off of [-0.10, 0.10]) {
          const a = aimAngle + off;
          projectiles.push({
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
      }
    }

    // 4. Update Zombies & Bosses
    const updatedEnemies = [];
    let banner = st.bannerAnnouncement;

    for (const enemy of st.enemies) {
      const enemyDef = ENEMY_KINDS[enemy.kind];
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

      if (enemy.kind === 'BOSS' && enemy.bossKind) {
        const boss = BOSS_KINDS[enemy.bossKind];
        const safeDist = Math.max(1, distToPlayer);
        const dirX = (player.x - enemy.x) / safeDist;
        const dirY = (player.y - enemy.y) / safeDist;
        if (distToPlayer > 170) {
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
          if (Math.floor(abilityTimer / 4800) > Math.floor(prevAbility / 4800) && st.enemies.length < 18) {
            const escortKind = this.rng() < 0.5 ? 'TOXIC_ZOMBIE' : 'HAZMAT_BOMBER';
            const escortDef = ENEMY_KINDS[escortKind];
            const [esx, esy] = this.pickDistantSpawnCoords(player.x, player.y, 720, 960);
            const escortHp = escortDef.maxHp + st.waveNumber * 5;
            updatedEnemies.push({
              id: this._nextId(),
              kind: escortKind,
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
            const baseAngle = Math.atan2(player.y - ey, player.x - ex);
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
            const baseAngle = Math.atan2(player.y - ey, player.x - ex);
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
          if (player.invulnMs === 0) {
            for (const [epx, epy] of electronPositions) {
              if (hypot(epx - player.x, epy - player.y) < 34) {
                this._applyDamageToPlayer(player, 20);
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
        }
      } else {
        const speedBoost = 1 + (st.waveNumber - 1) * 0.032;
        const safeDist = Math.max(1, distToPlayer);
        const dirX = (player.x - enemy.x) / safeDist;
        const dirY = (player.y - enemy.y) / safeDist;
        const preferredDist =
          enemy.kind === 'TOXIC_ZOMBIE' || enemy.kind === 'HAZMAT_BOMBER' ? 34 :
          enemy.kind === 'FROST_ZOMBIE' ? 165 :
          enemy.kind === 'SPITTER_ZOMBIE' ? 275 :
          enemy.kind === 'ZOMBIE_SOLDIER' ? 195 : 230;

        if (distToPlayer > preferredDist) {
          ex += dirX * enemyDef.speed * speedBoost * dtSec;
          ey += dirY * enemyDef.speed * speedBoost * dtSec;
          walkPhase += dtSec * 4;
        }

        if (cooldown === 0 && distToPlayer < 580 && enemy.kind !== 'TOXIC_ZOMBIE') {
          const shotAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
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

      if (distToPlayer < enemyDef.radius + 20 && player.invulnMs === 0) {
        const touchDmg =
          enemy.kind === 'BOSS' ? 22 :
          enemy.kind === 'ZOMBIE_BRUTE' ? 14 :
          enemy.kind === 'HAZMAT_BOMBER' ? 15 : 10;
        this._applyDamageToPlayer(player, touchDmg);
      }

      updatedEnemies.push({
        ...enemy,
        x: rx,
        y: ry,
        facingRight: player.x >= rx,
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

    // 5. Projectiles, Bohr Electrons & Hit Resolution
    const survivingProjectiles = [];
    const pickups = st.pickups.map((p) => ({ ...p, ageMs: p.ageMs + dtMs }));
    let scoreDelta = 0;
    let killsDelta = 0;
    let nextBossesDefeated = st.bossesDefeatedCount;
    let nextLastClearedBossWave = st.lastClearedBossWave;
    const nextUnlockedHeroes = new Set(st.unlockedBossHeroes);
    let newlyUnlockedBossThisTick = null;

    const handleEnemyHit = (enemyIdx, hitX, hitY, hitDmg, hitColor) => {
      const e = updatedEnemies[enemyIdx];
      if (!e) return;
      if (e.bossKind === 'DALTON' && e.forceFieldActive) {
        const remainingShield = Math.max(0, e.forceFieldHp - hitDmg);
        if (remainingShield === 0) {
          e.forceFieldActive = false;
          e.forceFieldHp = 0;
          e.shieldRechargeMs = 8500;
          e.hitFlashMs = 130;
          explosions.push({ id: this._nextId(), x: e.x, y: e.y, color: '#00E5FF', maxRadius: 88, ageMs: 0, durationMs: 360 });
          this.onPlaySfx('ENEMY_HIT');
          banner = '¡ESCUDO DE DALTON ROTO — ATACA AHORA!';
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
        this.onPlaySfx('ENEMY_HIT');
        const expColor = e.bossKind
          ? BOSS_KINDS[e.bossKind].accentColor
          : e.kind === 'HAZMAT_BOMBER' ? '#FF6D00' : '#76FF03';
        const expRadius = e.kind === 'BOSS' ? 96 : (e.kind === 'ZOMBIE_BRUTE' || e.kind === 'HAZMAT_BOMBER') ? 64 : 42;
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
          banner = `¡${bossTitle} DERROTADO! Personaje desbloqueado • Z=${newCap}`;
          this.bannerClearAtMs = nowMs + 3800;
        }
        const currentCap = maxAtomicNumberForBossTier(nextBossesDefeated);
        this._maybeSpawnDrop(e, st.collectedElements, player.luckBonus, currentCap, pickups);
        updatedEnemies.splice(enemyIdx, 1);
      } else {
        e.hp = newHp;
        e.hitFlashMs = 90;
        explosions.push({ id: this._nextId(), x: hitX, y: hitY, color: hitColor, maxRadius: 18, ageMs: 0, durationMs: 160 });
      }
    };

    // Playable Bohr Hero orbital melee electrons
    if (player.hero === 'BOHR' && player.heroOrbitHitCooldownMs === 0 && updatedEnemies.length > 0) {
      const orbitR = 78;
      const ePositions = [0, 1, 2, 3].map((i) => {
        const a = player.heroOrbitAngle + i * (Math.PI / 2);
        return [player.x + Math.cos(a) * orbitR, player.y + Math.sin(a) * orbitR];
      });
      const orbitDmg = Math.max(1, Math.floor(20 * player.damageMultiplier));
      let didZap = false;
      for (let idx = updatedEnemies.length - 1; idx >= 0; idx--) {
        const e = updatedEnemies[idx];
        const eRad = ENEMY_KINDS[e.kind].radius;
        const hitPos = ePositions.find(([epx, epy]) => hypot(epx - e.x, epy - e.y) <= eRad + 20);
        if (hitPos) {
          handleEnemyHit(idx, hitPos[0], hitPos[1], orbitDmg, '#FFB300');
          didZap = true;
        }
      }
      if (didZap) player.heroOrbitHitCooldownMs = 300;
    }

    for (const proj of projectiles) {
      let vx = proj.vx;
      let vy = proj.vy;
      if (proj.kind === 'QUANTUM_CAT') {
        if (proj.fromPlayer) {
          let target = null;
          let minD = 560;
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
            vx = vx * 0.88 + Math.cos(desiredAngle) * curSpeed * 0.12;
            vy = vy * 0.88 + Math.sin(desiredAngle) * curSpeed * 0.12;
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
      if (nextLife <= 0 || nx < 0 || nx > st.worldWidth || ny < 0 || ny > st.worldHeight) continue;

      if (proj.kind !== 'QUANTUM_CAT' && hitsObstacle(nx, ny, proj.radius, st.obstacles)) {
        explosions.push({ id: this._nextId(), x: nx, y: ny, color: proj.color, maxRadius: 20, ageMs: 0, durationMs: 200 });
        continue;
      }

      let consumed = false;
      if (proj.fromPlayer) {
        for (let idx = 0; idx < updatedEnemies.length; idx++) {
          const e = updatedEnemies[idx];
          const eRad = ENEMY_KINDS[e.kind].radius;
          if (hypot(nx - e.x, ny - e.y) <= eRad + proj.radius) {
            handleEnemyHit(idx, nx, ny, proj.damage, proj.color);
            if (proj.kind === 'QUANTUM_CAT') {
              explosions.push({ id: this._nextId(), x: nx, y: ny, color: '#FF78C4', maxRadius: 56, ageMs: 0, durationMs: 280 });
            }
            consumed = true;
            break;
          }
        }
      } else {
        if (hypot(nx - player.x, ny - player.y) <= 22 + proj.radius && player.invulnMs === 0) {
          this._applyDamageToPlayer(player, proj.damage);
          if (proj.kind === 'FROST_BOLT') player.slowMs = 1600;
          explosions.push({
            id: this._nextId(),
            x: nx,
            y: ny,
            color: proj.color,
            maxRadius: proj.kind === 'QUANTUM_CAT' ? 44 : 24,
            ageMs: 0,
            durationMs: 240,
          });
          consumed = true;
        }
      }

      if (!consumed) {
        survivingProjectiles.push({ ...proj, x: nx, y: ny, vx, vy, lifeMs: nextLife });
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
        } else if (p.kind === 'HEAVY_MG') {
          player.weapon = 'HEAVY_MG';
          player.specialAmmo += 80;
          banner = '¡HEAVY MACHINE GUN EQUIPADA!';
          this.bannerClearAtMs = nowMs + 2400;
        } else if (p.kind === 'PLASMA') {
          player.weapon = 'PLASMA';
          player.specialAmmo += 50;
          banner = '¡CAÑÓN DE PLASMA EQUIPADO!';
          this.bannerClearAtMs = nowMs + 2400;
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
          updatedEnemies.push(this.spawnSingleZombieForWave(wave, player.x, player.y));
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
          const batch = this.buildWaveInitialBatch(wave, player.x, player.y);
          const totalForWave = waveZombieTarget(wave);
          updatedEnemies.push(...batch);
          const normalSpawned = batch.filter((e) => e.kind !== 'BOSS').length;
          remainingToSpawn = Math.max(0, totalForWave - normalSpawned);
          const boss = batch.find((e) => e.kind === 'BOSS')?.bossKind;
          if (boss) this.onPlaySfx('BOSS_ALERT');
          banner = boss
            ? `¡OLEADA ${wave} — JEFE ${BOSS_KINDS[boss].displayName} HA APARECIDO!`
            : `¡OLEADA ${wave} INICIADA (${totalForWave} ZOMBIES)!`;
          this.bannerClearAtMs = nowMs + 3400;
        }
      }
    }

    const totalDefeated = st.enemiesDefeated + killsDelta;
    let upgradeCards = st.pendingUpgradeChoices;
    if (player.hp > 0 && totalDefeated >= st.nextUpgradeKillsTarget && st.pendingUpgradeChoices.length === 0) {
      this.clearMovementAndFire();
      upgradeCards = this.generateThreeUpgradeCards(player.luckBonus);
    }

    let nearbyLab = null;
    let minLabDist = 145;
    for (const lab of st.labs) {
      const d = hypot(lab.x - player.x, lab.y - player.y);
      if (d <= minLabDist) {
        minLabDist = d;
        nearbyLab = lab;
      }
    }

    if (banner && nowMs > this.bannerClearAtMs) {
      banner = null;
    }

    const died = player.hp <= 0;
    const bossWasAliveOnDeath = died && updatedEnemies.some((e) => e.kind === 'BOSS');
    const unlockedNewElement = newElements.size > st.collectedElements.size;
    const advancedWave = wave !== st.waveNumber;
    const beatBoss = nextBossesDefeated > st.bossesDefeatedCount;
    const openHeroModalNow = !died && newlyUnlockedBossThisTick !== null;
    if (openHeroModalNow) this.clearMovementAndFire();

    st.phase = died ? 'GAME_OVER' : 'PLAYING';
    st.enemies = updatedEnemies;
    st.projectiles = survivingProjectiles;
    st.pickups = remainingPickups;
    st.explosions = explosions;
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
    if (died || openHeroModalNow || upgradeCards.length > 0) st.showFullMap = false;
    st.diedAgainstBoss = died ? bossWasAliveOnDeath : false;
    st.score += scoreDelta;
    st.enemiesDefeated = totalDefeated;
    st.collectedElements = newElements;
    st.pendingUpgradeChoices = upgradeCards;
    st.hasSavedProgress = st.hasSavedProgress || unlockedNewElement || advancedWave || beatBoss || totalDefeated > 0;
    st.bannerAnnouncement = banner;

    this._syncAudioTrack();

    if (died) {
      this.clearMovementAndFire();
      this.onSaveProgress(st, true);
      this.onSyncRanking(st, true);
    } else {
      if (unlockedNewElement || advancedWave || beatBoss) {
        this.onSaveProgress(st, beatBoss);
      }
      if (killsDelta > 0 || beatBoss || advancedWave) {
        this.onSyncRanking(st, beatBoss);
      }
    }
  }
}
