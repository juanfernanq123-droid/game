package com.example.game

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.sp
import com.example.ui.theme.JetBrainsMonoFont
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlinx.coroutines.delay

@Composable
fun GameWorldCanvas(
  state: GameUiState,
  modifier: Modifier = Modifier,
) {
  val textMeasurer = rememberTextMeasurer()
  var pulseClock by remember { mutableLongStateOf(0L) }

  LaunchedEffect(Unit) {
    while (true) {
      delay(40L)
      pulseClock += 40L
    }
  }

  val pulse = (sin(pulseClock * 0.006f) * 0.5f + 0.5f)

  Canvas(modifier = modifier.fillMaxSize()) {
    val viewW = size.width
    val viewH = size.height
    if (viewW < 100f || viewH < 80f) return@Canvas

    val camX = (state.player.x - viewW / 2f).coerceIn(0f, (state.worldWidth - viewW).coerceAtLeast(0f))
    val camY = (state.player.y - viewH / 2f).coerceIn(0f, (state.worldHeight - viewH).coerceAtLeast(0f))

    // Jungle Floor Base Gradient
    drawRect(
      brush = Brush.verticalGradient(
        colors = listOf(Color(0xFF132217), Color(0xFF1A2D1D), Color(0xFF142418)),
      ),
      size = size,
    )

    withTransform({
      translate(left = -camX, top = -camY)
    }) {
      drawJungleTerrainAndTrails(state, camX, camY, viewW, viewH)

      // Ground-level jungle decor (puddles, ferns, moss rocks) under actors
      for (dec in state.jungleDecor) {
        if (dec.kind == JungleDecorKind.PALM_TREE) continue
        if (dec.x < camX - 140f || dec.x > camX + viewW + 140f) continue
        if (dec.y < camY - 140f || dec.y > camY + viewH + 140f) continue
        drawJungleDecorItem(dec, pulse)
      }

      // Laboratories
      for (lab in state.labs) {
        val isNear = state.nearbyLab?.type == lab.type
        drawLaboratoryBuilding(lab, isNear, pulse, textMeasurer)
      }

      // Obstacles
      for (obs in state.obstacles) {
        if (obs.x + obs.width < camX - 100f || obs.x - obs.width > camX + viewW + 100f) continue
        if (obs.y + obs.height < camY - 100f || obs.y - obs.height > camY + viewH + 100f) continue
        drawObstacle(obs, pulse)
      }

      // Pickups
      for (pickup in state.pickups) {
        drawPickup(pickup, pulse, textMeasurer)
      }

      // Zombies & Bosses (drawn crisp and clearly visible!)
      for (enemy in state.enemies) {
        if (enemy.x < camX - 160f || enemy.x > camX + viewW + 160f) continue
        if (enemy.y < camY - 160f || enemy.y > camY + viewH + 160f) continue
        val isLocked = state.lockedTargetEnemyId == enemy.id
        drawZombieEnemy(enemy, isLocked, pulse, textMeasurer)
      }

      // Player Hero (Commando or Unlocked Boss)
      drawPlayerCommando(state.player, pulse)

      // Projectiles (including Schrödinger Quantum Cat, Atomic Sphere & Orbit Bolt)
      for (proj in state.projectiles) {
        when (proj.kind) {
          ProjectileKind.QUANTUM_CAT -> drawQuantumCatProjectile(proj, pulse)
          ProjectileKind.ATOMIC_SPHERE -> {
            drawCircle(
              color = proj.color.copy(alpha = 0.35f),
              radius = proj.radius * 2.2f,
              center = Offset(proj.x, proj.y),
            )
            drawCircle(
              color = Color(0xFF0A2430),
              radius = proj.radius,
              center = Offset(proj.x, proj.y),
            )
            drawCircle(
              color = proj.color,
              radius = proj.radius,
              center = Offset(proj.x, proj.y),
              style = Stroke(width = 2.8f),
            )
            drawCircle(
              color = Color.White,
              radius = proj.radius * 0.42f,
              center = Offset(proj.x, proj.y),
            )
          }
          ProjectileKind.ORBIT_BOLT -> {
            drawCircle(
              color = proj.color.copy(alpha = 0.38f),
              radius = proj.radius * 2.1f,
              center = Offset(proj.x, proj.y),
            )
            drawCircle(
              color = proj.color,
              radius = proj.radius,
              center = Offset(proj.x, proj.y),
            )
            drawCircle(
              color = Color(0xFFFFF59D),
              radius = proj.radius * 0.55f,
              center = Offset(proj.x, proj.y),
            )
          }
          else -> {
            drawCircle(
              color = proj.color.copy(alpha = 0.35f),
              radius = proj.radius * 2.1f,
              center = Offset(proj.x, proj.y),
            )
            drawCircle(
              color = proj.color,
              radius = proj.radius,
              center = Offset(proj.x, proj.y),
            )
            drawCircle(
              color = Color.White,
              radius = proj.radius * 0.45f,
              center = Offset(proj.x, proj.y),
            )
          }
        }
      }

      // Explosions
      for (exp in state.explosions) {
        val progress = (exp.ageMs.toFloat() / exp.durationMs.toFloat()).coerceIn(0f, 1f)
        val radius = exp.maxRadius * (0.25f + 0.85f * progress)
        val alpha = (1f - progress).coerceIn(0f, 1f)
        drawCircle(
          color = exp.color.copy(alpha = alpha * 0.45f),
          radius = radius,
          center = Offset(exp.x, exp.y),
        )
        drawCircle(
          color = Color(0xFFFFF59D).copy(alpha = alpha * 0.85f),
          radius = radius * 0.55f,
          center = Offset(exp.x, exp.y),
          style = Stroke(width = 4f),
        )
      }

      // Sparse Palm Trees (kept semi-transparent at canopy so zombies & player are never obscured)
      for (dec in state.jungleDecor) {
        if (dec.kind != JungleDecorKind.PALM_TREE) continue
        if (dec.x < camX - 180f || dec.x > camX + viewW + 180f) continue
        if (dec.y < camY - 180f || dec.y > camY + viewH + 180f) continue
        drawJungleDecorItem(dec, pulse)
      }

      // Jungle Perimeter Hazard Line
      drawRect(
        color = Color(0xFFFFB300).copy(alpha = 0.45f),
        topLeft = Offset(16f, 16f),
        size = Size(state.worldWidth - 32f, state.worldHeight - 32f),
        style = Stroke(width = 6f),
      )
    }

    // Directional Radar Waypoint Pointers around viewport edge
    drawLabWaypoints(state, camX, camY, viewW, viewH, textMeasurer)
  }
}

