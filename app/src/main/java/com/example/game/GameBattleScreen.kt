package com.example.game

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.Computer
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Smartphone
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.ui.theme.BlasterOrange
import com.example.ui.theme.BunkerBorder
import com.example.ui.theme.BunkerElevated
import com.example.ui.theme.BunkerSurface
import com.example.ui.theme.ChemEmerald
import com.example.ui.theme.DangerCrimson
import com.example.ui.theme.GunmetalDark
import com.example.ui.theme.HazardAmber
import com.example.ui.theme.PlasmaCyan
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import java.util.Locale
import kotlin.math.hypot
import kotlin.math.roundToInt

@Composable
fun GameBattleScreen(
  state: GameUiState,
  recordsState: RecordsUiState,
  currentUserId: String,
  userEmail: String?,
  onStartMission: () -> Unit,
  onStartFreshWaveOne: () -> Unit,
  onRestartMission: () -> Unit,
  onControlModeChange: (ControlMode) -> Unit,
  onMusicEnabledChange: (Boolean) -> Unit,
  onMusicVolumeChange: (Float) -> Unit,
  onSfxEnabledChange: (Boolean) -> Unit,
  onSfxVolumeChange: (Float) -> Unit,
  onButtonScaleChange: (Float) -> Unit,
  onSignOut: () -> Unit,
  onJoystickVectorChange: (Float, Float) -> Unit,
  onMoveKeyChange: (MoveKey, Boolean) -> Unit,
  onFireChange: (Boolean) -> Unit,
  onInteractLab: () -> Unit,
  onToggleMap: () -> Unit,
  onToggleSettings: (Boolean) -> Unit,
  onToggleRegistry: (Boolean) -> Unit,
  onToggleHeroSelect: (Boolean) -> Unit,
  onSelectHero: (PlayableHero) -> Unit,
  onSelectUpgradeCard: (UpgradeCard) -> Unit,
  onRenameRanking: (String, (Result<Unit>) -> Unit) -> Unit,
) {
  val focusRequester = remember { FocusRequester() }

  LaunchedEffect(
    state.phase,
    state.activeLab,
    state.showSettings,
    state.showRegistry,
    state.showHeroSelect,
    state.showFullMap,
    state.pendingUpgradeChoices.isNotEmpty(),
  ) {
    if (
      state.activeLab == null &&
      !state.showSettings &&
      !state.showRegistry &&
      !state.showHeroSelect &&
      state.pendingUpgradeChoices.isEmpty()
    ) {
      runCatching { focusRequester.requestFocus() }
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark)
      .focusRequester(focusRequester)
      .focusable()
      .onPreviewKeyEvent { event ->
        if (state.activeLab != null || state.showRegistry || state.showHeroSelect || state.pendingUpgradeChoices.isNotEmpty() || state.showSettings) {
          return@onPreviewKeyEvent false
        }
        val isDown = event.type == KeyEventType.KeyDown
        val isUp = event.type == KeyEventType.KeyUp
        if (!isDown && !isUp) return@onPreviewKeyEvent false
        if (state.showFullMap) {
          if (isDown && (event.key == Key.M || event.key == Key.Escape)) {
            onToggleMap()
            return@onPreviewKeyEvent true
          }
          return@onPreviewKeyEvent true
        }
        when (event.key) {
          Key.W, Key.DirectionUp -> {
            onMoveKeyChange(MoveKey.W, isDown)
            true
          }
          Key.S, Key.DirectionDown -> {
            onMoveKeyChange(MoveKey.S, isDown)
            true
          }
          Key.A, Key.DirectionLeft -> {
            onMoveKeyChange(MoveKey.A, isDown)
            true
          }
          Key.D, Key.DirectionRight -> {
            onMoveKeyChange(MoveKey.D, isDown)
            true
          }
          Key.Spacebar, Key.J -> {
            onFireChange(isDown)
            true
          }
          Key.E -> {
            if (isDown) onInteractLab()
            true
          }
          Key.M -> {
            if (isDown) onToggleMap()
            true
          }
          else -> false
        }
      },
  ) {
    // 1. Jungle Battlefield Canvas
    GameWorldCanvas(state = state)

    // 2. Playing HUD & Controls (Landscape Fullscreen)
    if (state.phase == GamePhase.PLAYING) {
      val recordCount = (recordsState as? RecordsUiState.Success)?.records?.size ?: 0
      Column(
        modifier = Modifier
          .fillMaxSize()
          .windowInsetsPadding(WindowInsets.safeDrawing)
          .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.SpaceBetween,
      ) {
        // TOP HUD ROW
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.Top,
        ) {
          Row(
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            PlayerStatusHud(state = state)
            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
              ControlModeQuickButton(
                mode = state.controlMode,
                onClick = { onToggleSettings(true) },
              )
              RegistryQuickButton(
                recordCount = recordCount,
                onClick = { onToggleRegistry(true) },
              )
              HeroQuickButton(
                hero = state.player.hero,
                unlockedCount = state.unlockedBossHeroes.size,
                onClick = { onToggleHeroSelect(true) },
              )
            }
          }

          // Center Boss Status Banner + Announcement Toast
          Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier.padding(horizontal = 8.dp),
          ) {
            val activeBoss = state.enemies.firstOrNull { it.kind == EnemyKind.BOSS }
            if (activeBoss != null && activeBoss.bossKind != null) {
              BossStatusBanner(bossEntity = activeBoss)
            }

            AnimatedVisibility(
              visible = state.bannerAnnouncement != null,
              enter = fadeIn(),
              exit = fadeOut(),
            ) {
              Surface(
                color = GunmetalDark.copy(alpha = 0.88f),
                shape = RoundedCornerShape(10.dp),
                border = BorderStroke(1.5.dp, HazardAmber),
              ) {
                Text(
                  text = state.bannerAnnouncement.orEmpty(),
                  style = MaterialTheme.typography.labelLarge,
                  color = HazardAmber,
                  modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                )
              }
            }
          }

          TacticalMinimapCard(
            state = state,
            onClick = onToggleMap,
          )
        }

        // BOTTOM CONTROLS (adapts cleanly to Celular + buttonScale vs PC!)
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.Bottom,
        ) {
          if (state.controlMode == ControlMode.CELULAR) {
            VirtualAnalogJoystick(
              buttonScale = state.buttonScale,
              onVectorChange = onJoystickVectorChange,
            )
          } else {
            Surface(
              color = BunkerSurface.copy(alpha = 0.85f),
              shape = RoundedCornerShape(10.dp),
              border = BorderStroke(1.dp, BunkerBorder),
            ) {
              Text(
                text = "PC: [A W S D] Mover • [ESPACIO] Disparar • [E] Entrar al Lab • [M] Mapa",
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
              )
            }
          }

          Row(
            verticalAlignment = Alignment.Bottom,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
          ) {
            val nearby = state.nearbyLab
            if (nearby != null) {
              val btnScale = if (state.controlMode == ControlMode.CELULAR) state.buttonScale else 1f
              Surface(
                onClick = onInteractLab,
                color = nearby.type.accentColor,
                shape = RoundedCornerShape(14.dp),
                shadowElevation = 8.dp,
                modifier = Modifier.testTag("interact_lab_button"),
              ) {
                Row(
                  modifier = Modifier.padding(
                    horizontal = (14.dp * btnScale).coerceIn(10.dp, 22.dp),
                    vertical = (10.dp * btnScale).coerceIn(8.dp, 18.dp),
                  ),
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Icon(
                    imageVector = Icons.Default.Science,
                    contentDescription = "Entrar al laboratorio",
                    tint = GunmetalDark,
                    modifier = Modifier.size((20.dp * btnScale).coerceIn(16.dp, 30.dp)),
                  )
                  Spacer(Modifier.width(8.dp))
                  Column {
                    Text(
                      text = "[E] ENTRAR A ${nearby.type.code}",
                      style = MaterialTheme.typography.labelLarge,
                      color = GunmetalDark,
                    )
                    Text(
                      text = nearby.type.title,
                      style = MaterialTheme.typography.labelSmall,
                      color = GunmetalDark.copy(alpha = 0.85f),
                    )
                  }
                }
              }
            } else {
              val nearest = state.labs.minByOrNull { hypot(it.x - state.player.x, it.y - state.player.y) }
              if (nearest != null) {
                val distM = (hypot(nearest.x - state.player.x, nearest.y - state.player.y) / 10f).toInt()
                Surface(
                  color = BunkerSurface.copy(alpha = 0.85f),
                  shape = RoundedCornerShape(10.dp),
                  border = BorderStroke(1.dp, nearest.type.accentColor.copy(alpha = 0.5f)),
                ) {
                  Text(
                    text = "${nearest.type.code}: ${distM}m",
                    style = MaterialTheme.typography.labelSmall,
                    color = nearest.type.accentColor,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                  )
                }
              }
            }

            if (state.controlMode == ControlMode.CELULAR) {
              FireArcadeButton(
                weapon = state.player.weapon,
                buttonScale = state.buttonScale,
                onFireChange = onFireChange,
              )
            }
          }
        }
      }
    }

    // 3. Vampire Survivors Style 3-Card Upgrade Draft
    AnimatedVisibility(
      visible = state.phase == GamePhase.PLAYING && state.pendingUpgradeChoices.isNotEmpty() && state.activeLab == null && !state.showRegistry && !state.showSettings && !state.showHeroSelect,
      enter = fadeIn(),
      exit = fadeOut(),
    ) {
      UpgradeDraftOverlay(
        cards = state.pendingUpgradeChoices,
        upgradeTier = state.upgradeTier + 1,
        nextKillsRequired = 14 + (state.upgradeTier + 1) * 10,
        onSelectCard = onSelectUpgradeCard,
      )
    }

    // 4. Full Tactical Map Modal [M]
    AnimatedVisibility(
      visible = state.showFullMap && state.phase == GamePhase.PLAYING && !state.showSettings && !state.showHeroSelect,
      enter = fadeIn(),
      exit = fadeOut(),
    ) {
      FullTacticalMapOverlay(
        state = state,
        onClose = onToggleMap,
      )
    }

    // 5. Horizontal Landscape Mission Briefing
    if (state.phase == GamePhase.BRIEFING && !state.showRegistry && !state.showSettings && !state.showHeroSelect) {
      MissionBriefingOverlay(
        state = state,
        onSelectControlMode = onControlModeChange,
        onStartMission = onStartMission,
        onStartFreshWaveOne = onStartFreshWaveOne,
        onOpenRegistry = { onToggleRegistry(true) },
        onOpenHeroSelect = { onToggleHeroSelect(true) },
        onOpenSettings = { onToggleSettings(true) },
      )
    }

    // 6. Game Over Overlay
    if (state.phase == GamePhase.GAME_OVER && !state.showRegistry && !state.showSettings && !state.showHeroSelect) {
      GameOverOverlay(
        state = state,
        onRestartMission = onRestartMission,
        onOpenRegistry = { onToggleRegistry(true) },
      )
    }

    // 7. Settings & Skills Modal (Auto-pauses game on open, resumes on close)
    AnimatedVisibility(
      visible = state.showSettings,
      enter = fadeIn(),
      exit = fadeOut(),
    ) {
      SettingsDialogOverlay(
        state = state,
        userEmail = userEmail,
        onSelectMode = onControlModeChange,
        onMusicEnabledChange = onMusicEnabledChange,
        onMusicVolumeChange = onMusicVolumeChange,
        onSfxEnabledChange = onSfxEnabledChange,
        onSfxVolumeChange = onSfxVolumeChange,
        onButtonScaleChange = onButtonScaleChange,
        onSignOut = {
          onToggleSettings(false)
          onSignOut()
        },
        onClose = { onToggleSettings(false) },
      )
    }

    // 8. Global Live Zombie Kill Ranking Overlay
    AnimatedVisibility(
      visible = state.showRegistry,
      enter = fadeIn(),
      exit = fadeOut(),
    ) {
      GlobalRankingOverlay(
        currentUserId = currentUserId,
        currentZombiesDefeated = state.enemiesDefeated,
        currentWave = state.waveNumber,
        currentScore = state.score,
        collectedCount = state.collectedElements.size,
        recordsState = recordsState,
        onRenamePlayer = onRenameRanking,
        onClose = { onToggleRegistry(false) },
      )
    }

    // 9. Playable Boss Hero Selection Modal
    AnimatedVisibility(
      visible = state.showHeroSelect,
      enter = fadeIn(),
      exit = fadeOut(),
    ) {
      HeroSelectOverlay(
        state = state,
        onSelectHero = onSelectHero,
        onClose = { onToggleHeroSelect(false) },
      )
    }
  }
}

