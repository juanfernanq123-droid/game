package com.example.labs

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.chemistry.ChemicalElement
import com.example.chemistry.ElementCategory
import com.example.chemistry.PeriodicElementsData
import com.example.game.bossTierDescription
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
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun PeriodicTableLabScreen(
  collectedElements: Set<String>,
  maxAllowedAtomicNumber: Int = 118,
  bossesDefeatedCount: Int = 3,
) {
  var searchQuery by remember { mutableStateOf("") }
  var selectedCategory by remember { mutableStateOf<ElementCategory?>(null) }
  val firstCollected = remember(collectedElements) {
    PeriodicElementsData.allElements.firstOrNull { it.symbol in collectedElements }
      ?: PeriodicElementsData.byAtomicNumber[1]!!
  }
  var selectedElement by remember(firstCollected) { mutableStateOf(firstCollected) }

  val elementsByPos = remember {
    PeriodicElementsData.allElements.associateBy { it.gridRow to it.gridCol }
  }

  val matchingIds = remember(searchQuery, selectedCategory, collectedElements) {
    val q = searchQuery.trim().lowercase()
    PeriodicElementsData.allElements
      .filter { el ->
        val catOk = selectedCategory == null || el.category == selectedCategory
        val isUnlocked = el.symbol in collectedElements
        val qOk = if (q.isEmpty()) {
          true
        } else if (isUnlocked) {
          el.symbol.lowercase().contains(q) ||
            el.nameEs.lowercase().contains(q) ||
            el.atomicNumber.toString() == q
        } else {
          el.atomicNumber.toString() == q
        }
        catOk && qOk
      }
      .map { it.atomicNumber }
      .toSet()
  }

  val animatedProgress by animateFloatAsState(
    targetValue = (collectedElements.size / 118f).coerceIn(0f, 1f),
    animationSpec = tween(durationMillis = 600),
    label = "periodic_progress",
  )

  Column(
    modifier = Modifier
      .fillMaxSize()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 14.dp, vertical = 10.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    // Progression & Boss Tier Status Banner (clean, non-redundant)
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(12.dp),
      border = BorderStroke(1.dp, PlasmaCyan.copy(alpha = 0.55f)),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(
        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Text(
            text = "CAPTURADOS: ${collectedElements.size}/118",
            style = MaterialTheme.typography.labelLarge,
            color = ChemEmerald,
          )
          Text(
            text = bossTierDescription(bossesDefeatedCount),
            style = MaterialTheme.typography.labelSmall,
            color = HazardAmber,
          )
        }
        LinearProgressIndicator(
          progress = { animatedProgress },
          modifier = Modifier
            .fillMaxWidth()
            .height(6.dp)
            .clip(RoundedCornerShape(4.dp)),
          color = ChemEmerald,
          trackColor = GunmetalDark,
        )
      }
    }

    // Search Bar
    OutlinedTextField(
      value = searchQuery,
      onValueChange = { searchQuery = it },
      placeholder = { Text("Buscar elementos conseguidos (nombre, símbolo o Z)...") },
      leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = PlasmaCyan) },
      trailingIcon = {
        if (searchQuery.isNotEmpty()) {
          IconButton(onClick = { searchQuery = "" }) {
            Icon(Icons.Default.Clear, contentDescription = "Limpiar búsqueda", tint = TextSecondary)
          }
        }
      },
      singleLine = true,
      colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = PlasmaCyan,
        unfocusedBorderColor = BunkerBorder,
        focusedContainerColor = BunkerSurface,
        unfocusedContainerColor = BunkerSurface,
        focusedTextColor = TextPrimary,
        unfocusedTextColor = TextPrimary,
      ),
      shape = RoundedCornerShape(12.dp),
      modifier = Modifier
        .fillMaxWidth()
        .testTag("periodic_search_input"),
    )

    // Category Filter Chips
    LazyRow(
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      contentPadding = PaddingValues(vertical = 2.dp),
    ) {
      item {
        FilterChip(
          selected = selectedCategory == null,
          onClick = { selectedCategory = null },
          label = { Text("Todos (118)") },
          colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = PlasmaCyan,
            selectedLabelColor = GunmetalDark,
          ),
        )
      }
      items(ElementCategory.entries) { cat ->
        FilterChip(
          selected = selectedCategory == cat,
          onClick = { selectedCategory = if (selectedCategory == cat) null else cat },
          label = { Text(cat.labelEs) },
          leadingIcon = {
            Box(
              modifier = Modifier
                .size(10.dp)
                .clip(CircleShape)
                .background(cat.color),
            )
          },
          colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = cat.color,
            selectedLabelColor = GunmetalDark,
          ),
        )
      }
    }

    // Scrollable 18-Column Periodic Table Matrix
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(16.dp),
      border = BorderStroke(1.5.dp, BunkerBorder),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(modifier = Modifier.padding(10.dp)) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text(
            text = "TABLA PERIÓDICA (18 GRUPOS × 7 PERÍODOS)",
            style = MaterialTheme.typography.labelLarge,
            color = PlasmaCyan,
          )
          Text(
            text = "Desliza →",
            style = MaterialTheme.typography.labelSmall,
            color = TextMuted,
          )
        }
        Spacer(Modifier.height(8.dp))

        val hScroll = rememberScrollState()
        Column(
          modifier = Modifier.horizontalScroll(hScroll),
          verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          for (row in 1..10) {
            if (row == 8) {
              Spacer(Modifier.height(6.dp))
              continue
            }
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
              for (col in 1..18) {
                val el = elementsByPos[row to col]
                if (el == null) {
                  val marker = when {
                    row == 6 && col == 3 -> "57-71"
                    row == 7 && col == 3 -> "89-103"
                    else -> null
                  }
                  Box(
                    modifier = Modifier.size(width = 50.dp, height = 56.dp),
                    contentAlignment = Alignment.Center,
                  ) {
                    if (marker != null) {
                      Text(marker, style = MaterialTheme.typography.labelSmall, color = TextMuted, fontSize = 9.sp)
                    }
                  }
                } else {
                  val isMatch = el.atomicNumber in matchingIds
                  val isSelected = selectedElement.atomicNumber == el.atomicNumber
                  val isCollected = el.symbol in collectedElements
                  val isBossGated = el.atomicNumber > maxAllowedAtomicNumber
                  ElementTile(
                    element = el,
                    isSelected = isSelected,
                    isMatch = isMatch,
                    isCollected = isCollected,
                    isBossGated = isBossGated,
                    onClick = { selectedElement = el },
                  )
                }
              }
            }
          }
        }
      }
    }

    // Animated Selected Element Inspector Card
    AnimatedContent(
      targetState = selectedElement,
      transitionSpec = { fadeIn(tween(220)) togetherWith fadeOut(tween(180)) },
      label = "inspector_transition",
    ) { targetEl ->
      ElementInspectorCard(
        element = targetEl,
        isCollected = targetEl.symbol in collectedElements,
        isBossGated = targetEl.atomicNumber > maxAllowedAtomicNumber,
      )
    }
  }
}