private fun DrawScope.drawJungleTerrainAndTrails(
  state: GameUiState,
  camX: Float,
  camY: Float,
  viewW: Float,
  viewH: Float,
) {
  val tile = 160f
  val startX = ((camX / tile).toInt() * tile).coerceAtLeast(0f)
  val endX = (camX + viewW + tile).coerceAtMost(state.worldWidth)
  val startY = ((camY / tile).toInt() * tile).coerceAtLeast(0f)
  val endY = (camY + viewH + tile).coerceAtMost(state.worldHeight)

  // Subtle grassy tile grid
  var x = startX
  while (x <= endX) {
    drawLine(
      color = Color(0xFF213825),
      start = Offset(x, startY),
      end = Offset(x, endY),
      strokeWidth = 1.5f,
    )
    x += tile
  }
  var y = startY
  while (y <= endY) {
    drawLine(
      color = Color(0xFF213825),
      start = Offset(startX, y),
      end = Offset(endX, y),
      strokeWidth = 1.5f,
    )
    y += tile
  }

  // Light scattered grass tufts on tiles
  var gx = startX + 42f
  while (gx < endX) {
    var gy = startY + 55f
    while (gy < endY) {
      drawLine(Color(0xFF2D4D31), Offset(gx, gy), Offset(gx - 5f, gy - 9f), 2.2f)
      drawLine(Color(0xFF2D4D31), Offset(gx + 3f, gy), Offset(gx + 7f, gy - 8f), 2.2f)
      gy += tile
    }
    gx += tile
  }

  // Jungle Earth/Stone Trails connecting Central Base to each Lab
  val center = Offset(1800f, 1200f)
  for (lab in state.labs) {
    drawLine(
      color = Color(0xFF312E22),
      start = center,
      end = Offset(lab.x, lab.y),
      strokeWidth = 74f,
    )
    drawLine(
      color = lab.type.accentColor.copy(alpha = 0.22f),
      start = center,
      end = Offset(lab.x, lab.y),
      strokeWidth = 4f,
    )
  }

  // Central Jungle Helipad Base
  drawCircle(
    color = Color(0xFF2A362C),
    radius = 118f,
    center = center,
  )
  drawCircle(
    color = Color(0xFFFFB300).copy(alpha = 0.5f),
    radius = 118f,
    center = center,
    style = Stroke(width = 4f),
  )
}

private fun DrawScope.drawJungleDecorItem(dec: JungleDecor, pulse: Float) {
  val x = dec.x
  val y = dec.y
  val s = dec.scale
  when (dec.kind) {
    JungleDecorKind.WATER_PUDDLE -> {
      drawOval(
        color = Color(0xFF194B4E).copy(alpha = 0.55f),
        topLeft = Offset(x - 42f * s, y - 22f * s),
        size = Size(84f * s, 44f * s),
      )
      drawOval(
        color = Color(0xFF4DD0E1).copy(alpha = 0.2f + 0.12f * pulse),
        topLeft = Offset(x - 26f * s, y - 10f * s),
        size = Size(44f * s, 16f * s),
      )
    }
    JungleDecorKind.FERN_PATCH -> {
      for (i in 0..4) {
        val ang = i * 1.25f
        drawOval(
          color = Color(0xFF2E6B38).copy(alpha = 0.65f),
          topLeft = Offset(x + cos(ang) * 14f * s - 10f * s, y + sin(ang) * 10f * s - 6f * s),
          size = Size(22f * s, 12f * s),
        )
      }
      drawCircle(Color(0xFF1E4A26), 7f * s, Offset(x, y))
    }
    JungleDecorKind.MOSS_ROCKS -> {
      drawCircle(Color(0xFF47504A), 20f * s, Offset(x - 10f * s, y))
      drawCircle(Color(0xFF39423C), 14f * s, Offset(x + 12f * s, y + 6f * s))
      drawCircle(Color(0xFF386E3F).copy(alpha = 0.7f), 11f * s, Offset(x - 10f * s, y - 6f * s))
    }
    JungleDecorKind.PALM_TREE -> {
      // Trunk shadow & base
      drawOval(Color.Black.copy(alpha = 0.28f), Offset(x - 24f * s, y + 8f * s), Size(48f * s, 18f * s))
      drawLine(Color(0xFF5D4037), Offset(x, y + 14f * s), Offset(x + 6f * s, y - 42f * s), 10f * s)
      // Semi-transparent palm fronds so actors stay visible underneath
      val crown = Offset(x + 6f * s, y - 42f * s)
      for (i in 0..5) {
        val ang = i * 1.047f
        val tipX = crown.x + cos(ang) * 44f * s
        val tipY = crown.y + sin(ang) * 32f * s
        drawLine(
          color = Color(0xFF2E7D32).copy(alpha = 0.62f),
          start = crown,
          end = Offset(tipX, tipY),
          strokeWidth = 11f * s,
        )
        drawLine(
          color = Color(0xFF66BB6A).copy(alpha = 0.45f),
          start = crown,
          end = Offset(tipX, tipY),
          strokeWidth = 4f * s,
        )
      }
    }
  }
}

