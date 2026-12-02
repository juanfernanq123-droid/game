package com.example.data

import android.content.Context
import com.example.game.ControlMode

data class AudioAndUiSettings(
  val controlMode: ControlMode = ControlMode.CELULAR,
  val musicEnabled: Boolean = true,
  val musicVolume: Float = 0.65f,
  val sfxEnabled: Boolean = true,
  val sfxVolume: Float = 0.75f,
  val buttonScale: Float = 1.0f,
)

class GameSettingsStore(context: Context) {
  private val prefs = context.applicationContext.getSharedPreferences("metalchem_prefs", Context.MODE_PRIVATE)

  fun load(): AudioAndUiSettings {
    val modeName = prefs.getString("control_mode", ControlMode.CELULAR.name)
    val mode = ControlMode.entries.firstOrNull { it.name == modeName } ?: ControlMode.CELULAR
    return AudioAndUiSettings(
      controlMode = mode,
      musicEnabled = prefs.getBoolean("music_enabled", true),
      musicVolume = prefs.getFloat("music_volume", 0.65f).coerceIn(0f, 1f),
      sfxEnabled = prefs.getBoolean("sfx_enabled", true),
      sfxVolume = prefs.getFloat("sfx_volume", 0.75f).coerceIn(0f, 1f),
      buttonScale = prefs.getFloat("button_scale", 1.0f).coerceIn(0.7f, 1.5f),
    )
  }

  fun save(settings: AudioAndUiSettings) {
    prefs.edit()
      .putString("control_mode", settings.controlMode.name)
      .putBoolean("music_enabled", settings.musicEnabled)
      .putFloat("music_volume", settings.musicVolume)
      .putBoolean("sfx_enabled", settings.sfxEnabled)
      .putFloat("sfx_volume", settings.sfxVolume)
      .putFloat("button_scale", settings.buttonScale)
      .apply()
  }
}
