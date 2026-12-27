import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_ELEMENTS, ELEMENTS_BY_SYMBOL } from '../js/elements.js';
import { balanceEquation, calculateMolarMass } from '../js/chemistry.js';
import {
  BOSS_KINDS,
  DALTON_SHIELD_COOLDOWN_MS,
  ENEMY_KINDS,
  LAB_DEFINITIONS,
  NOMENCLATURE_COMPOUNDS,
  PLAYER_SPAWN_X,
  PLAYER_SPAWN_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  bossForWave,
  bossTierDescription,
  factionForBossCount,
  JUNGLE_DECOR,
  maxAtomicNumberForBossTier,
} from '../js/constants.js';
import { GameSimulation, UPGRADE_ALERT_DURATION_MS } from '../js/gameEngine.js';
import {
  buildMqttConnectPacket,
  buildMqttPublishPacket,
  buildMqttSubscribePacket,
  parseMqttFrames,
} from '../js/mqttRelay.js';
import {
  getAlienUfoPixelSprite,
  getBossPixelSprite,
  getGrassPatternCanvas,
  getHeroBodyPixelSprite,
  getHeroSurvivorSprite,
  getPixelBushSprite,
  getPixelPineTreeSprite,
  getPixelTentSprite,
  getPixelTreeSprite,
  getRobotMechPixelSprite,
  getVampirePixelSprite,
  getZombiePixelSprite,
} from '../js/pixelSprites.js';
import {
  deserializeEnemies,
  deserializeExplosions,
  deserializeHazards,
  deserializePickups,
  deserializeProjectiles,
  encodeCompactEnemies,
  encodeCompactExplosions,
  encodeCompactHazards,
  encodeCompactPickups,
  encodeCompactProjectiles,
  generateRoomCode,
  normalizeRoomCode,
  serializeEnemies,
  serializeExplosions,
  serializeHazards,
  serializePickups,
  serializeProjectiles,
} from '../js/coopManager.js';
import { CloudSyncService } from '../js/cloudSync.js';
import { CoopManager } from '../js/coopManager.js';
import { computeCameraView, renderRadarMap, renderWorld } from '../js/renderer.js';

test('ALL_ELEMENTS contains 118 valid periodic elements with valences, oxidation states, and neutrons', () => {
  assert.equal(ALL_ELEMENTS.length, 118);
  const atomicNums = new Set();
  for (const el of ALL_ELEMENTS) {
    assert.ok(!atomicNums.has(el.atomicNumber), `Duplicate atomicNumber ${el.atomicNumber}`);
    atomicNums.add(el.atomicNumber);
    assert.ok(el.atomicNumber >= 1 && el.atomicNumber <= 118);
    assert.ok(el.symbol.length > 0);
    assert.ok(el.valences.length > 0, `Missing valences on ${el.symbol}`);
    assert.ok(el.oxidationStates.length > 0, `Missing oxidationStates on ${el.symbol}`);
    assert.equal(el.protons, el.atomicNumber);
    assert.equal(el.electrons, el.atomicNumber);
    assert.ok(el.neutrons >= 0);
  }
  assert.equal(ELEMENTS_BY_SYMBOL.get('Fe')?.atomicNumber, 26);
  assert.equal(ELEMENTS_BY_SYMBOL.get('Og')?.atomicNumber, 118);
});

test('balanceEquation balances complex stoichiometry and rejects mismatched elements', () => {
  const res1 = balanceEquation('Al2(SO4)3 + Ca(OH)2 -> Al(OH)3 + CaSO4');
  assert.equal(res1.ok, true);
  assert.deepEqual(res1.result.reactants.map((t) => t.coefficient), [1, 3]);
  assert.deepEqual(res1.result.products.map((t) => t.coefficient), [2, 3]);

  const res2 = balanceEquation('C3H8 + O2 -> CO2 + H2O');
  assert.equal(res2.ok, true);
  assert.deepEqual(res2.result.reactants.map((t) => t.coefficient), [1, 5]);
  assert.deepEqual(res2.result.products.map((t) => t.coefficient), [3, 4]);

  const bad = balanceEquation('H2 + O2 -> Fe2O3');
  assert.equal(bad.ok, false);
});

test('calculateMolarMass computes water molar mass accurately', () => {
  const res = calculateMolarMass('H2O');
  assert.ok(res);
  assert.ok(Math.abs(res.totalMolarMass - 18.015) < 0.02, `Expected ~18.015, got ${res.totalMolarMass}`);
});

test('GameSimulation spawns zombies at safe distance >= 700px from player', () => {
  const sim = new GameSimulation();
  sim.startMission();
  assert.ok(sim.state.enemies.length > 0);
  for (const e of sim.state.enemies) {
    const dist = Math.hypot(e.x - PLAYER_SPAWN_X, e.y - PLAYER_SPAWN_Y);
    assert.ok(dist >= 700, `Zombie spawned too close: ${dist}`);
  }
});

test('GameSimulation auto-pauses when settings or isolated lab are open and resumes on close', () => {
  const tracks = [];
  const sim = new GameSimulation({ onTrackModeChange: (m) => tracks.push(m) });
  sim.startMission();
  assert.equal(sim.isPaused(), false);

  sim.setMoveKey('D', true);
  const startX = sim.state.player.x;
  sim.step(30, 1000);
  assert.ok(sim.state.player.x > startX);

  // Open settings -> auto-pause
  sim.toggleSettings(true);
  assert.equal(sim.isPaused(), true);
  const pausedX = sim.state.player.x;
  sim.setMoveKey('D', true);
  sim.step(30, 1030);
  assert.equal(sim.state.player.x, pausedX);
  assert.equal(tracks.at(-1), 'SILENT');

  // Close settings -> resumes
  sim.toggleSettings(false);
  assert.equal(sim.isPaused(), false);

  // Open lab -> auto-pause
  sim.state.nearbyLab = sim.state.labs[0];
  assert.equal(sim.interactWithNearbyLab(), true);
  assert.equal(sim.state.activeLab, sim.state.labs[0].type);
  assert.equal(sim.isPaused(), true);
  sim.closeActiveLab();
  assert.equal(sim.isPaused(), false);
});

test('Dalton boss shield absorbs damage until broken, then allows HP damage and recharges after 45s', () => {
  let now = 1000;
  const sim = new GameSimulation({ nowFn: () => now });
  sim.startMission();
  sim.state.waveNumber = 10;
  sim.state.waveRemainingToSpawn = 0;

  const dalton = sim.spawnBoss('DALTON', sim.state.player.x + 200, sim.state.player.y, 10);
  dalton.x = sim.state.player.x + 260;
  dalton.y = sim.state.player.y;
  dalton.shootCooldownMs = 999999; // Keep fight clean for shield unit test
  sim.state.enemies = [dalton];

  assert.equal(dalton.forceFieldActive, true);
  assert.equal(dalton.forceFieldHp, 520);
  const initialHp = dalton.hp;

  // Fire bullet straight into Dalton's active shield
  sim.state.projectiles.push({
    id: 9001,
    x: dalton.x - 10,
    y: dalton.y,
    vx: 600,
    vy: 0,
    fromPlayer: true,
    damage: 300,
    color: '#00E5FF',
    radius: 8,
    lifeMs: 500,
    kind: 'STANDARD',
  });
  now += 20;
  sim.step(20, now);

  let bossAfterFirstHit = sim.state.enemies.find((e) => e.bossKind === 'DALTON');
  assert.equal(bossAfterFirstHit.forceFieldActive, true);
  assert.equal(bossAfterFirstHit.forceFieldHp, 220);
  assert.equal(bossAfterFirstHit.hp, initialHp, 'HP must not drop while Dalton shield is active');

  // Break shield with second hit
  sim.state.projectiles.push({
    id: 9002,
    x: bossAfterFirstHit.x - 10,
    y: bossAfterFirstHit.y,
    vx: 600,
    vy: 0,
    fromPlayer: true,
    damage: 250,
    color: '#00E5FF',
    radius: 8,
    lifeMs: 500,
    kind: 'STANDARD',
  });
  now += 20;
  sim.step(20, now);

  let bossBroken = sim.state.enemies.find((e) => e.bossKind === 'DALTON');
  assert.equal(bossBroken.forceFieldActive, false);
  assert.equal(bossBroken.forceFieldHp, 0);
  assert.ok(bossBroken.shieldRechargeMs > 44800, `Expected 45s cooldown, got ${bossBroken.shieldRechargeMs}`);
  assert.equal(bossBroken.hp, initialHp, 'Breaking hit breaks shield without bypassing it');

  // Hit while shield is broken -> damages Dalton HP
  sim.state.projectiles.push({
    id: 9003,
    x: bossBroken.x - 10,
    y: bossBroken.y,
    vx: 600,
    vy: 0,
    fromPlayer: true,
    damage: 400,
    color: '#00E5FF',
    radius: 8,
    lifeMs: 500,
    kind: 'STANDARD',
  });
  now += 20;
  sim.step(20, now);
  let bossDamaged = sim.state.enemies.find((e) => e.bossKind === 'DALTON');
  assert.equal(bossDamaged.hp, initialHp - 400);

  // Step 45s without killing -> shield stays down at 40s, reactivates at 45s
  for (let i = 0; i < 1000; i++) {
    bossDamaged.shootCooldownMs = 999999;
    sim.state.player.hp = 100;
    now += 46;
    sim.step(46, now);
    bossDamaged = sim.state.enemies.find((e) => e.bossKind === 'DALTON');
    if (bossDamaged.forceFieldActive) break;
  }
  assert.equal(bossDamaged.forceFieldActive, true);
  assert.equal(bossDamaged.forceFieldHp, 520);
});

test('Defeating Dalton unlocks DALTON hero, expands element cap 20 -> 54, and advances boss checkpoint', () => {
  let now = 1000;
  const sim = new GameSimulation({ nowFn: () => now });
  sim.startMission();
  sim.state.waveNumber = 10;
  sim.state.waveRemainingToSpawn = 0;
  assert.equal(sim.getCheckpointWave(), 1);
  assert.equal(maxAtomicNumberForBossTier(sim.state.bossesDefeatedCount), 20);

  const dalton = sim.spawnBoss('DALTON', sim.state.player.x + 150, sim.state.player.y, 10);
  dalton.x = sim.state.player.x + 220;
  dalton.y = sim.state.player.y;
  dalton.forceFieldActive = false;
  dalton.forceFieldHp = 0;
  dalton.shieldRechargeMs = 8500;
  dalton.hp = 100;
  sim.state.enemies = [dalton];

  sim.state.projectiles.push({
    id: 9100,
    x: dalton.x - 10,
    y: dalton.y,
    vx: 600,
    vy: 0,
    fromPlayer: true,
    damage: 150,
    color: '#00E5FF',
    radius: 8,
    lifeMs: 500,
    kind: 'STANDARD',
  });
  now += 20;
  sim.step(20, now);

  assert.equal(sim.state.bossesDefeatedCount, 1);
  assert.equal(sim.state.lastClearedBossWave, 10);
  assert.equal(sim.state.unlockedBossHeroes.has('DALTON'), true);
  assert.equal(sim.state.showHeroSelect, true);
  assert.equal(maxAtomicNumberForBossTier(sim.state.bossesDefeatedCount), 54);
  assert.equal(sim.getCheckpointWave(), 11);

  assert.equal(sim.selectPlayableHero('DALTON'), true);
  assert.equal(sim.state.player.hero, 'DALTON');
  assert.equal(sim.selectPlayableHero('SCHRODINGER'), false);
});