private fun DrawScope.drawLaboratoryBuilding(
  lab: LaboratoryNode,
  isNear: Boolean,
  pulse: Float,
  textMeasurer: TextMeasurer,
) {
  val accent = lab.type.accentColor
  val topLeft = Offset(lab.x - lab.width / 2f, lab.y - lab.height / 2f)

  drawCircle(
    color = accent.copy(alpha = if (isNear) 0.25f + 0.18f * pulse else 0.10f),
    radius = 145f,
    center = Offset(lab.x, lab.y),
  )
  drawCircle(
    color = accent.copy(alpha = if (isNear) 0.9f else 0.35f),
    radius = 145f,
    center = Offset(lab.x, lab.y),
    style = Stroke(width = if (isNear) 4f else 2f),
  )

  drawRoundRect(
    color = Color(0xFF101915),
    topLeft = topLeft,
    size = Size(lab.width, lab.height),
    cornerRadius = CornerRadius(14f, 14f),
  )
  drawRoundRect(
    color = accent,
    topLeft = topLeft,
    size = Size(lab.width, lab.height),
    cornerRadius = CornerRadius(14f, 14f),
    style = Stroke(width = if (isNear) 4.5f else 2.5f),
  )

  drawRoundRect(
    color = Color(0xFF20312A),
    topLeft = Offset(topLeft.x + 14f, topLeft.y + 14f),
    size = Size(lab.width - 28f, lab.height - 44f),
    cornerRadius = CornerRadius(8f, 8f),
  )
  drawCircle(
    color = accent.copy(alpha = 0.4f + 0.45f * pulse),
    radius = 16f,
    center = Offset(lab.x, lab.y - 12f),
  )

  drawRect(
    color = accent.copy(alpha = 0.85f),
    topLeft = Offset(lab.x - 26f, lab.y + lab.height / 2f - 14f),
    size = Size(52f, 14f),
  )

  val labelStyle = TextStyle(
    color = Color.White,
    fontSize = 13.sp,
    fontWeight = FontWeight.Bold,
    fontFamily = JetBrainsMonoFont,
  )
  val measured = textMeasurer.measure(lab.type.code, style = labelStyle)
  val tagW = measured.size.width + 20f
  val tagH = measured.size.height + 10f
  val tagLeft = lab.x - tagW / 2f
  val tagTop = topLeft.y - tagH - 10f

  drawRoundRect(
    color = Color(0xEE0D1410),
    topLeft = Offset(tagLeft, tagTop),
    size = Size(tagW, tagH),
    cornerRadius = CornerRadius(8f, 8f),
  )
  drawRoundRect(
    color = accent,
    topLeft = Offset(tagLeft, tagTop),
    size = Size(tagW, tagH),
    cornerRadius = CornerRadius(8f, 8f),
    style = Stroke(width = 2f),
  )
  drawText(textLayoutResult = measured, topLeft = Offset(tagLeft + 10f, tagTop + 5f))

  if (isNear) {
    val promptStyle = TextStyle(
      color = Color(0xFF0E1310),
      fontSize = 12.sp,
      fontWeight = FontWeight.Bold,
      fontFamily = JetBrainsMonoFont,
    )
    val promptText = textMeasurer.measure("[E] ENTRAR", style = promptStyle)
    val pw = promptText.size.width + 18f
    val ph = promptText.size.height + 8f
    drawRoundRect(
      color = accent,
      topLeft = Offset(lab.x - pw / 2f, lab.y + lab.height / 2f + 10f),
      size = Size(pw, ph),
      cornerRadius = CornerRadius(8f, 8f),
    )
    drawText(
      textLayoutResult = promptText,
      topLeft = Offset(lab.x - pw / 2f + 9f, lab.y + lab.height / 2f + 14f),
    )
  }
}

private fun DrawScope.drawObstacle(obs: WorldObstacle, pulse: Float) {
  val topLeft = Offset(obs.x - obs.width / 2f, obs.y - obs.height / 2f)
  val sz = Size(obs.width, obs.height)
  when (obs.kind) {
    ObstacleKind.SANDBAG -> {
      drawRoundRect(Color(0xFF7B6947), topLeft, sz, CornerRadius(12f, 12f))
      drawRoundRect(Color(0xFF4A3E27), topLeft, sz, CornerRadius(12f, 12f), style = Stroke(3f))
      drawLine(Color(0xFF5D4E32), Offset(obs.x - obs.width * 0.2f, topLeft.y), Offset(obs.x - obs.width * 0.2f, topLeft.y + obs.height), 2.5f)
      drawLine(Color(0xFF5D4E32), Offset(obs.x + obs.width * 0.2f, topLeft.y), Offset(obs.x + obs.width * 0.2f, topLeft.y + obs.height), 2.5f)
    }
    ObstacleKind.JUNGLE_LOG -> {
      drawRoundRect(Color(0xFF5D4037), topLeft, sz, CornerRadius(14f, 14f))
      drawRoundRect(Color(0xFF3E2723), topLeft, sz, CornerRadius(14f, 14f), style = Stroke(3f))
      // Moss patches on log
      drawRoundRect(Color(0xFF388E3C).copy(alpha = 0.75f), Offset(topLeft.x + 18f, topLeft.y + 4f), Size(32f, 12f), CornerRadius(6f, 6f))
      drawCircle(Color(0xFF8D6E63), 12f, Offset(topLeft.x + obs.width - 10f, obs.y))
    }
    ObstacleKind.ACID_VAT -> {
      drawCircle(Color(0xFF263238), obs.width / 2f, Offset(obs.x, obs.y))
      drawCircle(Color(0xFF00E676).copy(alpha = 0.65f + 0.3f * pulse), obs.width * 0.34f, Offset(obs.x, obs.y))
      drawCircle(Color(0xFFB0BEC5), obs.width / 2f, Offset(obs.x, obs.y), style = Stroke(4f))
    }
    ObstacleKind.STONE_RUIN -> {
      drawRoundRect(Color(0xFF545E58), topLeft, sz, CornerRadius(10f, 10f))
      drawRoundRect(Color(0xFF2F3733), topLeft, sz, CornerRadius(10f, 10f), style = Stroke(3.5f))
      // Vine accent
      drawLine(Color(0xFF2E7D32), Offset(topLeft.x + 8f, topLeft.y + 8f), Offset(topLeft.x + obs.width - 10f, topLeft.y + obs.height - 10f), 4f)
    }
  }
}