@Composable
private fun BossStatusBanner(bossEntity: EnemyEntity) {
  val boss = bossEntity.bossKind ?: return
  val abilityStatus = when (boss) {
    BossKind.DALTON -> if (bossEntity.forceFieldActive) {
      "ESCUDO ATÓMICO ${bossEntity.forceFieldHp}/${bossEntity.forceFieldMaxHp} — ¡RÓMPELO!"
    } else {
      val secs = String.format(Locale.US, "%.1f", (bossEntity.shieldRechargeMs / 1000f).coerceAtLeast(0f))
      "ESCUDO ROTO — REACTIVACIÓN EN ${secs}s"
    }
    BossKind.SCHRODINGER -> "LANZANDO GATOS CUÁNTICOS"
    BossKind.BOHR -> "ÓRBITAS PLANETARIAS GIRATORIAS"
  }
  Surface(
    color = GunmetalDark.copy(alpha = 0.92f),
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(2.dp, boss.accentColor),
    modifier = Modifier.widthIn(min = 210.dp, max = 320.dp),
  ) {
    Column(
      modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(boss.displayName, style = MaterialTheme.typography.labelLarge, color = boss.accentColor)
        Text("${bossEntity.hp}/${bossEntity.maxHp}", style = MaterialTheme.typography.labelSmall, color = TextPrimary)
      }
      LinearProgressIndicator(
        progress = { (bossEntity.hp.toFloat() / bossEntity.maxHp.toFloat()).coerceIn(0f, 1f) },
        modifier = Modifier
          .fillMaxWidth()
          .height(6.dp)
          .clip(RoundedCornerShape(3.dp)),
        color = boss.accentColor,
        trackColor = BunkerSurface,
      )
      if (boss == BossKind.DALTON) {
        val shieldProgress = if (bossEntity.forceFieldActive && bossEntity.forceFieldMaxHp > 0) {
          (bossEntity.forceFieldHp.toFloat() / bossEntity.forceFieldMaxHp.toFloat()).coerceIn(0f, 1f)
        } else {
          (1f - (bossEntity.shieldRechargeMs.toFloat() / 8500f)).coerceIn(0f, 1f)
        }
        LinearProgressIndicator(
          progress = { shieldProgress },
          modifier = Modifier
            .fillMaxWidth()
            .height(5.dp)
            .clip(RoundedCornerShape(3.dp)),
          color = if (bossEntity.forceFieldActive) PlasmaCyan else HazardAmber,
          trackColor = BunkerSurface,
        )
      }
      Text(
        text = abilityStatus,
        style = MaterialTheme.typography.labelSmall,
        fontSize = 10.sp,
        color = if (boss == BossKind.DALTON && bossEntity.forceFieldActive) PlasmaCyan else if (boss == BossKind.DALTON) ChemEmerald else HazardAmber,
      )
    }
  }
}

@Composable
private fun PlayerStatusHud(state: GameUiState) {
  val p = state.player
  val remainingHorde = state.enemies.size + state.waveRemainingToSpawn
  Surface(
    color = BunkerSurface.copy(alpha = 0.88f),
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.5.dp, BunkerBorder),
  ) {
    Column(
      modifier = Modifier
        .widthIn(min = 200.dp, max = 250.dp)
        .padding(horizontal = 10.dp, vertical = 8.dp),
      verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text("SALUD ${p.hp}/${p.maxHp}", style = MaterialTheme.typography.labelLarge, color = if (p.hp < 35) DangerCrimson else ChemEmerald)
        Text("OLEADA ${state.waveNumber}", style = MaterialTheme.typography.labelLarge, color = HazardAmber)
      }
      LinearProgressIndicator(
        progress = { (p.hp.toFloat() / p.maxHp.toFloat()).coerceIn(0f, 1f) },
        modifier = Modifier
          .fillMaxWidth()
          .height(6.dp)
          .clip(RoundedCornerShape(4.dp)),
        color = if (p.hp < 35) DangerCrimson else ChemEmerald,
        trackColor = GunmetalDark,
      )
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        if (p.shield > 0) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Shield, contentDescription = null, tint = PlasmaCyan, modifier = Modifier.size(12.dp))
            Spacer(Modifier.width(4.dp))
            Text("ESCUDO +${p.shield}", style = MaterialTheme.typography.labelSmall, color = PlasmaCyan)
          }
        } else {
          Text(
            text = "MEJORA ${state.enemiesDefeated}/${state.nextUpgradeKillsTarget}",
            style = MaterialTheme.typography.labelSmall,
            color = HazardAmber,
          )
        }
        if (p.slowMs > 0L) {
          Text("CONGELADO", style = MaterialTheme.typography.labelSmall, color = Color(0xFF80DEEA))
        } else if (p.shield > 0) {
          Text("MEJ ${state.enemiesDefeated}/${state.nextUpgradeKillsTarget}", style = MaterialTheme.typography.labelSmall, color = HazardAmber)
        }
      }
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        val ammoLabel = if (p.weapon == WeaponType.PISTOL) "∞" else "${p.specialAmmo}"
        Text("${p.weapon.label} ($ammoLabel)", style = MaterialTheme.typography.labelSmall, color = p.weapon.color)
        Text("HORDA $remainingHorde", style = MaterialTheme.typography.labelSmall, color = DangerCrimson)
      }
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Text("ZOMBIES ${state.enemiesDefeated}", style = MaterialTheme.typography.labelSmall, color = ChemEmerald)
        Text("ELEM ${state.collectedElements.size}/118", style = MaterialTheme.typography.labelSmall, color = PlasmaCyan)
      }
    }
  }
}