test('pickUndiscoveredElement enforces atomic number tier cap and prevents duplicates', () => {
  const sim = new GameSimulation();
  const tier0Cap = maxAtomicNumberForBossTier(0);
  assert.equal(tier0Cap, 20);

  const collected = new Set();
  for (let i = 0; i < 20; i++) {
    const sym = sim.pickUndiscoveredElement(collected, tier0Cap);
    assert.ok(sym, `Expected element at index ${i}`);
    assert.ok(!collected.has(sym), `Duplicate element ${sym} returned`);
    const el = ELEMENTS_BY_SYMBOL.get(sym);
    assert.ok(el.atomicNumber <= tier0Cap, `Element ${sym} Z=${el.atomicNumber} exceeded cap ${tier0Cap}`);
    collected.add(sym);
  }

  // All Z 1..20 collected -> returns null until Dalton defeated
  assert.equal(sim.pickUndiscoveredElement(collected, tier0Cap), null);

  // After defeating Dalton (Z <= 54), new element drops become available
  const postDalton = sim.pickUndiscoveredElement(collected, maxAtomicNumberForBossTier(1));
  assert.ok(postDalton);
  assert.ok(ELEMENTS_BY_SYMBOL.get(postDalton).atomicNumber <= 54);
});

test('computeCameraView frames Celular and PC independently for optimal battlefield visibility', () => {
  // iPhone 14 landscape: 844 x 390
  const iphoneDefault = computeCameraView({
    viewW: 844,
    viewH: 390,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    playerX: PLAYER_SPAWN_X,
    playerY: PLAYER_SPAWN_Y,
    settings: { controlMode: 'CELULAR', mobileCameraZoom: 1.0, pcCameraZoom: 0.75 },
  });
  assert.ok(iphoneDefault.cameraZoom < 0.7, 'Mobile landscape must zoom out to avoid cramped 390px view');
  assert.ok(iphoneDefault.viewWorldH >= 640 && iphoneDefault.viewWorldW >= 1280);

  // Changing pcCameraZoom does NOT alter CELULAR framing
  const iphoneChangedPc = computeCameraView({
    viewW: 844,
    viewH: 390,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    playerX: PLAYER_SPAWN_X,
    playerY: PLAYER_SPAWN_Y,
    settings: { controlMode: 'CELULAR', mobileCameraZoom: 1.0, pcCameraZoom: 1.45 },
  });
  assert.equal(iphoneChangedPc.cameraZoom, iphoneDefault.cameraZoom);

  // Changing mobileCameraZoom widens/narrows mobile field of view
  const iphoneWide = computeCameraView({
    viewW: 844,
    viewH: 390,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    playerX: PLAYER_SPAWN_X,
    playerY: PLAYER_SPAWN_Y,
    settings: { controlMode: 'CELULAR', mobileCameraZoom: 0.78 },
  });
  assert.ok(iphoneWide.viewWorldW > iphoneDefault.viewWorldW);

  // PC 1920x1080 vs 1280x720 maintain consistent world coverage at 1.0x
  const pc1080 = computeCameraView({
    viewW: 1920,
    viewH: 1080,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    playerX: PLAYER_SPAWN_X,
    playerY: PLAYER_SPAWN_Y,
    settings: { controlMode: 'PC', pcCameraZoom: 1.0, mobileCameraZoom: 1.3 },
  });
  const pc720 = computeCameraView({
    viewW: 1280,
    viewH: 720,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    playerX: PLAYER_SPAWN_X,
    playerY: PLAYER_SPAWN_Y,
    settings: { controlMode: 'PC', pcCameraZoom: 1.0, mobileCameraZoom: 0.7 },
  });
  assert.ok(Math.abs(pc1080.viewWorldH - 880) < 15);
  assert.ok(Math.abs(pc720.viewWorldH - 880) < 15);

  const pcWide = computeCameraView({
    viewW: 1920,
    viewH: 1080,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    playerX: PLAYER_SPAWN_X,
    playerY: PLAYER_SPAWN_Y,
    settings: { controlMode: 'PC', pcCameraZoom: 0.75 },
  });
  assert.ok(pcWide.viewWorldW > pc1080.viewWorldW);
});

test('GameSimulation uses manual mouse aim only in PC MOUSE mode and auto-aims in CELULAR', () => {
  const sim = new GameSimulation({
    initialSettings: { controlMode: 'PC', pcAimMode: 'MOUSE' },
  });
  sim.startMission();
  // Put an enemy to the right (angle 0)
  sim.state.enemies = [{
    ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y),
    x: PLAYER_SPAWN_X + 200,
    y: PLAYER_SPAWN_Y,
  }];
  // Point mouse straight down (PI / 2)
  sim.setManualAimAngle(Math.PI / 2);
  sim.step(16, 1000);
  assert.ok(Math.abs(sim.state.player.aimAngleRad - Math.PI / 2) < 0.01);

  // Switch to CELULAR -> ignores manualAimAngleRad and auto-aims enemy at angle 0
  sim.settings.controlMode = 'CELULAR';
  sim.step(16, 1016);
  assert.ok(Math.abs(sim.state.player.aimAngleRad) < 0.01);
});

test('Playable Dalton hero shield waits 45 seconds to recharge after breaking', () => {
  let now = 1000;
  const sim = new GameSimulation({ nowFn: () => now });
  sim.startMission();
  sim.state.unlockedBossHeroes.add('DALTON');
  sim.selectPlayableHero('DALTON');
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;

  assert.equal(sim.state.player.heroShieldActive, true);
  assert.equal(sim.state.player.heroShieldHp, 120);

  // Incoming projectile breaks Dalton hero shield
  sim.state.projectiles.push({
    id: 9200,
    x: sim.state.player.x,
    y: sim.state.player.y,
    vx: 0,
    vy: 0,
    fromPlayer: false,
    damage: 140,
    color: '#FF3D57',
    radius: 10,
    lifeMs: 500,
    kind: 'ACID',
  });
  now += 20;
  sim.step(20, now);

  assert.equal(sim.state.player.heroShieldActive, false);
  assert.equal(sim.state.player.heroShieldHp, 0);
  assert.ok(
    sim.state.player.heroShieldRechargeMs > DALTON_SHIELD_COOLDOWN_MS - 100,
    `Expected ~45s cooldown, got ${sim.state.player.heroShieldRechargeMs}`
  );
  assert.equal(sim.state.player.hp, 100, 'Shield break absorbs hit cleanly');

  // After ~44s, still recharging; at 45s+, regenerates
  for (let i = 0; i < 950; i++) {
    sim.state.enemies = [];
    sim.state.waveRemainingToSpawn = 0;
    sim.state.player.hp = 100;
    now += 46;
    sim.step(46, now);
  }
  assert.equal(sim.state.player.heroShieldActive, false);
  for (let i = 0; i < 60; i++) {
    sim.state.enemies = [];
    sim.state.waveRemainingToSpawn = 0;
    sim.state.player.hp = 100;
    now += 46;
    sim.step(46, now);
  }
  assert.equal(sim.state.player.heroShieldActive, true);
  assert.equal(sim.state.player.heroShieldHp, 120);
});

test('Upgrades trigger UPGRADE_ALARM pre-alert, count down, auto-open 3 cards with UPGRADE_READY, and tailor cards per hero', () => {
  const sfx = [];
  let now = 1000;
  const sim = new GameSimulation({ onPlaySfx: (e) => sfx.push(e), nowFn: () => now });
  sim.startMission();

  // Place weak zombie in front of player and kill 12 times
  sim.state.enemies = [];
  for (let i = 0; i < 12; i++) {
    const z = sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0);
    z.hp = 10;
    z.x = PLAYER_SPAWN_X + 60;
    z.y = PLAYER_SPAWN_Y;
    sim.state.enemies.push(z);
    sim.state.projectiles.push({
      id: 9300 + i,
      x: z.x - 2,
      y: z.y,
      vx: 300,
      vy: 0,
      fromPlayer: true,
      damage: 50,
      color: '#FFD54F',
      radius: 8,
      lifeMs: 400,
      kind: 'STANDARD',
    });
  }
  sim.step(20, now + 20);

  assert.equal(sim.state.pendingUpgradeCount, 1);
  assert.equal(sim.state.pendingUpgradeChoices.length, 0, 'Pre-opening alarm must play before modal opens');
  assert.equal(sim.state.upgradeAlertTimerMs, UPGRADE_ALERT_DURATION_MS);
  assert.ok(sfx.includes('UPGRADE_ALARM'));

  // Count down 1600ms alert -> auto-opens 3-card upgrade modal with UPGRADE_READY
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;
  for (let i = 0; i < 45; i++) {
    now += 40;
    sim.step(40, now);
    if (sim.state.pendingUpgradeChoices.length > 0) break;
  }
  assert.equal(sim.state.upgradeAlertTimerMs, 0);
  assert.equal(sim.state.pendingUpgradeChoices.length, 3);
  assert.ok(sfx.includes('UPGRADE_READY'));

  // Picking one when another is queued chains cleanly to the next 3 cards
  sim.state.pendingUpgradeCount = 2;
  sim.selectUpgradeCard(sim.state.pendingUpgradeChoices[0]);
  assert.equal(sim.state.pendingUpgradeCount, 1);
  assert.equal(sim.state.pendingUpgradeChoices.length, 3);
  sim.selectUpgradeCard(sim.state.pendingUpgradeChoices[0]);
  assert.equal(sim.state.pendingUpgradeCount, 0);
  assert.equal(sim.state.pendingUpgradeChoices.length, 0);

  // Commando receives shot modifiers; Boss heroes never receive Commando-only shot modifiers
  const commandoCards = sim.generateThreeUpgradeCards(0, sim._createPlayerState({ hero: 'COMMANDO' }));
  assert.equal(commandoCards.length, 3);

  for (const bossHero of ['DALTON', 'SCHRODINGER', 'BOHR', 'ALFRED_NOBEL', 'PROFE_FER']) {
    for (let k = 0; k < 20; k++) {
      const cards = sim.generateThreeUpgradeCards(0.2, sim._createPlayerState({ hero: bossHero }));
      for (const c of cards) {
        assert.ok(
          !['HEAVY_CALIBER', 'MULTISHOT', 'PIERCE'].includes(c.statKind),
          `Boss hero ${bossHero} must not receive Commando card ${c.statKind}`
        );
      }
    }
  }
});

test('Commando MULTISHOT caps at 5, HEAVY_CALIBER lowers fire rate, and PIERCE hits enemies behind', () => {
  let now = 2000;
  const sim = new GameSimulation({ nowFn: () => now, rng: () => 0.01 });
  sim.startMission();
  sim.state.enemies = [];

  for (let i = 0; i < 6; i++) {
    sim.selectUpgradeCard({
      id: `ms_${i}`,
      rarity: { id: 'RARO', label: 'RARO', color: '#00E5FF' },
      statKind: 'MULTISHOT',
      title: 'Multishot',
      badgeText: '+1 BALA',
      description: '',
    });
  }
  assert.equal(sim.state.player.multiShotCount, 5, 'Multishot must cap at 5');

  const rofBefore = sim.state.player.fireRateMultiplier;
  sim.selectUpgradeCard({
    id: 'hc_1',
    rarity: { id: 'RARO', label: 'RARO', color: '#00E5FF' },
    statKind: 'HEAVY_CALIBER',
    title: 'Calibre Pesado',
    badgeText: '+DAÑO / -CAD',
    description: '',
  });
  assert.ok(sim.state.player.bulletSizeMultiplier > 1.0);
  assert.ok(sim.state.player.fireRateMultiplier < rofBefore, 'HEAVY_CALIBER must lower fire rate');

  // Fire and confirm 5 spread bullets spawn
  sim.setFiring(true);
  sim.step(16, now + 16);
  const playerBullets = sim.state.projectiles.filter((p) => p.fromPlayer);
  assert.equal(playerBullets.length, 5);

  // Piercing test: rng=0.01 < pierceChance=0.5 allows piercing through enemy 1 to enemy 2
  sim.state.projectiles = [{
    id: 9400,
    x: PLAYER_SPAWN_X + 90,
    y: PLAYER_SPAWN_Y,
    vx: 1000,
    vy: 0,
    fromPlayer: true,
    damage: 40,
    color: '#FFD54F',
    radius: 8,
    lifeMs: 500,
    kind: 'STANDARD',
    pierceChance: 0.5,
    piercesLeft: 2,
    hitEnemyIds: [],
  }];
  const e1 = { ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 8001, x: PLAYER_SPAWN_X + 100, y: PLAYER_SPAWN_Y, hp: 100 };
  const e2 = { ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 8002, x: PLAYER_SPAWN_X + 145, y: PLAYER_SPAWN_Y, hp: 100 };
  sim.state.enemies = [e1, e2];
  sim.step(20, now + 40);
  sim.step(20, now + 60);
  sim.step(20, now + 80);
  assert.ok(sim.state.enemies.find((e) => e.id === 8001).hp < 100 && sim.state.enemies.find((e) => e.id === 8002).hp < 100, 'Piercing bullet must hit both enemies in a line');
});

