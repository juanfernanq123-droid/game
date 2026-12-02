package com.example.game

import androidx.compose.ui.graphics.Color
import com.example.ui.theme.BlasterOrange
import com.example.ui.theme.ChemEmerald
import com.example.ui.theme.HazardAmber
import com.example.ui.theme.PlasmaCyan

enum class ControlMode(val label: String, val description: String) {
  CELULAR("Celular", "Palanca táctil 360° + botones"),
  PC("PC / Teclado", "Teclas AWSD + Espacio + E"),
}

enum class LabType(
  val id: String,
  val code: String,
  val title: String,
  val subtitle: String,
  val accentColor: Color,
) {
  PERIODIC_TABLE(
    id = "lab_alfa",
    code = "LAB ALFA",
    title = "Tabla Periódica Interactiva",
    subtitle = "118 elementos • Valencias, oxidación y partículas",
    accentColor = PlasmaCyan,
  ),
  BALANCER(
    id = "lab_beta",
    code = "LAB BETA",
    title = "Balanceador de Ecuaciones",
    subtitle = "Balanceo automático con tus elementos",
    accentColor = HazardAmber,
  ),
  REACTIONS_MOLAR(
    id = "lab_gamma",
    code = "LAB GAMMA",
    title = "Mezclas y Masa Molar",
    subtitle = "Realiza mezclas con elementos conseguidos",
    accentColor = ChemEmerald,
  ),
  CHEM_CHALLENGE(
    id = "lab_delta",
    code = "LAB DELTA",
    title = "Misión: Desafío Químico",
    subtitle = "Resuelve retos para mejorar tu arma",
    accentColor = BlasterOrange,
  ),
  ELEMENT_VAULT(
    id = "lab_epsilon",
    code = "LAB ÉPSILON",
    title = "Bóveda de Colección",
    subtitle = "Clasificación fija y fichas atómicas completas",
    accentColor = Color(0xFFD580FF),
  ),
}

data class LaboratoryNode(
  val type: LabType,
  val x: Float,
  val y: Float,
  val width: Float = 172f,
  val height: Float = 128f,
  val visited: Boolean = false,
)

data class WorldObstacle(
  val id: String,
  val x: Float,
  val y: Float,
  val width: Float,
  val height: Float,
  val kind: ObstacleKind,
)

enum class ObstacleKind {
  SANDBAG,
  JUNGLE_LOG,
  ACID_VAT,
  STONE_RUIN,
}

enum class JungleDecorKind {
  PALM_TREE,
  FERN_PATCH,
  MOSS_ROCKS,
  WATER_PUDDLE,
}

data class JungleDecor(
  val x: Float,
  val y: Float,
  val scale: Float,
  val kind: JungleDecorKind,
)

enum class WeaponType(val label: String, val fireIntervalMs: Long, val damage: Int, val bulletSpeed: Float, val color: Color) {
  PISTOL("PISTOLA", 200L, 28, 940f, Color(0xFFFFD54F)),
  HEAVY_MG("HEAVY MG [H]", 100L, 26, 1100f, Color(0xFFFF7043)),
  PLASMA("PLASMA [P]", 240L, 62, 880f, Color(0xFF00E676)),
}

enum class EnemyKind(val maxHp: Int, val speed: Float, val radius: Float, val scoreValue: Int) {
  ZOMBIE_SOLDIER(54, 116f, 22f, 110),
  TOXIC_ZOMBIE(42, 176f, 20f, 130),
  SPITTER_ZOMBIE(58, 102f, 21f, 150),
  FROST_ZOMBIE(64, 146f, 21f, 165),
  HAZMAT_BOMBER(76, 158f, 24f, 195),
  ZOMBIE_BRUTE(170, 82f, 32f, 360),
  BOSS(1150, 92f, 44f, 2000),
}

enum class BossKind(
  val displayName: String,
  val abilityLabel: String,
  val maxHp: Int,
  val speed: Float,
  val accentColor: Color,
) {
  DALTON(
    displayName = "JEFE DALTON",
    abilityLabel = "Campo de Fuerza Atómico + Escolta",
    maxHp = 2400,
    speed = 104f,
    accentColor = PlasmaCyan,
  ),
  SCHRODINGER(
    displayName = "JEFE SCHRÖDINGER",
    abilityLabel = "Ráfaga de Gatos Cuánticos",
    maxHp = 3000,
    speed = 122f,
    accentColor = Color(0xFFFF78C4),
  ),
  BOHR(
    displayName = "JEFE BOHR",
    abilityLabel = "Órbitas Planetarias Aceleradas",
    maxHp = 3600,
    speed = 115f,
    accentColor = HazardAmber,
  ),
}