@Composable
private fun ElementTile(
  element: ChemicalElement,
  isSelected: Boolean,
  isMatch: Boolean,
  isCollected: Boolean,
  isBossGated: Boolean,
  onClick: () -> Unit,
) {
  val bg = when {
    !isCollected && isSelected -> BunkerSurface
    !isCollected -> GunmetalDark.copy(alpha = 0.55f)
    isSelected -> element.category.color
    else -> BunkerElevated
  }
  val border = when {
    !isCollected && isSelected -> TextMuted
    !isCollected -> BunkerBorder.copy(alpha = 0.35f)
    isSelected -> TextPrimary
    else -> element.category.color.copy(alpha = 0.7f)
  }
  val textColor = when {
    !isCollected -> TextMuted.copy(alpha = 0.6f)
    isSelected -> GunmetalDark
    else -> TextPrimary
  }
  val tileAlpha = when {
    !isMatch -> 0.16f
    !isCollected && isBossGated -> 0.22f
    !isCollected -> 0.38f
    else -> 1f
  }

  Box(
    modifier = Modifier
      .size(width = 50.dp, height = 56.dp)
      .alpha(tileAlpha)
      .clip(RoundedCornerShape(7.dp))
      .background(bg)
      .border(if (isSelected) 2.dp else 1.dp, border, RoundedCornerShape(7.dp))
      .clickable(onClick = onClick)
      .testTag("element_tile_${element.atomicNumber}")
      .padding(3.dp),
  ) {
    Text(
      text = "${element.atomicNumber}",
      style = MaterialTheme.typography.labelSmall,
      fontSize = 9.sp,
      color = when {
        !isCollected -> TextMuted.copy(alpha = 0.7f)
        isSelected -> GunmetalDark
        else -> element.category.color
      },
      modifier = Modifier.align(Alignment.TopStart),
    )
    Icon(
      imageVector = if (isCollected) Icons.Default.Star else Icons.Default.Lock,
      contentDescription = if (isCollected) "Capturado" else "Desactivado",
      tint = when {
        !isCollected && isBossGated -> DangerCrimson.copy(alpha = 0.65f)
        !isCollected -> TextMuted.copy(alpha = 0.55f)
        isSelected -> GunmetalDark
        else -> HazardAmber
      },
      modifier = Modifier
        .size(10.dp)
        .align(Alignment.TopEnd),
    )
    Column(
      modifier = Modifier.align(Alignment.Center),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      Spacer(Modifier.height(6.dp))
      Text(
        text = if (isCollected) element.symbol else "—",
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.ExtraBold,
        color = textColor,
      )
      Text(
        text = when {
          isCollected -> element.nameEs
          isBossGated -> "Jefe"
          else -> "Apagado"
        },
        fontSize = 7.5.sp,
        lineHeight = 8.sp,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        color = if (isCollected && isSelected) GunmetalDark.copy(alpha = 0.85f) else TextMuted,
      )
    }
  }
}