@Composable
private fun ControlModeQuickButton(
  mode: ControlMode,
  onClick: () -> Unit,
) {
  Surface(
    onClick = onClick,
    color = BunkerSurface.copy(alpha = 0.88f),
    shape = RoundedCornerShape(10.dp),
    border = BorderStroke(1.5.dp, BunkerBorder),
    modifier = Modifier.testTag("control_settings_button"),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Icon(
        imageVector = Icons.Default.Settings,
        contentDescription = "Configuración de controles y audio",
        tint = HazardAmber,
        modifier = Modifier.size(15.dp),
      )
      Spacer(Modifier.width(5.dp))
      Text(
        text = "AJUSTES (${mode.label.uppercase()})",
        style = MaterialTheme.typography.labelSmall,
        color = TextPrimary,
      )
    }
  }
}

@Composable
private fun RegistryQuickButton(
  recordCount: Int,
  onClick: () -> Unit,
) {
  Surface(
    onClick = onClick,
    color = BunkerSurface.copy(alpha = 0.88f),
    shape = RoundedCornerShape(10.dp),
    border = BorderStroke(1.5.dp, ChemEmerald.copy(alpha = 0.7f)),
    modifier = Modifier.testTag("registry_hud_button"),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Icon(
        imageVector = Icons.Default.EmojiEvents,
        contentDescription = "Ranking global en vivo",
        tint = ChemEmerald,
        modifier = Modifier.size(15.dp),
      )
      Spacer(Modifier.width(5.dp))
      Text(
        text = "RANKING ($recordCount)",
        style = MaterialTheme.typography.labelSmall,
        color = ChemEmerald,
      )
    }
  }
}

@Composable
private fun HeroQuickButton(
  hero: PlayableHero,
  unlockedCount: Int,
  onClick: () -> Unit,
) {
  Surface(
    onClick = onClick,
    color = BunkerSurface.copy(alpha = 0.88f),
    shape = RoundedCornerShape(10.dp),
    border = BorderStroke(1.5.dp, hero.accentColor.copy(alpha = 0.8f)),
    modifier = Modifier.testTag("hero_hud_button"),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Icon(
        imageVector = Icons.Default.Groups,
        contentDescription = "Cambiar personaje jugable",
        tint = hero.accentColor,
        modifier = Modifier.size(15.dp),
      )
      Spacer(Modifier.width(5.dp))
      Text(
        text = "${hero.displayName} (${1 + unlockedCount}/4)",
        style = MaterialTheme.typography.labelSmall,
        color = hero.accentColor,
      )
    }
  }
}

@Composable
private fun TacticalMinimapCard(
  state: GameUiState,
  onClick: () -> Unit,
) {
  Surface(
    onClick = onClick,
    color = BunkerSurface.copy(alpha = 0.88f),
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.5.dp, BunkerBorder),
    modifier = Modifier.testTag("minimap_button"),
  ) {
    Column(
      modifier = Modifier.padding(5.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      Canvas(
        modifier = Modifier
          .size(width = 114.dp, height = 74.dp)
          .clip(RoundedCornerShape(8.dp))
          .clipToBounds(),
      ) {
        drawRect(Color(0xFF0A140C), size = size)
        if (size.width <= 0f || size.height <= 0f || state.worldWidth <= 0f || state.worldHeight <= 0f) return@Canvas
        val sx = size.width / state.worldWidth
        val sy = size.height / state.worldHeight

        for (obs in state.obstacles) {
          drawRect(
            color = Color(0xFF2D3C31),
            topLeft = Offset((obs.x - obs.width / 2f) * sx, (obs.y - obs.height / 2f) * sy),
            size = Size((obs.width * sx).coerceAtLeast(2f), (obs.height * sy).coerceAtLeast(2f)),
          )
        }
        for (lab in state.labs) {
          drawCircle(lab.type.accentColor, 4.5f, Offset(lab.x * sx, lab.y * sy))
        }
        for (pickup in state.pickups) {
          val pColor = if (pickup.kind == PickupKind.ELEMENT_CAPSULE) PlasmaCyan else HazardAmber
          drawCircle(pColor, 2.2f, Offset(pickup.x * sx, pickup.y * sy))
        }
        for (enemy in state.enemies) {
          val dotColor = enemy.bossKind?.accentColor ?: DangerCrimson
          val dotRadius = if (enemy.kind == EnemyKind.BOSS) 4.5f else 2.4f
          drawCircle(dotColor, dotRadius, Offset(enemy.x * sx, enemy.y * sy))
        }
        drawCircle(state.player.hero.accentColor.copy(alpha = 0.45f), 6.5f, Offset(state.player.x * sx, state.player.y * sy))
        drawCircle(Color.White, 3.8f, Offset(state.player.x * sx, state.player.y * sy))
      }
      Spacer(Modifier.height(2.dp))
      Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Default.Map, contentDescription = "Abrir mapa completo", tint = TextSecondary, modifier = Modifier.size(11.dp))
        Spacer(Modifier.width(3.dp))
        Text("MAPA [M]", style = MaterialTheme.typography.labelSmall, fontSize = 10.sp, color = TextSecondary)
      }
    }
  }
}

@Composable
private fun VirtualAnalogJoystick(
  buttonScale: Float,
  onVectorChange: (Float, Float) -> Unit,
) {
  val clampedScale = buttonScale.coerceIn(0.7f, 1.5f)
  val baseSize = 128.dp * clampedScale
  val knobSize = 52.dp * clampedScale
  val maxRadiusPx = with(LocalDensity.current) { ((baseSize - knobSize) / 2f).toPx() }
  var knobOffset by remember { mutableStateOf(Offset.Zero) }
  var active by remember { mutableStateOf(false) }

  Box(
    modifier = Modifier
      .size(baseSize)
      .testTag("touch_joystick")
      .pointerInput(maxRadiusPx) {
        awaitEachGesture {
          val down = awaitFirstDown(requireUnconsumed = false)
          active = true
          val center = Offset(size.width / 2f, size.height / 2f)

          fun updateFromPos(pos: Offset) {
            val delta = pos - center
            val dist = hypot(delta.x, delta.y)
            val clamped = if (dist > maxRadiusPx && dist > 0.001f) {
              Offset(delta.x / dist * maxRadiusPx, delta.y / dist * maxRadiusPx)
            } else {
              delta
            }
            knobOffset = clamped
            onVectorChange(
              (clamped.x / maxRadiusPx).coerceIn(-1f, 1f),
              (clamped.y / maxRadiusPx).coerceIn(-1f, 1f),
            )
          }

          updateFromPos(down.position)
          while (true) {
            val event = awaitPointerEvent()
            val pointer = event.changes.firstOrNull { it.id == down.id } ?: break
            if (!pointer.pressed) break
            updateFromPos(pointer.position)
            pointer.consume()
          }
          active = false
          knobOffset = Offset.Zero
          onVectorChange(0f, 0f)
        }
      },
    contentAlignment = Alignment.Center,
  ) {
    Canvas(modifier = Modifier.fillMaxSize()) {
      val r = size.minDimension / 2f
      drawCircle(color = Color(0xAA131C16), radius = r)
      drawCircle(
        color = if (active) ChemEmerald else BunkerBorder,
        radius = r - 2f,
        style = Stroke(width = if (active) 3.5f else 2.5f),
      )
      drawCircle(
        color = Color(0x33FFFFFF),
        radius = r * 0.48f,
        style = Stroke(width = 1.5f),
      )
    }

    Text("▲", fontSize = 10.sp, color = TextSecondary.copy(alpha = 0.6f), modifier = Modifier.align(Alignment.TopCenter).padding(top = 6.dp))
    Text("▼", fontSize = 10.sp, color = TextSecondary.copy(alpha = 0.6f), modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 6.dp))
    Text("◀", fontSize = 10.sp, color = TextSecondary.copy(alpha = 0.6f), modifier = Modifier.align(Alignment.CenterStart).padding(start = 7.dp))
    Text("▶", fontSize = 10.sp, color = TextSecondary.copy(alpha = 0.6f), modifier = Modifier.align(Alignment.CenterEnd).padding(end = 7.dp))

    Box(
      modifier = Modifier
        .offset { IntOffset(knobOffset.x.roundToInt(), knobOffset.y.roundToInt()) }
        .size(knobSize)
        .clip(CircleShape)
        .background(
          Brush.radialGradient(
            colors = if (active) listOf(ChemEmerald, Color(0xFF00994D)) else listOf(Color(0xFF455A4E), Color(0xFF233028)),
          ),
        )
        .border(2.dp, if (active) Color.White else ChemEmerald.copy(alpha = 0.7f), CircleShape),
    )
  }
}

