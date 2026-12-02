package com.example.game

import android.util.Log
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.audio.GameAudioEngine
import com.example.audio.MusicTrackMode
import com.example.audio.SfxEvent
import com.example.chemistry.PeriodicElementsData
import com.example.data.AudioAndUiSettings
import com.example.data.FirestoreZombieRepository
import com.example.data.GameSettingsStore
import com.example.data.ZombieRecord
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

enum class MoveKey {
  W,
  A,
  S,
  D,
}

sealed interface RecordsUiState {
  data object Loading : RecordsUiState
  data class Success(val records: List<ZombieRecord>) : RecordsUiState
  data class Error(val message: String) : RecordsUiState
}

class GameViewModel(
  private val repository: FirestoreZombieRepository,
  private val settingsStore: GameSettingsStore,
  private val audioEngine: GameAudioEngine,
  private val currentUserId: String,
  private val defaultDisplayName: String = "",
) : ViewModel() {

  val recordsState: StateFlow<RecordsUiState> = repository.observeGlobalRanking()
    .map<List<ZombieRecord>, RecordsUiState> { RecordsUiState.Success(it) }
    .catch { error ->
      val firestoreError = generateSequence(error) { it.cause }
        .filterIsInstance<FirebaseFirestoreException>()
        .firstOrNull()
      if (firestoreError == null && error is CancellationException) throw error
      val rootError = firestoreError ?: error
      Log.w(TAG, "Error observing global ranking", rootError)
      emit(RecordsUiState.Error(rootError.message ?: "No se pudo cargar el ranking global en la nube"))
    }
    .stateIn(
      scope = viewModelScope,
      started = SharingStarted.WhileSubscribed(5000L),
      initialValue = RecordsUiState.Loading,
    )

  private val initialSettings = settingsStore.load()
  private val _uiState = MutableStateFlow(createInitialState(GamePhase.BRIEFING, initialSettings))
  val uiState: StateFlow<GameUiState> = _uiState.asStateFlow()

  private val pressedMoveKeys = mutableSetOf<MoveKey>()
  private var joystickVecX = 0f
  private var joystickVecY = 0f
  private var isFiringHeld = false
  private var lastShotTimeMs = 0L
  private var bannerClearAtMs = 0L
  private var nextEntityId = 1000L
  private var gameLoopJob: Job? = null
  private var streamSpawnTimerMs = 0L

  private val coreElementPool = listOf(
    "H", "O", "C", "N", "Na", "Cl", "Fe", "Ca", "S", "Mg", "Al", "K", "Cu", "Zn",
  )
  private val extendedElementPool = listOf(
    "He", "Li", "Be", "B", "F", "Ne", "Si", "P", "Ar", "Ti", "Cr", "Mn", "Co", "Ni",
    "Br", "Ag", "Sn", "I", "Xe", "Ba", "Pt", "Au", "Hg", "Pb", "U",
  )

  private var saveProgressJob: Job? = null
  private var rankingSyncJob: Job? = null

  init {
    audioEngine.musicEnabled = initialSettings.musicEnabled
    audioEngine.musicVolume = initialSettings.musicVolume
    audioEngine.sfxEnabled = initialSettings.sfxEnabled
    audioEngine.sfxVolume = initialSettings.sfxVolume
    audioEngine.start()
    loadInitialCloudProgress()
  }

  private fun loadInitialCloudProgress() {
    viewModelScope.launch {
      val result = repository.loadPlayerProgress(currentUserId)
      val saved = result.getOrNull()
      if (saved != null) {
        val validCollected = saved.collectedElements
          .filter { PeriodicElementsData.bySymbol.containsKey(it) }
          .toSet()
        val restoredUpgrades = saved.acquiredUpgrades.mapNotNull { deserializeUpgradeCard(it) }
        val restoredWave = saved.currentWave.toInt().coerceAtLeast(1)
        val restoredBossCount = saved.bossesDefeatedCount.toInt().coerceAtLeast(0)
        val restoredLastBossWave = saved.lastClearedBossWave.toInt().coerceAtLeast(0)
        val restoredHeroes = saved.unlockedBossHeroes
          .mapNotNull { raw -> runCatching { BossKind.valueOf(raw) }.getOrNull() }
          .toMutableSet()
        // Also ensure any previously defeated boss tier grants its corresponding hero
        if (restoredBossCount >= 1) restoredHeroes.add(BossKind.DALTON)
        if (restoredBossCount >= 2) restoredHeroes.add(BossKind.SCHRODINGER)
        if (restoredBossCount >= 3) restoredHeroes.add(BossKind.BOHR)
        val parsedHero = runCatching { PlayableHero.valueOf(saved.activeHero) }
          .getOrDefault(PlayableHero.COMMANDO)
        val restoredActiveHero = if (parsedHero.unlockBoss == null || parsedHero.unlockBoss in restoredHeroes) {
          parsedHero
        } else {
          PlayableHero.COMMANDO
        }
        val restoredBonusHp = saved.bonusMaxHp.toInt().coerceIn(0, 500)
        val restoredMaxHp = 100 + restoredBonusHp
        val restoredPlayer = PlayerState(
          x = 1800f,
          y = 1200f,
          hp = restoredMaxHp,
          maxHp = restoredMaxHp,
          shield = saved.shield.toInt().coerceIn(0, 100),
          speedMultiplier = saved.speedMultiplier.toFloat().coerceIn(1.0f, 1.65f),
          damageMultiplier = saved.damageMultiplier.toFloat().coerceIn(1.0f, 2.20f),
          fireRateMultiplier = saved.fireRateMultiplier.toFloat().coerceIn(1.0f, 1.75f),
          luckBonus = saved.luckBonus.toFloat().coerceIn(0.0f, 0.30f),
          hero = restoredActiveHero,
          heroShieldActive = restoredActiveHero == PlayableHero.DALTON,
        )
        val initialEnemies = buildWaveInitialBatch(restoredWave, restoredPlayer.x, restoredPlayer.y)
        val totalWaveTarget = waveZombieTarget(restoredWave)
        val normalCount = initialEnemies.count { it.kind != EnemyKind.BOSS }

        _uiState.update { st ->
          if (st.phase == GamePhase.BRIEFING) {
            st.copy(
              player = restoredPlayer,
              enemies = initialEnemies,
              waveNumber = restoredWave,
              waveRemainingToSpawn = (totalWaveTarget - normalCount).coerceAtLeast(0),
              bossesDefeatedCount = restoredBossCount,
              lastClearedBossWave = restoredLastBossWave,
              unlockedBossHeroes = restoredHeroes,
              score = saved.score.toInt().coerceAtLeast(0),
              enemiesDefeated = saved.enemiesDefeated.toInt().coerceAtLeast(0),
              collectedElements = validCollected,
              upgradeTier = saved.upgradeTier.toInt().coerceAtLeast(0),
              nextUpgradeKillsTarget = saved.nextUpgradeKillsTarget.toInt().coerceAtLeast(12),
              acquiredUpgrades = restoredUpgrades,
              hasCloudSavedProgress = validCollected.isNotEmpty() || restoredWave > 1 || saved.enemiesDefeated > 0L || restoredBossCount > 0,
              isCloudProgressLoaded = true,
            )
          } else {
            st.copy(isCloudProgressLoaded = true)
          }
        }
        if (saved.enemiesDefeated > 0L) {
          scheduleRealtimeRankingSync(immediate = true)
        }
      } else {
        _uiState.update { it.copy(isCloudProgressLoaded = true) }
      }
    }
  }

  private fun scheduleCloudProgressSave(immediate: Boolean = false) {
    saveProgressJob?.cancel()
    saveProgressJob = viewModelScope.launch {
      if (!immediate) {
        delay(650L)
      }
      val st = _uiState.value
      val saveWave = if (st.phase == GamePhase.GAME_OVER && st.diedAgainstBoss) {
        st.checkpointWave
      } else {
        st.waveNumber
      }
      repository.savePlayerProgress(
        userId = currentUserId,
        collectedElements = st.collectedElements.toList(),
        currentWave = saveWave,
        bossesDefeatedCount = st.bossesDefeatedCount,
        lastClearedBossWave = st.lastClearedBossWave,
        score = st.score,
        enemiesDefeated = st.enemiesDefeated,
        upgradeTier = st.upgradeTier,
        nextUpgradeKillsTarget = st.nextUpgradeKillsTarget,
        speedMultiplier = st.player.speedMultiplier.toDouble(),
        damageMultiplier = st.player.damageMultiplier.toDouble(),
        fireRateMultiplier = st.player.fireRateMultiplier.toDouble(),
        luckBonus = st.player.luckBonus.toDouble(),
        bonusMaxHp = (st.player.maxHp - 100).coerceAtLeast(0),
        shield = st.player.shield,
        acquiredUpgrades = st.acquiredUpgrades.map { serializeUpgradeCard(it) },
        unlockedBossHeroes = st.unlockedBossHeroes.map { it.name },
        activeHero = st.player.hero.name,
      )
    }
  }

  private fun scheduleRealtimeRankingSync(immediate: Boolean = false) {
    rankingSyncJob?.cancel()
    rankingSyncJob = viewModelScope.launch {
      if (!immediate) {
        delay(550L)
      }
      val st = _uiState.value
      val fallbackName = defaultDisplayName.trim().ifEmpty { "Soldado ${currentUserId.take(5)}" }
      repository.syncRealtimeGlobalRank(
        userId = currentUserId,
        fallbackPlayerName = fallbackName,
        zombiesKilled = st.enemiesDefeated,
        waveReached = st.waveNumber,
        score = st.score,
        elementsUnlocked = st.collectedElements.size,
      )
    }
  }

  private fun serializeUpgradeCard(card: UpgradeCard): String =
    listOf(card.rarity.name, card.statKind.name, card.title, card.badgeText, card.description)
      .joinToString("|")

  private fun deserializeUpgradeCard(raw: String): UpgradeCard? {
    val parts = raw.split("|", limit = 5)
    if (parts.size < 5) return null
    val rarity = runCatching { UpgradeRarity.valueOf(parts[0]) }.getOrNull() ?: return null
    val stat = runCatching { UpgradeStatKind.valueOf(parts[1]) }.getOrNull() ?: return null
    return UpgradeCard(
      id = "restored_${raw.hashCode()}",
      rarity = rarity,
      statKind = stat,
      title = parts[2],
      badgeText = parts[3],
      description = parts[4],
    )
  }

  private fun createInitialState(phase: GamePhase, settings: AudioAndUiSettings): GameUiState {
    val labs = listOf(
      LaboratoryNode(LabType.PERIODIC_TABLE, 700f, 1220f),
      LaboratoryNode(LabType.BALANCER, 2860f, 660f),
      LaboratoryNode(LabType.REACTIONS_MOLAR, 2900f, 1780f),
      LaboratoryNode(LabType.CHEM_CHALLENGE, 820f, 500f),
      LaboratoryNode(LabType.ELEMENT_VAULT, 1800f, 2020f),
    )

    val obstacles = listOf(
      WorldObstacle("o1", 1600f, 1020f, 110f, 44f, ObstacleKind.SANDBAG),
      WorldObstacle("o2", 1920f, 1020f, 110f, 44f, ObstacleKind.SANDBAG),
      WorldObstacle("o3", 1600f, 1340f, 110f, 44f, ObstacleKind.SANDBAG),
      WorldObstacle("o4", 1920f, 1340f, 110f, 44f, ObstacleKind.SANDBAG),
      WorldObstacle("o5", 1210f, 920f, 118f, 44f, ObstacleKind.JUNGLE_LOG),
      WorldObstacle("o6", 1260f, 1490f, 74f, 74f, ObstacleKind.ACID_VAT),
      WorldObstacle("o7", 2340f, 890f, 118f, 44f, ObstacleKind.JUNGLE_LOG),
      WorldObstacle("o8", 2350f, 1520f, 74f, 74f, ObstacleKind.ACID_VAT),
      WorldObstacle("o9", 450f, 860f, 88f, 88f, ObstacleKind.STONE_RUIN),
      WorldObstacle("o10", 3160f, 1140f, 88f, 88f, ObstacleKind.STONE_RUIN),
      WorldObstacle("o11", 1420f, 560f, 86f, 86f, ObstacleKind.STONE_RUIN),
      WorldObstacle("o12", 2180f, 1920f, 86f, 86f, ObstacleKind.STONE_RUIN),
      WorldObstacle("o13", 1040f, 1780f, 104f, 48f, ObstacleKind.SANDBAG),
      WorldObstacle("o14", 2540f, 1180f, 104f, 48f, ObstacleKind.SANDBAG),
    )

    val decor = listOf(
      JungleDecor(320f, 360f, 1.15f, JungleDecorKind.PALM_TREE),
      JungleDecor(1180f, 310f, 1.0f, JungleDecorKind.PALM_TREE),
      JungleDecor(2160f, 340f, 1.1f, JungleDecorKind.PALM_TREE),
      JungleDecor(3240f, 420f, 1.2f, JungleDecorKind.PALM_TREE),
      JungleDecor(340f, 1680f, 1.1f, JungleDecorKind.PALM_TREE),
      JungleDecor(1280f, 2060f, 1.05f, JungleDecorKind.PALM_TREE),
      JungleDecor(2460f, 2100f, 1.15f, JungleDecorKind.PALM_TREE),
      JungleDecor(3280f, 1980f, 1.1f, JungleDecorKind.PALM_TREE),
      JungleDecor(1500f, 820f, 0.9f, JungleDecorKind.FERN_PATCH),
      JungleDecor(2080f, 830f, 0.9f, JungleDecorKind.FERN_PATCH),
      JungleDecor(960f, 1540f, 1.0f, JungleDecorKind.FERN_PATCH),
      JungleDecor(2560f, 1460f, 1.0f, JungleDecorKind.FERN_PATCH),
      JungleDecor(560f, 1080f, 0.95f, JungleDecorKind.MOSS_ROCKS),
      JungleDecor(2980f, 1280f, 0.95f, JungleDecorKind.MOSS_ROCKS),
      JungleDecor(1650f, 1640f, 1.0f, JungleDecorKind.WATER_PUDDLE),
      JungleDecor(2150f, 1140f, 0.9f, JungleDecorKind.WATER_PUDDLE),
      JungleDecor(1120f, 1140f, 0.9f, JungleDecorKind.WATER_PUDDLE),
      JungleDecor(2480f, 700f, 0.95f, JungleDecorKind.FERN_PATCH),
    )

    val wave1Zombies = buildWaveInitialBatch(wave = 1, playerX = 1800f, playerY = 1200f)
    val totalWave1 = waveZombieTarget(1)
    val remainingToSpawn = (totalWave1 - wave1Zombies.size).coerceAtLeast(0)

    return GameUiState(
      phase = phase,
      controlMode = settings.controlMode,
      musicEnabled = settings.musicEnabled,
      musicVolume = settings.musicVolume,
      sfxEnabled = settings.sfxEnabled,
      sfxVolume = settings.sfxVolume,
      buttonScale = settings.buttonScale,
      player = PlayerState(x = 1800f, y = 1200f),
      labs = labs,
      obstacles = obstacles,
      jungleDecor = decor,
      enemies = wave1Zombies,
      pickups = emptyList(),
      waveNumber = 1,
      waveRemainingToSpawn = remainingToSpawn,
      bossesDefeatedCount = 0,
      lastClearedBossWave = 0,
      diedAgainstBoss = false,
      collectedElements = emptySet(),
      nextUpgradeKillsTarget = 12,
      upgradeTier = 0,
      acquiredUpgrades = emptyList(),
      recordSavedForRun = false,
      bannerAnnouncement = if (phase == GamePhase.PLAYING) "¡OLEADA 1! SOBREVIVE Y DESBLOQUEA ELEMENTOS" else null,
    )
  }

  private fun nextId(): Long {
    nextEntityId += 1
    return nextEntityId
  }

  private fun waveZombieTarget(wave: Int): Int =
    (6 + wave * 3 + (wave * wave) / 3).coerceAtMost(95)

  private fun buildWaveInitialBatch(wave: Int, playerX: Float, playerY: Float): List<EnemyEntity> {
    val total = waveZombieTarget(wave)
    val initialCount = minOf(total, 8 + wave)
    val list = mutableListOf<EnemyEntity>()
    repeat(initialCount) {
      list += spawnSingleZombieForWave(wave, playerX, playerY)
    }
    if (wave % 10 == 0) {
      val bossIndex = ((wave / 10) - 1) % 3
      val bossKind = BossKind.entries[bossIndex]
      list += spawnBoss(bossKind, playerX, playerY, wave)
    }
    return list
  }

  private fun pickDistantSpawnCoords(playerX: Float, playerY: Float, minDist: Float, maxDist: Float): Pair<Float, Float> {
    var bestX = playerX
    var bestY = playerY
    var bestDist = 0f
    repeat(8) {
      val angle = Random.nextFloat() * 2f * PI.toFloat()
      val dist = Random.nextFloat() * (maxDist - minDist) + minDist
      val cx = (playerX + cos(angle) * dist).coerceIn(80f, 3520f)
      val cy = (playerY + sin(angle) * dist).coerceIn(80f, 2320f)
      val d = hypot(cx - playerX, cy - playerY)
      if (d >= 700f) return cx to cy
      if (d > bestDist) {
        bestDist = d
        bestX = cx
        bestY = cy
      }
    }
    return bestX to bestY
  }

  private fun spawnSingleZombieForWave(wave: Int, playerX: Float, playerY: Float): EnemyEntity {
    val (sx, sy) = pickDistantSpawnCoords(playerX, playerY, minDist = 780f, maxDist = 1180f)

    val roll = Random.nextFloat()
    val kind = when {
      wave >= 4 && roll < (0.08f + wave * 0.015f).coerceAtMost(0.22f) -> EnemyKind.ZOMBIE_BRUTE
      wave >= 3 && roll < 0.34f -> EnemyKind.HAZMAT_BOMBER
      wave >= 2 && roll < 0.50f -> EnemyKind.FROST_ZOMBIE
      roll < 0.68f -> EnemyKind.SPITTER_ZOMBIE
      roll < 0.85f -> EnemyKind.TOXIC_ZOMBIE
      else -> EnemyKind.ZOMBIE_SOLDIER
    }
    val hpBonus = 1f + (wave - 1) * 0.09f
    val scaledHp = (kind.maxHp * hpBonus).toInt()
    return EnemyEntity(
      id = nextId(),
      kind = kind,
      x = sx,
      y = sy,
      hp = scaledHp,
      maxHp = scaledHp,
      patrolOriginX = sx,
      patrolOriginY = sy,
      patrolAngle = Random.nextFloat() * 6.28f,
      walkPhase = Random.nextFloat() * 6.28f,
      shootCooldownMs = Random.nextLong(700L, 1600L),
    )
  }

  private fun spawnBoss(bossKind: BossKind, playerX: Float, playerY: Float, wave: Int): EnemyEntity {
    val (sx, sy) = pickDistantSpawnCoords(playerX, playerY, minDist = 820f, maxDist = 1100f)
    val cycle = ((wave / 10) - 1).coerceAtLeast(0)
    val scaledHp = (bossKind.maxHp * (1f + cycle * 0.28f)).toInt()
    val daltonShieldMax = if (bossKind == BossKind.DALTON) 520 + cycle * 220 else 0
    return EnemyEntity(
      id = nextId(),
      kind = EnemyKind.BOSS,
      bossKind = bossKind,
      x = sx,
      y = sy,
      hp = scaledHp,
      maxHp = scaledHp,
      patrolOriginX = sx,
      patrolOriginY = sy,
      shootCooldownMs = 900L,
      forceFieldActive = bossKind == BossKind.DALTON,
      forceFieldHp = daltonShieldMax,
      forceFieldMaxHp = daltonShieldMax,
      shieldRechargeMs = 0L,
      abilityTimerMs = 0L,
    )
  }

  fun startMission() {
    clearMovementAndFire()
    val st = _uiState.value
    bannerClearAtMs = System.currentTimeMillis() + 3600L
    if (st.hasCloudSavedProgress) {
      val wave = st.waveNumber.coerceAtLeast(1)
      val batch = buildWaveInitialBatch(wave, 1800f, 1200f)
      val total = waveZombieTarget(wave)
      val normalCount = batch.count { it.kind != EnemyKind.BOSS }
      val boss = batch.firstOrNull { it.kind == EnemyKind.BOSS }?.bossKind
      _uiState.update {
        it.copy(
          phase = GamePhase.PLAYING,
          player = it.player.copy(x = 1800f, y = 1200f, hp = it.player.maxHp, invulnMs = 0L, slowMs = 0L),
          enemies = batch,
          projectiles = emptyList(),
          pickups = emptyList(),
          explosions = emptyList(),
          waveRemainingToSpawn = (total - normalCount).coerceAtLeast(0),
          waveCooldownMs = 0L,
          diedAgainstBoss = false,
          showFullMap = false,
          showSettings = false,
          showHeroSelect = false,
          bannerAnnouncement = if (boss != null) {
            "¡CONTINUANDO OLEADA $wave — JEFE ${boss.displayName}!"
          } else {
            "¡PROGRESO CARGADO — OLEADA $wave!"
          },
        )
      }
    } else {
      val currentSettings = currentAudioAndUiSettings()
      _uiState.value = createInitialState(GamePhase.PLAYING, currentSettings).copy(isCloudProgressLoaded = true)
    }
    updateAudioTrack(_uiState.value)
    ensureGameLoopRunning()
  }

  fun restartMission() {
    clearMovementAndFire()
    val st = _uiState.value
    val targetWave = st.checkpointWave
    val batch = buildWaveInitialBatch(targetWave, 1800f, 1200f)
    val total = waveZombieTarget(targetWave)
    val normalCount = batch.count { it.kind != EnemyKind.BOSS }
    bannerClearAtMs = System.currentTimeMillis() + 3600L

    _uiState.update {
      it.copy(
        phase = GamePhase.PLAYING,
        player = it.player.copy(
          x = 1800f,
          y = 1200f,
          vx = 0f,
          vy = 0f,
          hp = it.player.maxHp,
          shield = (it.player.shield).coerceAtLeast(0),
          invulnMs = 0L,
          slowMs = 0L,
        ),
        enemies = batch,
        projectiles = emptyList(),
        pickups = emptyList(),
        explosions = emptyList(),
        waveNumber = targetWave,
        waveRemainingToSpawn = (total - normalCount).coerceAtLeast(0),
        waveCooldownMs = 0L,
        diedAgainstBoss = false,
        recordSavedForRun = false,
        pendingUpgradeChoices = emptyList(),
        showFullMap = false,
        showSettings = false,
        showHeroSelect = false,
        bannerAnnouncement = "¡OLEADA $targetWave INICIADA!",
      )
    }
    updateAudioTrack(_uiState.value)
    scheduleCloudProgressSave(immediate = true)
    ensureGameLoopRunning()
  }

  fun startFreshWaveOne() {
    clearMovementAndFire()
    val prevUnlockedHeroes = _uiState.value.unlockedBossHeroes
    val prevHero = _uiState.value.player.hero
    val currentSettings = currentAudioAndUiSettings()
    bannerClearAtMs = System.currentTimeMillis() + 3600L
    _uiState.value = createInitialState(GamePhase.PLAYING, currentSettings).copy(
      isCloudProgressLoaded = true,
      unlockedBossHeroes = prevUnlockedHeroes,
      player = PlayerState(x = 1800f, y = 1200f, hero = prevHero, heroShieldActive = prevHero == PlayableHero.DALTON),
    )
    updateAudioTrack(_uiState.value)
    scheduleCloudProgressSave(immediate = true)
    ensureGameLoopRunning()
  }

  private fun currentAudioAndUiSettings(): AudioAndUiSettings {
    val st = _uiState.value
    return AudioAndUiSettings(
      controlMode = st.controlMode,
      musicEnabled = st.musicEnabled,
      musicVolume = st.musicVolume,
      sfxEnabled = st.sfxEnabled,
      sfxVolume = st.sfxVolume,
      buttonScale = st.buttonScale,
    )
  }

  private fun persistSettings() {
    settingsStore.save(currentAudioAndUiSettings())
  }

  fun setControlMode(mode: ControlMode) {
    clearMovementAndFire()
    _uiState.update { it.copy(controlMode = mode) }
    persistSettings()
  }

  fun setMusicEnabled(enabled: Boolean) {
    audioEngine.musicEnabled = enabled
    _uiState.update { it.copy(musicEnabled = enabled) }
    persistSettings()
  }

  fun setMusicVolume(volume: Float) {
    val clamped = volume.coerceIn(0f, 1f)
    audioEngine.musicVolume = clamped
    _uiState.update { it.copy(musicVolume = clamped) }
    persistSettings()
  }

  fun setSfxEnabled(enabled: Boolean) {
    audioEngine.sfxEnabled = enabled
    _uiState.update { it.copy(sfxEnabled = enabled) }
    persistSettings()
  }

  fun setSfxVolume(volume: Float) {
    val clamped = volume.coerceIn(0f, 1f)
    audioEngine.sfxVolume = clamped
    _uiState.update { it.copy(sfxVolume = clamped) }
    persistSettings()
  }

  fun setButtonScale(scale: Float) {
    val clamped = scale.coerceIn(0.7f, 1.5f)
    _uiState.update { it.copy(buttonScale = clamped) }
    persistSettings()
  }

  fun setJoystickVector(dx: Float, dy: Float) {
    joystickVecX = dx.coerceIn(-1f, 1f)
    joystickVecY = dy.coerceIn(-1f, 1f)
  }

  fun setMoveKey(key: MoveKey, pressed: Boolean) {
    if (pressed) pressedMoveKeys.add(key) else pressedMoveKeys.remove(key)
  }

  fun clearMovementAndFire() {
    pressedMoveKeys.clear()
    joystickVecX = 0f
    joystickVecY = 0f
    isFiringHeld = false
  }

  fun setFiring(firing: Boolean) {
    isFiringHeld = firing
  }

  fun interactWithNearbyLab() {
    val state = _uiState.value
    if (state.phase != GamePhase.PLAYING || state.activeLab != null || state.pendingUpgradeChoices.isNotEmpty()) return
    val lab = state.nearbyLab ?: return
    clearMovementAndFire()
    val updatedLabs = state.labs.map {
      if (it.type == lab.type) it.copy(visited = true) else it
    }
    val bonus = if (!lab.visited) 250 else 0
    _uiState.update {
      it.copy(
        labs = updatedLabs,
        activeLab = lab.type,
        showFullMap = false,
        showRegistry = false,
        score = it.score + bonus,
      )
    }
    updateAudioTrack(_uiState.value)
  }

  fun closeActiveLab() {
    _uiState.update { it.copy(activeLab = null) }
    updateAudioTrack(_uiState.value)
    scheduleCloudProgressSave()
  }

  fun toggleSettings(open: Boolean) {
    clearMovementAndFire()
    _uiState.update {
      it.copy(
        showSettings = open,
        showFullMap = if (open) false else it.showFullMap,
      )
    }
    updateAudioTrack(_uiState.value)
  }

  fun toggleHeroSelect(open: Boolean) {
    clearMovementAndFire()
    _uiState.update {
      it.copy(
        showHeroSelect = open,
        newlyUnlockedBoss = if (!open) null else it.newlyUnlockedBoss,
        showFullMap = if (open) false else it.showFullMap,
      )
    }
    updateAudioTrack(_uiState.value)
  }

  fun selectPlayableHero(hero: PlayableHero) {
    clearMovementAndFire()
    bannerClearAtMs = System.currentTimeMillis() + 2600L
    _uiState.update { st ->
      val allowed = hero.unlockBoss == null || hero.unlockBoss in st.unlockedBossHeroes
      if (!allowed) return@update st
      st.copy(
        player = st.player.copy(
          hero = hero,
          heroShieldActive = hero == PlayableHero.DALTON,
          heroAbilityTimerMs = 0L,
          heroOrbitHitCooldownMs = 0L,
        ),
        showHeroSelect = false,
        newlyUnlockedBoss = null,
        bannerAnnouncement = "¡PERSONAJE ACTIVO: ${hero.displayName}!",
      )
    }
    updateAudioTrack(_uiState.value)
    scheduleCloudProgressSave(immediate = true)
  }

  fun toggleFullMap() {
    clearMovementAndFire()
    _uiState.update {
      if (it.activeLab == null && it.phase == GamePhase.PLAYING && !it.showRegistry && !it.showSettings && !it.showHeroSelect && it.pendingUpgradeChoices.isEmpty()) {
        it.copy(showFullMap = !it.showFullMap)
      } else {
        it
      }
    }
    updateAudioTrack(_uiState.value)
  }

  fun toggleRegistry(open: Boolean) {
    clearMovementAndFire()
    _uiState.update {
      it.copy(
        showRegistry = open,
        showFullMap = false,
      )
    }
    updateAudioTrack(_uiState.value)
    if (open) {
      scheduleRealtimeRankingSync(immediate = true)
    }
  }

  fun renameRankingPlayer(
    newName: String,
    onResult: (Result<Unit>) -> Unit,
  ) {
    val st = _uiState.value
    viewModelScope.launch {
      val result = repository.renameGlobalRankPlayer(
        userId = currentUserId,
        newName = newName,
        zombiesKilled = st.enemiesDefeated,
        waveReached = st.waveNumber,
        score = st.score,
        elementsUnlocked = st.collectedElements.size,
      )
      onResult(result)
    }
  }

  fun selectUpgradeCard(card: UpgradeCard) {
    audioEngine.playSfx(SfxEvent.UPGRADE_PICKED)
    bannerClearAtMs = System.currentTimeMillis() + 2600L
    _uiState.update { st ->
      var p = st.player
      p = when (card.statKind) {
        UpgradeStatKind.SPEED -> {
          val delta = when (card.rarity) {
            UpgradeRarity.COMUN -> 0.05f
            UpgradeRarity.RARO -> 0.10f
            UpgradeRarity.LEGENDARIO -> 0.16f
          }
          p.copy(speedMultiplier = (p.speedMultiplier + delta).coerceAtMost(1.65f))
        }
        UpgradeStatKind.DAMAGE -> {
          val delta = when (card.rarity) {
            UpgradeRarity.COMUN -> 0.08f
            UpgradeRarity.RARO -> 0.15f
            UpgradeRarity.LEGENDARIO -> 0.25f
          }
          p.copy(damageMultiplier = (p.damageMultiplier + delta).coerceAtMost(2.20f))
        }
        UpgradeStatKind.LUCK -> {
          val delta = when (card.rarity) {
            UpgradeRarity.COMUN -> 0.02f
            UpgradeRarity.RARO -> 0.05f
            UpgradeRarity.LEGENDARIO -> 0.09f
          }
          p.copy(luckBonus = (p.luckBonus + delta).coerceAtMost(0.30f))
        }
        UpgradeStatKind.FIRE_RATE -> {
          val delta = when (card.rarity) {
            UpgradeRarity.COMUN -> 0.05f
            UpgradeRarity.RARO -> 0.10f
            UpgradeRarity.LEGENDARIO -> 0.18f
          }
          p.copy(fireRateMultiplier = (p.fireRateMultiplier + delta).coerceAtMost(1.75f))
        }
        UpgradeStatKind.ARSENAL -> {
          when (card.rarity) {
            UpgradeRarity.COMUN -> p.copy(weapon = WeaponType.HEAVY_MG, specialAmmo = p.specialAmmo + 40)
            UpgradeRarity.RARO -> p.copy(weapon = WeaponType.HEAVY_MG, specialAmmo = p.specialAmmo + 85)
            UpgradeRarity.LEGENDARIO -> p.copy(weapon = WeaponType.PLASMA, specialAmmo = p.specialAmmo + 50)
          }
        }
        UpgradeStatKind.ARMOR -> {
          when (card.rarity) {
            UpgradeRarity.COMUN -> p.copy(maxHp = (p.maxHp + 10).coerceAtMost(350), hp = minOf((p.maxHp + 10).coerceAtMost(350), p.hp + 15))
            UpgradeRarity.RARO -> p.copy(maxHp = (p.maxHp + 18).coerceAtMost(350), hp = minOf((p.maxHp + 18).coerceAtMost(350), p.hp + 25), shield = minOf(100, p.shield + 15))
            UpgradeRarity.LEGENDARIO -> p.copy(maxHp = (p.maxHp + 30).coerceAtMost(350), hp = minOf((p.maxHp + 30).coerceAtMost(350), p.hp + 40), shield = minOf(100, p.shield + 30))
          }
        }
      }
      val nextTier = st.upgradeTier + 1
      val nextKillsNeeded = st.enemiesDefeated + 14 + nextTier * 10
      st.copy(
        player = p,
        pendingUpgradeChoices = emptyList(),
        acquiredUpgrades = st.acquiredUpgrades + card,
        upgradeTier = nextTier,
        nextUpgradeKillsTarget = nextKillsNeeded,
        hasCloudSavedProgress = true,
        bannerAnnouncement = "MEJORA [${card.rarity.label}]: ${card.title}",
      )
    }
    updateAudioTrack(_uiState.value)
    scheduleCloudProgressSave(immediate = true)
  }

  private fun generateThreeUpgradeCards(luckBonus: Float): List<UpgradeCard> {
    val pickedKinds = UpgradeStatKind.entries.shuffled().take(3)
    return pickedKinds.mapIndexed { idx, statKind ->
      val rarity = rollRarity(luckBonus)
      buildUpgradeCard(idx, statKind, rarity)
    }
  }

  private fun rollRarity(luckBonus: Float): UpgradeRarity {
    val legProb = (UpgradeRarity.LEGENDARIO.baseWeight + luckBonus * 0.18f).coerceAtMost(0.14f)
    val rareProb = (UpgradeRarity.RARO.baseWeight + luckBonus * 0.25f).coerceAtMost(0.34f)
    val r = Random.nextFloat()
    return when {
      r < legProb -> UpgradeRarity.LEGENDARIO
      r < legProb + rareProb -> UpgradeRarity.RARO
      else -> UpgradeRarity.COMUN
    }
  }

  private fun buildUpgradeCard(idx: Int, stat: UpgradeStatKind, rarity: UpgradeRarity): UpgradeCard {
    val (title, desc, badge) = when (stat) {
      UpgradeStatKind.SPEED -> when (rarity) {
        UpgradeRarity.COMUN -> Triple("Botas Tácticas", "+5% Velocidad de movimiento", "+5% VEL")
        UpgradeRarity.RARO -> Triple("Propulsor Ligero", "+10% Velocidad de movimiento", "+10% VEL")
        UpgradeRarity.LEGENDARIO -> Triple("Turbo Adrenalina", "+16% Velocidad de movimiento", "+16% VEL")
      }
      UpgradeStatKind.DAMAGE -> when (rarity) {
        UpgradeRarity.COMUN -> Triple("Pólvora Reforzada", "+8% Daño de disparo", "+8% DAÑO")
        UpgradeRarity.RARO -> Triple("Núcleo Corrosivo", "+15% Daño de disparo", "+15% DAÑO")
        UpgradeRarity.LEGENDARIO -> Triple("Munición Antimateria", "+25% Daño de disparo", "+25% DAÑO")
      }
      UpgradeStatKind.LUCK -> when (rarity) {
        UpgradeRarity.COMUN -> Triple("Radar de Botín", "+2% Suerte en cápsulas y cartas", "+2% SUERTE")
        UpgradeRarity.RARO -> Triple("Imán Químico", "+5% Suerte en botín y rarezas", "+5% SUERTE")
        UpgradeRarity.LEGENDARIO -> Triple("Factor Cuántico", "+9% Suerte de cápsulas y legendarias", "+9% SUERTE")
      }
      UpgradeStatKind.FIRE_RATE -> when (rarity) {
        UpgradeRarity.COMUN -> Triple("Gatillo Ágil", "+5% Cadencia de disparo", "+5% CAD")
        UpgradeRarity.RARO -> Triple("Recámara Rápida", "+10% Cadencia de disparo", "+10% CAD")
        UpgradeRarity.LEGENDARIO -> Triple("Sobrecarga Láser", "+18% Cadencia de disparo", "+18% CAD")
      }
      UpgradeStatKind.ARSENAL -> when (rarity) {
        UpgradeRarity.COMUN -> Triple("Caja Heavy MG", "Equipa Heavy MG (+40 balas)", "HMG +40")
        UpgradeRarity.RARO -> Triple("Arsenal Pesado", "Equipa Heavy MG (+85 balas)", "HMG +85")
        UpgradeRarity.LEGENDARIO -> Triple("Núcleo de Plasma", "Equipa Cañón Plasma (+50 cargas)", "PLASMA +50")
      }
      UpgradeStatKind.ARMOR -> when (rarity) {
        UpgradeRarity.COMUN -> Triple("Chaleco Kevlar", "+10 Salud Máxima y +15 curación", "+10 HP")
        UpgradeRarity.RARO -> Triple("Placa Compuesta", "+18 Salud Máx, +25 cura y +15 Escudo", "+18 HP / ESC")
        UpgradeRarity.LEGENDARIO -> Triple("Exoesqueleto Alfa", "+30 Salud Máx, +40 cura y +30 Escudo", "+30 HP / +30 ESC")
      }
    }
    return UpgradeCard(
      id = "card_${stat.name}_${rarity.name}_$idx",
      rarity = rarity,
      statKind = stat,
      title = title,
      description = desc,
      badgeText = badge,
    )
  }

  fun rewardChallengeSuccess(isFinalTier: Boolean) {
    bannerClearAtMs = System.currentTimeMillis() + 3400L
    _uiState.update { st ->
      val newWeapon = if (isFinalTier) WeaponType.PLASMA else WeaponType.HEAVY_MG
      val ammo = if (isFinalTier) 60 else 95
      st.copy(
        score = st.score + 400,
        player = st.player.copy(
          weapon = newWeapon,
          specialAmmo = ammo,
          hp = minOf(st.player.maxHp, st.player.hp + 25),
          shield = minOf(100, st.player.shield + 20),
        ),
        bannerAnnouncement = "¡RECOMPENSA: ${newWeapon.label} + ESCUDO QUÍMICO!",
      )
    }
    scheduleCloudProgressSave()
  }

  private fun updateAudioTrack(state: GameUiState) {
    val activeGameplay =
      state.phase == GamePhase.PLAYING &&
        state.activeLab == null &&
        !state.showFullMap &&
        !state.showRegistry &&
        !state.showSettings &&
        !state.showHeroSelect &&
        state.pendingUpgradeChoices.isEmpty()

    audioEngine.trackMode = when {
      !activeGameplay -> MusicTrackMode.SILENT
      state.enemies.any { it.kind == EnemyKind.BOSS } -> MusicTrackMode.BOSS_THREAT
      else -> MusicTrackMode.JUNGLE_COMBAT
    }
  }

  private fun ensureGameLoopRunning() {
    if (gameLoopJob?.isActive == true) return
    gameLoopJob = viewModelScope.launch {
      var lastTick = System.currentTimeMillis()
      while (isActive) {
        delay(16L)
        val now = System.currentTimeMillis()
        val dtMs = (now - lastTick).coerceIn(1L, 48L)
        lastTick = now
        tickSimulation(dtMs, now)
      }
    }
  }

  private fun tickSimulation(dtMs: Long, nowMs: Long) {
    val state = _uiState.value
    updateAudioTrack(state)

    if (
      state.phase != GamePhase.PLAYING ||
      state.activeLab != null ||
      state.showFullMap ||
      state.showRegistry ||
      state.showSettings ||
      state.showHeroSelect ||
      state.pendingUpgradeChoices.isNotEmpty()
    ) {
      return
    }

    val dtSec = dtMs / 1000f
    var player = state.player

    // 1. Movement (Joystick + AWSD + speed multiplier - frost slow)
    var dx = joystickVecX
    var dy = joystickVecY
    if (MoveKey.A in pressedMoveKeys) dx -= 1f
    if (MoveKey.D in pressedMoveKeys) dx += 1f
    if (MoveKey.W in pressedMoveKeys) dy -= 1f
    if (MoveKey.S in pressedMoveKeys) dy += 1f

    val inputMag = hypot(dx, dy)
    val nextSlowMs = (player.slowMs - dtMs).coerceAtLeast(0L)
    val slowFactor = if (nextSlowMs > 0L) 0.65f else 1.0f
    val moveSpeed = 315f * player.speedMultiplier * slowFactor

    if (inputMag > 0.08f) {
      val clampedMag = inputMag.coerceAtMost(1f)
      val normX = dx / inputMag
      val normY = dy / inputMag
      val nextX = (player.x + normX * moveSpeed * clampedMag * dtSec).coerceIn(48f, state.worldWidth - 48f)
      val nextY = (player.y + normY * moveSpeed * clampedMag * dtSec).coerceIn(48f, state.worldHeight - 48f)
      val resolved = resolveObstacleCollision(nextX, nextY, 22f, state.obstacles)
      player = player.copy(
        x = resolved.first,
        y = resolved.second,
        vx = normX * moveSpeed * clampedMag,
        vy = normY * moveSpeed * clampedMag,
        facingRight = if (normX > 0.05f) true else if (normX < -0.05f) false else player.facingRight,
        walkAnimPhase = player.walkAnimPhase + dtSec * 12f * clampedMag,
      )
    } else {
      player = player.copy(vx = 0f, vy = 0f)
    }

    // Hero passive ability state updates
    val nextHeroAbilityTimer = player.heroAbilityTimerMs + dtMs
    val nextHeroShieldActive = when (player.hero) {
      PlayableHero.DALTON -> (nextHeroAbilityTimer % 9000L) < 3500L
      else -> false
    }
    val nextHeroOrbitAngle = if (player.hero == PlayableHero.BOHR) {
      player.heroOrbitAngle + dtSec * 4.6f
    } else {
      player.heroOrbitAngle
    }
    val nextHeroOrbitHitCooldown = (player.heroOrbitHitCooldownMs - dtMs).coerceAtLeast(0L)

    // 2. Nearest Enemy in auto-target range
    var nearestEnemy: EnemyEntity? = null
    var nearestDist = 580f
    for (enemy in state.enemies) {
      val dist = hypot(enemy.x - player.x, enemy.y - player.y)
      if (dist < nearestDist) {
        nearestDist = dist
        nearestEnemy = enemy
      }
    }

    val aimAngle = if (nearestEnemy != null) {
      atan2(nearestEnemy.y - player.y, nearestEnemy.x - player.x)
    } else if (inputMag > 0.1f) {
      atan2(dy, dx)
    } else {
      if (player.facingRight) 0f else PI.toFloat()
    }

    player = player.copy(
      aimAngleRad = aimAngle,
      facingRight = cos(aimAngle) >= 0f,
      invulnMs = (player.invulnMs - dtMs).coerceAtLeast(0L),
      slowMs = nextSlowMs,
      muzzleFlashMs = (player.muzzleFlashMs - dtMs).coerceAtLeast(0L),
      heroAbilityTimerMs = nextHeroAbilityTimer,
      heroShieldActive = nextHeroShieldActive,
      heroOrbitAngle = nextHeroOrbitAngle,
      heroOrbitHitCooldownMs = nextHeroOrbitHitCooldown,
    )

    val projectiles = state.projectiles.toMutableList()
    val explosions = state.explosions.mapNotNull { exp ->
      val nextAge = exp.ageMs + dtMs
      if (nextAge >= exp.durationMs) null else exp.copy(ageMs = nextAge)
    }.toMutableList()

    // 3. Player Shooting (Commando weapons OR Boss Hero signature abilities)
    val baseFireMs = when (player.hero) {
      PlayableHero.COMMANDO -> player.weapon.fireIntervalMs
      PlayableHero.DALTON -> 240L
      PlayableHero.SCHRODINGER -> 290L
      PlayableHero.BOHR -> 210L
    }
    val fireInterval = (baseFireMs / player.fireRateMultiplier).toLong().coerceAtLeast(55L)
    if (isFiringHeld && nowMs - lastShotTimeMs >= fireInterval) {
      lastShotTimeMs = nowMs
      when (player.hero) {
        PlayableHero.COMMANDO -> {
          val spread = if (player.weapon == WeaponType.HEAVY_MG) (Random.nextFloat() - 0.5f) * 0.14f else 0f
          val shotAngle = aimAngle + spread
          val muzzleX = player.x + cos(shotAngle) * 28f
          val muzzleY = player.y + sin(shotAngle) * 28f
          val dmg = (player.weapon.damage * player.damageMultiplier).toInt().coerceAtLeast(1)
          projectiles += Projectile(
            id = nextId(),
            x = muzzleX,
            y = muzzleY,
            vx = cos(shotAngle) * player.weapon.bulletSpeed,
            vy = sin(shotAngle) * player.weapon.bulletSpeed,
            fromPlayer = true,
            damage = dmg,
            color = player.weapon.color,
            radius = if (player.weapon == WeaponType.PLASMA) 9f else 6f,
          )
          audioEngine.playSfx(
            when (player.weapon) {
              WeaponType.PISTOL -> SfxEvent.SHOOT_PISTOL
              WeaponType.HEAVY_MG -> SfxEvent.SHOOT_MG
              WeaponType.PLASMA -> SfxEvent.SHOOT_PLASMA
            },
          )
          val nextAmmo = if (player.weapon != WeaponType.PISTOL) (player.specialAmmo - 1).coerceAtLeast(0) else 0
          val nextWeapon = if (player.weapon != WeaponType.PISTOL && nextAmmo == 0) WeaponType.PISTOL else player.weapon
          player = player.copy(
            muzzleFlashMs = 75L,
            specialAmmo = nextAmmo,
            weapon = nextWeapon,
          )
        }
        PlayableHero.DALTON -> {
          val dmg = (24 * player.damageMultiplier).toInt().coerceAtLeast(1)
          for (off in listOf(-0.15f, 0f, 0.15f)) {
            val a = aimAngle + off
            projectiles += Projectile(
              id = nextId(),
              x = player.x + cos(a) * 28f,
              y = player.y + sin(a) * 28f,
              vx = cos(a) * 900f,
              vy = sin(a) * 900f,
              fromPlayer = true,
              damage = dmg,
              color = Color(0xFF00E5FF),
              radius = 9f,
              lifeMs = 1350L,
              kind = ProjectileKind.ATOMIC_SPHERE,
            )
          }
          audioEngine.playSfx(SfxEvent.SHOOT_PLASMA)
          player = player.copy(muzzleFlashMs = 75L)
        }
        PlayableHero.SCHRODINGER -> {
          val dmg = (42 * player.damageMultiplier).toInt().coerceAtLeast(1)
          projectiles += Projectile(
            id = nextId(),
            x = player.x + cos(aimAngle) * 28f,
            y = player.y + sin(aimAngle) * 28f,
            vx = cos(aimAngle) * 620f,
            vy = sin(aimAngle) * 620f,
            fromPlayer = true,
            damage = dmg,
            color = Color(0xFFFF78C4),
            radius = 14f,
            lifeMs = 2000L,
            kind = ProjectileKind.QUANTUM_CAT,
          )
          audioEngine.playSfx(SfxEvent.SHOOT_PLASMA)
          player = player.copy(muzzleFlashMs = 75L)
        }
        PlayableHero.BOHR -> {
          val dmg = (22 * player.damageMultiplier).toInt().coerceAtLeast(1)
          for (off in listOf(-0.10f, 0.10f)) {
            val a = aimAngle + off
            projectiles += Projectile(
              id = nextId(),
              x = player.x + cos(a) * 28f,
              y = player.y + sin(a) * 28f,
              vx = cos(a) * 940f,
              vy = sin(a) * 940f,
              fromPlayer = true,
              damage = dmg,
              color = Color(0xFFFFB300),
              radius = 8f,
              lifeMs = 1350L,
              kind = ProjectileKind.ORBIT_BOLT,
            )
          }
          audioEngine.playSfx(SfxEvent.SHOOT_MG)
          player = player.copy(muzzleFlashMs = 75L)
        }
      }
    }

    // 4. Update Zombies & Bosses AI
    val updatedEnemies = mutableListOf<EnemyEntity>()
    var banner = state.bannerAnnouncement
    for (enemy in state.enemies) {
      val distToPlayer = hypot(player.x - enemy.x, player.y - enemy.y)
      var ex = enemy.x
      var ey = enemy.y
      var angle = enemy.patrolAngle
      var cooldown = (enemy.shootCooldownMs - dtMs).coerceAtLeast(0L)
      var walkPhase = enemy.walkPhase + dtSec * 6f
      var forceField = enemy.forceFieldActive
      var forceFieldHp = enemy.forceFieldHp
      var shieldRechargeMs = enemy.shieldRechargeMs
      var abilityTimer = enemy.abilityTimerMs + dtMs
      var orbitAngle = enemy.bohrOrbitAngle

      if (enemy.kind == EnemyKind.BOSS && enemy.bossKind != null) {
        val boss = enemy.bossKind
        val dirX = (player.x - enemy.x) / distToPlayer.coerceAtLeast(1f)
        val dirY = (player.y - enemy.y) / distToPlayer.coerceAtLeast(1f)
        if (distToPlayer > 170f) {
          ex += dirX * boss.speed * dtSec
          ey += dirY * boss.speed * dtSec
        }

        when (boss) {
          BossKind.DALTON -> {
            // Stable shield: stays up until broken by player damage; then takes 8.5s to recharge
            if (!forceField && shieldRechargeMs > 0L) {
              shieldRechargeMs = (shieldRechargeMs - dtMs).coerceAtLeast(0L)
              if (shieldRechargeMs == 0L) {
                forceField = true
                forceFieldHp = enemy.forceFieldMaxHp.coerceAtLeast(520)
                banner = "¡DALTON REACTIVÓ SU ESCUDO ATÓMICO!"
                bannerClearAtMs = nowMs + 2800L
              }
            }
            // Periodic zombie escort spawn during Dalton battle
            if ((abilityTimer / 4800L) > ((abilityTimer - dtMs) / 4800L) && state.enemies.size < 18) {
              val escortKind = if (Random.nextBoolean()) EnemyKind.TOXIC_ZOMBIE else EnemyKind.HAZMAT_BOMBER
              val (esx, esy) = pickDistantSpawnCoords(player.x, player.y, minDist = 720f, maxDist = 960f)
              updatedEnemies += EnemyEntity(
                id = nextId(),
                kind = escortKind,
                x = esx,
                y = esy,
                hp = escortKind.maxHp + state.waveNumber * 5,
                maxHp = escortKind.maxHp + state.waveNumber * 5,
                patrolOriginX = esx,
                patrolOriginY = esy,
              )
            }
            if (cooldown == 0L) {
              val baseAngle = atan2(player.y - ey, player.x - ex)
              for (offset in listOf(-0.36f, -0.18f, 0f, 0.18f, 0.36f)) {
                val a = baseAngle + offset
                projectiles += Projectile(
                  id = nextId(),
                  x = ex + cos(a) * 48f,
                  y = ey + sin(a) * 48f,
                  vx = cos(a) * 430f,
                  vy = sin(a) * 430f,
                  fromPlayer = false,
                  damage = 17,
                  color = Color(0xFF00E5FF),
                  radius = 11f,
                  lifeMs = 2300L,
                  kind = ProjectileKind.ATOMIC_SPHERE,
                )
              }
              cooldown = 1250L
            }
          }
          BossKind.SCHRODINGER -> {
            if (cooldown == 0L) {
              val baseAngle = atan2(player.y - ey, player.x - ex)
              for (offset in listOf(-0.26f, 0f, 0.26f)) {
                val a = baseAngle + offset
                projectiles += Projectile(
                  id = nextId(),
                  x = ex + cos(a) * 48f,
                  y = ey + sin(a) * 48f,
                  vx = cos(a) * 450f,
                  vy = sin(a) * 450f,
                  fromPlayer = false,
                  damage = 20,
                  color = Color(0xFFFF78C4),
                  radius = 16f,
                  lifeMs = 2600L,
                  kind = ProjectileKind.QUANTUM_CAT,
                )
              }
              cooldown = 1150L
            }
          }
          BossKind.BOHR -> {
            orbitAngle += dtSec * 4.3f
            val electronPositions = listOf(
              OffsetPair(ex + cos(orbitAngle) * 78f, ey + sin(orbitAngle) * 78f),
              OffsetPair(ex + cos(orbitAngle + 2.09f) * 78f, ey + sin(orbitAngle + 2.09f) * 78f),
              OffsetPair(ex + cos(orbitAngle + 4.18f) * 78f, ey + sin(orbitAngle + 4.18f) * 78f),
              OffsetPair(ex + cos(orbitAngle * 1.55f + 0.8f) * 124f, ey + sin(orbitAngle * 1.55f + 0.8f) * 124f),
              OffsetPair(ex + cos(orbitAngle * 1.55f + 2.9f) * 124f, ey + sin(orbitAngle * 1.55f + 2.9f) * 124f),
              OffsetPair(ex + cos(orbitAngle * 1.55f + 5.0f) * 124f, ey + sin(orbitAngle * 1.55f + 5.0f) * 124f),
            )
            if (player.invulnMs == 0L) {
              for (elPos in electronPositions) {
                if (hypot(elPos.x - player.x, elPos.y - player.y) < 34f) {
                  player = applyDamageToPlayer(player, 20)
                  explosions += ExplosionEffect(nextId(), player.x, player.y, HazardAmberColor, 38f)
                  break
                }
              }
            }
            if (cooldown == 0L) {
              for (i in 0 until 8) {
                val a = orbitAngle + i * (PI.toFloat() / 4f)
                projectiles += Projectile(
                  id = nextId(),
                  x = ex + cos(a) * 52f,
                  y = ey + sin(a) * 52f,
                  vx = cos(a) * 395f,
                  vy = sin(a) * 395f,
                  fromPlayer = false,
                  damage = 16,
                  color = Color(0xFFFFB300),
                  radius = 9f,
                  lifeMs = 2100L,
                  kind = ProjectileKind.ORBIT_BOLT,
                )
              }
              cooldown = 1150L
            }
          }
        }
      } else {
        // 6 Standard Zombie Types AI (chase across map cleanly)
        val speedBoost = 1f + (state.waveNumber - 1) * 0.032f
        val dirX = (player.x - enemy.x) / distToPlayer.coerceAtLeast(1f)
        val dirY = (player.y - enemy.y) / distToPlayer.coerceAtLeast(1f)
        val preferredDist = when (enemy.kind) {
          EnemyKind.TOXIC_ZOMBIE, EnemyKind.HAZMAT_BOMBER -> 34f
          EnemyKind.FROST_ZOMBIE -> 165f
          EnemyKind.SPITTER_ZOMBIE -> 275f
          EnemyKind.ZOMBIE_SOLDIER -> 195f
          EnemyKind.ZOMBIE_BRUTE -> 230f
          EnemyKind.BOSS -> 180f
        }
        if (distToPlayer > preferredDist) {
          ex += dirX * enemy.kind.speed * speedBoost * dtSec
          ey += dirY * enemy.kind.speed * speedBoost * dtSec
          walkPhase += dtSec * 4f
        }

        if (cooldown == 0L && distToPlayer < 580f && enemy.kind != EnemyKind.TOXIC_ZOMBIE) {
          val shotAngle = atan2(player.y - enemy.y, player.x - enemy.x)
          when (enemy.kind) {
            EnemyKind.SPITTER_ZOMBIE -> {
              for (off in listOf(-0.14f, 0.14f)) {
                val a = shotAngle + off
                projectiles += Projectile(
                  id = nextId(),
                  x = enemy.x + cos(a) * 24f,
                  y = enemy.y + sin(a) * 24f,
                  vx = cos(a) * 350f,
                  vy = sin(a) * 350f,
                  fromPlayer = false,
                  damage = 8,
                  color = Color(0xFFCE93D8),
                  radius = 6f,
                  lifeMs = 1750L,
                )
              }
              cooldown = Random.nextLong(1550L, 2200L)
            }
            EnemyKind.FROST_ZOMBIE -> {
              projectiles += Projectile(
                id = nextId(),
                x = enemy.x + cos(shotAngle) * 24f,
                y = enemy.y + sin(shotAngle) * 24f,
                vx = cos(shotAngle) * 365f,
                vy = sin(shotAngle) * 365f,
                fromPlayer = false,
                damage = 8,
                color = Color(0xFF00E5FF),
                radius = 7f,
                lifeMs = 1650L,
                kind = ProjectileKind.FROST_BOLT,
              )
              cooldown = Random.nextLong(1600L, 2300L)
            }
            EnemyKind.HAZMAT_BOMBER -> {
              projectiles += Projectile(
                id = nextId(),
                x = enemy.x + cos(shotAngle) * 26f,
                y = enemy.y + sin(shotAngle) * 26f,
                vx = cos(shotAngle) * 310f,
                vy = sin(shotAngle) * 310f,
                fromPlayer = false,
                damage = 14,
                color = Color(0xFFFF6D00),
                radius = 9f,
                lifeMs = 1350L,
                kind = ProjectileKind.VOLATILE_FLASK,
              )
              cooldown = Random.nextLong(1800L, 2500L)
            }
            else -> {
              val speed = if (enemy.kind == EnemyKind.ZOMBIE_BRUTE) 390f else 330f
              val spitColor = if (enemy.kind == EnemyKind.ZOMBIE_BRUTE) Color(0xFFFF5252) else Color(0xFF76FF03)
              projectiles += Projectile(
                id = nextId(),
                x = enemy.x + cos(shotAngle) * (enemy.kind.radius + 6f),
                y = enemy.y + sin(shotAngle) * (enemy.kind.radius + 6f),
                vx = cos(shotAngle) * speed,
                vy = sin(shotAngle) * speed,
                fromPlayer = false,
                damage = if (enemy.kind == EnemyKind.ZOMBIE_BRUTE) 13 else 9,
                color = spitColor,
                radius = if (enemy.kind == EnemyKind.ZOMBIE_BRUTE) 8f else 6f,
                lifeMs = 1650L,
              )
              cooldown = if (enemy.kind == EnemyKind.ZOMBIE_BRUTE) {
                Random.nextLong(1600L, 2300L)
              } else {
                Random.nextLong(1450L, 2150L)
              }
            }
          }
        }
      }

      val resolvedEnemy = resolveObstacleCollision(
        ex.coerceIn(50f, state.worldWidth - 50f),
        ey.coerceIn(50f, state.worldHeight - 50f),
        enemy.kind.radius,
        state.obstacles,
      )

      if (distToPlayer < enemy.kind.radius + 20f && player.invulnMs == 0L) {
        val touchDmg = when (enemy.kind) {
          EnemyKind.BOSS -> 22
          EnemyKind.ZOMBIE_BRUTE -> 14
          EnemyKind.HAZMAT_BOMBER -> 15
          else -> 10
        }
        player = applyDamageToPlayer(player, touchDmg)
      }

      updatedEnemies += enemy.copy(
        x = resolvedEnemy.first,
        y = resolvedEnemy.second,
        facingRight = player.x >= resolvedEnemy.first,
        shootCooldownMs = cooldown,
        patrolAngle = angle,
        walkPhase = walkPhase,
        hitFlashMs = (enemy.hitFlashMs - dtMs).coerceAtLeast(0L),
        forceFieldActive = forceField,
        forceFieldHp = forceFieldHp,
        shieldRechargeMs = shieldRechargeMs,
        abilityTimerMs = abilityTimer,
        bohrOrbitAngle = orbitAngle,
      )
    }

    // 5. Update Projectiles, Bohr Hero Electrons & Collisions
    val survivingProjectiles = mutableListOf<Projectile>()
    val pickups = state.pickups.map { it.copy(ageMs = it.ageMs + dtMs) }.toMutableList()
    var scoreDelta = 0
    var killsDelta = 0
    var nextBossesDefeated = state.bossesDefeatedCount
    var nextLastClearedBossWave = state.lastClearedBossWave
    val nextUnlockedBossHeroes = state.unlockedBossHeroes.toMutableSet()
    var newlyUnlockedBossThisTick: BossKind? = null

    fun handleEnemyHit(enemyIdx: Int, hitX: Float, hitY: Float, hitDmg: Int, hitColor: Color) {
      val e = updatedEnemies[enemyIdx]
      if (e.bossKind == BossKind.DALTON && e.forceFieldActive) {
        val remainingShield = (e.forceFieldHp - hitDmg).coerceAtLeast(0)
        if (remainingShield == 0) {
          updatedEnemies[enemyIdx] = e.copy(
            forceFieldActive = false,
            forceFieldHp = 0,
            shieldRechargeMs = 8500L,
            hitFlashMs = 130L,
          )
          explosions += ExplosionEffect(nextId(), e.x, e.y, Color(0xFF00E5FF), 88f, durationMs = 360L)
          audioEngine.playSfx(SfxEvent.ENEMY_HIT)
          banner = "¡ESCUDO DE DALTON ROTO — ATACA AHORA!"
          bannerClearAtMs = nowMs + 3200L
        } else {
          updatedEnemies[enemyIdx] = e.copy(forceFieldHp = remainingShield, hitFlashMs = 55L)
          explosions += ExplosionEffect(nextId(), hitX, hitY, Color(0xFF00E5FF), 22f, durationMs = 150L)
        }
        return
      }

      val newHp = e.hp - hitDmg
      if (newHp <= 0) {
        scoreDelta += e.kind.scoreValue
        killsDelta += 1
        audioEngine.playSfx(SfxEvent.ENEMY_HIT)
        explosions += ExplosionEffect(
          nextId(),
          e.x,
          e.y,
          e.bossKind?.accentColor ?: if (e.kind == EnemyKind.HAZMAT_BOMBER) Color(0xFFFF6D00) else Color(0xFF76FF03),
          if (e.kind == EnemyKind.BOSS) 96f else if (e.kind == EnemyKind.ZOMBIE_BRUTE || e.kind == EnemyKind.HAZMAT_BOMBER) 64f else 42f,
        )
        if (e.kind == EnemyKind.HAZMAT_BOMBER && hypot(player.x - e.x, player.y - e.y) < 95f && player.invulnMs == 0L) {
          player = applyDamageToPlayer(player, 14)
        }
        if (e.kind == EnemyKind.BOSS) {
          nextBossesDefeated += 1
          nextLastClearedBossWave = state.waveNumber
          e.bossKind?.let { bk ->
            if (nextUnlockedBossHeroes.add(bk)) {
              newlyUnlockedBossThisTick = bk
            }
          }
          val newCap = maxAtomicNumberForBossTier(nextBossesDefeated)
          banner = "¡${e.bossKind?.displayName ?: "JEFE"} DERROTADO! Personaje desbloqueado • Z=$newCap"
          bannerClearAtMs = nowMs + 3800L
        }
        val currentCap = maxAtomicNumberForBossTier(nextBossesDefeated)
        maybeSpawnDrop(e, state.collectedElements, player.luckBonus, currentCap, pickups)
        updatedEnemies.removeAt(enemyIdx)
      } else {
        updatedEnemies[enemyIdx] = e.copy(hp = newHp, hitFlashMs = 90L)
        explosions += ExplosionEffect(nextId(), hitX, hitY, hitColor, 18f, durationMs = 160L)
      }
    }

    // Playable Bohr Hero orbital electron melee damage
    if (player.hero == PlayableHero.BOHR && player.heroOrbitHitCooldownMs == 0L && updatedEnemies.isNotEmpty()) {
      val orbitR = 78f
      val electronPositions = (0 until 4).map { i ->
        val a = player.heroOrbitAngle + i * (PI.toFloat() / 2f)
        OffsetPair(player.x + cos(a) * orbitR, player.y + sin(a) * orbitR)
      }
      val orbitDmg = (20 * player.damageMultiplier).toInt().coerceAtLeast(1)
      var didZap = false
      var idx = updatedEnemies.lastIndex
      while (idx >= 0) {
        val e = updatedEnemies[idx]
        val hitElectron = electronPositions.firstOrNull { ep ->
          hypot(ep.x - e.x, ep.y - e.y) <= e.kind.radius + 20f
        }
        if (hitElectron != null) {
          handleEnemyHit(idx, hitElectron.x, hitElectron.y, orbitDmg, Color(0xFFFFB300))
          didZap = true
        }
        idx--
      }
      if (didZap) {
        player = player.copy(heroOrbitHitCooldownMs = 300L)
      }
    }

    for (proj in projectiles) {
      var vx = proj.vx
      var vy = proj.vy
      if (proj.kind == ProjectileKind.QUANTUM_CAT) {
        if (proj.fromPlayer) {
          val target = updatedEnemies.minByOrNull { hypot(it.x - proj.x, it.y - proj.y) }
          if (target != null && hypot(target.x - proj.x, target.y - proj.y) < 560f) {
            val desiredAngle = atan2(target.y - proj.y, target.x - proj.x)
            val curSpeed = hypot(vx, vy).coerceAtLeast(1f)
            vx = vx * 0.88f + cos(desiredAngle) * curSpeed * 0.12f
            vy = vy * 0.88f + sin(desiredAngle) * curSpeed * 0.12f
          }
        } else {
          val desiredAngle = atan2(player.y - proj.y, player.x - proj.x)
          val curSpeed = hypot(vx, vy)
          vx = vx * 0.94f + cos(desiredAngle) * curSpeed * 0.06f
          vy = vy * 0.94f + sin(desiredAngle) * curSpeed * 0.06f
        }
      }

      val nx = proj.x + vx * dtSec
      val ny = proj.y + vy * dtSec
      val nextLife = proj.lifeMs - dtMs

      if (nextLife <= 0L || nx < 0f || nx > state.worldWidth || ny < 0f || ny > state.worldHeight) {
        continue
      }

      if (proj.kind != ProjectileKind.QUANTUM_CAT && hitsObstacle(nx, ny, proj.radius, state.obstacles)) {
        explosions += ExplosionEffect(nextId(), nx, ny, proj.color, 20f, durationMs = 200L)
        continue
      }

      var consumed = false
      if (proj.fromPlayer) {
        for (idx in updatedEnemies.indices) {
          val e = updatedEnemies[idx]
          if (hypot(nx - e.x, ny - e.y) <= e.kind.radius + proj.radius) {
            handleEnemyHit(idx, nx, ny, proj.damage, proj.color)
            if (proj.kind == ProjectileKind.QUANTUM_CAT) {
              explosions += ExplosionEffect(nextId(), nx, ny, Color(0xFFFF78C4), 56f, durationMs = 280L)
            }
            consumed = true
            break
          }
        }
      } else {
        if (hypot(nx - player.x, ny - player.y) <= 22f + proj.radius && player.invulnMs == 0L) {
          player = applyDamageToPlayer(player, proj.damage)
          if (proj.kind == ProjectileKind.FROST_BOLT) {
            player = player.copy(slowMs = 1600L)
          }
          explosions += ExplosionEffect(nextId(), nx, ny, proj.color, if (proj.kind == ProjectileKind.QUANTUM_CAT) 44f else 24f, durationMs = 240L)
          consumed = true
        }
      }

      if (!consumed) {
        survivingProjectiles += proj.copy(x = nx, y = ny, vx = vx, vy = vy, lifeMs = nextLife)
      }
    }

    // 6. Pickups Collection
    val newElements = state.collectedElements.toMutableSet()
    val remainingPickups = mutableListOf<PickupItem>()
    for (p in pickups) {
      if (hypot(p.x - player.x, p.y - player.y) <= 38f) {
        audioEngine.playSfx(SfxEvent.CAPSULE_PICKUP)
        when (p.kind) {
          PickupKind.MEDKIT -> {
            player = player.copy(hp = minOf(player.maxHp, player.hp + 24))
            banner = "+24 SALUD (VENDAJE)"
            bannerClearAtMs = nowMs + 2000L
          }
          PickupKind.HEAVY_MG -> {
            player = player.copy(weapon = WeaponType.HEAVY_MG, specialAmmo = player.specialAmmo + 80)
            banner = "¡HEAVY MACHINE GUN EQUIPADA!"
            bannerClearAtMs = nowMs + 2400L
          }
          PickupKind.PLASMA -> {
            player = player.copy(weapon = WeaponType.PLASMA, specialAmmo = player.specialAmmo + 50)
            banner = "¡CAÑÓN DE PLASMA EQUIPADO!"
            bannerClearAtMs = nowMs + 2400L
          }
          PickupKind.ELEMENT_CAPSULE -> {
            val sym = p.elementSymbol
            if (sym != null && sym !in newElements) {
              newElements.add(sym)
              scoreDelta += 100
              banner = "ELEMENTO DESBLOQUEADO: [$sym] (${newElements.size}/118)"
              bannerClearAtMs = nowMs + 2600L
            }
          }
        }
      } else {
        remainingPickups += p
      }
    }

    // 7. Horde Wave Streaming & Next Wave Progression (all distant spawns!)
    var wave = state.waveNumber
    var remainingToSpawn = state.waveRemainingToSpawn
    var waveCooldown = state.waveCooldownMs

    if (remainingToSpawn > 0 && updatedEnemies.size < 22) {
      streamSpawnTimerMs += dtMs
      if (streamSpawnTimerMs >= 850L) {
        streamSpawnTimerMs = 0L
        val batch = minOf(remainingToSpawn, 22 - updatedEnemies.size, 3)
        repeat(batch) {
          updatedEnemies += spawnSingleZombieForWave(wave, player.x, player.y)
        }
        remainingToSpawn -= batch
      }
    } else if (remainingToSpawn == 0 && updatedEnemies.isEmpty()) {
      if (waveCooldown == 0L) {
        waveCooldown = 2600L
        banner = "¡OLEADA $wave COMPLETADA!"
        bannerClearAtMs = nowMs + 2500L
      } else {
        waveCooldown = (waveCooldown - dtMs).coerceAtLeast(0L)
        if (waveCooldown == 0L) {
          wave += 1
          val batch = buildWaveInitialBatch(wave, player.x, player.y)
          val totalForWave = waveZombieTarget(wave)
          updatedEnemies += batch
          val normalSpawned = batch.count { it.kind != EnemyKind.BOSS }
          remainingToSpawn = (totalForWave - normalSpawned).coerceAtLeast(0)
          val boss = batch.firstOrNull { it.kind == EnemyKind.BOSS }?.bossKind
          if (boss != null) {
            audioEngine.playSfx(SfxEvent.BOSS_ALERT)
          }
          banner = if (boss != null) {
            "¡OLEADA $wave — JEFE ${boss.displayName} HA APARECIDO!"
          } else {
            "¡OLEADA $wave INICIADA ($totalForWave ZOMBIES)!"
          }
          bannerClearAtMs = nowMs + 3400L
        }
      }
    }

    val totalDefeated = state.enemiesDefeated + killsDelta
    val upgradeCards = if (player.hp > 0 && totalDefeated >= state.nextUpgradeKillsTarget && state.pendingUpgradeChoices.isEmpty()) {
      clearMovementAndFire()
      generateThreeUpgradeCards(player.luckBonus)
    } else {
      state.pendingUpgradeChoices
    }

    val nearbyLab = state.labs.minByOrNull { hypot(it.x - player.x, it.y - player.y) }?.takeIf {
      hypot(it.x - player.x, it.y - player.y) <= 145f
    }

    if (banner != null && nowMs > bannerClearAtMs) {
      banner = null
    }

    val died = player.hp <= 0
    val nextPhase = if (died) GamePhase.GAME_OVER else GamePhase.PLAYING
    val bossWasAliveOnDeath = died && updatedEnemies.any { it.kind == EnemyKind.BOSS }

    val unlockedNewElement = newElements.size > state.collectedElements.size
    val advancedWave = wave != state.waveNumber
    val beatBoss = nextBossesDefeated > state.bossesDefeatedCount

    val openHeroModalNow = !died && newlyUnlockedBossThisTick != null
    if (openHeroModalNow) {
      clearMovementAndFire()
    }

    _uiState.update {
      it.copy(
        phase = nextPhase,
        player = player,
        enemies = updatedEnemies,
        projectiles = survivingProjectiles,
        pickups = remainingPickups,
        explosions = explosions,
        nearbyLab = nearbyLab,
        lockedTargetEnemyId = nearestEnemy?.id,
        waveNumber = wave,
        waveRemainingToSpawn = remainingToSpawn,
        waveCooldownMs = waveCooldown,
        bossesDefeatedCount = nextBossesDefeated,
        lastClearedBossWave = nextLastClearedBossWave,
        unlockedBossHeroes = nextUnlockedBossHeroes,
        showHeroSelect = if (openHeroModalNow) true else it.showHeroSelect,
        newlyUnlockedBoss = newlyUnlockedBossThisTick ?: it.newlyUnlockedBoss,
        showFullMap = if (died || openHeroModalNow || upgradeCards.isNotEmpty()) false else it.showFullMap,
        diedAgainstBoss = if (died) bossWasAliveOnDeath else false,
        score = it.score + scoreDelta,
        enemiesDefeated = totalDefeated,
        collectedElements = newElements,
        pendingUpgradeChoices = upgradeCards,
        hasCloudSavedProgress = it.hasCloudSavedProgress || unlockedNewElement || advancedWave || beatBoss || totalDefeated > 0,
        bannerAnnouncement = banner,
      )
    }
    updateAudioTrack(_uiState.value)

    if (died) {
      clearMovementAndFire()
      scheduleCloudProgressSave(immediate = true)
      scheduleRealtimeRankingSync(immediate = true)
    } else {
      if (unlockedNewElement || advancedWave || beatBoss) {
        scheduleCloudProgressSave(immediate = beatBoss)
      }
      if (killsDelta > 0 || beatBoss || advancedWave) {
        scheduleRealtimeRankingSync(immediate = beatBoss)
      }
    }
  }

  private fun applyDamageToPlayer(player: PlayerState, dmg: Int): PlayerState {
    val mitigatedDmg = if (player.hero == PlayableHero.DALTON && player.heroShieldActive) {
      (dmg * 0.35f).toInt().coerceAtLeast(1)
    } else {
      dmg
    }
    val absorbed = minOf(player.shield, mitigatedDmg)
    val hpDamage = mitigatedDmg - absorbed
    return player.copy(
      shield = player.shield - absorbed,
      hp = (player.hp - hpDamage).coerceAtLeast(0),
      invulnMs = 550L,
    )
  }

  private fun maybeSpawnDrop(
    enemy: EnemyEntity,
    collected: Set<String>,
    luckBonus: Float,
    maxAllowedAtomicNumber: Int,
    pickups: MutableList<PickupItem>,
  ) {
    val activeElementDrops = pickups
      .filter { it.kind == PickupKind.ELEMENT_CAPSULE }
      .mapNotNull { it.elementSymbol }
      .toSet()
    val excluded = collected + activeElementDrops

    if (enemy.kind == EnemyKind.BOSS) {
      val localExcluded = excluded.toMutableSet()
      repeat(3) { idx ->
        val sym = pickUndiscoveredElement(localExcluded, maxAllowedAtomicNumber)
        if (sym != null) {
          localExcluded.add(sym)
          pickups += PickupItem(nextId(), enemy.x + (idx - 1) * 34f, enemy.y, PickupKind.ELEMENT_CAPSULE, sym)
        }
      }
      pickups += PickupItem(nextId(), enemy.x, enemy.y + 30f, PickupKind.PLASMA)
      if (Random.nextFloat() < 0.65f) {
        pickups += PickupItem(nextId(), enemy.x, enemy.y - 30f, PickupKind.MEDKIT)
      }
      return
    }

    val isBrute = enemy.kind == EnemyKind.ZOMBIE_BRUTE
    val elementChance = if (isBrute) (0.20f + luckBonus * 0.35f).coerceAtMost(0.35f) else (0.075f + luckBonus * 0.35f).coerceAtMost(0.18f)
    // Lowered bandage (medkit) drop chance per request
    val medkitChance = if (isBrute) 0.03f else (0.015f + luckBonus * 0.06f).coerceAtMost(0.038f)
    val weaponChance = if (isBrute) 0.065f else (0.035f + luckBonus * 0.14f).coerceAtMost(0.09f)

    val roll = Random.nextFloat()
    when {
      roll < elementChance -> {
        val sym = pickUndiscoveredElement(excluded, maxAllowedAtomicNumber)
        if (sym != null) {
          pickups += PickupItem(nextId(), enemy.x, enemy.y, PickupKind.ELEMENT_CAPSULE, sym)
        }
      }
      roll < elementChance + medkitChance -> {
        pickups += PickupItem(nextId(), enemy.x, enemy.y, PickupKind.MEDKIT)
      }
      roll < elementChance + medkitChance + weaponChance -> {
        val weaponDrop = if (Random.nextBoolean()) PickupKind.HEAVY_MG else PickupKind.PLASMA
        pickups += PickupItem(nextId(), enemy.x, enemy.y, weaponDrop)
      }
    }
  }

  private fun pickUndiscoveredElement(excluded: Set<String>, maxAllowedAtomicNumber: Int): String? {
    val allowedSymbols = PeriodicElementsData.allElements
      .filter { it.atomicNumber <= maxAllowedAtomicNumber }
      .map { it.symbol }
      .toSet()
    val uncollectedCore = coreElementPool.filter { it in allowedSymbols && it !in excluded }
    if (uncollectedCore.isNotEmpty()) return uncollectedCore.random()
    val uncollectedExt = extendedElementPool.filter { it in allowedSymbols && it !in excluded }
    if (uncollectedExt.isNotEmpty()) return uncollectedExt.random()
    val remainingAllowed = PeriodicElementsData.allElements
      .filter { it.atomicNumber <= maxAllowedAtomicNumber && it.symbol !in excluded }
      .map { it.symbol }
    return remainingAllowed.randomOrNull()
  }

  private fun resolveObstacleCollision(
    x: Float,
    y: Float,
    radius: Float,
    obstacles: List<WorldObstacle>,
  ): Pair<Float, Float> {
    var rx = x
    var ry = y
    for (obs in obstacles) {
      val halfW = obs.width / 2f
      val halfH = obs.height / 2f
      val closestX = rx.coerceIn(obs.x - halfW, obs.x + halfW)
      val closestY = ry.coerceIn(obs.y - halfH, obs.y + halfH)
      val dx = rx - closestX
      val dy = ry - closestY
      val dist = hypot(dx, dy)
      if (dist < radius) {
        if (dist > 0.001f) {
          val push = radius - dist
          rx += (dx / dist) * push
          ry += (dy / dist) * push
        } else {
          rx += radius
        }
      }
    }
    return rx to ry
  }

  private fun hitsObstacle(
    x: Float,
    y: Float,
    radius: Float,
    obstacles: List<WorldObstacle>,
  ): Boolean {
    for (obs in obstacles) {
      val halfW = obs.width / 2f
      val halfH = obs.height / 2f
      val closestX = x.coerceIn(obs.x - halfW, obs.x + halfW)
      val closestY = y.coerceIn(obs.y - halfH, obs.y + halfH)
      if (hypot(x - closestX, y - closestY) < radius) return true
    }
    return false
  }

  override fun onCleared() {
    super.onCleared()
    audioEngine.release()
  }

  private companion object {
    const val TAG = "GameViewModel"
  }
}

private data class OffsetPair(val x: Float, val y: Float)

private val HazardAmberColor = Color(0xFFFFB300)
