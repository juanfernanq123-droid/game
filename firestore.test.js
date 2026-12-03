const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated user cannot read or write ranking, records, or progress", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(
    unauthDb.collection("ranking").where("zombiesKilled", ">=", 0).orderBy("zombiesKilled", "desc").get()
  );
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("zombie_records").get());
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("progress").doc("current").get());
});

test("Global ranking: all signed-in players can read, each owns one entry, no deletes, rename & upward sync work", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = new Date(Date.now() - 5000);

  const aliceRankRef = aliceDb.collection("ranking").doc(ALICE_UID);
  const bobRankRef = bobDb.collection("ranking").doc(BOB_UID);

  // Alice and Bob each create their single ranking doc
  await assertSucceeds(
    aliceRankRef.set({
      userId: ALICE_UID,
      playerName: "Marco",
      zombiesKilled: 12,
      waveReached: 2,
      score: 1400,
      elementsUnlocked: 3,
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    bobRankRef.set({
      userId: BOB_UID,
      playerName: "Fio",
      zombiesKilled: 10,
      waveReached: 2,
      score: 1100,
      elementsUnlocked: 2,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Bob automatically surpasses Alice at 13 kills
  await assertSucceeds(
    bobRankRef.update({
      zombiesKilled: 13,
      waveReached: 3,
      score: 1650,
      elementsUnlocked: 4,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Bob renames only his own playerName
  await assertSucceeds(
    bobRankRef.update({
      playerName: "Fio Germi",
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Alice can read the shared global ranking
  await assertSucceeds(
    aliceDb.collection("ranking").where("zombiesKilled", ">=", 0).orderBy("zombiesKilled", "desc").get()
  );

  // Cannot decrease zombiesKilled
  await assertFails(
    bobRankRef.update({
      zombiesKilled: 5,
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Nobody can delete ranking entries (not even owner)
  await assertFails(aliceRankRef.delete());
  await assertFails(bobRankRef.delete());

  // Alice cannot write or rename Bob's ranking entry or create a second doc with arbitrary ID
  await assertFails(
    aliceDb.collection("ranking").doc(BOB_UID).update({
      playerName: "Hijacked",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    aliceDb.collection("ranking").doc("alice_second_entry").set({
      userId: ALICE_UID,
      playerName: "Alt",
      zombiesKilled: 99,
      waveReached: 5,
      score: 9900,
      elementsUnlocked: 10,
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("Authenticated owner can save and restore cloud player progress including unlockedBossHeroes", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const progressRef = aliceDb.collection("users").doc(ALICE_UID).collection("progress").doc("current");
  const now = new Date(Date.now() - 2000);

  await assertSucceeds(
    progressRef.set({
      userId: ALICE_UID,
      collectedElements: ["H", "O", "C"],
      currentWave: 11,
      bossesDefeatedCount: 1,
      lastClearedBossWave: 10,
      score: 6500,
      enemiesDefeated: 84,
      upgradeTier: 2,
      nextUpgradeKillsTarget: 110,
      speedMultiplier: 1.05,
      damageMultiplier: 1.15,
      fireRateMultiplier: 1.0,
      luckBonus: 0.02,
      bonusMaxHp: 10,
      shield: 15,
      acquiredUpgrades: ["COMUN|SPEED|Botas Tácticas|+5% VEL|+5% Velocidad de movimiento"],
      unlockedBossHeroes: ["DALTON"],
      activeHero: "DALTON",
      updatedAt: now,
    })
  );

  await assertSucceeds(progressRef.get());

  // Cannot write to arbitrary progress doc ID
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("progress").doc("other").set({
      userId: ALICE_UID,
      collectedElements: [],
      currentWave: 1,
      bossesDefeatedCount: 0,
      lastClearedBossWave: 0,
      score: 0,
      enemiesDefeated: 0,
      upgradeTier: 0,
      nextUpgradeKillsTarget: 12,
      speedMultiplier: 1.0,
      damageMultiplier: 1.0,
      fireRateMultiplier: 1.0,
      luckBonus: 0.0,
      bonusMaxHp: 0,
      shield: 0,
      acquiredUpgrades: [],
      updatedAt: now,
    })
  );
});

test("Cross-user access on personal progress is strictly denied", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("users").doc(BOB_UID).collection("progress").doc("current").set({
      userId: BOB_UID,
      collectedElements: ["H"],
      currentWave: 4,
      bossesDefeatedCount: 0,
      lastClearedBossWave: 0,
      score: 500,
      enemiesDefeated: 12,
      upgradeTier: 0,
      nextUpgradeKillsTarget: 12,
      speedMultiplier: 1.0,
      damageMultiplier: 1.0,
      fireRateMultiplier: 1.0,
      luckBonus: 0.0,
      bonusMaxHp: 0,
      shield: 0,
      acquiredUpgrades: [],
      updatedAt: new Date(Date.now() - 10000),
    });
  });

  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  await assertFails(aliceDb.collection("users").doc(BOB_UID).collection("progress").doc("current").get());
});

test("Co-op rooms: host owns room state, guests join and write only their own player state", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 2000);
  const roomCode = "CHEM42";

  await assertFails(unauthDb.collection("coop_rooms").doc(roomCode).get());

  // Alice creates the room as host in LOBBY state
  await assertSucceeds(
    aliceDb.collection("coop_rooms").doc(roomCode).set({
      roomCode,
      hostId: ALICE_UID,
      hostName: "Marco",
      status: "LOBBY",
      waveNumber: 1,
      waveRemainingToSpawn: 6,
      bossesDefeatedCount: 0,
      lastClearedBossWave: 0,
      enemiesDefeated: 0,
      score: 0,
      worldTick: 1,
      collectedElements: [],
      unlockedBossHeroes: [],
      bannerAnnouncement: "",
      enemiesJson: "[]",
      projectilesJson: "[]",
      pickupsJson: "[]",
      explosionsJson: "[]",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Bob can read room and write his own player doc
  await assertSucceeds(bobDb.collection("coop_rooms").doc(roomCode).get());
  await assertSucceeds(
    bobDb.collection("coop_rooms").doc(roomCode).collection("players").doc(BOB_UID).set({
      userId: BOB_UID,
      playerName: "Fio",
      hero: "COMMANDO",
      heroStyle: "NEON_CYBER",
      x: 1850,
      y: 1210,
      vx: 0,
      vy: 0,
      aimAngleRad: 0,
      facingRight: true,
      hp: 100,
      maxHp: 100,
      shield: 0,
      heroShieldActive: false,
      heroShieldHp: 0,
      heroShieldMaxHp: 0,
      muzzleFlashMs: 0,
      walkAnimPhase: 0,
      kills: 0,
      alive: true,
      ready: true,
      pendingShotsJson: "[]",
      claimPickupIdsJson: "[]",
      updatedAt: now,
    })
  );

  // Bob CANNOT overwrite Alice's room world state or Alice's player doc
  await assertFails(
    bobDb.collection("coop_rooms").doc(roomCode).update({
      waveNumber: 99,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    bobDb.collection("coop_rooms").doc(roomCode).collection("players").doc(ALICE_UID).update({
      hp: 0,
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