@Composable
private fun ElementInspectorCard(
  element: ChemicalElement,
  isCollected: Boolean,
  isBossGated: Boolean,
) {
  val borderColor = if (isCollected) element.category.color else BunkerBorder.copy(alpha = 0.7f)
  Surface(
    color = BunkerSurface,
    shape = RoundedCornerShape(16.dp),
    border = BorderStroke(1.5.dp, borderColor),
    modifier = Modifier.fillMaxWidth(),
  ) {
    if (!isCollected) {
      val requiredBossHint = when {
        element.atomicNumber <= 20 -> "Disponible en tu nivel actual — derrota zombies en la selva para obtener esta cápsula."
        element.atomicNumber <= 54 -> "Bloqueado por nivel: derrota al Jefe Dalton (Oleada 10) para habilitar este rango atómico."
        element.atomicNumber <= 86 -> "Bloqueado por nivel: derrota al Jefe Schrödinger (Oleada 20) para habilitar este rango."
        else -> "Bloqueado por nivel: derrota al Jefe Bohr (Oleada 30) para habilitar los elementos finales."
      }
      Row(
        modifier = Modifier.padding(16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
      ) {
        Box(
          modifier = Modifier
            .size(56.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(GunmetalDark)
            .border(1.5.dp, if (isBossGated) DangerCrimson.copy(alpha = 0.65f) else BunkerBorder, RoundedCornerShape(12.dp)),
          contentAlignment = Alignment.Center,
        ) {
          Icon(
            imageVector = Icons.Default.Lock,
            contentDescription = "Elemento desactivado",
            tint = if (isBossGated) DangerCrimson else TextMuted,
          )
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
          Text(
            text = "Z = ${element.atomicNumber} — FICHA BLOQUEADA",
            style = MaterialTheme.typography.titleMedium,
            color = if (isBossGated) DangerCrimson else TextMuted,
          )
          Text(
            text = requiredBossHint,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary,
          )
        }
      }
    } else {
      Column(
        modifier = Modifier.padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
          // Animated Bohr Atom Orbital Diagram
          AnimatedBohrAtomVisual(
            element = element,
            modifier = Modifier.size(86.dp),
          )

          Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              Text("#${element.atomicNumber}", style = MaterialTheme.typography.labelLarge, color = element.category.color)
              Text(element.symbol, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold, color = TextPrimary)
              Text(element.nameEs, style = MaterialTheme.typography.titleLarge, color = TextPrimary)
            }
            Text(
              text = "${element.category.labelEs} • ${element.state25C} • Grupo ${element.group}, Período ${element.period}",
              style = MaterialTheme.typography.labelSmall,
              color = HazardAmber,
            )
            Text(
              text = "p⁺ ${element.protons}  •  e⁻ ${element.electrons}  •  n⁰ ${element.neutrons}",
              style = MaterialTheme.typography.labelLarge,
              color = ChemEmerald,
            )
          }
        }

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          PropertyBadge("Valencias", element.valences, Modifier.weight(1f))
          PropertyBadge("Est. de oxidación", element.oxidationStates, Modifier.weight(1.3f))
          PropertyBadge("Masa atómica", "${element.atomicMass} u", Modifier.weight(1f))
        }

        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          PropertyBadge("Config. electrónica", element.electronConfig, Modifier.weight(1.5f))
          PropertyBadge("Electronegatividad", element.electronegativity?.toString() ?: "N/D", Modifier.weight(1f))
        }

        Text(
          text = element.summaryEs,
          style = MaterialTheme.typography.bodyMedium,
          color = TextSecondary,
        )
      }
    }
  }
}