@Composable
private fun FireArcadeButton(
  weapon: WeaponType,
  buttonScale: Float,
  onFireChange: (Boolean) -> Unit,
) {
  val clampedScale = buttonScale.coerceIn(0.7f, 1.5f)
  var pressed by remember { mutableStateOf(false) }
  val btnColor = if (pressed) HazardAmber else BlasterOrange
  Box(
    modifier = Modifier
      .size(84.dp * clampedScale)
      .clip(CircleShape)
      .background(
        Brush.radialGradient(
          colors = listOf(btnColor, btnColor.copy(alpha = 0.72f)),
        ),
      )
      .border(3.dp, Color.White.copy(alpha = 0.85f), CircleShape)
      .testTag("fire_button")
      .pointerInput(Unit) {
        awaitEachGesture {
          awaitFirstDown(requireUnconsumed = false)
          pressed = true
          onFireChange(true)
          waitForUpOrCancellation()
          pressed = false
          onFireChange(false)
        }
      },
    contentAlignment = Alignment.Center,
  ) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
      Icon(
        imageVector = Icons.Default.Bolt,
        contentDescription = "Disparar arma",
        tint = GunmetalDark,
        modifier = Modifier.size(26.dp * clampedScale),
      )
      Text(
        text = if (weapon == WeaponType.PISTOL) "FUEGO" else "RAFAGA",
        style = MaterialTheme.typography.labelSmall,
        fontSize = (11f * clampedScale.coerceIn(0.85f, 1.25f)).sp,
        fontWeight = FontWeight.ExtraBold,
        color = GunmetalDark,
      )
    }
  }
}

@Composable
private fun UpgradeDraftOverlay(
  cards: List<UpgradeCard>,
  upgradeTier: Int,
  nextKillsRequired: Int,
  onSelectCard: (UpgradeCard) -> Unit,
) {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.90f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(horizontal = 20.dp, vertical = 14.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(22.dp),
      border = BorderStroke(2.dp, HazardAmber),
      modifier = Modifier
        .fillMaxWidth()
        .widthIn(max = 880.dp),
    ) {
      Column(
        modifier = Modifier.padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = HazardAmber)
          Spacer(Modifier.width(8.dp))
          Text(
            text = "MEJORA DE SOLDADO — NIVEL $upgradeTier",
            style = MaterialTheme.typography.headlineMedium,
            color = HazardAmber,
          )
        }
        Text(
          text = "Elige 1 carta para potenciar tus estadísticas. Próxima selección tras vencer +$nextKillsRequired zombies adicionales.",
          style = MaterialTheme.typography.bodyMedium,
          color = TextSecondary,
          textAlign = TextAlign.Center,
        )

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          cards.forEachIndexed { idx, card ->
            val rarityColor = card.rarity.color
            Surface(
              onClick = { onSelectCard(card) },
              color = BunkerElevated,
              shape = RoundedCornerShape(16.dp),
              border = BorderStroke(2.dp, rarityColor),
              modifier = Modifier
                .weight(1f)
                .testTag("upgrade_card_$idx"),
            ) {
              Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
              ) {
                Surface(
                  color = rarityColor.copy(alpha = 0.22f),
                  shape = RoundedCornerShape(8.dp),
                  border = BorderStroke(1.dp, rarityColor),
                ) {
                  Text(
                    text = card.rarity.label,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = rarityColor,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                  )
                }
                Text(
                  text = card.badgeText,
                  style = MaterialTheme.typography.titleLarge,
                  fontWeight = FontWeight.ExtraBold,
                  color = ChemEmerald,
                )
                Text(
                  text = card.title,
                  style = MaterialTheme.typography.titleMedium,
                  color = TextPrimary,
                  textAlign = TextAlign.Center,
                )
                Text(
                  text = card.description,
                  style = MaterialTheme.typography.bodyMedium,
                  color = TextSecondary,
                  textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(4.dp))
                Surface(
                  color = rarityColor,
                  shape = RoundedCornerShape(10.dp),
                  modifier = Modifier.fillMaxWidth(),
                ) {
                  Text(
                    text = "ELEGIR CARTA",
                    style = MaterialTheme.typography.labelLarge,
                    fontWeight = FontWeight.Bold,
                    color = GunmetalDark,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(vertical = 8.dp),
                  )
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun SettingsDialogOverlay(
  state: GameUiState,
  userEmail: String?,
  onSelectMode: (ControlMode) -> Unit,
  onMusicEnabledChange: (Boolean) -> Unit,
  onMusicVolumeChange: (Float) -> Unit,
  onSfxEnabledChange: (Boolean) -> Unit,
  onSfxVolumeChange: (Float) -> Unit,
  onButtonScaleChange: (Float) -> Unit,
  onSignOut: () -> Unit,
  onClose: () -> Unit,
) {
  BackHandler { onClose() }
  var selectedTab by remember { mutableIntStateOf(0) }
  val pulseTransition = rememberInfiniteTransition(label = "pause_badge_pulse")
  val pauseAlpha by pulseTransition.animateFloat(
    initialValue = 0.55f,
    targetValue = 1f,
    animationSpec = infiniteRepeatable(tween(750), RepeatMode.Reverse),
    label = "pause_alpha",
  )

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.90f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(16.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(18.dp),
      border = BorderStroke(2.dp, HazardAmber),
      modifier = Modifier
        .fillMaxWidth()
        .widthIn(max = 720.dp)
        .fillMaxHeight(0.92f),
    ) {
      Column(
        modifier = Modifier.padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            Text("AJUSTES Y HABILIDADES", style = MaterialTheme.typography.titleLarge, color = HazardAmber)
            if (state.phase == GamePhase.PLAYING) {
              Surface(
                color = ChemEmerald.copy(alpha = 0.16f),
                shape = RoundedCornerShape(8.dp),
                border = BorderStroke(1.dp, ChemEmerald.copy(alpha = pauseAlpha)),
                modifier = Modifier.alpha(pauseAlpha),
              ) {
                Row(
                  modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Icon(Icons.Default.Pause, contentDescription = null, tint = ChemEmerald, modifier = Modifier.size(14.dp))
                  Spacer(Modifier.width(4.dp))
                  Text("EN PAUSA", style = MaterialTheme.typography.labelSmall, color = ChemEmerald, fontWeight = FontWeight.Bold)
                }
              }
            }
          }
          IconButton(onClick = onClose, modifier = Modifier.testTag("close_settings_button")) {
            Icon(Icons.Default.Close, contentDescription = "Reanudar y cerrar ajustes", tint = TextPrimary)
          }
        }

        // Integrated Settings Tabs: Controls/Audio vs Skills (Habilidades)
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          FilterChip(
            selected = selectedTab == 0,
            onClick = { selectedTab = 0 },
            leadingIcon = { Icon(Icons.Default.Settings, contentDescription = null, modifier = Modifier.size(16.dp)) },
            label = { Text("CONTROLES Y AUDIO") },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = HazardAmber,
              selectedLabelColor = GunmetalDark,
              selectedLeadingIconColor = GunmetalDark,
            ),
            modifier = Modifier.testTag("settings_tab_controls"),
          )
          FilterChip(
            selected = selectedTab == 1,
            onClick = { selectedTab = 1 },
            leadingIcon = { Icon(Icons.Default.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp)) },
            label = { Text("HABILIDADES (${state.acquiredUpgrades.size})") },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = PlasmaCyan,
              selectedLabelColor = GunmetalDark,
              selectedLeadingIconColor = GunmetalDark,
            ),
            modifier = Modifier.testTag("settings_tab_skills"),
          )
        }

        AnimatedContent(
          targetState = selectedTab,
          label = "settings_tab_content",
          modifier = Modifier.weight(1f),
        ) { tab ->
          if (tab == 0) {
            Column(
              modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState()),
              verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
              Text("DISPOSITIVO Y CONTROLES", style = MaterialTheme.typography.labelLarge, color = PlasmaCyan)
              ControlModeSelectorRow(
                selected = state.controlMode,
                onSelect = onSelectMode,
              )

              // Android Button Size Slider & Presets
              Surface(
                color = BunkerElevated,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, BunkerBorder),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Column(
                  modifier = Modifier.padding(12.dp),
                  verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Text("TAMAÑO DE BOTONES ANDROID (JOYSTICK / FUEGO / [E])", style = MaterialTheme.typography.labelLarge, color = ChemEmerald)
                    Text("${(state.buttonScale * 100).roundToInt()}%", style = MaterialTheme.typography.labelLarge, color = HazardAmber)
                  }
                  Slider(
                    value = state.buttonScale,
                    onValueChange = onButtonScaleChange,
                    valueRange = 0.7f..1.5f,
                    colors = SliderDefaults.colors(thumbColor = ChemEmerald, activeTrackColor = ChemEmerald),
                    modifier = Modifier.testTag("button_scale_slider"),
                  )
                  Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("Pequeño" to 0.8f, "Normal" to 1.0f, "Grande" to 1.25f, "Extra" to 1.45f).forEach { (label, preset) ->
                      val active = kotlin.math.abs(state.buttonScale - preset) < 0.06f
                      FilterChip(
                        selected = active,
                        onClick = { onButtonScaleChange(preset) },
                        label = { Text(label) },
                        colors = FilterChipDefaults.filterChipColors(
                          selectedContainerColor = ChemEmerald,
                          selectedLabelColor = GunmetalDark,
                        ),
                      )
                    }
                  }
                }
              }

              // Audio Settings (Music + SFX)
              Surface(
                color = BunkerElevated,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, BunkerBorder),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Column(
                  modifier = Modifier.padding(12.dp),
                  verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                      Icon(Icons.Default.MusicNote, contentDescription = null, tint = HazardAmber)
                      Spacer(Modifier.width(8.dp))
                      Column {
                        Text("Banda Sonora (Combate y Jefes)", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                        Text("${(state.musicVolume * 100).roundToInt()}% volumen", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                      }
                    }
                    Switch(
                      checked = state.musicEnabled,
                      onCheckedChange = onMusicEnabledChange,
                      colors = SwitchDefaults.colors(checkedThumbColor = GunmetalDark, checkedTrackColor = ChemEmerald),
                    )
                  }
                  Slider(
                    value = state.musicVolume,
                    onValueChange = onMusicVolumeChange,
                    enabled = state.musicEnabled,
                    valueRange = 0f..1f,
                    colors = SliderDefaults.colors(thumbColor = HazardAmber, activeTrackColor = HazardAmber),
                  )

                  Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                  ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                      Icon(Icons.Default.VolumeUp, contentDescription = null, tint = PlasmaCyan)
                      Spacer(Modifier.width(8.dp))
                      Column {
                        Text("Efectos de Sonido (Disparos y Alertas)", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                        Text("${(state.sfxVolume * 100).roundToInt()}% volumen", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                      }
                    }
                    Switch(
                      checked = state.sfxEnabled,
                      onCheckedChange = onSfxEnabledChange,
                      colors = SwitchDefaults.colors(checkedThumbColor = GunmetalDark, checkedTrackColor = PlasmaCyan),
                    )
                  }
                  Slider(
                    value = state.sfxVolume,
                    onValueChange = onSfxVolumeChange,
                    enabled = state.sfxEnabled,
                    valueRange = 0f..1f,
                    colors = SliderDefaults.colors(thumbColor = PlasmaCyan, activeTrackColor = PlasmaCyan),
                  )
                }
              }

              // Google Cloud Account Row
              Surface(
                color = GunmetalDark,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, BunkerBorder),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Row(
                  modifier = Modifier.padding(12.dp),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Column(modifier = Modifier.weight(1f)) {
                    Text("CUENTA Y PROGRESO AUTOMÁTICO", style = MaterialTheme.typography.labelSmall, color = ChemEmerald)
                    Text(userEmail ?: "Sesión activa de Google", style = MaterialTheme.typography.bodyMedium, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                  }
                  OutlinedButton(
                    onClick = onSignOut,
                    border = BorderStroke(1.dp, DangerCrimson),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = DangerCrimson),
                  ) {
                    Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Cerrar sesión")
                  }
                }
              }
            }
          } else {
            SkillsOverviewPanel(state = state)
          }
        }
      }
    }
  }
}