test('Kamikaze zombie is faster and explodes on death damaging nearby enemies; no weapon drops spawn', () => {
  assert.ok(ENEMY_KINDS.KAMIKAZE_ZOMBIE.speed > ENEMY_KINDS.ZOMBIE_SOLDIER.speed);
  const sfx = [];
  const sim = new GameSimulation({ onPlaySfx: (e) => sfx.push(e) });
  sim.startMission();

  // Verify _maybeSpawnDrop never creates weapon pickups
  for (let i = 0; i < 120; i++) {
    sim._maybeSpawnDrop(
      { kind: 'ZOMBIE_SOLDIER', x: PLAYER_SPAWN_X + 100, y: PLAYER_SPAWN_Y },
      new Set(),
      0.25,
      20,
      sim.state.pickups
    );
  }
  for (const p of sim.state.pickups) {
    assert.ok(p.kind === 'MEDKIT' || p.kind === 'ELEMENT_CAPSULE', `Unexpected drop kind: ${p.kind}`);
  }

  // Kamikaze death explosion damages nearby zombie
  const kami = { ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 8100, kind: 'KAMIKAZE_ZOMBIE', x: 2000, y: 1200, hp: 10 };
  const buddy = { ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 8101, kind: 'ZOMBIE_SOLDIER', x: 2040, y: 1200, hp: 100 };
  sim.state.enemies = [kami, buddy];
  sim.state.projectiles = [{
    id: 9500,
    x: 1995,
    y: 1200,
    vx: 600,
    vy: 0,
    fromPlayer: true,
    damage: 30,
    color: '#FFD54F',
    radius: 8,
    lifeMs: 400,
    kind: 'STANDARD',
  }];
  sim.step(20, 3000);
  assert.ok(sfx.includes('KAMIKAZE_BOOM'));
  const survivingBuddy = sim.state.enemies.find((e) => e.id === 8101);
  assert.ok(survivingBuddy && survivingBuddy.hp < 100, 'Kamikaze blast on death must damage nearby zombies');
});

test('Enemy factions progress Zombie -> Alien -> Vampire -> Robot, Alfred Nobel is Wave 40 boss (non-final), and Profe Fer is Wave 50 final boss', () => {
  assert.equal(factionForBossCount(0), 'ZOMBIE');
  assert.equal(factionForBossCount(1), 'ALIEN');
  assert.equal(factionForBossCount(2), 'ALIEN');
  assert.equal(factionForBossCount(3), 'VAMPIRE');
  assert.equal(factionForBossCount(4), 'ROBOT');
  assert.equal(factionForBossCount(5), 'ROBOT');
  assert.equal(bossForWave(10), 'DALTON');
  assert.equal(bossForWave(20), 'SCHRODINGER');
  assert.equal(bossForWave(30), 'BOHR');
  assert.equal(bossForWave(40), 'ALFRED_NOBEL');
  assert.equal(bossForWave(50), 'PROFE_FER');
  assert.equal(BOSS_KINDS.ALFRED_NOBEL.displayName, 'JEFE ALFRED NOBEL');
  assert.equal(BOSS_KINDS.ALFRED_NOBEL.isFinal, false);
  assert.equal(BOSS_KINDS.PROFE_FER.displayName, 'Profe Fer');
  assert.equal(BOSS_KINDS.PROFE_FER.isFinal, true);

  // Unshielded player hit by 1 LETHAL_HEART -> immediate GAME_OVER
  const sim1 = new GameSimulation();
  sim1.startMission();
  sim1.state.enemies = [];
  sim1.state.player.hp = 200;
  sim1.state.player.shield = 0;
  sim1.state.projectiles.push({
    id: 9600,
    x: sim1.state.player.x,
    y: sim1.state.player.y,
    vx: 0,
    vy: 0,
    fromPlayer: false,
    damage: 9999,
    color: '#FF4F9A',
    radius: 14,
    lifeMs: 500,
    kind: 'LETHAL_HEART',
  });
  sim1.step(20, 4000);
  assert.equal(sim1.state.phase, 'GAME_OVER');
  assert.equal(sim1.state.player.hp, 0);

  // Shielded player hit by 1 LETHAL_HEART -> shield breaks & saves player once
  const sim2 = new GameSimulation();
  sim2.startMission();
  sim2.state.enemies = [];
  sim2.state.player.hp = 100;
  sim2.state.player.shield = 25;
  sim2.state.projectiles.push({
    id: 9601,
    x: sim2.state.player.x,
    y: sim2.state.player.y,
    vx: 0,
    vy: 0,
    fromPlayer: false,
    damage: 9999,
    color: '#FF4F9A',
    radius: 14,
    lifeMs: 500,
    kind: 'LETHAL_HEART',
  });
  sim2.step(20, 4020);
  assert.equal(sim2.state.phase, 'PLAYING');
  assert.equal(sim2.state.player.shield, 0);
  assert.equal(sim2.state.player.hp, 100);
});

test('Auto-fire setting shoots automatically without holding fire button on PC and Mobile', () => {
  const sim = new GameSimulation({
    initialSettings: { controlMode: 'PC', pcManualFire: false, mobileManualFire: false },
  });
  sim.startMission();
  sim.state.enemies = [{
    ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0),
    x: PLAYER_SPAWN_X + 200,
    y: PLAYER_SPAWN_Y,
  }];
  sim.step(20, 5000);
  assert.ok(sim.state.projectiles.some((p) => p.fromPlayer), 'PC auto-fire should shoot without holding click');

  sim.settings.controlMode = 'CELULAR';
  sim.state.projectiles = [];
  sim.step(250, 5300);
  assert.ok(sim.state.projectiles.some((p) => p.fromPlayer), 'Mobile auto-fire should shoot without touching FIRE button');
});

test('6th Laboratory (LAB ZETA - NOMENCLATURE) defines systematic, stock, and traditional names', () => {
  const zeta = LAB_DEFINITIONS.find((l) => l.type === 'NOMENCLATURE');
  assert.ok(zeta);
  assert.equal(zeta.code, 'LAB ZETA');
  assert.equal(LAB_DEFINITIONS.length, 6);
  assert.ok(NOMENCLATURE_COMPOUNDS.length >= 20);
  for (const c of NOMENCLATURE_COMPOUNDS) {
    assert.ok(c.formula && c.systematic && c.stock && c.traditional, `Incomplete nomenclature entry ${c.formula}`);
  }
});

test('pixelSprites and renderWorld execute safely for hero and all 7 zombie types', () => {
  assert.equal(getHeroSurvivorSprite(0), null);
  assert.equal(getGrassPatternCanvas(), null);
  assert.equal(getPixelTreeSprite(), null);
  assert.equal(getPixelTentSprite(), null);
  assert.equal(getPixelBushSprite(), null);

  const zombieKinds = [
    'ZOMBIE_SOLDIER',
    'TOXIC_ZOMBIE',
    'SPITTER_ZOMBIE',
    'FROST_ZOMBIE',
    'HAZMAT_BOMBER',
    'KAMIKAZE_ZOMBIE',
    'ZOMBIE_BRUTE',
  ];
  for (const kind of zombieKinds) {
    assert.equal(getZombiePixelSprite(kind, 0, false), null);
    assert.equal(getZombiePixelSprite(kind, 1, true), null);
  }

  const sim = new GameSimulation();
  sim.startMission();
  sim.state.enemies = zombieKinds.map((kind, idx) => ({
    ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0),
    id: 9900 + idx,
    kind,
    faction: 'ZOMBIE',
    x: PLAYER_SPAWN_X + (idx + 1) * 60,
    y: PLAYER_SPAWN_Y,
  }));

  const noop = () => {};
  const mockCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    lineCap: 'butt',
    lineDashOffset: 0,
    imageSmoothingEnabled: true,
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    rect: noop,
    fillRect: noop,
    strokeRect: noop,
    fill: noop,
    stroke: noop,
    setLineDash: noop,
    drawImage: noop,
    createPattern: () => null,
    measureText: (t) => ({ width: String(t).length * 8 }),
    fillText: noop,
  };

  assert.doesNotThrow(() => {
    renderWorld(mockCtx, 1280, 720, sim.state, 1500, { controlMode: 'PC', pcAimMode: 'MOUSE' }, { mouseScreen: { x: 640, y: 360 } });
  });
});

test('CoopManager serializers roundtrip enemies, projectiles, pickups, explosions, and room codes', () => {
  const code = generateRoomCode(() => 0.2);
  assert.equal(code.length, 6);
  assert.equal(normalizeRoomCode(' ab-c1 23 '), 'ABC123');

  const enemies = [{
    id: 42,
    kind: 'BOSS',
    faction: 'BOSS',
    bossKind: 'DALTON',
    x: 1234.56,
    y: 987.64,
    hp: 1850,
    maxHp: 2400,
    facingRight: true,
    shootCooldownMs: 320,
    walkPhase: 2.345,
    hitFlashMs: 45,
    forceFieldActive: true,
    forceFieldHp: 400,
    forceFieldMaxHp: 520,
    shieldRechargeMs: 0,
    abilityTimerMs: 1200,
    bohrOrbitAngle: 1.5,
  }];
  const roundEnemies = deserializeEnemies(serializeEnemies(enemies));
  assert.equal(roundEnemies.length, 1);
  assert.equal(roundEnemies[0].bossKind, 'DALTON');
  assert.equal(roundEnemies[0].forceFieldHp, 400);

  const projs = [{
    id: 77,
    x: 500.2,
    y: 600.8,
    vx: 420,
    vy: -120,
    fromPlayer: true,
    damage: 35,
    color: '#00E5FF',
    radius: 9,
    lifeMs: 1200,
    kind: 'ATOMIC_SPHERE',
    pierceChance: 0.25,
    ownerId: 'guest_1',
  }];
  const roundProjs = deserializeProjectiles(serializeProjectiles(projs));
  assert.equal(roundProjs.length, 1);
  assert.equal(roundProjs[0].kind, 'ATOMIC_SPHERE');
  assert.equal(roundProjs[0].ownerId, 'guest_1');

  const pickups = [{ id: 15, x: 400, y: 500, kind: 'ELEMENT_CAPSULE', elementSymbol: 'Au', ageMs: 300 }];
  const roundPickups = deserializePickups(serializePickups(pickups));
  assert.equal(roundPickups[0].elementSymbol, 'Au');

  const explosions = [{ id: 88, x: 100, y: 200, color: '#FF3D57', maxRadius: 110, ageMs: 50, durationMs: 420 }];
  const roundExp = deserializeExplosions(serializeExplosions(explosions));
  assert.equal(roundExp[0].maxRadius, 110);
});