private fun DrawScope.drawPickup(pickup: PickupItem, pulse: Float, textMeasurer: TextMeasurer) {
  val bob = sin(pickup.ageMs * 0.006f) * 4f
  val cx = pickup.x
  val cy = pickup.y + bob

  when (pickup.kind) {
    PickupKind.MEDKIT -> {
      drawRoundRect(Color.White, Offset(cx - 14f, cy - 12f), Size(28f, 24f), CornerRadius(5f, 5f))
      drawRect(Color(0xFFFF3D57), Offset(cx - 3f, cy - 8f), Size(6f, 16f))
      drawRect(Color(0xFFFF3D57), Offset(cx - 8f, cy - 3f), Size(16f, 6f))
    }
    PickupKind.HEAVY_MG -> {
      drawRoundRect(Color(0xFFFFB300), Offset(cx - 16f, cy - 14f), Size(32f, 28f), CornerRadius(6f, 6f))
      drawRoundRect(Color(0xFF212121), Offset(cx - 16f, cy - 14f), Size(32f, 28f), CornerRadius(6f, 6f), style = Stroke(2.5f))
      val label = textMeasurer.measure("H", TextStyle(color = Color(0xFF111111), fontSize = 15.sp, fontWeight = FontWeight.ExtraBold))
      drawText(label, topLeft = Offset(cx - label.size.width / 2f, cy - label.size.height / 2f))
    }
    PickupKind.PLASMA -> {
      drawRoundRect(Color(0xFF00E676), Offset(cx - 16f, cy - 14f), Size(32f, 28f), CornerRadius(6f, 6f))
      drawRoundRect(Color(0xFF0E1310), Offset(cx - 16f, cy - 14f), Size(32f, 28f), CornerRadius(6f, 6f), style = Stroke(2.5f))
      val label = textMeasurer.measure("P", TextStyle(color = Color(0xFF0E1310), fontSize = 15.sp, fontWeight = FontWeight.ExtraBold))
      drawText(label, topLeft = Offset(cx - label.size.width / 2f, cy - label.size.height / 2f))
    }
    PickupKind.ELEMENT_CAPSULE -> {
      drawCircle(Color(0xFF00E5FF).copy(alpha = 0.25f + 0.2f * pulse), 22f, Offset(cx, cy))
      drawCircle(Color(0xFF0C2229), 15f, Offset(cx, cy))
      drawCircle(Color(0xFF00E5FF), 15f, Offset(cx, cy), style = Stroke(2.5f))
      val sym = pickup.elementSymbol ?: "Fe"
      val label = textMeasurer.measure(sym, TextStyle(color = Color(0xFF00E5FF), fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = JetBrainsMonoFont))
      drawText(label, topLeft = Offset(cx - label.size.width / 2f, cy - label.size.height / 2f))
    }
  }
}