@Composable
private fun SkillsOverviewPanel(state: GameUiState) {
  val p = state.player
  val speedProgress by animateFloatAsState(
    targetValue = ((p.speedMultiplier - 1f) / 0.65f).coerceIn(0f, 1f),
    animationSpec = tween(550),
    label = "speed_stat",
  )
  val dmgProgress by animateFloatAsState(
    targetValue = ((p.damageMultiplier - 1f) / 1.20f).coerceIn(0f, 1f),
    animationSpec = tween(550),
    label = "dmg_stat",
  )
  val fireProgress by animateFloatAsState(
    targetValue = ((p.fireRateMultiplier - 1f) / 0.75f).coerceIn(0f, 1f),
    animationSpec = tween(550),
    label = "fire_stat",
  )
  val luckProgress by animateFloatAsState(
    targetValue = (p.luckBonus / 0.30f).coerceIn(0f, 1f),
    animationSpec = tween(550),
    label = "luck_stat",
  )

  Column(
    modifier = Modifier
      .fillMaxSize()
      .verticalScroll(rememberScrollState()),
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    // Combat Attributes Card
    Surface(
      color = BunkerElevated,
      shape = RoundedCornerShape(14.dp),
      border = BorderStroke(1.5.dp, PlasmaCyan.copy(alpha = 0.7f)),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(
        modifier = Modifier.padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text("ATRIBUTOS ACTIVOS DEL SOLDADO", style = MaterialTheme.typography.labelLarge, color = PlasmaCyan)
          Text(
            text = "Nivel ${state.upgradeTier} • Próx. ${state.enemiesDefeated}/${state.nextUpgradeKillsTarget} ☠",
            style = MaterialTheme.typography.labelSmall,
            color = HazardAmber,
          )
        }
        SkillStatBarRow("Velocidad", "${(p.speedMultiplier * 100).roundToInt()}% (máx 165%)", speedProgress, ChemEmerald)
        SkillStatBarRow("Daño de Arma", "${(p.damageMultiplier * 100).roundToInt()}% (máx 220%)", dmgProgress, BlasterOrange)
        SkillStatBarRow("Cadencia de Disparo", "${(p.fireRateMultiplier * 100).roundToInt()}% (máx 175%)", fireProgress, HazardAmber)
        SkillStatBarRow("Suerte en Botín", "+${(p.luckBonus * 100).roundToInt()}% (máx +30%)", luckProgress, Color(0xFFD580FF))

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          Surface(
            color = GunmetalDark,
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1f),
          ) {
            Text(
              text = "Salud: ${p.hp}/${p.maxHp} • Escudo: +${p.shield}",
              style = MaterialTheme.typography.labelSmall,
              color = ChemEmerald,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
            )
          }
          Surface(
            color = GunmetalDark,
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1f),
          ) {
            Text(
              text = "Arma: ${p.weapon.label} • ${bossTierDescription(state.bossesDefeatedCount).substringBefore(" •")}",
              style = MaterialTheme.typography.labelSmall,
              color = p.weapon.color,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
            )
          }
        }
      }
    }

    // Acquired Upgrade Cards History
    Text("CARTAS ADQUIRIDAS (${state.acquiredUpgrades.size})", style = MaterialTheme.typography.labelLarge, color = HazardAmber)
    if (state.acquiredUpgrades.isEmpty()) {
      Surface(
        color = BunkerElevated,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BunkerBorder),
        modifier = Modifier.fillMaxWidth(),
      ) {
        Text(
          text = "Todavía no has elegido cartas de mejora. Vence ${state.nextUpgradeKillsTarget} zombies para desbloquear la primera selección.",
          style = MaterialTheme.typography.bodyMedium,
          color = TextMuted,
          modifier = Modifier.padding(14.dp),
        )
      }
    } else {
      state.acquiredUpgrades.reversed().forEach { card ->
        Surface(
          color = BunkerElevated,
          shape = RoundedCornerShape(12.dp),
          border = BorderStroke(1.2.dp, card.rarity.color.copy(alpha = 0.8f)),
          modifier = Modifier.fillMaxWidth(),
        ) {
          Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
              ) {
                Surface(
                  color = card.rarity.color.copy(alpha = 0.2f),
                  shape = RoundedCornerShape(6.dp),
                ) {
                  Text(
                    text = card.rarity.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = card.rarity.color,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                  )
                }
                Text(card.title, style = MaterialTheme.typography.titleSmall, color = TextPrimary)
              }
              Spacer(Modifier.height(3.dp))
              Text(card.description, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
            }
            Spacer(Modifier.width(10.dp))
            Text(
              text = card.badgeText,
              style = MaterialTheme.typography.titleMedium,
              fontWeight = FontWeight.ExtraBold,
              color = ChemEmerald,
            )
          }
        }
      }
    }
  }
}

@Composable
private fun SkillStatBarRow(
  label: String,
  valueText: String,
  progress: Float,
  barColor: Color,
) {
  Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
      Text(valueText, style = MaterialTheme.typography.labelSmall, color = barColor, fontWeight = FontWeight.Bold)
    }
    LinearProgressIndicator(
      progress = { progress },
      modifier = Modifier
        .fillMaxWidth()
        .height(6.dp)
        .clip(RoundedCornerShape(3.dp)),
      color = barColor,
      trackColor = GunmetalDark,
    )
  }
}