test('Co-op Host simulates multi-target AI, processes guest shots/pickups, and keeps world live during modals', () => {
  let now = 1000;
  const sim = new GameSimulation({ nowFn: () => now });
  sim.startCoopMatch('HOST');
  sim.setCoopRemotePlayers([{
    userId: 'guest_1',
    playerName: 'Aliado',
    hero: 'DALTON',
    heroStyle: 'NEON_CYBER',
    x: 2650,
    y: 1200,
    displayX: 2650,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
  }]);

  // Modal open during active co-op combat blocks local input only, does NOT pause shared world
  sim.toggleSettings(true);
  assert.equal(sim.isLocalInputBlocked(), true);
  assert.equal(sim.isPaused(), false);
  sim.toggleSettings(false);

  // Zombie near guest moves toward guest (rightward) rather than distant Host at 1800
  const zombie = {
    ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0),
    id: 7100,
    kind: 'ZOMBIE_SOLDIER',
    hp: 100,
    maxHp: 100,
    x: 2280,
    y: 1200,
    shootCooldownMs: 99999,
  };
  sim.state.enemies = [zombie];
  sim.state.pickups = [{ id: 7200, x: 2390, y: 1200, kind: 'ELEMENT_CAPSULE', elementSymbol: 'He', ageMs: 0 }];

  sim.ingestCoopGuestEvents({
    shots: [{ x: 2260, y: 1200, vx: 800, vy: 0, damage: 45, kind: 'STANDARD', ownerId: 'guest_1' }],
    claimPickupIds: [7200],
  });
  assert.equal(sim.state.collectedElements.has('He'), true);
  assert.equal(sim.state.pickups.length, 0);

  now += 30;
  sim.step(30, now);
  const movedZ = sim.state.enemies.find((e) => e.id === 7100);
  assert.ok(movedZ.x > 2280, 'Zombie must chase nearer remote teammate');
  assert.ok(movedZ.hp < movedZ.maxHp, 'Ingested guest shot must hit enemy');
});

test('Co-op Guest emits shot/pickup callbacks, shares team kills/upgrades, and renders off-screen teammate waypoints', () => {
  let now = 2000;
  const sentShots = [];
  const claimedIds = [];
  const sim = new GameSimulation({
    nowFn: () => now,
    onCoopShotsFired: (shots) => sentShots.push(...shots),
    onCoopPickupClaimed: (id) => claimedIds.push(id),
  });
  sim.setCoopSession({ active: true, role: 'GUEST', status: 'LOBBY' });
  sim.setCoopRemotePlayers([{
    userId: 'host_1',
    playerName: 'Anfitrión',
    hero: 'COMMANDO',
    x: 3400,
    y: 1200,
    displayX: 3400,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
  }]);

  // Lobby snapshot -> must remain safely paused with zero enemies & full HP
  assert.equal(sim.isPaused(), true);
  sim.applyCoopWorldSnapshot({
    status: 'LOBBY',
    waveNumber: 1,
    enemiesDefeated: 0,
    score: 0,
    enemies: [],
    projectiles: [],
    pickups: [],
    explosions: [],
  });
  assert.equal(sim.isPaused(), true);
  assert.equal(sim.state.player.hp, 100);

  // Host starts match -> Guest enters Wave 1 PLAYING & receives shared team kills + upgrades
  sim.applyCoopWorldSnapshot({
    status: 'PLAYING',
    waveNumber: 2,
    waveRemainingToSpawn: 3,
    bossesDefeatedCount: 0,
    lastClearedBossWave: 0,
    enemiesDefeated: 14,
    score: 650,
    collectedElements: ['Li'],
    unlockedBossHeroes: [],
    enemies: [{ ...sim.spawnSingleZombieForWave(2, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 8801, x: PLAYER_SPAWN_X + 120, y: PLAYER_SPAWN_Y }],
    projectiles: [],
    pickups: [{ id: 8802, x: PLAYER_SPAWN_X, y: PLAYER_SPAWN_Y, kind: 'ELEMENT_CAPSULE', elementSymbol: 'Be', ageMs: 0 }],
    explosions: [],
  });
  assert.equal(sim.state.phase, 'PLAYING');
  assert.equal(sim.state.coopRoomStatus, 'PLAYING');
  assert.equal(sim.state.waveNumber, 2);
  assert.equal(sim.state.enemiesDefeated, 14);
  assert.equal(sim.state.score, 650);
  assert.equal(sim.state.pendingUpgradeCount, 1);
  assert.equal(sim.state.collectedElements.has('Li'), true);

  sim.setFiring(true);
  now += 25;
  sim.step(25, now);
  assert.ok(sentShots.length >= 1, 'Guest firing must queue shots to Host');
  assert.deepEqual(claimedIds, [8802]);
  assert.equal(sim.state.collectedElements.has('Be'), true);

  // Guest drops to 0 HP while Host is alive -> enters 12s downed state instead of GAME_OVER
  sim.state.player.hp = 0;
  now += 25;
  sim.step(25, now);
  assert.equal(sim.state.phase, 'PLAYING');
  assert.equal(sim.state.coopDownedMs, 12000);

  // Render world (including off-screen teammate waypoint arrow + redesigned field-outpost labs) + radar safely
  const noop = () => {};
  const mockCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '',
    textAlign: 'center', textBaseline: 'middle', lineCap: 'butt', lineDashOffset: 0, imageSmoothingEnabled: true,
    save: noop, restore: noop, scale: noop, translate: noop, rotate: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, bezierCurveTo: noop,
    arc: noop, ellipse: noop, roundRect: noop, rect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, setLineDash: noop, drawImage: noop, createPattern: () => null,
    measureText: (t) => ({ width: String(t).length * 8 }), fillText: noop,
  };
  assert.doesNotThrow(() => {
    renderWorld(mockCtx, 1280, 720, sim.state, 2000, { controlMode: 'PC' });
    renderRadarMap(mockCtx, 228, 148, sim.state, true);
  });

  // Host enters downed respawn countdown then revives after 12s
  sim.startCoopMatch('HOST');
  sim.setCoopRemotePlayers([{
    userId: 'guest_1',
    playerName: 'Aliado',
    hero: 'COMMANDO',
    x: 1900,
    y: 1200,
    displayX: 1900,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
  }]);
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;
  sim.state.player.hp = 0;
  sim.step(20, now + 20);
  assert.equal(sim.state.phase, 'PLAYING');
  assert.ok(sim.state.coopDownedMs > 11900);

  for (let i = 0; i < 300; i++) {
    now += 45;
    sim.step(45, now);
    if (sim.state.coopDownedMs === 0) break;
  }
  assert.equal(sim.state.coopDownedMs, 0);
  assert.ok(sim.state.player.hp > 0);
});

test('Co-op Lobby creates isolated world from zero, restores Solo progress on leave, and blocks global ranking sync', () => {
  let saveCalls = 0;
  let rankCalls = 0;
  const sim = new GameSimulation({
    onSaveProgress: () => { saveCalls += 1; },
    onSyncRanking: () => { rankCalls += 1; },
  });

  // Establish existing Solo progress
  sim.startMission();
  sim.state.waveNumber = 6;
  sim.state.enemiesDefeated = 55;
  sim.state.score = 4200;
  sim.state.collectedElements.add('Fe');
  sim.state.hasSavedProgress = true;

  // Enter Co-op LOBBY -> must preserve Solo snapshot, start at Wave 1 / 0 kills, and stay paused
  sim.setCoopSession({ active: true, role: 'HOST', status: 'LOBBY' });
  assert.equal(sim.isPaused(), true);
  assert.equal(sim.state.waveNumber, 1);
  assert.equal(sim.state.enemiesDefeated, 0);
  assert.equal(sim.state.collectedElements.size, 0);

  // Even calling step() while in LOBBY must not unpause or spawn kills/ranking
  sim.step(30, 5000);
  assert.equal(sim.isPaused(), true);
  assert.equal(rankCalls, 0);

  // Start Co-op match -> starts from zero Wave 1 and kills NEVER trigger ranking or solo save
  sim.startCoopMatch('HOST');
  assert.equal(sim.isPaused(), false);
  assert.equal(sim.state.waveNumber, 1);
  assert.equal(sim.state.enemiesDefeated, 0);
  assert.equal(sim.state.collectedElements.size, 0);

  const z = { ...sim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 9991, hp: 10, x: PLAYER_SPAWN_X + 60, y: PLAYER_SPAWN_Y };
  sim.state.enemies = [z];
  sim.state.projectiles = [{
    id: 9992, x: z.x - 4, y: z.y, vx: 500, vy: 0,
    fromPlayer: true, damage: 40, color: '#FFD54F', radius: 8, lifeMs: 400, kind: 'STANDARD',
  }];
  saveCalls = 0;
  rankCalls = 0;
  sim.step(20, 5100);
  assert.equal(sim.state.enemiesDefeated, 1);
  assert.equal(saveCalls, 0, 'Co-op kills must NOT overwrite Solo progress');
  assert.equal(rankCalls, 0, 'Co-op kills must NOT sync to global ranking');

  sim.toggleRegistry(true);
  assert.equal(rankCalls, 0, 'Opening ranking in Co-op must NOT sync Co-op stats');
  sim.toggleRegistry(false);

  // Leaving Co-op restores Solo progress cleanly
  sim.setCoopSession({ active: false, role: null });
  assert.equal(sim.state.coopActive, false);
  assert.equal(sim.state.waveNumber, 6);
  assert.equal(sim.state.enemiesDefeated, 55);
  assert.equal(sim.state.score, 4200);
  assert.equal(sim.state.collectedElements.has('Fe'), true);
});

test('Local Co-op player IDs stay distinct per tab/instance and CoopManager starts rooms in LOBBY ready state', async () => {
  const c1 = new CloudSyncService();
  const c2 = new CloudSyncService();
  assert.notEqual(c1.getCoopPlayerId(), c2.getCoopPlayerId());

  const mgr = new CoopManager(c1);
  const sim = new GameSimulation();
  const created = await mgr.createRoom(sim.state, 'HostTest');
  assert.equal(created.ok, true);
  assert.equal(mgr.status, 'LOBBY');
  assert.equal(mgr.isLobby(), true);
  assert.equal(mgr.ready, true);

  await mgr.startMatch(sim.state);
  assert.equal(mgr.status, 'PLAYING');
  assert.equal(mgr.isLobby(), false);
  await mgr.leaveRoom();
});

test('MQTT 3.1.1 packet helpers encode CONNECT/SUBSCRIBE/PUBLISH and decode chunked frames', () => {
  const conn = buildMqttConnectPacket('mc_test_123');
  assert.equal(conn[0], 0x10);
  const sub = buildMqttSubscribePacket(7, 'metalchem/coop/v1/CHEM42');
  assert.equal(sub[0], 0x82);

  const msg = { type: 'WORLD_STATE', senderId: 'host_1', payload: { status: 'PLAYING', text: '¡Química! ⚛' } };
  const json = JSON.stringify(msg);
  const pkt = buildMqttPublishPacket('metalchem/coop/v1/CHEM42', json);
  assert.equal(pkt[0], 0x30);

  // Concatenate two packets and slice across arbitrary boundary to verify partial-buffer parsing
  const combined = new Uint8Array(pkt.length * 2);
  combined.set(pkt, 0);
  combined.set(pkt, pkt.length);

  const firstChunk = combined.slice(0, pkt.length + 5);
  const res1 = parseMqttFrames(firstChunk);
  assert.equal(res1.packets.length, 1);
  assert.equal(res1.packets[0].type, 'PUBLISH');
  assert.equal(res1.packets[0].topic, 'metalchem/coop/v1/CHEM42');
  assert.deepEqual(JSON.parse(res1.packets[0].payloadText), msg);
  assert.equal(res1.consumed, pkt.length);

  const rest = firstChunk.slice(res1.consumed);
  assert.equal(rest.length, 5);
  const secondMerged = new Uint8Array(rest.length + (combined.length - firstChunk.length));
  secondMerged.set(rest, 0);
  secondMerged.set(combined.slice(firstChunk.length), rest.length);
  const res2 = parseMqttFrames(secondMerged);
  assert.equal(res2.packets.length, 1);
  assert.equal(res2.consumed, secondMerged.length);
  assert.deepEqual(JSON.parse(res2.packets[0].payloadText), msg);
});

