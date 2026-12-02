package com.example.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.pow
import kotlin.math.sin
import kotlin.random.Random

enum class MusicTrackMode {
  SILENT,
  JUNGLE_COMBAT,
  BOSS_THREAT,
}

enum class SfxEvent {
  SHOOT_PISTOL,
  SHOOT_MG,
  SHOOT_PLASMA,
  ENEMY_HIT,
  CAPSULE_PICKUP,
  BOSS_ALERT,
  UPGRADE_PICKED,
}

private data class ActiveSfx(
  val event: SfxEvent,
  var samplePos: Int = 0,
  val totalSamples: Int,
)

class GameAudioEngine {
  private val sampleRate = 22050
  private val sfxQueue = ConcurrentLinkedQueue<ActiveSfx>()
  private val activeSfx = mutableListOf<ActiveSfx>()

  @Volatile var trackMode: MusicTrackMode = MusicTrackMode.SILENT
  @Volatile var musicEnabled: Boolean = true
  @Volatile var musicVolume: Float = 0.65f
  @Volatile var sfxEnabled: Boolean = true
  @Volatile var sfxVolume: Float = 0.75f

  @Volatile private var running = false
  private var audioThread: Thread? = null

  // Jungle combat E minor 16-step patterns (frequencies in Hz)
  private val jungleBass = floatArrayOf(
    82.41f, 82.41f, 98.00f, 82.41f, 110.00f, 98.00f, 82.41f, 73.42f,
    82.41f, 82.41f, 123.47f, 110.00f, 98.00f, 87.31f, 73.42f, 98.00f,
  )
  private val jungleLead = floatArrayOf(
    329.63f, 0f, 392.00f, 440.00f, 493.88f, 0f, 440.00f, 392.00f,
    329.63f, 392.00f, 523.25f, 493.88f, 440.00f, 392.00f, 349.23f, 392.00f,
  )

  // Threatening Boss Phrygian/Diminished C minor loop
  private val bossBass = floatArrayOf(
    65.41f, 65.41f, 69.30f, 65.41f, 92.50f, 87.31f, 69.30f, 65.41f,
    65.41f, 65.41f, 98.00f, 92.50f, 87.31f, 77.78f, 69.30f, 61.74f,
  )
  private val bossLead = floatArrayOf(
    261.63f, 277.18f, 369.99f, 277.18f, 392.00f, 369.99f, 311.13f, 277.18f,
    523.25f, 493.88f, 392.00f, 369.99f, 311.13f, 277.18f, 261.63f, 246.94f,
  )

  fun start() {
    if (running) return
    running = true
    audioThread = Thread(::runAudioLoop, "MetalChemAudio").apply {
      priority = Thread.NORM_PRIORITY + 1
      isDaemon = true
      start()
    }
  }

  fun playSfx(event: SfxEvent) {
    if (!sfxEnabled || sfxVolume <= 0.01f || !running) return
    val durSamples = when (event) {
      SfxEvent.SHOOT_PISTOL -> (sampleRate * 0.075f).toInt()
      SfxEvent.SHOOT_MG -> (sampleRate * 0.055f).toInt()
      SfxEvent.SHOOT_PLASMA -> (sampleRate * 0.14f).toInt()
      SfxEvent.ENEMY_HIT -> (sampleRate * 0.06f).toInt()
      SfxEvent.CAPSULE_PICKUP -> (sampleRate * 0.22f).toInt()
      SfxEvent.BOSS_ALERT -> (sampleRate * 0.55f).toInt()
      SfxEvent.UPGRADE_PICKED -> (sampleRate * 0.30f).toInt()
    }
    if (sfxQueue.size < 16) {
      sfxQueue.offer(ActiveSfx(event, 0, durSamples))
    }
  }

  fun release() {
    running = false
    audioThread?.interrupt()
    audioThread = null
    sfxQueue.clear()
  }

  private fun runAudioLoop() {
    val chunkSize = 1024
    val minBuf = runCatching {
      AudioTrack.getMinBufferSize(
        sampleRate,
        AudioFormat.CHANNEL_OUT_MONO,
        AudioFormat.ENCODING_PCM_16BIT,
      )
    }.getOrDefault(-1)

    if (minBuf <= 0) return

    val track = runCatching {
      AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build(),
        )
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(sampleRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build(),
        )
        .setBufferSizeInBytes(maxOf(minBuf, chunkSize * 4))
        .setTransferMode(AudioTrack.MODE_STREAM)
        .build()
    }.getOrNull() ?: return

    runCatching { track.play() }.onFailure {
      runCatching { track.release() }
      return
    }

    val buffer = ShortArray(chunkSize)
    var stepIndex = 0
    var stepSamplePos = 0
    var bassPhase = 0f
    var leadPhase = 0f
    var subPhase = 0f
    var barCount = 0

