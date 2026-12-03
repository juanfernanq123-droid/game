package com.example

import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.credentials.CredentialManager
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.audio.GameAudioEngine
import com.example.audio.MusicTrackMode
import com.example.auth.AuthScreen
import com.example.auth.authStateFlow
import com.example.auth.signOut
import com.example.data.FirestoreZombieRepository
import com.example.data.GameSettingsStore
import com.example.game.GameBattleScreen
import com.example.game.GameViewModel
import com.example.labs.LabContainerModal
import com.example.ui.theme.MetalChemTheme
import com.google.firebase.Firebase
import com.google.firebase.auth.auth

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
    )
    hideSystemBarsImmersive()

    setContent {
      MetalChemTheme {
        val currentUser by remember { Firebase.auth.authStateFlow() }
          .collectAsStateWithLifecycle(initialValue = Firebase.auth.currentUser)

        val user = currentUser
        if (user == null) {
          AuthScreen(onAuthSuccess = {})
        } else {
          key(user.uid) {
            val context = LocalContext.current
            val scope = rememberCoroutineScope()
            val credentialManager = remember(context) { CredentialManager.create(context) }
            val repository = remember(context) { FirestoreZombieRepository(context.applicationContext) }
            val settingsStore = remember(context) { GameSettingsStore(context.applicationContext) }
            val audioEngine = remember { GameAudioEngine() }

            val gameViewModel: GameViewModel = viewModel(
              key = user.uid,
              factory = viewModelFactory {
                initializer {
                  GameViewModel(
                    repository = repository,
                    settingsStore = settingsStore,
                    audioEngine = audioEngine,
                    currentUserId = user.uid,
                    defaultDisplayName = user.displayName ?: user.email?.substringBefore("@") ?: "",
                  )
                }
              },
            )

            val lifecycleOwner = LocalLifecycleOwner.current
            DisposableEffect(lifecycleOwner, gameViewModel, audioEngine) {
              val observer = LifecycleEventObserver { _, event ->
                if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) {
                  gameViewModel.clearMovementAndFire()
                  audioEngine.trackMode = MusicTrackMode.SILENT
                }
              }
              lifecycleOwner.lifecycle.addObserver(observer)
              onDispose {
                lifecycleOwner.lifecycle.removeObserver(observer)
              }
            }

            val state by gameViewModel.uiState.collectAsStateWithLifecycle()
            val recordsState by gameViewModel.recordsState.collectAsStateWithLifecycle()

            Box(modifier = Modifier.fillMaxSize()) {
              GameBattleScreen(
                state = state,
                recordsState = recordsState,
                currentUserId = user.uid,
                userEmail = user.email ?: user.displayName,
                onStartMission = gameViewModel::startMission,
                onStartFreshWaveOne = gameViewModel::startFreshWaveOne,
                onRestartMission = gameViewModel::restartMission,
                onControlModeChange = gameViewModel::setControlMode,
                onMusicEnabledChange = gameViewModel::setMusicEnabled,
                onMusicVolumeChange = gameViewModel::setMusicVolume,
                onSfxEnabledChange = gameViewModel::setSfxEnabled,
                onSfxVolumeChange = gameViewModel::setSfxVolume,
                onButtonScaleChange = gameViewModel::setButtonScale,
                onSignOut = {
                  gameViewModel.clearMovementAndFire()
                  audioEngine.trackMode = MusicTrackMode.SILENT
                  signOut(credentialManager, scope)
                },
                onJoystickVectorChange = gameViewModel::setJoystickVector,
                onMoveKeyChange = gameViewModel::setMoveKey,
                onFireChange = gameViewModel::setFiring,
                onInteractLab = gameViewModel::interactWithNearbyLab,
                onToggleMap = gameViewModel::toggleFullMap,
                onToggleSettings = gameViewModel::toggleSettings,
                onToggleRegistry = gameViewModel::toggleRegistry,
                onToggleHeroSelect = gameViewModel::toggleHeroSelect,
                onSelectHero = gameViewModel::selectPlayableHero,
                onSelectUpgradeCard = gameViewModel::selectUpgradeCard,
                onRenameRanking = gameViewModel::renameRankingPlayer,
              )

              AnimatedVisibility(
                visible = state.activeLab != null,
                enter = fadeIn(),
                exit = fadeOut(),
              ) {
                state.activeLab?.let { activeLab ->
                  LabContainerModal(
                    labType = activeLab,
                    gameState = state,
                    onClose = gameViewModel::closeActiveLab,
                    onRewardWeapon = gameViewModel::rewardChallengeSuccess,
                  )
                }
              }
            }
          }
        }
      }
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      hideSystemBarsImmersive()
    }
  }

  private fun hideSystemBarsImmersive() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes = window.attributes.apply {
        layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
      }
    }
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}
