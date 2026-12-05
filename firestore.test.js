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

test("Unauthenticated user cannot read or write leaderboard or users/{uid} progress", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(
    unauthDb.collection("leaderboard").where("score", ">=", 0).orderBy("score", "desc").get()
  );
  await assertFails(unauthDb.collection("leaderboard").doc(ALICE_UID).get());
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(unauthDb.collection("users").get());
  await assertFails(
    unauthDb.collection("leaderboard").doc(ALICE_UID).set({
      uid: ALICE_UID,
      displayName: "Anon",
      photoURL: null,
      score: 9999,
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("Global leaderboard/{uid}: signed-in players read sorted by score, own one entry, no deletes, score never decreases", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = new Date(Date.now() - 5000);

  const aliceRef = aliceDb.collection("leaderboard").doc(ALICE_UID);
  const bobRef = bobDb.collection("leaderboard").doc(BOB_UID);

  await assertSucceeds(
    aliceRef.set({
      uid: ALICE_UID,
      displayName: "Marco Rossi",
      photoURL: "https://example.com/marco.png",
      score: 1400,
      zombiesKilled: 12,
      waveReached: 2,
      elementsUnlocked: 3,
      createdAt: created,
      updatedAt: created,
    })
  );

  await assertSucceeds(
    bobRef.set({
      uid: BOB_UID,
      displayName: "Fio Germi",
      photoURL: null,
      score: 1100,
      zombiesKilled: 10,
      waveReached: 2,
      elementsUnlocked: 2,
      createdAt: created,
      updatedAt: created,
    })
  );

  // Bob surpasses Alice in score
  await assertSucceeds(
    bobRef.update({
      score: 2650,
      zombiesKilled: 18,
      waveReached: 3,
      elementsUnlocked: 4,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Bob renames his displayName
  await assertSucceeds(
    bobRef.update({
      displayName: "Fio Pro",
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Signed-in Alice queries leaderboard ordered by score desc
  const snap = await assertSucceeds(
    aliceDb.collection("leaderboard").where("score", ">=", 0).orderBy("score", "desc").get()
  );
  if (snap.docs[0].id !== BOB_UID) {
    throw new Error("Expected Bob at rank #1 by score");
  }

  // Unfiltered leaderboard query must fail (rules are not filters)
  await assertFails(aliceDb.collection("leaderboard").get());

  // Cannot decrease score
  await assertFails(
    bobRef.update({
      score: 500,
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Future timestamp tampering rejected
  await assertFails(
    bobRef.update({
      score: 3000,
      updatedAt: new Date(Date.now() + 60000),
    })
  );

  // Nobody can delete leaderboard entries
  await assertFails(aliceRef.delete());
  await assertFails(bobRef.delete());

  // Cross-user tampering & duplicate doc rejected
  await assertFails(
    aliceDb.collection("leaderboard").doc(BOB_UID).update({
      displayName: "Hijacked",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    aliceDb.collection("leaderboard").doc("alice_alt").set({
      uid: ALICE_UID,
      displayName: "Alt",
      score: 99999,
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("Authenticated owner saves and restores progress directly under users/{uid} across Web and APK", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const progressRef = aliceDb.collection("users").doc(ALICE_UID);
  const now = new Date(Date.now() - 2000);

  await assertSucceeds(
    progressRef.set({
      uid: ALICE_UID,
      displayName: "Marco Rossi",
      photoURL: "https://example.com/marco.png",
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
      fireRateMultiplier: 0.9,
      luckBonus: 0.02,
      bonusMaxHp: 10,
      shield: 15,
      bulletSizeMultiplier: 1.2,
      multiShotCount: 2,
      pierceChance: 0.15,
      acquiredUpgrades: ["COMUN|SPEED|Botas Tácticas|+5% VEL|+5% Velocidad de movimiento"],
      unlockedBossHeroes: ["DALTON"],
      activeHero: "DALTON",
      updatedAt: now,
    })
  );

  await assertSucceeds(progressRef.get());

  // Partial merge/update succeeds
  await assertSucceeds(
    progressRef.set(
      {
        uid: ALICE_UID,
        currentWave: 12,
        score: 7200,
        updatedAt: new Date(Date.now() - 1000),
      },
      { merge: true }
    )
  );

  // Ghost field rejected
  await assertFails(
    progressRef.update({
      isAdmin: true,
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Cross-user access on users/{uid} progress is strictly denied", async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("users").doc(BOB_UID).set({
      uid: BOB_UID,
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
  await assertFails(aliceDb.collection("users").doc(BOB_UID).get());
  await assertFails(aliceDb.collection("users").get());
  await assertFails(
    aliceDb.collection("users").doc(BOB_UID).set({
      uid: ALICE_UID,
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
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("Co-op rooms: host owns room state, guests join and write only their own player state", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 2000);
  const roomCode = "CHEM42";

  await assertFails(unauthDb.collection("coop_rooms").doc(roomCode).get());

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
      teamUpgradeRound: 0,
      coopUpgradePaused: false,
      coopWaitingNames: [],
      collectedElements: [],
      unlockedBossHeroes: [],
      bannerAnnouncement: "",
      enemiesJson: "[]",
      projectilesJson: "[]",
      hazardsJson: "[]",
      pickupsJson: "[]",
      explosionsJson: "[]",
      createdAt: now,
      updatedAt: now,
    })
  );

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
      awaitingUpgrade: false,
      pendingUpgradeCount: 0,
      pendingShotsJson: "[]",
      claimPickupIdsJson: "[]",
      updatedAt: now,
    })
  );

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