test('CoopManager connects separate devices via cross-device relay handshake and starts together', async () => {
  const peers = [];
  const createMockRelay = (opts) => {
    const relay = {
      roomCode: opts.roomCode,
      connected: false,
      async connect() {
        this.connected = true;
        peers.push({ opts, relay });
        return true;
      },
      publish(msg) {
        const cloned = JSON.parse(JSON.stringify(msg));
        queueMicrotask(() => {
          for (const p of peers) {
            if (p.opts.roomCode === opts.roomCode && p.relay !== relay && p.relay.connected) {
              p.opts.onMessage(cloned);
            }
          }
        });
      },
      close() {
        this.connected = false;
      },
    };
    return relay;
  };

  const cHost = new CloudSyncService();
  const cGuest = new CloudSyncService();
  const hostSim = new GameSimulation();
  const guestSim = new GameSimulation();

  const hostMgr = new CoopManager(cHost, {
    relayFactory: createMockRelay,
    onGuestEvents: (ev) => hostSim.ingestCoopGuestEvents(ev),
  });
  const guestMgr = new CoopManager(cGuest, {
    relayFactory: createMockRelay,
    onWorldSnapshot: (snap) => guestSim.applyCoopWorldSnapshot(snap),
  });

  const created = await hostMgr.createRoom(hostSim.state, 'AnfitrionRemoto');
  assert.equal(created.ok, true);
  assert.equal(created.transport, 'relay');
  assert.equal(hostMgr.getActiveTransportLabel(), 'Multi-Dispositivo (En Línea)');

  guestSim.setCoopSession({ active: true, role: 'GUEST', status: 'LOBBY' });
  const joined = await guestMgr.joinRoom(created.roomCode, guestSim.state, 'InvitadoMovil');
  assert.equal(joined.ok, true);
  assert.equal(joined.transport, 'relay');
  assert.equal(joined.status, 'LOBBY');

  // Allow microtask delivery of PLAYER_STATE so Host sees Guest in lobby
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(hostMgr.getRemotePlayers().length, 1);
  assert.equal(hostMgr.getRemotePlayers()[0].playerName, 'InvitadoMovil');

  // Host starts match -> Guest transitions cleanly to PLAYING via relay
  hostSim.startCoopMatch('HOST');
  await hostMgr.startMatch(hostSim.state);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(guestMgr.status, 'PLAYING');
  assert.equal(guestSim.state.phase, 'PLAYING');

  await guestMgr.leaveRoom();
  await hostMgr.leaveRoom();
});

test('ARMOR upgrade during Co-op downed state keeps player downed until respawn timer finishes', () => {
  const sim = new GameSimulation();
  sim.startCoopMatch('HOST');
  sim.setCoopRemotePlayers([{
    userId: 'guest_1',
    playerName: 'Aliado',
    hero: 'COMMANDO',
    x: 1900,
    y: 1200,
    displayX: 1900,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
  }]);
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;
  sim.state.player.hp = 0;
  sim.step(20, 1000);
  assert.ok(sim.state.coopDownedMs > 0);
  assert.equal(sim.state.player.hp, 0);

  sim.state.pendingUpgradeCount = 1;
  sim.openNextUpgradeDraft();
  assert.equal(sim.state.pendingUpgradeChoices.length, 3);
  sim.selectUpgradeCard({
    id: 'armor_test',
    rarity: { id: 'RARO', label: 'RARO', color: '#00E5FF' },
    statKind: 'ARMOR',
    title: 'Placa Compuesta',
    badgeText: '+18 HP / ESC',
    description: '',
  });
  assert.equal(sim.state.player.maxHp, 118);
  assert.equal(sim.state.player.shield, 15);
  assert.equal(sim.state.player.hp, 0, 'ARMOR must not heal downed HP before respawn countdown completes');
});

test('Co-op upgrade draft pauses entire match until ALL players finish selecting their upgrades', () => {
  let hostNow = 1000;
  let guestNow = 1000;
  const hostSim = new GameSimulation({ nowFn: () => hostNow });
  const guestSim = new GameSimulation({ nowFn: () => guestNow });

  hostSim.startCoopMatch('HOST');
  hostSim.setCoopRemotePlayers([{
    userId: 'guest_1',
    playerName: 'Compa',
    hero: 'COMMANDO',
    x: 1900,
    y: 1200,
    displayX: 1900,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
    awaitingUpgrade: false,
  }]);

  guestSim.setCoopSession({ active: true, role: 'GUEST', status: 'LOBBY' });
  guestSim.setCoopRemotePlayers([{
    userId: 'host_1',
    playerName: 'Anfitrión',
    hero: 'COMMANDO',
    x: 1800,
    y: 1200,
    displayX: 1800,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
    awaitingUpgrade: false,
  }]);

  // Host gets 12 kills -> team upgrade round triggers (pendingUpgradeCount = 1, 1600ms alarm starts)
  hostSim.state.enemies = [];
  hostSim.state.waveRemainingToSpawn = 0;
  for (let i = 0; i < 12; i++) {
    const z = { ...hostSim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0), id: 6000 + i, kind: 'ZOMBIE_SOLDIER', hp: 10, x: PLAYER_SPAWN_X + 60, y: PLAYER_SPAWN_Y };
    hostSim.state.enemies.push(z);
    hostSim.state.projectiles.push({
      id: 6100 + i, x: z.x - 2, y: z.y, vx: 400, vy: 0,
      fromPlayer: true, damage: 50, color: '#FFD54F', radius: 8, lifeMs: 400, kind: 'STANDARD',
    });
  }
  hostNow += 20;
  hostSim.step(20, hostNow);
  assert.equal(hostSim.state.teamUpgradeRound, 1);
  assert.equal(hostSim.state.pendingUpgradeCount, 1);

  // Sync round=1 to Guest so Guest also enters the 1600ms alarm
  guestSim.applyCoopWorldSnapshot({
    status: 'PLAYING',
    waveNumber: 1,
    teamUpgradeRound: hostSim.state.teamUpgradeRound,
    coopUpgradePaused: hostSim.state.coopUpgradePaused,
    coopWaitingNames: hostSim.state.coopWaitingNames,
    enemiesDefeated: hostSim.state.enemiesDefeated,
    score: hostSim.state.score,
    enemies: [],
    projectiles: [],
    pickups: [],
    explosions: [],
  });
  assert.equal(guestSim.state.pendingUpgradeCount, 1);
  assert.ok(guestSim.state.upgradeAlertTimerMs > 0);

  // Advance Host past 1600ms -> Host upgrade modal opens and pauses world
  for (let i = 0; i < 45; i++) {
    hostNow += 40;
    hostSim.step(40, hostNow);
    if (hostSim.state.pendingUpgradeChoices.length > 0) break;
  }
  assert.equal(hostSim.state.pendingUpgradeChoices.length, 3);
  assert.equal(hostSim.isPaused(), true);
  assert.equal(hostSim.state.coopUpgradePaused, true);

  // Spawn an enemy and verify Host freezes it while paused
  hostSim.state.enemies = [{
    ...hostSim.spawnSingleZombieForWave(1, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 0),
    id: 6999, x: PLAYER_SPAWN_X + 250, y: PLAYER_SPAWN_Y, shootCooldownMs: 99999,
  }];
  const frozenX = hostSim.state.enemies[0].x;
  hostSim.setMoveKey('D', true);
  const frozenPlayerX = hostSim.state.player.x;
  hostNow += 40;
  hostSim.step(40, hostNow);
  assert.equal(hostSim.state.enemies[0].x, frozenX, 'Enemies must stay frozen during upgrade pause');
  assert.equal(hostSim.state.player.x, frozenPlayerX, 'Player must stay frozen during upgrade pause');

  // Even while Host already paused the match, Guest's 1600ms pre-upgrade alarm must still complete and open Guest's cards
  for (let i = 0; i < 45; i++) {
    guestNow += 40;
    guestSim.step(40, guestNow);
    if (guestSim.state.pendingUpgradeChoices.length > 0) break;
  }
  assert.equal(guestSim.state.pendingUpgradeChoices.length, 3, 'Guest alarm must finish and open draft even while Host paused');
  assert.equal(guestSim.isAwaitingLocalUpgrade(), true);

  // Host picks a card first, while Guest is still choosing -> match MUST stay paused!
  hostSim.selectUpgradeCard(hostSim.state.pendingUpgradeChoices[0]);
  hostSim.setCoopRemotePlayers([{
    userId: 'guest_1',
    playerName: 'Compa',
    hero: 'COMMANDO',
    x: 1900,
    y: 1200,
    displayX: 1900,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
    awaitingUpgrade: true,
  }]);
  assert.equal(hostSim.state.pendingUpgradeChoices.length, 0);
  assert.equal(hostSim.isPaused(), true, 'Host must stay paused until Compa finishes choosing');
  assert.equal(hostSim.state.coopUpgradePaused, true);
  assert.ok(hostSim.state.coopWaitingNames.includes('Compa'));

  // World still frozen while waiting for Compa
  hostNow += 40;
  hostSim.step(40, hostNow);
  assert.equal(hostSim.state.enemies[0].x, frozenX);

  // Guest selects card -> awaitingUpgrade becomes false -> Host unpauses cleanly
  guestSim.selectUpgradeCard(guestSim.state.pendingUpgradeChoices[0]);
  assert.equal(guestSim.isAwaitingLocalUpgrade(), false);
  hostSim.setCoopRemotePlayers([{
    userId: 'guest_1',
    playerName: 'Compa',
    hero: 'COMMANDO',
    x: 1900,
    y: 1200,
    displayX: 1900,
    displayY: 1200,
    hp: 100,
    maxHp: 100,
    alive: true,
    awaitingUpgrade: false,
  }]);
  assert.equal(hostSim.state.coopUpgradePaused, false);
  assert.equal(hostSim.isPaused(), false);
  hostNow += 40;
  hostSim.step(40, hostNow);
  assert.ok(hostSim.state.player.x > frozenPlayerX, 'Match must resume once all players chose upgrades');
});

test('Co-op Guest extrapolates enemies smoothly via vx/vy and deduplicates predicted csid bullets', () => {
  let now = 3000;
  const sim = new GameSimulation({ nowFn: () => now });
  sim.setCoopSession({ active: true, role: 'GUEST', status: 'PLAYING' });
  sim.applyCoopWorldSnapshot({
    status: 'PLAYING',
    waveNumber: 1,
    enemies: [{
      id: 7701,
      kind: 'ZOMBIE_SOLDIER',
      faction: 'ZOMBIE',
      x: 2200,
      y: 1200,
      vx: 100,
      vy: 0,
      hp: 100,
      maxHp: 100,
      facingRight: true,
      shootCooldownMs: 99999,
      walkPhase: 0,
      hitFlashMs: 0,
    }],
    projectiles: [],
    pickups: [],
    explosions: [],
  });

  // Guest extrapolates enemy velocity smoothly across local 60fps frames between Host ticks
  now += 50;
  sim.step(50, now);
  assert.ok(sim.state.enemies[0].x > 2204, `Expected Guest velocity extrapolation, got ${sim.state.enemies[0].x}`);

  // Guest predicts a local bullet via firing; if Host snapshot does not yet have its csid,
  // it persists briefly, and once Host confirms that csid, Guest deduplicates cleanly
  sim.setFiring(true);
  now += 20;
  sim.step(20, now);
  sim.setFiring(false);
  const firedBullet = sim.state.projectiles.find((p) => p.localPredicted && p.csid);
  assert.ok(firedBullet, 'Guest firing must attach localPredicted and csid');

  // Snapshot before Host received firedBullet.csid -> keep local predicted projectile once
  sim.applyCoopWorldSnapshot({
    status: 'PLAYING',
    waveNumber: 1,
    enemies: [],
    projectiles: [],
    pickups: [],
    explosions: [],
  });
  assert.equal(sim.state.projectiles.length, 1);

  // Snapshot after Host spawned & confirmed csid -> deduplicates to 1 projectile (Host authoritative copy)
  sim.applyCoopWorldSnapshot({
    status: 'PLAYING',
    waveNumber: 1,
    enemies: [],
    projectiles: [{
      id: 12,
      x: 1880,
      y: 1200,
      vx: 600,
      vy: 0,
      fromPlayer: true,
      damage: 25,
      color: '#FFD54F',
      radius: 6,
      lifeMs: 1050,
      kind: 'STANDARD',
      csid: firedBullet.csid,
    }],
    pickups: [],
    explosions: [],
  });
  assert.equal(sim.state.projectiles.length, 1);
  assert.equal(sim.state.projectiles[0].id, 12);
});