private fun DrawScope.drawPlayerCommando(player: PlayerState, pulse: Float) {
  if (player.invulnMs > 0L && (player.invulnMs / 70L) % 2L == 0L) return

  val legOffset = if (hypot(player.vx, player.vy) > 10f) sin(player.walkAnimPhase) * 6f else 0f
  val px = player.x
  val py = player.y
  val tailDir = if (player.facingRight) -1f else 1f
  val heroAccent = player.hero.accentColor

  // High-contrast subtle hero ring so player always stands out in jungle
  drawCircle(heroAccent.copy(alpha = 0.18f), 29f, Offset(px, py))

  // Shadow
  drawOval(
    color = Color.Black.copy(alpha = 0.45f),
    topLeft = Offset(px - 18f, py + 14f),
    size = Size(36f, 12f),
  )

  if (player.shield > 0) {
    drawCircle(Color(0xFF00E5FF).copy(alpha = 0.22f), 32f, Offset(px, py))
    drawCircle(Color(0xFF00E5FF).copy(alpha = 0.75f), 32f, Offset(px, py), style = Stroke(2f))
  }

  when (player.hero) {
    PlayableHero.COMMANDO -> {
      drawRect(Color(0xFF3E2723), Offset(px - 11f, py + 8f + legOffset), Size(8f, 10f))
      drawRect(Color(0xFF3E2723), Offset(px + 3f, py + 8f - legOffset), Size(8f, 10f))

      drawRoundRect(
        color = Color(0xFFECEFF1),
        topLeft = Offset(px - 13f, py - 8f),
        size = Size(26f, 20f),
        cornerRadius = CornerRadius(5f, 5f),
      )
      drawRoundRect(
        color = Color(0xFFD84315),
        topLeft = Offset(px - 11f, py - 6f),
        size = Size(22f, 14f),
        cornerRadius = CornerRadius(4f, 4f),
      )

      drawCircle(Color(0xFFFFCC80), 10f, Offset(px, py - 15f))
      drawArc(
        color = Color(0xFF546E7A),
        startAngle = 180f,
        sweepAngle = 180f,
        useCenter = true,
        topLeft = Offset(px - 12f, py - 27f),
        size = Size(24f, 20f),
      )
      drawLine(
        color = Color(0xFFFF1744),
        start = Offset(px + tailDir * 8f, py - 17f),
        end = Offset(px + tailDir * 20f, py - 14f + legOffset * 0.4f),
        strokeWidth = 4.5f,
      )
    }

    PlayableHero.DALTON -> {
      if (player.heroShieldActive) {
        drawCircle(
          color = Color(0xFF00E5FF).copy(alpha = 0.22f + 0.14f * pulse),
          radius = 44f,
          center = Offset(px, py),
        )
        drawCircle(
          color = Color(0xFF00E5FF),
          radius = 44f,
          center = Offset(px, py),
          style = Stroke(width = 3.2f),
        )
      }
      drawRect(Color(0xFF102A36), Offset(px - 11f, py + 8f + legOffset), Size(8f, 10f))
      drawRect(Color(0xFF102A36), Offset(px + 3f, py + 8f - legOffset), Size(8f, 10f))

      drawRoundRect(
        color = Color(0xFF173A4A),
        topLeft = Offset(px - 14f, py - 9f),
        size = Size(28f, 22f),
        cornerRadius = CornerRadius(7f, 7f),
      )
      drawRoundRect(
        color = Color(0xFF00E5FF),
        topLeft = Offset(px - 14f, py - 9f),
        size = Size(28f, 22f),
        cornerRadius = CornerRadius(7f, 7f),
        style = Stroke(2.2f),
      )
      drawCircle(Color(0xFF00E5FF), 5f, Offset(px, py + 1f))
      drawCircle(Color(0xFF80DEEA), 10.5f, Offset(px, py - 15f))
      drawCircle(Color(0xFF0D222B), 10.5f, Offset(px, py - 15f), style = Stroke(2f))
      drawCircle(Color.White, 2.5f, Offset(px - tailDir * 4f, py - 16f))
    }

    PlayableHero.SCHRODINGER -> {
      drawCircle(Color(0xFFFF78C4).copy(alpha = 0.28f + 0.16f * pulse), 35f, Offset(px, py), style = Stroke(2.2f))
      drawRect(Color(0xFF281231), Offset(px - 11f, py + 8f + legOffset), Size(8f, 10f))
      drawRect(Color(0xFF281231), Offset(px + 3f, py + 8f - legOffset), Size(8f, 10f))

      drawRoundRect(
        color = Color(0xFF3E194D),
        topLeft = Offset(px - 13f, py - 8f),
        size = Size(26f, 20f),
        cornerRadius = CornerRadius(6f, 6f),
      )
      drawRoundRect(
        color = Color(0xFFFF78C4),
        topLeft = Offset(px - 13f, py - 8f),
        size = Size(26f, 20f),
        cornerRadius = CornerRadius(6f, 6f),
        style = Stroke(2f),
      )
      drawCircle(Color(0xFFFF78C4), 10.5f, Offset(px, py - 15f))
      val lEar = Path().apply {
        moveTo(px - 9f, py - 21f)
        lineTo(px - 12f, py - 31f)
        lineTo(px - 2f, py - 24f)
        close()
      }
      val rEar = Path().apply {
        moveTo(px + 9f, py - 21f)
        lineTo(px + 12f, py - 31f)
        lineTo(px + 2f, py - 24f)
        close()
      }
      drawPath(lEar, Color(0xFFFF78C4))
      drawPath(rEar, Color(0xFFFF78C4))
      drawCircle(Color(0xFF00E676), 2.5f, Offset(px - tailDir * 4f, py - 16f))
    }

    PlayableHero.BOHR -> {
      // Bohr's live orbital rings & 4 damaging electrons
      drawCircle(Color(0xFFFFB300).copy(alpha = 0.35f), 74f, Offset(px, py), style = Stroke(1.8f))
      drawCircle(Color(0xFFFF7043).copy(alpha = 0.35f), 108f, Offset(px, py), style = Stroke(1.8f))
      val o = player.heroOrbitAngle
      val electrons = listOf(
        Offset(px + cos(o) * 74f, py + sin(o) * 74f),
        Offset(px + cos(o + PI.toFloat()) * 74f, py + sin(o + PI.toFloat()) * 74f),
        Offset(px + cos(o * 1.4f + 1.57f) * 108f, py + sin(o * 1.4f + 1.57f) * 108f),
        Offset(px + cos(o * 1.4f + 4.71f) * 108f, py + sin(o * 1.4f + 4.71f) * 108f),
      )
      for (elPos in electrons) {
        drawCircle(Color(0xFFFFB300).copy(alpha = 0.42f), 13f, elPos)
        drawCircle(Color(0xFFFFEA00), 7.5f, elPos)
        drawCircle(Color.White, 3.2f, elPos)
      }

      drawRect(Color(0xFF3A240B), Offset(px - 11f, py + 8f + legOffset), Size(8f, 10f))
      drawRect(Color(0xFF3A240B), Offset(px + 3f, py + 8f - legOffset), Size(8f, 10f))

      drawRoundRect(
        color = Color(0xFF422A10),
        topLeft = Offset(px - 13f, py - 8f),
        size = Size(26f, 20f),
        cornerRadius = CornerRadius(6f, 6f),
      )
      drawRoundRect(
        color = Color(0xFFFFB300),
        topLeft = Offset(px - 13f, py - 8f),
        size = Size(26f, 20f),
        cornerRadius = CornerRadius(6f, 6f),
        style = Stroke(2.2f),
      )
      drawCircle(Color(0xFFFFB300), 10.5f, Offset(px, py - 15f))
      drawCircle(Color(0xFFFFF59D), 3f, Offset(px - tailDir * 4f, py - 16f))
    }
  }

  // Hero Blaster / Emitter
  val gx = px + cos(player.aimAngleRad) * 26f
  val gy = py + sin(player.aimAngleRad) * 26f
  val barrelColor = if (player.hero == PlayableHero.COMMANDO) player.weapon.color else heroAccent
  drawLine(Color(0xFFCFD8DC), Offset(px, py), Offset(gx, gy), 7f)
  drawLine(
    color = barrelColor,
    start = Offset(px + cos(player.aimAngleRad) * 14f, py + sin(player.aimAngleRad) * 14f),
    end = Offset(gx, gy),
    strokeWidth = 4f,
  )

  if (player.muzzleFlashMs > 0L) {
    drawCircle(
      color = if (player.hero == PlayableHero.COMMANDO) Color(0xFFFFF59D) else heroAccent,
      radius = 11f,
      center = Offset(gx + cos(player.aimAngleRad) * 6f, gy + sin(player.aimAngleRad) * 6f),
    )
  }
}