@Composable
private fun ControlModeSelectorRow(
  selected: ControlMode,
  onSelect: (ControlMode) -> Unit,
) {
  Row(
    modifier = Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    ControlMode.entries.forEach { mode ->
      val isSelected = mode == selected
      val accent = if (mode == ControlMode.CELULAR) ChemEmerald else PlasmaCyan
      Surface(
        onClick = { onSelect(mode) },
        color = if (isSelected) accent.copy(alpha = 0.18f) else BunkerElevated,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(if (isSelected) 2.dp else 1.dp, if (isSelected) accent else BunkerBorder),
        modifier = Modifier
          .weight(1f)
          .testTag("mode_${mode.name.lowercase()}"),
      ) {
        Row(
          modifier = Modifier.padding(10.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Icon(
            imageVector = if (mode == ControlMode.CELULAR) Icons.Default.Smartphone else Icons.Default.Computer,
            contentDescription = null,
            tint = if (isSelected) accent else TextSecondary,
            modifier = Modifier.size(22.dp),
          )
          Spacer(Modifier.width(8.dp))
          Column {
            Text(mode.label, style = MaterialTheme.typography.labelLarge, color = if (isSelected) accent else TextPrimary)
            Text(mode.description, style = MaterialTheme.typography.labelSmall, fontSize = 10.sp, color = TextSecondary)
          }
        }
      }
    }
  }
}

@Composable
private fun FullTacticalMapOverlay(
  state: GameUiState,
  onClose: () -> Unit,
) {
  BackHandler { onClose() }
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.92f))
      .clickable(
        interactionSource = remember { MutableInteractionSource() },
        indication = null,
        onClick = onClose,
      )
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(14.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(20.dp),
      border = BorderStroke(2.dp, HazardAmber),
      modifier = Modifier
        .fillMaxWidth()
        .fillMaxHeight(0.92f)
        .widthIn(max = 840.dp)
        .clickable(
          interactionSource = remember { MutableInteractionSource() },
          indication = null,
          onClick = {},
        ),
    ) {
      Column(modifier = Modifier.padding(16.dp)) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text("MAPA TÁCTICO DE LA SELVA", style = MaterialTheme.typography.headlineMedium, color = HazardAmber)
          IconButton(onClick = onClose, modifier = Modifier.testTag("close_map_button")) {
            Icon(Icons.Default.Close, contentDescription = "Cerrar mapa", tint = TextPrimary)
          }
        }
        Spacer(Modifier.height(10.dp))
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .weight(1f),
          horizontalArrangement = Arrangement.spacedBy(14.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Canvas(
            modifier = Modifier
              .weight(1.35f)
              .fillMaxHeight()
              .clip(RoundedCornerShape(12.dp))
              .clipToBounds()
              .border(1.dp, BunkerBorder, RoundedCornerShape(12.dp)),
          ) {
            drawRect(Color(0xFF08110A), size = size)
            if (size.width <= 0f || size.height <= 0f || state.worldWidth <= 0f || state.worldHeight <= 0f) return@Canvas
            val pad = 8f
            val availW = (size.width - pad * 2f).coerceAtLeast(10f)
            val availH = (size.height - pad * 2f).coerceAtLeast(10f)
            val scale = minOf(availW / state.worldWidth, availH / state.worldHeight)
            val mapW = state.worldWidth * scale
            val mapH = state.worldHeight * scale
            val ox = (size.width - mapW) / 2f
            val oy = (size.height - mapH) / 2f

            drawRect(
              color = Color(0xFF0E1B12),
              topLeft = Offset(ox, oy),
              size = Size(mapW, mapH),
            )
            drawRect(
              color = HazardAmber.copy(alpha = 0.45f),
              topLeft = Offset(ox, oy),
              size = Size(mapW, mapH),
              style = Stroke(width = 2f),
            )

            // Trails & Base
            val baseX = ox + 1800f * scale
            val baseY = oy + 1200f * scale
            for (lab in state.labs) {
              drawLine(
                color = lab.type.accentColor.copy(alpha = 0.28f),
                start = Offset(baseX, baseY),
                end = Offset(ox + lab.x * scale, oy + lab.y * scale),
                strokeWidth = 3f,
              )
            }
            drawCircle(HazardAmber.copy(alpha = 0.35f), 8f, Offset(baseX, baseY), style = Stroke(width = 1.5f))

            // Obstacles
            for (obs in state.obstacles) {
              drawRect(
                color = Color(0xFF3E4D42),
                topLeft = Offset(ox + (obs.x - obs.width / 2f) * scale, oy + (obs.y - obs.height / 2f) * scale),
                size = Size((obs.width * scale).coerceAtLeast(3f), (obs.height * scale).coerceAtLeast(3f)),
              )
            }

            // Pickups & Capsules
            for (pickup in state.pickups) {
              val pColor = when (pickup.kind) {
                PickupKind.ELEMENT_CAPSULE -> PlasmaCyan
                PickupKind.MEDKIT -> ChemEmerald
                else -> HazardAmber
              }
              drawCircle(pColor, 4f, Offset(ox + pickup.x * scale, oy + pickup.y * scale))
            }

            // Labs
            for (lab in state.labs) {
              val lx = ox + lab.x * scale
              val ly = oy + lab.y * scale
              drawCircle(lab.type.accentColor.copy(alpha = 0.25f), 14f, Offset(lx, ly))
              drawCircle(lab.type.accentColor, 9f, Offset(lx, ly))
            }

            // Enemies & Bosses
            for (enemy in state.enemies) {
              val dotColor = enemy.bossKind?.accentColor ?: DangerCrimson
              val r = if (enemy.kind == EnemyKind.BOSS) 8f else 4f
              drawCircle(dotColor, r, Offset(ox + enemy.x * scale, oy + enemy.y * scale))
            }

            // Player
            val px = ox + state.player.x * scale
            val py = oy + state.player.y * scale
            drawCircle(state.player.hero.accentColor.copy(alpha = 0.45f), 12f, Offset(px, py))
            drawCircle(Color.White, 6.5f, Offset(px, py))
          }

          Column(
            modifier = Modifier
              .weight(1f)
              .fillMaxHeight(),
            verticalArrangement = Arrangement.SpaceBetween,
          ) {
            Column(
              modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState()),
              verticalArrangement = Arrangement.spacedBy(7.dp),
            ) {
              Text("LABORATORIOS Y DISTANCIA", style = MaterialTheme.typography.labelLarge, color = PlasmaCyan)
              state.labs.forEach { lab ->
                val distM = (hypot(lab.x - state.player.x, lab.y - state.player.y) / 10f).toInt()
                Row(verticalAlignment = Alignment.CenterVertically) {
                  Box(
                    modifier = Modifier
                      .size(10.dp)
                      .clip(CircleShape)
                      .background(lab.type.accentColor),
                  )
                  Spacer(Modifier.width(8.dp))
                  Text(
                    text = "${lab.type.code}: ${lab.type.title} (${distM}m)" + if (lab.visited) " ✓" else "",
                    style = MaterialTheme.typography.labelMedium,
                    color = if (lab.visited) ChemEmerald else TextPrimary,
                  )
                }
              }
              Spacer(Modifier.height(4.dp))
              Text(
                text = "● Blanco: Tú • ● Rojo: Zombies • ● Grande: Jefe • ● Cian: Elemento",
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
              )
            }
            Spacer(Modifier.height(8.dp))
            Button(
              onClick = onClose,
              colors = ButtonDefaults.buttonColors(containerColor = HazardAmber, contentColor = GunmetalDark),
              shape = RoundedCornerShape(12.dp),
              modifier = Modifier
                .fillMaxWidth()
                .height(44.dp),
            ) {
              Text("CERRAR MAPA [M]", style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    }
  }
}