test('Compact serializers preserve enemy velocity & csid, and CoopManager dispatches instant GUEST_EVENTS and awaitingUpgrade', async () => {
  const cEnemies = encodeCompactEnemies([{ id: 5, kind: 'ZOMBIE_SOLDIER', x: 100, y: 200, vx: -85, vy: 42, hp: 50, maxHp: 50 }]);
  assert.equal(cEnemies[0].vx, -85);
  assert.equal(deserializeEnemies(cEnemies)[0].vy, 42);

  const cProj = encodeCompactProjectiles([{ id: 6, x: 10, y: 20, vx: 500, vy: 0, fromPlayer: true, damage: 20, csid: 'g_1_9' }]);
  assert.equal(deserializeProjectiles(cProj)[0].csid, 'g_1_9');
  assert.equal(deserializePickups(encodeCompactPickups([{ id: 7, x: 5, y: 6, kind: 'MEDKIT' }])).length, 1);
  assert.equal(deserializeExplosions(encodeCompactExplosions([{ id: 8, x: 5, y: 6, maxRadius: 90 }]))[0].maxRadius, 90);

  const peers = [];
  const createMockRelay = (opts) => ({
    roomCode: opts.roomCode,
    connected: false,
    async connect() {
      this.connected = true;
      peers.push({ opts, relay: this });
      return true;
    },
    publish(msg) {
      const cloned = JSON.parse(JSON.stringify(msg));
      queueMicrotask(() => {
        for (const p of peers) {
          if (p.opts.roomCode === opts.roomCode && p.relay !== this && p.relay.connected) {
            p.opts.onMessage(cloned);
          }
        }
      });
    },
    close() {
      this.connected = false;
    },
  });

  const cHost = new CloudSyncService();
  const cGuest = new CloudSyncService();
  const hostSim = new GameSimulation();
  const guestSim = new GameSimulation();
  const guestEventsReceived = [];

  const hostMgr = new CoopManager(cHost, {
    relayFactory: createMockRelay,
    rtcEnabled: false,
    onGuestEvents: (ev) => {
      guestEventsReceived.push(ev);
      hostSim.ingestCoopGuestEvents(ev);
    },
  });
  const guestMgr = new CoopManager(cGuest, {
    relayFactory: createMockRelay,
    rtcEnabled: false,
    onWorldSnapshot: (snap) => guestSim.applyCoopWorldSnapshot(snap),
  });

  const created = await hostMgr.createRoom(hostSim.state, 'Host');
  guestSim.setCoopSession({ active: true, role: 'GUEST', status: 'LOBBY' });
  await guestMgr.joinRoom(created.roomCode, guestSim.state, 'Guest');
  hostSim.startCoopMatch('HOST');
  await hostMgr.startMatch(hostSim.state);
  await new Promise((r) => setTimeout(r, 25));

  // Instant shot & pickup claim via queueGuestShots / queueGuestPickupClaim without waiting for player state throttle
  guestMgr.queueGuestShots([{ x: 1850, y: 1200, vx: 700, vy: 0, damage: 30, kind: 'STANDARD', csid: 'g_shot_1' }]);
  guestMgr.queueGuestPickupClaim(444);
  await new Promise((r) => setTimeout(r, 25));
  assert.ok(guestEventsReceived.some((ev) => ev.shots.some((s) => s.csid === 'g_shot_1')));
  assert.ok(guestEventsReceived.some((ev) => ev.claimPickupIds.includes(444)));

  // Upgrade modal open -> awaitingUpgrade propagates immediately to Host
  guestSim.state.pendingUpgradeCount = 1;
  guestSim.state.upgradeAlertTimerMs = 0;
  guestSim.openNextUpgradeDraft();
  await guestMgr.publishLocalPlayer(guestSim.state, 'Guest', true);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(hostMgr.getRemotePlayers()[0]?.awaitingUpgrade, true);

  await guestMgr.leaveRoom();
  await hostMgr.leaveRoom();
});

test('Laboratories are disabled in Co-op mode (Host & Guest) and remain fully enabled in Solo mode', () => {
  let now = 4000;
  const sim = new GameSimulation({ nowFn: () => now });
  const lab = sim.state.labs[0];

  // Solo mode: standing near a lab detects nearbyLab and allows entry
  sim.startMission();
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;
  sim.state.player.x = lab.x;
  sim.state.player.y = lab.y + 40;
  now += 20;
  sim.step(20, now);
  assert.equal(sim.state.nearbyLab?.type, lab.type);
  assert.equal(sim.interactWithNearbyLab(), true);
  assert.equal(sim.state.activeLab, lab.type);
  sim.closeActiveLab();

  // Co-op HOST mode: standing right on the lab keeps nearbyLab null and blocks entry
  sim.startCoopMatch('HOST');
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;
  sim.state.player.x = lab.x;
  sim.state.player.y = lab.y + 40;
  now += 20;
  sim.step(20, now);
  assert.equal(sim.state.nearbyLab, null);
  assert.equal(sim.interactWithNearbyLab(), false);
  assert.equal(sim.state.activeLab, null);

  // Co-op GUEST mode: also keeps nearbyLab null and blocks entry
  sim.setCoopSession({ active: true, role: 'GUEST', status: 'PLAYING' });
  sim.state.player.x = lab.x;
  sim.state.player.y = lab.y + 40;
  now += 20;
  sim.step(20, now);
  assert.equal(sim.state.nearbyLab, null);
  assert.equal(sim.interactWithNearbyLab(), false);
  assert.equal(sim.state.activeLab, null);

  // Render world & radar cleanly in Co-op with disabled labs
  const noop = () => {};
  const mockCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '',
    textAlign: 'center', textBaseline: 'middle', lineCap: 'butt', lineDashOffset: 0, imageSmoothingEnabled: true,
    save: noop, restore: noop, scale: noop, translate: noop, rotate: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, bezierCurveTo: noop,
    arc: noop, ellipse: noop, roundRect: noop, rect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, setLineDash: noop, drawImage: noop, createPattern: () => null,
    measureText: (t) => ({ width: String(t).length * 8 }), fillText: noop,
  };
  assert.doesNotThrow(() => {
    renderWorld(mockCtx, 1280, 720, sim.state, 4040, { controlMode: 'PC' });
    renderRadarMap(mockCtx, 228, 148, sim.state, true);
  });

  // Leaving Co-op restores Solo mode where laboratories are active again
  sim.setCoopSession({ active: false, role: null });
  sim.startMission();
  sim.state.enemies = [];
  sim.state.waveRemainingToSpawn = 0;
  sim.state.player.x = lab.x;
  sim.state.player.y = lab.y + 40;
  now += 20;
  sim.step(20, now);
  assert.equal(sim.state.nearbyLab?.type, lab.type);
  assert.equal(sim.interactWithNearbyLab(), true);
  assert.equal(sim.state.activeLab, lab.type);
});

test('Alfred Nobel throws telegraphed dynamite showing exact landing spot & damage radius before exploding, followed by Robot faction', () => {
  let now = 7000;
  const sfx = [];
  const sim = new GameSimulation({ nowFn: () => now, onPlaySfx: (e) => sfx.push(e) });
  sim.startMission();
  sim.state.waveNumber = 40;
  sim.state.waveRemainingToSpawn = 0;
  const nobelBoss = {
    id: 9801,
    kind: 'BOSS',
    faction: 'VAMPIRE',
    bossKind: 'ALFRED_NOBEL',
    x: sim.state.player.x + 280,
    y: sim.state.player.y,
    vx: 0,
    vy: 0,
    hp: 4500,
    maxHp: 4500,
    facingRight: false,
    shootCooldownMs: 0,
    patrolOriginX: sim.state.player.x + 280,
    patrolOriginY: sim.state.player.y,
    patrolAngle: 0,
    walkPhase: 0,
    hitFlashMs: 0,
    forceFieldActive: false,
    forceFieldHp: 0,
    forceFieldMaxHp: 0,
    shieldRechargeMs: 0,
    abilityTimerMs: 0,
    bohrOrbitAngle: 0,
  };
  sim.state.enemies = [nobelBoss];
  now += 20;
  sim.step(20, now);

  assert.ok(sfx.includes('DYNAMITE_THROW'), 'Alfred Nobel should emit dynamite throw SFX');
  assert.ok(sim.state.hazards.length >= 2, 'Alfred Nobel should telegraph dynamite hazards before explosion');
  const primaryHz = sim.state.hazards[0];
  assert.equal(primaryHz.targetX, sim.state.player.x);
  assert.equal(primaryHz.targetY, sim.state.player.y);
  assert.ok(primaryHz.radius >= 120, 'Hazard must expose explicit blast radius');
  assert.ok(primaryHz.fuseMs > 1000, 'Hazard must stay visible before detonation');

  // CoopManager hazard serialization roundtrip & guest snapshot sync
  const rawHazards = serializeHazards(sim.state.hazards);
  const decodedHazards = deserializeHazards(rawHazards);
  assert.equal(decodedHazards.length, sim.state.hazards.length);
  assert.equal(decodedHazards[0].radius, primaryHz.radius);
  assert.equal(decodedHazards[0].targetX, primaryHz.targetX);
  assert.equal(encodeCompactHazards(sim.state.hazards)[0].r, primaryHz.radius);

  // Player standing OUTSIDE blast radius takes 0 damage on detonation
  const simOut = new GameSimulation({ nowFn: () => 8000 });
  simOut.startMission();
  simOut.state.enemies = [];
  simOut.state.waveRemainingToSpawn = 0;
  simOut.state.player.hp = 100;
  simOut.state.hazards = [{
    id: 11,
    startX: simOut.state.player.x + 400,
    startY: simOut.state.player.y,
    targetX: simOut.state.player.x + 240,
    targetY: simOut.state.player.y,
    radius: 132,
    fuseMs: 10,
    totalFuseMs: 1450,
    damage: 28,
    color: '#FF7043',
    fromPlayer: false,
  }];
  simOut.step(20, 8020);
  assert.equal(simOut.state.hazards.length, 0);
  assert.equal(simOut.state.player.hp, 100, 'Player outside marked blast distance must take no damage');

  // Player standing INSIDE blast radius takes damage on detonation
  const simIn = new GameSimulation({ nowFn: () => 9000 });
  simIn.startMission();
  simIn.state.enemies = [];
  simIn.state.waveRemainingToSpawn = 0;
  simIn.state.player.hp = 100;
  simIn.state.hazards = [{
    id: 12,
    startX: simIn.state.player.x + 250,
    startY: simIn.state.player.y,
    targetX: simIn.state.player.x + 50,
    targetY: simIn.state.player.y,
    radius: 132,
    fuseMs: 10,
    totalFuseMs: 1450,
    damage: 28,
    color: '#FF7043',
    fromPlayer: false,
  }];
  simIn.step(20, 9020);
  assert.ok(simIn.state.player.hp < 100, 'Player inside marked blast distance must take dynamite damage');

  // Post-Alfred Nobel Robot faction + Alien UFO + Robot Mech sprite & renderer safety
  sim.state.bossesDefeatedCount = 4;
  const robotEnemy = sim.spawnSingleZombieForWave(41, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 4);
  assert.equal(robotEnemy.faction, 'ROBOT');
  assert.equal(getAlienUfoPixelSprite('ZOMBIE_SOLDIER', 0, false), null);
  assert.equal(getRobotMechPixelSprite('ZOMBIE_SOLDIER', 0, false), null);

  sim.state.enemies = [
    nobelBoss,
    robotEnemy,
    { ...robotEnemy, id: 9802, faction: 'ALIEN' },
  ];
  const noop = () => {};
  const mockCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '',
    textAlign: 'center', textBaseline: 'middle', lineCap: 'butt', lineDashOffset: 0, imageSmoothingEnabled: true,
    save: noop, restore: noop, scale: noop, translate: noop, rotate: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, bezierCurveTo: noop,
    arc: noop, ellipse: noop, roundRect: noop, rect: noop, fillRect: noop, strokeRect: noop,
    fill: noop, stroke: noop, setLineDash: noop, drawImage: noop, createPattern: () => null,
    measureText: (t) => ({ width: String(t).length * 8 }), fillText: noop,
  };
  assert.doesNotThrow(() => {
    renderWorld(mockCtx, 1280, 720, sim.state, now, { controlMode: 'PC' });
    renderRadarMap(mockCtx, 228, 148, sim.state, true);
  });
});