private fun DrawScope.drawQuantumCatProjectile(proj: Projectile, pulse: Float) {
  val cx = proj.x
  val cy = proj.y
  // Glowing quantum field box + stylized angry cat ears & eyes
  drawCircle(Color(0xFFFF78C4).copy(alpha = 0.3f + 0.2f * pulse), 22f, Offset(cx, cy))
  drawRoundRect(
    color = Color(0xFF2D1633),
    topLeft = Offset(cx - 13f, cy - 11f),
    size = Size(26f, 22f),
    cornerRadius = CornerRadius(6f, 6f),
  )
  drawRoundRect(
    color = Color(0xFFFF78C4),
    topLeft = Offset(cx - 13f, cy - 11f),
    size = Size(26f, 22f),
    cornerRadius = CornerRadius(6f, 6f),
    style = Stroke(2.5f),
  )
  // Cat ears
  val leftEar = Path().apply {
    moveTo(cx - 11f, cy - 9f)
    lineTo(cx - 13f, cy - 19f)
    lineTo(cx - 3f, cy - 11f)
    close()
  }
  val rightEar = Path().apply {
    moveTo(cx + 11f, cy - 9f)
    lineTo(cx + 13f, cy - 19f)
    lineTo(cx + 3f, cy - 11f)
    close()
  }
  drawPath(leftEar, Color(0xFFFF78C4))
  drawPath(rightEar, Color(0xFFFF78C4))
  // Glowing eyes & whiskers
  drawCircle(Color(0xFF00E676), 2.5f, Offset(cx - 5f, cy - 2f))
  drawCircle(Color(0xFF00E676), 2.5f, Offset(cx + 5f, cy - 2f))
  drawLine(Color.White, Offset(cx - 4f, cy + 4f), Offset(cx + 4f, cy + 4f), 2f)
}