@Composable
private fun MissionBriefingOverlay(
  state: GameUiState,
  onSelectControlMode: (ControlMode) -> Unit,
  onStartMission: () -> Unit,
  onStartFreshWaveOne: () -> Unit,
  onOpenRegistry: () -> Unit,
  onOpenHeroSelect: () -> Unit,
  onOpenSettings: () -> Unit,
) {
  val pulseTransition = rememberInfiniteTransition(label = "briefing_pulse")
  val pulseAlpha by pulseTransition.animateFloat(
    initialValue = 0.55f,
    targetValue = 1f,
    animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse),
    label = "briefing_dot_alpha",
  )

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.94f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(horizontal = 20.dp, vertical = 14.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(22.dp),
      border = BorderStroke(2.dp, HazardAmber),
      modifier = Modifier
        .fillMaxWidth()
        .widthIn(max = 880.dp),
    ) {
      Row(
        modifier = Modifier.padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Column(
          modifier = Modifier.weight(1f),
          horizontalAlignment = Alignment.CenterHorizontally,
        ) {
          Image(
            painter = painterResource(id = R.drawable.img_mission_banner_1796164648782),
            contentDescription = "MetalChem Jungle Outpost Banner",
            modifier = Modifier
              .fillMaxWidth()
              .height(148.dp)
              .clip(RoundedCornerShape(14.dp))
              .border(1.5.dp, BunkerBorder, RoundedCornerShape(14.dp)),
            contentScale = ContentScale.Crop,
          )
          Spacer(Modifier.height(8.dp))
          Text("METALCHEM", style = MaterialTheme.typography.displaySmall, color = HazardAmber)
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
          ) {
            Box(
              modifier = Modifier
                .size(8.dp)
                .alpha(pulseAlpha)
                .clip(CircleShape)
                .background(ChemEmerald),
            )
            Spacer(Modifier.width(6.dp))
            Text(
              text = bossTierDescription(state.bossesDefeatedCount),
              style = MaterialTheme.typography.labelSmall,
              color = ChemEmerald,
              textAlign = TextAlign.Center,
            )
          }
        }

        Column(
          modifier = Modifier.weight(1.25f),
          verticalArrangement = Arrangement.spacedBy(9.dp),
        ) {
          if (state.hasCloudSavedProgress) {
            Surface(
              color = ChemEmerald.copy(alpha = 0.14f),
              shape = RoundedCornerShape(12.dp),
              border = BorderStroke(1.2.dp, ChemEmerald.copy(alpha = pulseAlpha)),
              modifier = Modifier.fillMaxWidth(),
            ) {
              Row(
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Icon(Icons.Default.CloudDone, contentDescription = null, tint = ChemEmerald, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                  text = "Progreso guardado: Oleada ${state.waveNumber} • ${state.collectedElements.size}/118 elem • ${state.enemiesDefeated} zombies",
                  style = MaterialTheme.typography.labelMedium,
                  color = TextPrimary,
                )
              }
            }
          } else {
            Text(
              text = "Resiste hordas en la selva, recolecta elementos según tu nivel y derrota a Dalton (Ol. 10), Schrödinger (Ol. 20) y Bohr (Ol. 30).",
              style = MaterialTheme.typography.bodyMedium,
              color = TextSecondary,
            )
          }
          Text("MODO DE DISPOSITIVO / CONTROLES", style = MaterialTheme.typography.labelSmall, color = HazardAmber)
          ControlModeSelectorRow(
            selected = state.controlMode,
            onSelect = onSelectControlMode,
          )
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            Button(
              onClick = onStartMission,
              colors = ButtonDefaults.buttonColors(containerColor = ChemEmerald, contentColor = GunmetalDark),
              shape = RoundedCornerShape(14.dp),
              modifier = Modifier
                .weight(1.4f)
                .height(48.dp)
                .testTag("start_mission_button"),
            ) {
              Icon(Icons.Default.PlayArrow, contentDescription = null)
              Spacer(Modifier.width(4.dp))
              Text(
                text = if (state.hasCloudSavedProgress) "CONTINUAR (OL.${state.waveNumber})" else "¡INICIAR!",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
              )
            }
            if (state.hasCloudSavedProgress) {
              OutlinedButton(
                onClick = onStartFreshWaveOne,
                border = BorderStroke(1.5.dp, BlasterOrange),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = BlasterOrange),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                  .height(48.dp)
                  .testTag("new_mission_button"),
              ) {
                Text("NUEVA", style = MaterialTheme.typography.labelLarge)
              }
            }
            OutlinedButton(
              onClick = onOpenHeroSelect,
              border = BorderStroke(1.5.dp, state.player.hero.accentColor),
              colors = ButtonDefaults.outlinedButtonColors(contentColor = state.player.hero.accentColor),
              shape = RoundedCornerShape(14.dp),
              modifier = Modifier
                .height(48.dp)
                .testTag("briefing_heroes_button"),
            ) {
              Icon(Icons.Default.Groups, contentDescription = "Personajes jugables")
            }
            OutlinedButton(
              onClick = onOpenRegistry,
              border = BorderStroke(1.5.dp, PlasmaCyan),
              colors = ButtonDefaults.outlinedButtonColors(contentColor = PlasmaCyan),
              shape = RoundedCornerShape(14.dp),
              modifier = Modifier
                .weight(1f)
                .height(48.dp)
                .testTag("briefing_registry_button"),
            ) {
              Icon(Icons.Default.EmojiEvents, contentDescription = null, modifier = Modifier.size(18.dp))
              Spacer(Modifier.width(4.dp))
              Text("RANKING", style = MaterialTheme.typography.labelLarge, maxLines = 1)
            }
            OutlinedButton(
              onClick = onOpenSettings,
              border = BorderStroke(1.5.dp, HazardAmber),
              colors = ButtonDefaults.outlinedButtonColors(contentColor = HazardAmber),
              shape = RoundedCornerShape(14.dp),
              modifier = Modifier
                .height(48.dp)
                .testTag("briefing_settings_button"),
            ) {
              Icon(Icons.Default.Settings, contentDescription = "Abrir ajustes y habilidades")
            }
          }
        }
      }
    }
  }
}