test('CloudSyncService enforces Google Sign-In with zero localStorage fallback for progress and leaderboard/{uid}', async () => {
  const cloud = new CloudSyncService();
  assert.equal(cloud.mode, 'firebase');
  assert.equal(cloud.getActiveUserId(), null, 'Unauthenticated user must never receive a local guest ID');
  assert.equal(cloud.getActiveUserLabel(), 'Sin sesión de Google');

  // Unauthenticated progress/leaderboard calls must reject cleanly without localStorage writes
  const prevStorage = globalThis.localStorage;
  const storageWrites = [];
  globalThis.localStorage = {
    getItem: () => null,
    setItem: (k, v) => storageWrites.push({ k, v }),
  };

  try {
    const loadedOut = await cloud.loadPlayerProgress();
    assert.equal(loadedOut, null);

    const savedOut = await cloud.savePlayerProgress({ currentWave: 5, score: 1500 });
    assert.equal(savedOut.ok, false);
    assert.equal(savedOut.requiresAuth, true);

    const rankOut = await cloud.syncRealtimeGlobalRank({
      fallbackPlayerName: 'Invitado',
      zombiesKilled: 20,
      waveReached: 3,
      score: 900,
      elementsUnlocked: 4,
    });
    assert.equal(rankOut.ok, false);
    assert.equal(rankOut.requiresAuth, true);

    const renameOut = await cloud.renameGlobalRankPlayer({
      newName: 'SinCuenta',
      zombiesKilled: 20,
      waveReached: 3,
      score: 900,
      elementsUnlocked: 4,
    });
    assert.equal(renameOut.ok, false);
    assert.equal(renameOut.requiresAuth, true);
    assert.equal(storageWrites.length, 0, 'Must never write progress or ranking to localStorage');
  } finally {
    globalThis.localStorage = prevStorage;
  }

  // Mock authenticated Google user + Firestore/Auth SDK handles to verify users/{uid} & leaderboard/{uid}
  const writtenDocs = new Map();
  let listenerQuery = null;
  let listenerCb = null;

  cloud.currentUser = {
    uid: 'google_uid_abc',
    displayName: 'Marie Curie',
    photoURL: 'https://lh3.googleusercontent.com/avatar.png',
    email: 'marie@example.com',
  };
  cloud._db = { __mockDb: true };
  cloud._fb = {
    fsMod: {
      doc: (_db, ...segs) => ({ path: segs.join('/') }),
      collection: (_db, name) => ({ collectionName: name }),
      where: (field, op, val) => ({ type: 'where', field, op, val }),
      orderBy: (field, dir) => ({ type: 'orderBy', field, dir }),
      limit: (n) => ({ type: 'limit', n }),
      query: (col, ...constraints) => ({ col, constraints }),
      serverTimestamp: () => 'SERVER_TS',
      getDoc: async (ref) => ({
        exists: () => writtenDocs.has(ref.path),
        data: () => writtenDocs.get(ref.path),
      }),
      setDoc: async (ref, data) => {
        writtenDocs.set(ref.path, { ...(writtenDocs.get(ref.path) || {}), ...data });
      },
      runTransaction: async (_db, fn) => {
        const tx = {
          get: async (ref) => ({
            exists: () => writtenDocs.has(ref.path),
            data: () => writtenDocs.get(ref.path),
          }),
          set: (ref, data) => {
            writtenDocs.set(ref.path, { ...(writtenDocs.get(ref.path) || {}), ...data });
          },
        };
        await fn(tx);
      },
      onSnapshot: (q, onNext) => {
        listenerQuery = q;
        listenerCb = onNext;
        return () => {};
      },
    },
  };

  assert.equal(cloud.getActiveUserId(), 'google_uid_abc');

  const saveRes = await cloud.savePlayerProgress({
    collectedElements: ['H', 'He', 'Li'],
    currentWave: 12,
    bossesDefeatedCount: 1,
    lastClearedBossWave: 10,
    score: 14500,
    enemiesDefeated: 180,
    upgradeTier: 4,
    nextUpgradeKillsTarget: 68,
    speedMultiplier: 1.15,
    damageMultiplier: 1.4,
    fireRateMultiplier: 1.2,
    luckBonus: 0.1,
    bonusMaxHp: 25,
    shield: 30,
    acquiredUpgrades: [],
    unlockedBossHeroes: ['DALTON'],
    activeHero: 'DALTON',
  });
  assert.equal(saveRes.ok, true);
  const storedProgress = writtenDocs.get('users/google_uid_abc');
  assert.ok(storedProgress, 'Progress must save directly under users/{uid}');
  assert.equal(storedProgress.uid, 'google_uid_abc');
  assert.equal(storedProgress.currentWave, 12);
  assert.equal(storedProgress.score, 14500);
  assert.deepEqual(storedProgress.unlockedBossHeroes, ['DALTON']);

  const loadedProgress = await cloud.loadPlayerProgress();
  assert.equal(loadedProgress.currentWave, 12);
  assert.equal(loadedProgress.score, 14500);

  // Ranking listener queries leaderboard ordered by score desc
  cloud._startRankingListener();
  assert.equal(listenerQuery.col.collectionName, 'leaderboard');
  assert.deepEqual(
    listenerQuery.constraints.find((c) => c.type === 'orderBy'),
    { type: 'orderBy', field: 'score', dir: 'desc' }
  );

  await cloud.syncRealtimeGlobalRank({
    fallbackPlayerName: 'Marie Curie',
    zombiesKilled: 180,
    waveReached: 12,
    score: 14500,
    elementsUnlocked: 3,
  });
  const rankDoc = writtenDocs.get('leaderboard/google_uid_abc');
  assert.ok(rankDoc, 'Leaderboard entry must save under leaderboard/{uid}');
  assert.equal(rankDoc.uid, 'google_uid_abc');
  assert.equal(rankDoc.displayName, 'Marie Curie');
  assert.equal(rankDoc.photoURL, 'https://lh3.googleusercontent.com/avatar.png');
  assert.equal(rankDoc.score, 14500);

  // Simulate real-time snapshot delivery from leaderboard collection
  listenerCb({
    docs: [
      { id: 'other_uid', data: () => ({ uid: 'other_uid', displayName: 'Niels Bohr', photoURL: null, score: 25000, zombiesKilled: 220, waveReached: 20, elementsUnlocked: 40 }) },
      { id: 'google_uid_abc', data: () => rankDoc },
    ],
  });
  assert.equal(cloud.records.length, 2);
  assert.equal(cloud.records[0].score, 25000);
  assert.equal(cloud.records[1].displayName, 'Marie Curie');
});

test('CloudSyncService uses Android CredentialManager WebView bridge when available', async () => {
  const prevWindow = globalThis.window;
  let capturedCredentialToken = null;
  const mockWin = {
    AndroidGoogleAuth: {
      isAvailable: () => true,
      signIn: () => {
        queueMicrotask(() => {
          mockWin.__onAndroidGoogleAuthResult(JSON.stringify({ ok: true, idToken: 'fake_google_id_token_123' }));
        });
      },
      signOut: () => {},
    },
  };
  globalThis.window = mockWin;

  try {
    const cloud = new CloudSyncService();
    cloud._auth = { __mockAuth: true };
    cloud._db = null;
    cloud._fb = {
      authMod: {
        GoogleAuthProvider: {
          credential: (idToken) => ({ providerId: 'google.com', idToken }),
        },
        signInWithCredential: async (_auth, cred) => {
          capturedCredentialToken = cred.idToken;
          return {
            user: {
              uid: 'apk_google_uid',
              displayName: 'Jugador APK',
              photoURL: 'https://lh3.googleusercontent.com/apk.png',
            },
          };
        },
        signOut: async () => {},
      },
    };

    const res = await cloud.signInWithGoogle();
    assert.equal(res.ok, true);
    assert.equal(capturedCredentialToken, 'fake_google_id_token_123');
    assert.equal(cloud.getActiveUserId(), 'apk_google_uid');
    assert.equal(cloud.getActiveUserLabel(), 'Jugador APK');
  } finally {
    globalThis.window = prevWindow;
  }
});