    try {
      while (running) {
        while (true) {
          val next = sfxQueue.poll() ?: break
          if (activeSfx.size < 8) activeSfx += next
        }

        val mode = trackMode
        val mVol = if (musicEnabled && mode != MusicTrackMode.SILENT) musicVolume * 0.28f else 0f
        val sVol = if (sfxEnabled) sfxVolume * 0.36f else 0f
        val isBoss = mode == MusicTrackMode.BOSS_THREAT
        val samplesPerStep = if (isBoss) (sampleRate * 0.115f).toInt() else (sampleRate * 0.145f).toInt()

        for (i in 0 until chunkSize) {
          var sample = 0f

          if (mVol > 0.001f) {
            val stepProgress = stepSamplePos.toFloat() / samplesPerStep.toFloat()
            val bassFreq = if (isBoss) bossBass[stepIndex] else jungleBass[stepIndex]
            val leadFreq = if (isBoss) bossLead[stepIndex] else jungleLead[stepIndex]

            // Driving bass wave (triangle/saw blend)
            bassPhase = (bassPhase + bassFreq / sampleRate) % 1f
            val bassWave = if (isBoss) {
              (bassPhase * 2f - 1f) * 0.7f + sin(2f * PI.toFloat() * bassPhase) * 0.5f
            } else {
              (1f - kotlin.math.abs(bassPhase * 4f - 2f)) * 0.8f
            }
            val bassEnv = exp(-stepProgress * if (isBoss) 3.4f else 4.2f)

            // Lead arpeggio/melody
            var leadWave = 0f
            if (leadFreq > 0f && (isBoss || barCount % 2 == 1 || stepIndex % 2 == 0)) {
              leadPhase = (leadPhase + leadFreq / sampleRate) % 1f
              val sq = if (leadPhase < (if (isBoss) 0.35f else 0.5f)) 1f else -1f
              val detune = if (isBoss) {
                subPhase = (subPhase + (leadFreq * 1.012f) / sampleRate) % 1f
                if (subPhase < 0.4f) 0.5f else -0.5f
              } else {
                0f
              }
              val leadEnv = exp(-stepProgress * if (isBoss) 4.0f else 5.2f)
              leadWave = (sq * 0.38f + detune * 0.25f) * leadEnv
            }

            // Percussion (kick on 0,4,8,12 + boss extra kicks, snare on 4,12, hihat)
            var drumWave = 0f
            val kickHit = if (isBoss) (stepIndex % 2 == 0) else (stepIndex % 4 == 0)
            if (kickHit && stepProgress < 0.45f) {
              val kFreq = 140f * exp(-stepProgress * 11f) + 38f
              drumWave += sin(2f * PI.toFloat() * kFreq * (stepSamplePos.toFloat() / sampleRate)) * exp(-stepProgress * 7f) * 0.75f
            }
            val snareHit = (stepIndex == 4 || stepIndex == 12) || (isBoss && (stepIndex == 6 || stepIndex == 14))
            if (snareHit && stepProgress < 0.35f) {
              drumWave += (Random.nextFloat() * 2f - 1f) * exp(-stepProgress * 12f) * 0.48f
            } else if (stepIndex % 2 == 1 && stepProgress < 0.18f) {
              drumWave += (Random.nextFloat() * 2f - 1f) * exp(-stepProgress * 22f) * 0.16f
            }

            sample += (bassWave * bassEnv * 0.72f + leadWave + drumWave) * mVol
          }

          stepSamplePos += 1
          if (stepSamplePos >= samplesPerStep) {
            stepSamplePos = 0
            stepIndex = (stepIndex + 1) % 16
            if (stepIndex == 0) barCount += 1
          }

          // Mix SFX
          if (activeSfx.isNotEmpty() && sVol > 0.001f) {
            val iter = activeSfx.iterator()
            while (iter.hasNext()) {
              val sfx = iter.next()
              val t = sfx.samplePos.toFloat() / sfx.totalSamples.toFloat()
              val wave = synthesizeSfxSample(sfx.event, sfx.samplePos, t)
              sample += wave * sVol
              sfx.samplePos += 1
              if (sfx.samplePos >= sfx.totalSamples) {
                iter.remove()
              }
            }
          }

          buffer[i] = (sample.coerceIn(-0.98f, 0.98f) * 32767f).toInt().toShort()
        }

        val written = runCatching { track.write(buffer, 0, chunkSize) }.getOrDefault(-1)
        if (written < 0) break
      }
    } catch (_: InterruptedException) {
      // Shutdown
    } finally {
      runCatching {
        track.stop()
        track.release()
      }
    }
  }

  private fun synthesizeSfxSample(event: SfxEvent, sampleIdx: Int, t: Float): Float {
    val sec = sampleIdx.toFloat() / sampleRate
    return when (event) {
      SfxEvent.SHOOT_PISTOL -> {
        val f = 780f * exp(-t * 6f) + 120f
        (sin(2f * PI.toFloat() * f * sec) * 0.5f + (Random.nextFloat() * 2f - 1f) * 0.35f) * exp(-t * 7f)
      }
      SfxEvent.SHOOT_MG -> {
        val f = 620f * exp(-t * 8f) + 160f
        ((if (sin(2f * PI.toFloat() * f * sec) > 0f) 0.5f else -0.5f) + (Random.nextFloat() * 2f - 1f) * 0.45f) * exp(-t * 8f)
      }
      SfxEvent.SHOOT_PLASMA -> {
        val f = 980f * (1f - t * 0.65f)
        sin(2f * PI.toFloat() * f * sec) * exp(-t * 4f) * 0.75f
      }
      SfxEvent.ENEMY_HIT -> {
        (Random.nextFloat() * 2f - 1f) * 0.55f * exp(-t * 10f)
      }
      SfxEvent.CAPSULE_PICKUP -> {
        val note = when {
          t < 0.33f -> 523.25f
          t < 0.66f -> 659.25f
          else -> 783.99f
        }
        sin(2f * PI.toFloat() * note * sec) * exp(-t * 2.5f) * 0.7f
      }
      SfxEvent.BOSS_ALERT -> {
        val siren = 220f + 160f * kotlin.math.abs(sin(t * 4f * PI.toFloat()))
        (if (sin(2f * PI.toFloat() * siren * sec) > 0f) 0.55f else -0.55f) * (1f - t.pow(2f))
      }
      SfxEvent.UPGRADE_PICKED -> {
        val note = when {
          t < 0.25f -> 440f
          t < 0.50f -> 554.37f
          t < 0.75f -> 659.25f
          else -> 880f
        }
        sin(2f * PI.toFloat() * note * sec) * (1f - t * 0.5f) * 0.7f
      }
    }
  }
}