@Composable
private fun GameOverOverlay(
  state: GameUiState,
  onRestartMission: () -> Unit,
  onOpenRegistry: () -> Unit,
) {
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.92f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(24.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(20.dp),
      border = BorderStroke(2.dp, DangerCrimson),
      modifier = Modifier
        .fillMaxWidth()
        .widthIn(max = 520.dp),
    ) {
      Column(
        modifier = Modifier.padding(22.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        Text("MISIÓN FALLIDA", style = MaterialTheme.typography.displaySmall, color = DangerCrimson)
        Spacer(Modifier.height(8.dp))
        Text(
          text = "Oleada ${state.waveNumber} • Zombies vencidos: ${state.enemiesDefeated}\nPuntuación: ${state.score} • Elementos: ${state.collectedElements.size}/118",
          style = MaterialTheme.typography.bodyMedium,
          color = TextSecondary,
          textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(16.dp))
        Button(
          onClick = onRestartMission,
          colors = ButtonDefaults.buttonColors(containerColor = HazardAmber, contentColor = GunmetalDark),
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .testTag("retry_mission_button"),
        ) {
          Icon(Icons.Default.Refresh, contentDescription = null)
          Spacer(Modifier.width(8.dp))
          Text("REINTENTAR (OLEADA ${state.checkpointWave})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(10.dp))
        OutlinedButton(
          onClick = onOpenRegistry,
          border = BorderStroke(1.5.dp, ChemEmerald),
          colors = ButtonDefaults.outlinedButtonColors(contentColor = ChemEmerald),
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .testTag("gameover_registry_button"),
        ) {
          Icon(Icons.Default.EmojiEvents, contentDescription = null)
          Spacer(Modifier.width(8.dp))
          Text("VER RANKING EN VIVO", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        }
      }
    }
  }
}

@Composable
private fun GlobalRankingOverlay(
  currentUserId: String,
  currentZombiesDefeated: Int,
  currentWave: Int,
  currentScore: Int,
  collectedCount: Int,
  recordsState: RecordsUiState,
  onRenamePlayer: (String, (Result<Unit>) -> Unit) -> Unit,
  onClose: () -> Unit,
) {
  BackHandler { onClose() }
  val existingEntryName = (recordsState as? RecordsUiState.Success)
    ?.records
    ?.firstOrNull { it.userId == currentUserId }
    ?.playerName
    .orEmpty()

  var playerName by remember(existingEntryName) { mutableStateOf(existingEntryName) }
  var isSaving by remember { mutableStateOf(false) }
  var statusNotice by remember { mutableStateOf<Pair<Boolean, String>?>(null) }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.94f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(horizontal = 18.dp, vertical = 12.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(20.dp),
      border = BorderStroke(2.dp, ChemEmerald),
      modifier = Modifier
        .fillMaxWidth()
        .fillMaxHeight(0.92f)
        .widthIn(max = 880.dp),
    ) {
      Column(modifier = Modifier.padding(16.dp)) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = HazardAmber)
            Spacer(Modifier.width(8.dp))
            Text("RANKING GLOBAL EN VIVO", style = MaterialTheme.typography.headlineMedium, color = ChemEmerald)
          }
          IconButton(onClick = onClose, modifier = Modifier.testTag("close_registry_button")) {
            Icon(Icons.Default.Close, contentDescription = "Cerrar ranking", tint = TextPrimary)
          }
        }

        Spacer(Modifier.height(10.dp))

        Row(
          modifier = Modifier
            .fillMaxWidth()
            .weight(1f),
          horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
          // Left Column: Change Player Name ONLY (1 entry per player, automatic real-time zombie sync)
          Surface(
            color = BunkerElevated,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, BunkerBorder),
            modifier = Modifier
              .weight(1f)
              .fillMaxHeight(),
          ) {
            Column(
              modifier = Modifier
                .padding(14.dp)
                .verticalScroll(rememberScrollState()),
              verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
              Text("MI PERFIL EN EL RANKING", style = MaterialTheme.typography.labelLarge, color = HazardAmber)
              Text(
                text = "Cada jugador tiene 1 registro automático. Tu puntaje de zombies se actualiza en tiempo real al derrotarlos; aquí solo puedes cambiar tu nombre.",
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
              )
              OutlinedTextField(
                value = playerName,
                onValueChange = { if (it.length <= 40) playerName = it },
                label = { Text("Tu nombre en el ranking") },
                placeholder = { Text("Ej: Marco Rossi") },
                singleLine = true,
                colors = OutlinedTextFieldDefaults.colors(
                  focusedBorderColor = ChemEmerald,
                  unfocusedBorderColor = BunkerBorder,
                  focusedContainerColor = GunmetalDark,
                  unfocusedContainerColor = GunmetalDark,
                  focusedTextColor = TextPrimary,
                  unfocusedTextColor = TextPrimary,
                ),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier
                  .fillMaxWidth()
                  .testTag("registry_player_name_input"),
              )

              Surface(
                color = GunmetalDark,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, PlasmaCyan.copy(alpha = 0.6f)),
                modifier = Modifier.fillMaxWidth(),
              ) {
                Column(
                  modifier = Modifier.padding(12.dp),
                  verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                  Text(
                    text = "ZOMBIES VENCIDOS (SINCRONIZACIÓN EN VIVO)",
                    style = MaterialTheme.typography.labelSmall,
                    color = PlasmaCyan,
                  )
                  Text(
                    text = "$currentZombiesDefeated zombies",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = ChemEmerald,
                  )
                  Text(
                    text = "Oleada $currentWave • $currentScore pts • $collectedCount/118 elem",
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary,
                  )
                }
              }

              Button(
                onClick = {
                  val cleanName = playerName.trim()
                  if (cleanName.isEmpty()) {
                    statusNotice = false to "Escribe un nombre válido (mínimo 1 carácter)"
                    return@Button
                  }
                  isSaving = true
                  statusNotice = null
                  onRenamePlayer(cleanName) { result ->
                    isSaving = false
                    statusNotice = if (result.isSuccess) {
                      true to "Nombre actualizado: $cleanName"
                    } else {
                      false to (result.exceptionOrNull()?.message ?: "Error al actualizar nombre")
                    }
                  }
                },
                enabled = !isSaving,
                colors = ButtonDefaults.buttonColors(containerColor = ChemEmerald, contentColor = GunmetalDark),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier
                  .fillMaxWidth()
                  .height(48.dp)
                  .testTag("save_zombie_record_button"),
              ) {
                if (isSaving) {
                  CircularProgressIndicator(modifier = Modifier.size(18.dp), color = GunmetalDark, strokeWidth = 2.dp)
                } else {
                  Icon(Icons.Default.Save, contentDescription = null)
                }
                Spacer(Modifier.width(8.dp))
                Text(
                  text = "ACTUALIZAR NOMBRE",
                  style = MaterialTheme.typography.titleMedium,
                  fontWeight = FontWeight.Bold,
                )
              }

              statusNotice?.let { (ok, msg) ->
                Text(
                  text = msg,
                  style = MaterialTheme.typography.labelSmall,
                  color = if (ok) ChemEmerald else DangerCrimson,
                )
              }
            }
          }

          // Right Column: Shared Real-Time Global Leaderboard (Read-Only, No Delete)
          Surface(
            color = BunkerElevated,
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, BunkerBorder),
            modifier = Modifier
              .weight(1.25f)
              .fillMaxHeight(),
          ) {
            Column(modifier = Modifier.padding(14.dp)) {
              when (recordsState) {
                is RecordsUiState.Loading -> {
                  Text("TOP GLOBAL EN TIEMPO REAL", style = MaterialTheme.typography.labelLarge, color = PlasmaCyan)
                  Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = ChemEmerald)
                  }
                }
                is RecordsUiState.Error -> {
                  Text("TOP GLOBAL EN TIEMPO REAL", style = MaterialTheme.typography.labelLarge, color = DangerCrimson)
                  Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(
                      text = recordsState.message,
                      style = MaterialTheme.typography.bodyMedium,
                      color = DangerCrimson,
                      textAlign = TextAlign.Center,
                    )
                  }
                }
                is RecordsUiState.Success -> {
                  val records = recordsState.records
                  Text("TOP GLOBAL EN TIEMPO REAL (${records.size})", style = MaterialTheme.typography.labelLarge, color = PlasmaCyan)
                  Spacer(Modifier.height(8.dp))
                  if (records.isEmpty()) {
                    Box(
                      modifier = Modifier.fillMaxSize(),
                      contentAlignment = Alignment.Center,
                    ) {
                      Text(
                        text = "Aún no hay jugadores en el ranking.\nElimina zombies en partida para aparecer automáticamente.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextMuted,
                        textAlign = TextAlign.Center,
                      )
                    }
                  } else {
                    LazyColumn(
                      modifier = Modifier.fillMaxSize(),
                      verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                      itemsIndexed(records, key = { _, item -> item.id }) { idx, rec ->
                        val isMe = rec.userId == currentUserId
                        val borderColor = when {
                          isMe -> ChemEmerald
                          idx == 0 -> HazardAmber
                          else -> BunkerBorder
                        }
                        Surface(
                          color = if (isMe) ChemEmerald.copy(alpha = 0.11f) else GunmetalDark,
                          shape = RoundedCornerShape(10.dp),
                          border = BorderStroke(if (isMe || idx == 0) 1.5.dp else 1.dp, borderColor),
                          modifier = Modifier.fillMaxWidth(),
                        ) {
                          Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                          ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                              Text(
                                text = "#${idx + 1}",
                                style = MaterialTheme.typography.labelLarge,
                                color = if (idx == 0) HazardAmber else if (isMe) ChemEmerald else TextMuted,
                              )
                              Spacer(Modifier.width(10.dp))
                              Column {
                                Row(
                                  verticalAlignment = Alignment.CenterVertically,
                                  horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                  Text(
                                    text = rec.playerName,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = TextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                  )
                                  if (isMe) {
                                    Surface(
                                      color = ChemEmerald,
                                      shape = RoundedCornerShape(4.dp),
                                    ) {
                                      Text(
                                        text = "TÚ",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = GunmetalDark,
                                        fontWeight = FontWeight.ExtraBold,
                                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp),
                                      )
                                    }
                                  }
                                }
                                Text(
                                  text = "Oleada ${rec.waveReached} • ${rec.elementsUnlocked} elem • ${rec.score} pts",
                                  style = MaterialTheme.typography.labelSmall,
                                  color = TextSecondary,
                                )
                              }
                            }
                            Text(
                              text = "${rec.zombiesKilled} ☠",
                              style = MaterialTheme.typography.titleMedium,
                              color = if (idx == 0) HazardAmber else ChemEmerald,
                              fontWeight = FontWeight.ExtraBold,
                            )
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}

@Composable
private fun HeroSelectOverlay(
  state: GameUiState,
  onSelectHero: (PlayableHero) -> Unit,
  onClose: () -> Unit,
) {
  BackHandler { onClose() }
  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.94f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .padding(horizontal = 18.dp, vertical = 12.dp),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(20.dp),
      border = BorderStroke(2.dp, PlasmaCyan),
      modifier = Modifier
        .fillMaxWidth()
        .fillMaxHeight(0.92f)
        .widthIn(max = 880.dp),
    ) {
      Column(
        modifier = Modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Groups, contentDescription = null, tint = PlasmaCyan)
            Spacer(Modifier.width(8.dp))
            Text("PERSONAJES JUGABLES Y HABILIDADES DE JEFE", style = MaterialTheme.typography.headlineMedium, color = PlasmaCyan)
          }
          IconButton(onClick = onClose, modifier = Modifier.testTag("close_heroes_button")) {
            Icon(Icons.Default.Close, contentDescription = "Cerrar selección de personaje", tint = TextPrimary)
          }
        }

        state.newlyUnlockedBoss?.let { unlocked ->
          Surface(
            color = unlocked.accentColor.copy(alpha = 0.18f),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.5.dp, unlocked.accentColor),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Text(
              text = "¡JEFE DERROTADO! Ya puedes jugar como ${unlocked.displayName} con sus habilidades especiales.",
              style = MaterialTheme.typography.labelLarge,
              color = unlocked.accentColor,
              modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            )
          }
        }

        val heroes = PlayableHero.entries
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .weight(1f)
            .verticalScroll(rememberScrollState()),
          verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          for (rowStart in heroes.indices step 2) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
              for (col in 0..1) {
                val idx = rowStart + col
                if (idx < heroes.size) {
                  val hero = heroes[idx]
                  val isUnlocked = hero.unlockBoss == null || hero.unlockBoss in state.unlockedBossHeroes
                  val isActive = state.player.hero == hero
                  Surface(
                    onClick = { if (isUnlocked) onSelectHero(hero) },
                    enabled = isUnlocked,
                    color = if (isActive) hero.accentColor.copy(alpha = 0.16f) else BunkerElevated,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(if (isActive) 2.dp else 1.2.dp, if (isUnlocked) hero.accentColor else BunkerBorder),
                    modifier = Modifier
                      .weight(1f)
                      .testTag("hero_card_${hero.name.lowercase()}"),
                  ) {
                    Column(
                      modifier = Modifier.padding(12.dp),
                      verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                      Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                      ) {
                        Column {
                          Text(
                            text = hero.displayName,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = if (isUnlocked) hero.accentColor else TextMuted,
                          )
                          Text(
                            text = hero.subtitle,
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary,
                          )
                        }
                        if (!isUnlocked) {
                          Icon(Icons.Default.Lock, contentDescription = "Bloqueado", tint = TextMuted)
                        } else if (isActive) {
                          Icon(Icons.Default.CheckCircle, contentDescription = "En uso", tint = hero.accentColor)
                        }
                      }
                      Text(
                        text = hero.abilityDescription,
                        style = MaterialTheme.typography.bodyMedium,
                        color = if (isUnlocked) TextPrimary else TextMuted,
                      )
                      Surface(
                        color = when {
                          isActive -> hero.accentColor
                          isUnlocked -> hero.accentColor.copy(alpha = 0.22f)
                          else -> GunmetalDark
                        },
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth(),
                      ) {
                        Text(
                          text = when {
                            isActive -> "EN USO ACTUALMENTE"
                            isUnlocked -> "SELECCIONAR PERSONAJE"
                            else -> "DERROTA A ${hero.unlockBoss?.displayName ?: "JEFE"}"
                          },
                          style = MaterialTheme.typography.labelLarge,
                          color = if (isActive) GunmetalDark else if (isUnlocked) hero.accentColor else TextMuted,
                          textAlign = TextAlign.Center,
                          modifier = Modifier.padding(vertical = 7.dp),
                        )
                      }
                    }
                  }
                } else {
                  Spacer(Modifier.weight(1f))
                }
              }
            }
          }
        }
      }
    }
  }
}