@Composable
private fun AnimatedBohrAtomVisual(
  element: ChemicalElement,
  modifier: Modifier = Modifier,
) {
  val infinite = rememberInfiniteTransition(label = "bohr_atom_${element.atomicNumber}")
  val orbitPhase by infinite.animateFloat(
    initialValue = 0f,
    targetValue = (2.0 * PI).toFloat(),
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 3800, easing = LinearEasing),
      repeatMode = RepeatMode.Restart,
    ),
    label = "orbit_phase",
  )
  val pulse by infinite.animateFloat(
    initialValue = 0.85f,
    targetValue = 1.15f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 1200),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "nucleus_pulse",
  )

  val accent = element.category.color
  val shells = remember(element.atomicNumber) {
    val e = element.electrons
    val s1 = minOf(2, e)
    val s2 = minOf(8, (e - s1).coerceAtLeast(0))
    val s3 = minOf(18, (e - s1 - s2).coerceAtLeast(0))
    listOf(s1, s2, s3).filter { it > 0 }
  }

  Surface(
    color = GunmetalDark,
    shape = RoundedCornerShape(14.dp),
    border = BorderStroke(1.5.dp, accent.copy(alpha = 0.7f)),
    modifier = modifier,
  ) {
    Canvas(modifier = Modifier.fillMaxSize()) {
      val center = Offset(size.width / 2f, size.height / 2f)
      val maxR = size.minDimension * 0.43f

      // Glowing Nucleus
      drawCircle(accent.copy(alpha = 0.28f), radius = 10f * pulse, center = center)
      drawCircle(accent, radius = 6.5f * pulse, center = center)

      // Animated Electron Shells
      shells.forEachIndexed { idx, electronCount ->
        val r = maxR * ((idx + 1f) / shells.size.coerceAtLeast(1))
        drawCircle(
          color = accent.copy(alpha = 0.35f),
          radius = r,
          center = center,
          style = Stroke(width = 1.5f),
        )
        val speedFactor = if (idx % 2 == 0) 1f else -1.35f
        val shown = electronCount.coerceAtMost(8)
        for (i in 0 until shown) {
          val a = orbitPhase * speedFactor + (i.toFloat() / shown) * (2.0 * PI).toFloat()
          val ex = center.x + cos(a) * r
          val ey = center.y + sin(a) * r
          drawCircle(Color(0xFF80DEEA), radius = 2.8f, center = Offset(ex, ey))
        }
      }
    }
  }
}

@Composable
private fun PropertyBadge(label: String, value: String, modifier: Modifier = Modifier) {
  Surface(
    color = BunkerElevated,
    shape = RoundedCornerShape(8.dp),
    modifier = modifier,
  ) {
    Column(modifier = Modifier.padding(8.dp)) {
      Text(label, style = MaterialTheme.typography.labelSmall, fontSize = 10.sp, color = TextMuted)
      Text(value, style = MaterialTheme.typography.labelLarge, fontSize = 12.sp, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
  }
}