private fun DrawScope.drawZombieEnemy(
  enemy: EnemyEntity,
  isLocked: Boolean,
  pulse: Float,
  textMeasurer: TextMeasurer,
) {
  val ex = enemy.x
  val ey = enemy.y
  val flash = enemy.hitFlashMs > 0L
  val sway = sin(enemy.walkPhase) * 4f
  val dir = if (enemy.facingRight) 1f else -1f

  if (isLocked) {
    drawCircle(
      color = Color(0xFFFFB300).copy(alpha = 0.8f + 0.2f * pulse),
      radius = enemy.kind.radius + 10f,
      center = Offset(ex, ey),
      style = Stroke(width = 2.8f),
    )
  }

  // High-contrast zombie shadow
  drawOval(
    Color.Black.copy(alpha = 0.45f),
    Offset(ex - enemy.kind.radius * 0.75f, ey + enemy.kind.radius * 0.55f),
    Size(enemy.kind.radius * 1.5f, 10f),
  )

  when (enemy.kind) {
    EnemyKind.ZOMBIE_SOLDIER -> {
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFF6A4C93),
        topLeft = Offset(ex - 12f, ey - 7f),
        size = Size(24f, 22f),
        cornerRadius = CornerRadius(6f, 6f),
      )
      drawRoundRect(
        color = Color(0xFF21132E),
        topLeft = Offset(ex - 12f, ey - 7f),
        size = Size(24f, 22f),
        cornerRadius = CornerRadius(6f, 6f),
        style = Stroke(2f),
      )
      drawLine(
        color = if (flash) Color.White else Color(0xFFA5D6A7),
        start = Offset(ex, ey - 2f),
        end = Offset(ex + dir * 21f, ey - 4f + sway * 0.5f),
        strokeWidth = 5f,
      )
      drawCircle(if (flash) Color.White else Color(0xFFA5D6A7), 10.5f, Offset(ex, ey - 15f))
      drawCircle(Color(0xFF1B2E1E), 10.5f, Offset(ex, ey - 15f), style = Stroke(2f))
      drawCircle(Color(0xFFFF1744), 2.5f, Offset(ex + dir * 4f, ey - 16f))
    }
    EnemyKind.TOXIC_ZOMBIE -> {
      drawCircle(Color(0xFF76FF03).copy(alpha = 0.22f + 0.15f * pulse), 24f, Offset(ex, ey))
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFF76FF03),
        topLeft = Offset(ex - 11f, ey - 6f),
        size = Size(22f, 20f),
        cornerRadius = CornerRadius(6f, 6f),
      )
      drawLine(
        color = if (flash) Color.White else Color(0xFFB2FF59),
        start = Offset(ex, ey - 2f),
        end = Offset(ex + dir * 20f, ey + sway * 0.6f),
        strokeWidth = 5f,
      )
      drawCircle(if (flash) Color.White else Color(0xFFCCFF90), 10f, Offset(ex, ey - 14f))
      drawCircle(Color(0xFF0E1310), 10f, Offset(ex, ey - 14f), style = Stroke(2f))
      drawCircle(Color(0xFFFFEA00), 2.8f, Offset(ex + dir * 4f, ey - 15f))
    }
    EnemyKind.ZOMBIE_BRUTE -> {
      drawCircle(Color(0xFFFF5252).copy(alpha = 0.2f), 36f, Offset(ex, ey))
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFF4A304D),
        topLeft = Offset(ex - 22f, ey - 16f),
        size = Size(44f, 36f),
        cornerRadius = CornerRadius(10f, 10f),
      )
      drawRoundRect(
        color = Color(0xFF1A0F1D),
        topLeft = Offset(ex - 22f, ey - 16f),
        size = Size(44f, 36f),
        cornerRadius = CornerRadius(10f, 10f),
        style = Stroke(3f),
      )
      drawRoundRect(
        color = Color(0xFF00E676),
        topLeft = Offset(ex - dir * 24f - 5f, ey - 12f),
        size = Size(12f, 22f),
        cornerRadius = CornerRadius(4f, 4f),
      )
      drawCircle(if (flash) Color.White else Color(0xFF81C784), 8f, Offset(ex + dir * 26f, ey - 4f + sway * 0.4f))
      drawCircle(if (flash) Color.White else Color(0xFF81C784), 14f, Offset(ex, ey - 22f))
      drawCircle(Color(0xFFFFAB00), 3.2f, Offset(ex + dir * 5f, ey - 23f))
    }
    EnemyKind.SPITTER_ZOMBIE -> {
      drawCircle(Color(0xFFBA68C8).copy(alpha = 0.22f), 26f, Offset(ex, ey))
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFF7B1FA2),
        topLeft = Offset(ex - 12f, ey - 8f),
        size = Size(24f, 22f),
        cornerRadius = CornerRadius(7f, 7f),
      )
      drawCircle(Color(0xFF76FF03), 6f, Offset(ex - dir * 10f, ey - 4f))
      drawCircle(if (flash) Color.White else Color(0xFFCE93D8), 10.5f, Offset(ex, ey - 15f))
      drawCircle(Color(0xFF76FF03), 3.2f, Offset(ex + dir * 4f, ey - 16f))
    }
    EnemyKind.FROST_ZOMBIE -> {
      drawCircle(Color(0xFF00E5FF).copy(alpha = 0.22f + 0.14f * pulse), 26f, Offset(ex, ey))
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFF0288D1),
        topLeft = Offset(ex - 12f, ey - 8f),
        size = Size(24f, 22f),
        cornerRadius = CornerRadius(6f, 6f),
      )
      drawLine(Color(0xFFB3E5FC), Offset(ex - 14f, ey - 10f), Offset(ex - 20f, ey - 20f), 4f)
      drawLine(Color(0xFFB3E5FC), Offset(ex + 14f, ey - 10f), Offset(ex + 20f, ey - 20f), 4f)
      drawCircle(if (flash) Color.White else Color(0xFF80DEEA), 10.5f, Offset(ex, ey - 15f))
      drawCircle(Color.White, 2.8f, Offset(ex + dir * 4f, ey - 16f))
    }
    EnemyKind.HAZMAT_BOMBER -> {
      drawCircle(Color(0xFFFF7043).copy(alpha = 0.28f + 0.16f * pulse), 30f, Offset(ex, ey))
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFFFF6D00),
        topLeft = Offset(ex - 14f, ey - 10f),
        size = Size(28f, 24f),
        cornerRadius = CornerRadius(8f, 8f),
      )
      drawCircle(Color(0xFFFF1744).copy(alpha = 0.7f + 0.3f * pulse), 6f, Offset(ex, ey + 1f))
      drawCircle(if (flash) Color.White else Color(0xFFFFCC80), 11f, Offset(ex, ey - 16f))
      drawRoundRect(Color(0xFF263238), Offset(ex - 7f, ey - 20f), Size(14f, 7f), CornerRadius(3f, 3f))
    }
    EnemyKind.BOSS -> {
      val boss = enemy.bossKind ?: BossKind.DALTON
      // Boss Core
      drawCircle(boss.accentColor.copy(alpha = 0.22f + 0.14f * pulse), 54f, Offset(ex, ey))
      drawRoundRect(
        color = if (flash) Color.White else Color(0xFF2A1F33),
        topLeft = Offset(ex - 30f, ey - 22f),
        size = Size(60f, 46f),
        cornerRadius = CornerRadius(14f, 14f),
      )
      drawRoundRect(
        color = boss.accentColor,
        topLeft = Offset(ex - 30f, ey - 22f),
        size = Size(60f, 46f),
        cornerRadius = CornerRadius(14f, 14f),
        style = Stroke(3.5f),
      )
      drawCircle(if (flash) Color.White else boss.accentColor, 18f, Offset(ex, ey - 28f))
      drawCircle(Color.White, 4f, Offset(ex + dir * 6f, ey - 30f))

      when (boss) {
        BossKind.DALTON -> {
          if (enemy.forceFieldActive) {
            val shieldRatio = if (enemy.forceFieldMaxHp > 0) {
              (enemy.forceFieldHp.toFloat() / enemy.forceFieldMaxHp.toFloat()).coerceIn(0.15f, 1f)
            } else {
              1f
            }
            drawCircle(
              color = Color(0xFF00E5FF).copy(alpha = (0.16f + 0.14f * pulse) * shieldRatio),
              radius = 66f,
              center = Offset(ex, ey),
            )
            drawCircle(
              color = Color(0xFF00E5FF).copy(alpha = 0.45f + 0.55f * shieldRatio),
              radius = 66f,
              center = Offset(ex, ey),
              style = Stroke(width = 3.5f + 2f * shieldRatio),
            )
          }
        }
        BossKind.SCHRODINGER -> {
          drawCircle(
            color = Color(0xFFFF78C4).copy(alpha = 0.55f),
            radius = 58f,
            center = Offset(ex, ey),
            style = Stroke(width = 3f),
          )
        }
        BossKind.BOHR -> {
          // Planetary orbital rings + 4 spinning electrons
          drawCircle(Color(0xFFFFB300).copy(alpha = 0.45f), 78f, Offset(ex, ey), style = Stroke(2f))
          drawCircle(Color(0xFFFF5722).copy(alpha = 0.45f), 114f, Offset(ex, ey), style = Stroke(2f))
          val o = enemy.bohrOrbitAngle
          val electrons = listOf(
            Offset(ex + cos(o) * 78f, ey + sin(o) * 78f),
            Offset(ex + cos(o + PI.toFloat()) * 78f, ey + sin(o + PI.toFloat()) * 78f),
            Offset(ex + cos(o * 1.45f + 1.57f) * 114f, ey + sin(o * 1.45f + 1.57f) * 114f),
            Offset(ex + cos(o * 1.45f + 4.71f) * 114f, ey + sin(o * 1.45f + 4.71f) * 114f),
          )
          for (elPos in electrons) {
            drawCircle(Color(0xFFFFB300).copy(alpha = 0.4f), 16f, elPos)
            drawCircle(Color(0xFFFFEA00), 10f, elPos)
            drawCircle(Color.White, 4.5f, elPos)
          }
        }
      }

      val bossTag = textMeasurer.measure(
        boss.displayName,
        TextStyle(color = boss.accentColor, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, fontFamily = JetBrainsMonoFont),
      )
      drawText(bossTag, topLeft = Offset(ex - bossTag.size.width / 2f, ey - 86f))
    }
  }

  // Zombie / Boss HP Bar (+ Dalton Shield Bar)
  if (enemy.hp < enemy.maxHp || enemy.kind == EnemyKind.BOSS) {
    val barW = if (enemy.kind == EnemyKind.BOSS) 96f else enemy.kind.radius * 2f
    val ratio = (enemy.hp.toFloat() / enemy.maxHp.toFloat()).coerceIn(0f, 1f)
    val barY = ey - enemy.kind.radius - if (enemy.kind == EnemyKind.BOSS) 18f else 16f
    drawRect(Color(0xAA000000), Offset(ex - barW / 2f, barY), Size(barW, 6f))
    drawRect(
      color = enemy.bossKind?.accentColor ?: Color(0xFFFF3D57),
      topLeft = Offset(ex - barW / 2f, barY),
      size = Size(barW * ratio, 6f),
    )
    if (enemy.bossKind == BossKind.DALTON && enemy.forceFieldActive && enemy.forceFieldMaxHp > 0) {
      val shieldRatio = (enemy.forceFieldHp.toFloat() / enemy.forceFieldMaxHp.toFloat()).coerceIn(0f, 1f)
      drawRect(Color(0xAA000000), Offset(ex - barW / 2f, barY - 8f), Size(barW, 5f))
      drawRect(
        color = Color(0xFF00E5FF),
        topLeft = Offset(ex - barW / 2f, barY - 8f),
        size = Size(barW * shieldRatio, 5f),
      )
    }
  }
}