fun maxAtomicNumberForBossTier(bossesDefeatedCount: Int): Int =
  when {
    bossesDefeatedCount <= 0 -> 20
    bossesDefeatedCount == 1 -> 54
    bossesDefeatedCount == 2 -> 86
    else -> 118
  }

fun bossTierDescription(bossesDefeatedCount: Int): String =
  when {
    bossesDefeatedCount <= 0 -> "Nivel 1 (Z 1–20) • Vence a Dalton para ampliar"
    bossesDefeatedCount == 1 -> "Nivel 2 (Z 1–54) • Vence a Schrödinger para ampliar"
    bossesDefeatedCount == 2 -> "Nivel 3 (Z 1–86) • Vence a Bohr para habilitar todos"
    else -> "Nivel Máximo (Z 1–118 habilitados)"
  }

enum class PlayableHero(
  val displayName: String,
  val subtitle: String,
  val abilityDescription: String,
  val accentColor: Color,
  val unlockBoss: BossKind?,
) {
  COMMANDO(
    displayName = "COMANDO",
    subtitle = "Soldado Químico",
    abilityDescription = "Armamento clásico (Pistola, Heavy MG y Cañón de Plasma).",
    accentColor = ChemEmerald,
    unlockBoss = null,
  ),
  DALTON(
    displayName = "DALTON",
    subtitle = "Maestro Atómico",
    abilityDescription = "Disparo triple de esferas atómicas + Campo de Fuerza cíclico protector.",
    accentColor = PlasmaCyan,
    unlockBoss = BossKind.DALTON,
  ),
  SCHRODINGER(
    displayName = "SCHRÖDINGER",
    subtitle = "Señor Cuántico",
    abilityDescription = "Lanza Gatos Cuánticos teledirigidos que persiguen enemigos y explotan en área.",
    accentColor = Color(0xFFFF78C4),
    unlockBoss = BossKind.SCHRODINGER,
  ),
  BOHR(
    displayName = "BOHR",
    subtitle = "Núcleo Planetario",
    abilityDescription = "4 electrones giran dañando zombies cercanos + ráfaga doble orbital.",
    accentColor = HazardAmber,
    unlockBoss = BossKind.BOHR,
  ),
}

data class EnemyEntity(
  val id: Long,
  val kind: EnemyKind,
  val bossKind: BossKind? = null,
  val x: Float,
  val y: Float,
  val hp: Int,
  val maxHp: Int,
  val facingRight: Boolean = false,
  val shootCooldownMs: Long = 1200L,
  val patrolOriginX: Float,
  val patrolOriginY: Float,
  val patrolAngle: Float = 0f,
  val walkPhase: Float = 0f,
  val hitFlashMs: Long = 0L,
  val forceFieldActive: Boolean = false,
  val forceFieldHp: Int = 0,
  val forceFieldMaxHp: Int = 0,
  val shieldRechargeMs: Long = 0L,
  val abilityTimerMs: Long = 0L,
  val bohrOrbitAngle: Float = 0f,
)

enum class ProjectileKind {
  STANDARD,
  ATOMIC_SPHERE,
  QUANTUM_CAT,
  ORBIT_BOLT,
  FROST_BOLT,
  VOLATILE_FLASK,
}

data class Projectile(
  val id: Long,
  val x: Float,
  val y: Float,
  val vx: Float,
  val vy: Float,
  val fromPlayer: Boolean,
  val damage: Int,
  val color: Color,
  val radius: Float = 6f,
  val lifeMs: Long = 1400L,
  val kind: ProjectileKind = ProjectileKind.STANDARD,
)

enum class PickupKind {
  MEDKIT,
  HEAVY_MG,
  PLASMA,
  ELEMENT_CAPSULE,
}

data class PickupItem(
  val id: Long,
  val x: Float,
  val y: Float,
  val kind: PickupKind,
  val elementSymbol: String? = null,
  val ageMs: Long = 0L,
)

data class ExplosionEffect(
  val id: Long,
  val x: Float,
  val y: Float,
  val color: Color,
  val maxRadius: Float,
  val ageMs: Long = 0L,
  val durationMs: Long = 380L,
)