test('Settings toggle auto-pauses/resumes, resetToStartScreen returns to BRIEFING, and all 6 labs render optimized layouts', async () => {
  const { LabModalController } = await import('../js/labsUi.js');
  const sim = new GameSimulation();
  sim.startMission();
  sim.state.hasSavedProgress = true;
  sim.state.collectedElements = new Set(['H', 'O', 'C', 'Na', 'Cl', 'Fe']);
  assert.equal(sim.isPaused(), false);

  // Opening Settings auto-pauses; closing Settings auto-resumes without a resume button
  sim.toggleSettings(true);
  assert.equal(sim.state.showSettings, true);
  assert.equal(sim.isPaused(), true);
  sim.toggleSettings(false);
  assert.equal(sim.state.showSettings, false);
  assert.equal(sim.isPaused(), false);

  // Long inactivity resets to start screen while preserving cloud-save availability
  sim.resetToStartScreen();
  assert.equal(sim.state.phase, 'BRIEFING');
  assert.equal(sim.state.hasSavedProgress, true);

  sim.state.collectedElements = new Set(['H', 'O', 'C', 'Na', 'Cl', 'Fe']);

  // Verify all 6 labs render cleanly with split/grid classes
  const fakeContainer = {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const labsCtrl = new LabModalController(fakeContainer, {
    onRewardWeapon: () => {},
    onClose: () => {},
  });

  labsCtrl.render('PERIODIC_TABLE', sim.state);
  assert.ok(fakeContainer.innerHTML.includes('lab-split-alpha'));
  labsCtrl.render('BALANCER', sim.state);
  assert.ok(fakeContainer.innerHTML.includes('lab-split-two'));
  labsCtrl.render('REACTIONS_MOLAR', sim.state);
  assert.ok(fakeContainer.innerHTML.includes('lab-split-two'));
  labsCtrl.render('CHEM_CHALLENGE', sim.state);
  assert.ok(fakeContainer.innerHTML.includes('lab-delta-compact'));
  labsCtrl.render('ELEMENT_VAULT', sim.state);
  assert.ok(fakeContainer.innerHTML.includes('vault-grid'));
  labsCtrl.render('NOMENCLATURE', sim.state);
  assert.ok(fakeContainer.innerHTML.includes('nom-grid'));
});

test('Boss skins (Profe Fer solo reference & Dalton/Schrödinger/Bohr/Nobel scientist skins) and Vampire faction skins bake and render cleanly', () => {
  const prevDoc = globalThis.document;
  const paintedPixels = new Map();
  globalThis.document = {
    createElement: (tag) => {
      if (tag !== 'canvas') return {};
      let w = 1;
      let h = 1;
      const pixels = [];
      const canvas = {
        get width() { return w; },
        set width(val) { w = val; },
        get height() { return h; },
        set height(val) { h = val; },
        getContext: () => ({
          fillStyle: '',
          fillRect: (x, y, rw, rh) => pixels.push({ x, y, rw, rh }),
        }),
      };
      paintedPixels.set(canvas, pixels);
      return canvas;
    },
  };

  try {
    const bossKinds = ['DALTON', 'SCHRODINGER', 'BOHR', 'ALFRED_NOBEL', 'PROFE_FER'];
    for (const bk of bossKinds) {
      for (const f of [0, 1]) {
        const sprite = getBossPixelSprite(bk, f, false);
        assert.ok(sprite && sprite.width >= 22 && sprite.height >= 24, `Boss sprite ${bk} frame ${f} must bake`);
        assert.ok((paintedPixels.get(sprite)?.length || 0) > 40, `Boss sprite ${bk} frame ${f} must paint pixels`);
        const flashSprite = getBossPixelSprite(bk, f, true);
        assert.ok(flashSprite && flashSprite.width === sprite.width);
      }
    }

    const vampireKinds = [
      'ZOMBIE_SOLDIER',
      'TOXIC_ZOMBIE',
      'SPITTER_ZOMBIE',
      'FROST_ZOMBIE',
      'HAZMAT_BOMBER',
      'KAMIKAZE_ZOMBIE',
      'ZOMBIE_BRUTE',
    ];
    for (const vk of vampireKinds) {
      for (const f of [0, 1]) {
        const sprite = getVampirePixelSprite(vk, f, false);
        assert.ok(sprite && sprite.width === 20 && sprite.height >= 12, `Vampire sprite ${vk} frame ${f} must bake`);
        assert.ok((paintedPixels.get(sprite)?.length || 0) > 25, `Vampire sprite ${vk} frame ${f} must paint pixels`);
        const flashSprite = getVampirePixelSprite(vk, f, true);
        assert.ok(flashSprite && flashSprite.width === sprite.width);
      }
    }

    // Render all 5 bosses, all 7 vampire enemy variants, and every playable boss hero via renderWorld
    const sim = new GameSimulation();
    sim.startMission();
    const noop = () => {};
    const drawnSprites = [];
    const mockCtx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '',
      textAlign: 'center', textBaseline: 'middle', lineCap: 'butt', lineDashOffset: 0, imageSmoothingEnabled: true,
      save: noop, restore: noop, scale: noop, translate: noop, rotate: noop,
      beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, bezierCurveTo: noop,
      arc: noop, ellipse: noop, roundRect: noop, rect: noop, fillRect: noop, strokeRect: noop,
      fill: noop, stroke: noop, setLineDash: noop,
      drawImage: (img) => drawnSprites.push(img),
      createPattern: () => null,
      measureText: (t) => ({ width: String(t).length * 8 }), fillText: noop,
    };

    sim.state.enemies = [
      ...bossKinds.map((bk, idx) => ({
        ...sim.spawnBoss(bk, PLAYER_SPAWN_X + 80 + idx * 40, PLAYER_SPAWN_Y, (idx + 1) * 10),
        id: 9500 + idx,
      })),
      ...vampireKinds.map((vk, idx) => ({
        ...sim.spawnSingleZombieForWave(35, PLAYER_SPAWN_X, PLAYER_SPAWN_Y, 3),
        id: 9600 + idx,
        kind: vk,
        faction: 'VAMPIRE',
        x: PLAYER_SPAWN_X + 60 + idx * 35,
        y: PLAYER_SPAWN_Y + 60,
      })),
    ];

    for (const heroId of bossKinds) {
      sim.state.unlockedBossHeroes.add(heroId);
      assert.equal(sim.selectPlayableHero(heroId), true);
      assert.doesNotThrow(() => {
        renderWorld(mockCtx, 1280, 720, sim.state, 3500, { controlMode: 'PC' });
      });
    }
    assert.ok(drawnSprites.length >= 12, 'Expected sprites to be drawn for bosses, vampires, and boss hero');
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Articulated hero bodies, pine tree decor, pickups, and upgraded labs render cleanly for both aim directions', () => {
  const prevDoc = globalThis.document;
  const paintedPixels = new Map();
  globalThis.document = {
    createElement: (tag) => {
      if (tag !== 'canvas') return {};
      let w = 1;
      let h = 1;
      const pixels = [];
      const canvas = {
        get width() { return w; },
        set width(val) { w = val; },
        get height() { return h; },
        set height(val) { h = val; },
        getContext: () => ({
          fillStyle: '',
          fillRect: (x, y, rw, rh) => pixels.push({ x, y, rw, rh }),
        }),
      };
      paintedPixels.set(canvas, pixels);
      return canvas;
    },
  };

  try {
    const pine = getPixelPineTreeSprite();
    assert.ok(pine && pine.width >= 16 && pine.height >= 16, 'Pine tree sprite should bake');

    const allHeroes = ['COMMANDO', 'DALTON', 'SCHRODINGER', 'BOHR', 'ALFRED_NOBEL', 'PROFE_FER'];
    for (const heroId of allHeroes) {
      for (const f of [0, 1]) {
        const body = getHeroBodyPixelSprite(heroId, f, false);
        assert.ok(body && body.width >= 16 && body.height >= 18, `Hero body ${heroId} frame ${f} must bake`);
      }
    }

    assert.ok(JUNGLE_DECOR.length >= 80, 'Expanded jungle decor should have >= 80 props');
    const decorKinds = new Set(JUNGLE_DECOR.map((d) => d.kind));
    for (const req of ['PALM_TREE', 'PINE_TREE', 'FERN_PATCH', 'MOSS_ROCKS', 'FLOWER_BED', 'WATER_PUDDLE', 'RUIN_PILLAR', 'CAMP_TORCH']) {
      assert.ok(decorKinds.has(req), `Missing decor kind ${req}`);
    }

    const sim = new GameSimulation();
    sim.startMission();
    const noop = () => {};
    let drawCalls = 0;
    const mockCtx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '',
      textAlign: 'center', textBaseline: 'middle', lineCap: 'butt', lineDashOffset: 0, imageSmoothingEnabled: true,
      save: noop, restore: noop, scale: noop, translate: noop, rotate: noop,
      beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, bezierCurveTo: noop,
      arc: noop, ellipse: noop, roundRect: noop, rect: noop, fillRect: noop, strokeRect: noop,
      fill: noop, stroke: noop, setLineDash: noop,
      drawImage: () => { drawCalls += 1; },
      createPattern: () => null,
      measureText: (t) => ({ width: String(t).length * 8 }), fillText: noop,
    };

    // Place pickups near player and test rendering across all 6 heroes aiming left & right, and near each lab
    sim.state.pickups = [
      { id: 1, x: PLAYER_SPAWN_X + 55, y: PLAYER_SPAWN_Y, kind: 'ELEMENT_CAPSULE', elementSymbol: 'Au', atomicNumber: 79, radius: 18 },
      { id: 2, x: PLAYER_SPAWN_X - 55, y: PLAYER_SPAWN_Y, kind: 'MEDKIT', healAmount: 24, radius: 16 },
    ];
    sim.state.muzzleFlashMs = 80;

    for (const heroId of allHeroes) {
      if (heroId !== 'COMMANDO') {
        sim.state.unlockedBossHeroes.add(heroId);
      }
      assert.equal(sim.selectPlayableHero(heroId), true);
      for (const aim of [0, Math.PI]) {
        sim.state.player.aimAngleRad = aim;
        assert.doesNotThrow(() => {
          renderWorld(mockCtx, 1280, 720, sim.state, 4200, { controlMode: 'PC' });
        });
      }
    }

    // Pan camera across each lab to exercise all 6 upgraded laboratory exteriors
    for (const lab of LAB_DEFINITIONS) {
      sim.state.player.x = lab.x;
      sim.state.player.y = lab.y + 80;
      assert.doesNotThrow(() => {
        renderWorld(mockCtx, 1280, 720, sim.state, 4200, { controlMode: 'PC' });
      });
    }
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Parenthetical unlock/wave details are removed and only upgrade modal is a floating window', async () => {
  for (let tier = 0; tier <= 5; tier += 1) {
    const desc = bossTierDescription(tier);
    assert.ok(desc.length > 5);
    assert.ok(!/\(Z[≤\s\d]/i.test(desc), `Unexpected (Z...) detail in tier ${tier}: ${desc}`);
    assert.ok(!/\(Ol\./i.test(desc), `Unexpected (Ol.) detail in tier ${tier}: ${desc}`);
  }

  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const labsJs = fs.readFileSync(new URL('../js/labsUi.js', import.meta.url), 'utf8');

  assert.ok(html.includes('class="briefing-shell"'), 'Start menu should wrap columns in .briefing-shell');
  assert.ok(!/\(Z[\s≤\d]|Ol\.\s*\d+|Zombies → Aliens/i.test(html), 'index.html should not have parenthetical unlock/wave tags');
  assert.ok(!/\(Oleada\s+\d+\)|\(Ol\.\d+\)|\(Z≤/.test(labsJs), 'labsUi.js should not display parenthetical element/wave unlock tags');
  assert.ok(css.includes('#upgrade-modal.modal-backdrop'), 'Upgrade modal should have scoped floating backdrop styling');
  assert.ok(css.includes('#upgrade-modal .upgrade-panel'), 'Upgrade modal should have scoped floating panel styling');
});

test('Main screen includes web-only Android APK download link pointing to GitHub Release', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const appJs = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

  const anchorMatch = html.match(/<a\b[^>]*id="btn-download-apk"[^>]*>([\s\S]*?)<\/a>/);
  assert.ok(anchorMatch, 'Expected <a id="btn-download-apk"> in index.html');
  const openTag = anchorMatch[0].slice(0, anchorMatch[0].indexOf('>') + 1);
  assert.ok(
    openTag.includes('href="https://github.com/juanfernanq123-droid/game/releases/download/v1.0.0/MetalChem.apk"'),
    'APK link href must match GitHub Release APK URL',
  );
  assert.ok(/(?:^|\s)download(?:\s*=|\s|>)/i.test(openTag), 'APK link must include download attribute');
  assert.ok(!/target\s*=\s*["']_blank["']/i.test(openTag), 'APK link must not use target="_blank"');
  assert.ok(anchorMatch[1].includes('Descargar App Android (APK)'), 'APK link must show exact requested label');
  assert.ok(anchorMatch[1].includes('<svg'), 'APK link must include Android/download icon');
  assert.ok(css.includes('.btn-apk-download'), 'Expected .btn-apk-download styles');
  assert.ok(appJs.includes("const isInsideAndroidApk ="), 'Expected APK WebView detection in app.js');
  assert.ok(appJs.includes("apkBtn.classList.toggle('hidden', isInsideAndroidApk)"), 'APK link must hide inside APK');
});

test('Start menu fits completely on mobile landscape and APK WebView locks textZoom', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const kt = fs.readFileSync(new URL('../../app/src/main/java/com/example/MainActivity.kt', import.meta.url), 'utf8');

  assert.ok(css.includes('@media (max-height: 540px)'), 'Expected compact briefing media query for short landscape screens');
  assert.ok(css.includes('@media (max-height: 345px)'), 'Expected extra-short landscape fallback for mobile browser bars');
  assert.ok(
    css.includes('#app-root.force-landscape .briefing-actions-secondary {\n  grid-template-columns: repeat(4, minmax(0, 1fr));'),
    'Forced-landscape briefing should place secondary actions in a single 4-column row',
  );
  assert.ok(
    css.includes('flex: 1 1 0;'),
    'Briefing banner should flex-shrink cleanly on short mobile viewports',
  );
  assert.ok(kt.includes('textZoom = 100'), 'Android WebView should lock textZoom to 100 to prevent menu overflow');
});