private fun DrawScope.drawLabWaypoints(
  state: GameUiState,
  camX: Float,
  camY: Float,
  viewW: Float,
  viewH: Float,
  textMeasurer: TextMeasurer,
) {
  if (viewW < 160f || viewH < 120f) return
  val centerX = viewW / 2f
  val centerY = viewH / 2f
  val ringRx = (viewW * 0.43f).coerceAtLeast(100f)
  val ringRy = (viewH * 0.36f).coerceAtLeast(70f)

  for (lab in state.labs) {
    val sx = lab.x - camX
    val sy = lab.y - camY
    if (sx in 40f..(viewW - 40f) && sy in 40f..(viewH - 40f)) continue

    val angle = atan2(lab.y - state.player.y, lab.x - state.player.x)
    val wx = centerX + cos(angle) * ringRx
    val wy = centerY + sin(angle) * ringRy

    val tip = Offset(wx + cos(angle) * 14f, wy + sin(angle) * 14f)
    val left = Offset(wx + cos(angle + 2.4f) * 10f, wy + sin(angle + 2.4f) * 10f)
    val right = Offset(wx + cos(angle - 2.4f) * 10f, wy + sin(angle - 2.4f) * 10f)
    val path = Path().apply {
      moveTo(tip.x, tip.y)
      lineTo(left.x, left.y)
      lineTo(right.x, right.y)
      close()
    }
    drawPath(path, color = lab.type.accentColor.copy(alpha = 0.85f))

    val distMeters = (hypot(lab.x - state.player.x, lab.y - state.player.y) / 10f).toInt()
    val shortCode = lab.type.code.removePrefix("LAB ").take(1)
    val label = textMeasurer.measure(
      "$shortCode ${distMeters}m",
      TextStyle(color = lab.type.accentColor, fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = JetBrainsMonoFont),
    )
    val maxX = (viewW - label.size.width - 8f).coerceAtLeast(8f)
    val maxY = (viewH - label.size.height - 8f).coerceAtLeast(8f)
    drawText(
      label,
      topLeft = Offset((wx - label.size.width / 2f).coerceIn(8f, maxX), (wy + 12f).coerceIn(8f, maxY)),
    )
  }
}