enum class UpgradeRarity(val label: String, val color: Color, val baseWeight: Float) {
  COMUN("COMÚN", Color(0xFF90A4AE), 0.74f),
  RARO("RARO", Color(0xFF00E5FF), 0.21f),
  LEGENDARIO("LEGENDARIO", Color(0xFFFFB300), 0.05f),
}

enum class UpgradeStatKind {
  SPEED,
  DAMAGE,
  LUCK,
  FIRE_RATE,
  ARSENAL,
  ARMOR,
}

data class UpgradeCard(
  val id: String,
  val rarity: UpgradeRarity,
  val statKind: UpgradeStatKind,
  val title: String,
  val description: String,
  val badgeText: String,
)

data class PlayerState(
  val x: Float = 1800f,
  val y: Float = 1200f,
  val vx: Float = 0f,
  val vy: Float = 0f,
  val aimAngleRad: Float = 0f,
  val facingRight: Boolean = true,
  val hp: Int = 100,
  val maxHp: Int = 100,
  val shield: Int = 0,
  val weapon: WeaponType = WeaponType.PISTOL,
  val specialAmmo: Int = 0,
  val invulnMs: Long = 0L,
  val slowMs: Long = 0L,
  val muzzleFlashMs: Long = 0L,
  val walkAnimPhase: Float = 0f,
  val speedMultiplier: Float = 1.0f,
  val damageMultiplier: Float = 1.0f,
  val fireRateMultiplier: Float = 1.0f,
  val luckBonus: Float = 0.0f,
  val hero: PlayableHero = PlayableHero.COMMANDO,
  val heroShieldActive: Boolean = false,
  val heroAbilityTimerMs: Long = 0L,
  val heroOrbitAngle: Float = 0f,
  val heroOrbitHitCooldownMs: Long = 0L,
)

enum class GamePhase {
  BRIEFING,
  PLAYING,
  GAME_OVER,
}

data class GameUiState(
  val phase: GamePhase = GamePhase.BRIEFING,
  val controlMode: ControlMode = ControlMode.CELULAR,
  val musicEnabled: Boolean = true,
  val musicVolume: Float = 0.65f,
  val sfxEnabled: Boolean = true,
  val sfxVolume: Float = 0.75f,
  val buttonScale: Float = 1.0f,
  val worldWidth: Float = 3600f,
  val worldHeight: Float = 2400f,
  val player: PlayerState = PlayerState(),
  val labs: List<LaboratoryNode> = emptyList(),
  val obstacles: List<WorldObstacle> = emptyList(),
  val jungleDecor: List<JungleDecor> = emptyList(),
  val enemies: List<EnemyEntity> = emptyList(),
  val projectiles: List<Projectile> = emptyList(),
  val pickups: List<PickupItem> = emptyList(),
  val explosions: List<ExplosionEffect> = emptyList(),
  val nearbyLab: LaboratoryNode? = null,
  val lockedTargetEnemyId: Long? = null,
  val activeLab: LabType? = null,
  val showFullMap: Boolean = false,
  val showRegistry: Boolean = false,
  val showSettings: Boolean = false,
  val showHeroSelect: Boolean = false,
  val newlyUnlockedBoss: BossKind? = null,
  val unlockedBossHeroes: Set<BossKind> = emptySet(),
  val waveNumber: Int = 1,
  val waveRemainingToSpawn: Int = 0,
  val waveCooldownMs: Long = 0L,
  val bossesDefeatedCount: Int = 0,
  val lastClearedBossWave: Int = 0,
  val diedAgainstBoss: Boolean = false,
  val score: Int = 0,
  val enemiesDefeated: Int = 0,
  val collectedElements: Set<String> = emptySet(),
  val pendingUpgradeChoices: List<UpgradeCard> = emptyList(),
  val acquiredUpgrades: List<UpgradeCard> = emptyList(),
  val nextUpgradeKillsTarget: Int = 12,
  val upgradeTier: Int = 0,
  val recordSavedForRun: Boolean = false,
  val hasCloudSavedProgress: Boolean = false,
  val isCloudProgressLoaded: Boolean = false,
  val bannerAnnouncement: String? = null,
) {
  val maxAllowedAtomicNumber: Int
    get() = maxAtomicNumberForBossTier(bossesDefeatedCount)

  val checkpointWave: Int
    get() = if (lastClearedBossWave <= 0) 1 else lastClearedBossWave + 1
}
