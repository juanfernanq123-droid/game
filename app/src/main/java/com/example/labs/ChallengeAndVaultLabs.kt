package com.example.labs

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.chemistry.ElementCategory
import com.example.chemistry.PeriodicElementsData
import com.example.game.bossTierDescription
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

private data class ChemChallengeQuestion(
  val prompt: String,
  val options: List<String>,
  val correctIndex: Int,
  val explanation: String,
)

private val challengeBank = listOf(
  ChemChallengeQuestion(
    prompt = "Balancea la síntesis de agua:  __ H₂ + O₂ → __ H₂O. ¿Cuáles son los coeficientes para H₂ y H₂O?",
    options = listOf("2 y 2", "1 y 2", "2 y 1", "4 y 2"),
    correctIndex = 0,
    explanation = "2 H₂ + 1 O₂ → 2 H₂O conserva 4 átomos de H y 2 átomos de O en ambos lados.",
  ),
  ChemChallengeQuestion(
    prompt = "¿Qué elemento tiene número atómico Z = 26 y es fundamental en el acero y la hemoglobina?",
    options = listOf("Cobre (Cu)", "Hierro (Fe)", "Zinc (Zn)", "Manganeso (Mn)"),
    correctIndex = 1,
    explanation = "El Hierro (Fe) posee Z = 26 en el grupo 8 de los metales de transición.",
  ),
  ChemChallengeQuestion(
    prompt = "En la reacción  N₂ + 3 H₂ → __ NH₃, ¿qué coeficiente balancea al amoníaco NH₃?",
    options = listOf("1", "2", "3", "4"),
    correctIndex = 1,
    explanation = "Con 2 NH₃ se obtienen 2 átomos de N y 6 de H en ambos lados.",
  ),
  ChemChallengeQuestion(
    prompt = "¿Cuál es el único halógeno líquido a temperatura ambiente (25 °C)?",
    options = listOf("Cloro (Cl)", "Flúor (F)", "Bromo (Br)", "Yodo (I)"),
    correctIndex = 2,
    explanation = "El Bromo (Br, Z=35) es un líquido rojo pardo a temperatura ambiente.",
  ),
  ChemChallengeQuestion(
    prompt = "Balancea la oxidación del hierro: __ Fe + __ O₂ → __ Fe₂O₃",
    options = listOf("2, 3, 1", "4, 3, 2", "3, 2, 1", "2, 2, 2"),
    correctIndex = 1,
    explanation = "4 Fe + 3 O₂ → 2 Fe₂O₃ iguala 4 Fe y 6 O en reactivos y productos.",
  ),
)

@Composable
fun ChemChallengeLabScreen(
  onRewardWeapon: (isFinalTier: Boolean) -> Unit,
  onReturnToBattle: () -> Unit,
) {
  var qIndex by remember { mutableIntStateOf(0) }
  var selectedOption by remember { mutableStateOf<Int?>(null) }
  var correctCount by remember { mutableIntStateOf(0) }
  var missionCompleted by remember { mutableStateOf(false) }

  val q = challengeBank[qIndex]

  Column(
    modifier = Modifier
      .fillMaxSize()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 14.dp, vertical = 10.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(16.dp),
      border = BorderStroke(1.5.dp, BlasterOrange),
    ) {
      Column(
        modifier = Modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text("DESAFÍO ESTEQUIMÉTRICO ${qIndex + 1}/${challengeBank.size}", style = MaterialTheme.typography.labelLarge, color = BlasterOrange)
          Text("ACIERTOS: $correctCount", style = MaterialTheme.typography.labelLarge, color = ChemEmerald)
        }

        if (missionCompleted) {
          Icon(Icons.Default.EmojiEvents, contentDescription = null, tint = HazardAmber, modifier = Modifier.size(44.dp))
          Text("¡ARSENAL QUÍMICO DESBLOQUEADO!", style = MaterialTheme.typography.headlineMedium, color = ChemEmerald)
          Text(
            text = "Completaste los retos con $correctCount/${challengeBank.size} aciertos. Tu soldado recibió armamento mejorado, escudo y salud en el campo de batalla.",
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary,
          )
          Button(
            onClick = onReturnToBattle,
            colors = ButtonDefaults.buttonColors(containerColor = ChemEmerald, contentColor = GunmetalDark),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Icon(Icons.Default.Bolt, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text("VOLVER AL COMBATE", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
          }
        } else {
          Text(q.prompt, style = MaterialTheme.typography.titleMedium, color = TextPrimary)

          q.options.forEachIndexed { idx, opt ->
            val answered = selectedOption != null
            val isCorrect = idx == q.correctIndex
            val isPicked = idx == selectedOption
            val borderCol = when {
              !answered -> BunkerBorder
              isCorrect -> ChemEmerald
              isPicked -> DangerCrimson
              else -> BunkerBorder
            }
            val bgCol = when {
              !answered -> BunkerElevated
              isCorrect -> ChemEmerald.copy(alpha = 0.16f)
              isPicked -> DangerCrimson.copy(alpha = 0.16f)
              else -> BunkerElevated
            }

            Surface(
              onClick = {
                if (selectedOption == null) {
                  selectedOption = idx
                  if (idx == q.correctIndex) {
                    correctCount += 1
                    onRewardWeapon(correctCount >= 3)
                  }
                }
              },
              color = bgCol,
              shape = RoundedCornerShape(12.dp),
              border = BorderStroke(1.5.dp, borderCol),
              modifier = Modifier
                .fillMaxWidth()
                .testTag("challenge_option_$idx"),
            ) {
              Text(
                text = opt,
                style = MaterialTheme.typography.labelLarge,
                color = TextPrimary,
                modifier = Modifier.padding(14.dp),
              )
            }
          }

          if (selectedOption != null) {
            val won = selectedOption == q.correctIndex
            Surface(
              color = (if (won) ChemEmerald else HazardAmber).copy(alpha = 0.12f),
              shape = RoundedCornerShape(10.dp),
            ) {
              Column(modifier = Modifier.padding(12.dp)) {
                Text(
                  text = if (won) "¡CORRECTO! Arma mejorada +400 PTS" else "REVISIÓN QUÍMICA:",
                  style = MaterialTheme.typography.labelLarge,
                  color = if (won) ChemEmerald else HazardAmber,
                )
                Spacer(Modifier.height(4.dp))
                Text(q.explanation, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
              }
            }

            Button(
              onClick = {
                if (qIndex < challengeBank.lastIndex) {
                  qIndex += 1
                  selectedOption = null
                } else {
                  missionCompleted = true
                }
              },
              colors = ButtonDefaults.buttonColors(containerColor = HazardAmber, contentColor = GunmetalDark),
              shape = RoundedCornerShape(12.dp),
              modifier = Modifier.fillMaxWidth(),
            ) {
              Text(if (qIndex < challengeBank.lastIndex) "SIGUIENTE RETO" else "FINALIZAR DESAFÍO", fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    }
  }
}

@Composable
fun ElementVaultLabScreen(
  collectedElements: Set<String>,
  maxAllowedAtomicNumber: Int = 118,
  bossesDefeatedCount: Int = 3,
) {
  var selectedCategory by remember { mutableStateOf<ElementCategory?>(null) }
  var showOnlyCollected by remember { mutableStateOf(false) }

  val categoriesToDisplay = remember(selectedCategory) {
    if (selectedCategory != null) listOf(selectedCategory!!) else ElementCategory.entries
  }

  val animatedProgress by animateFloatAsState(
    targetValue = (collectedElements.size / 118f).coerceIn(0f, 1f),
    animationSpec = tween(durationMillis = 650),
    label = "vault_progress",
  )
  val pulseTransition = rememberInfiniteTransition(label = "vault_pulse")
  val pulseAlpha by pulseTransition.animateFloat(
    initialValue = 0.55f,
    targetValue = 1f,
    animationSpec = infiniteRepeatable(tween(950), RepeatMode.Reverse),
    label = "vault_dot_alpha",
  )

  Column(
    modifier = Modifier
      .fillMaxSize()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 14.dp, vertical = 10.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(16.dp),
      border = BorderStroke(1.5.dp, PlasmaCyan),
    ) {
      Column(
        modifier = Modifier.padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Star, contentDescription = null, tint = HazardAmber)
            Spacer(Modifier.width(8.dp))
            Column {
              Text(
                text = "COLECCIÓN QUÍMICA (${collectedElements.size}/118)",
                style = MaterialTheme.typography.labelLarge,
                color = HazardAmber,
              )
              Text(
                text = bossTierDescription(bossesDefeatedCount),
                style = MaterialTheme.typography.labelSmall,
                color = ChemEmerald,
              )
            }
          }
          androidx.compose.material3.FilterChip(
            selected = showOnlyCollected,
            onClick = { showOnlyCollected = !showOnlyCollected },
            label = { Text(if (showOnlyCollected) "Solo conseguidos" else "Ver todos (118)") },
            colors = androidx.compose.material3.FilterChipDefaults.filterChipColors(
              selectedContainerColor = ChemEmerald,
              selectedLabelColor = GunmetalDark,
            ),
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
        Text(
          text = "Clasificación por familia y número atómico (Z). Captura cápsulas en la selva (habilitadas hasta Z=$maxAllowedAtomicNumber) para revelar partículas, valencias y oxidación.",
          style = MaterialTheme.typography.bodyMedium,
          color = TextSecondary,
        )
      }
    }

    // Fixed Category Classification Filter Bar
    androidx.compose.foundation.lazy.LazyRow(
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      item {
        androidx.compose.material3.FilterChip(
          selected = selectedCategory == null,
          onClick = { selectedCategory = null },
          label = { Text("Todas las familias (${collectedElements.size}/118)") },
          colors = androidx.compose.material3.FilterChipDefaults.filterChipColors(
            selectedContainerColor = PlasmaCyan,
            selectedLabelColor = GunmetalDark,
          ),
        )
      }
      items(ElementCategory.entries.size) { index ->
        val cat = ElementCategory.entries[index]
        val catElements = PeriodicElementsData.allElements.filter { it.category == cat }
        val catUnlocked = catElements.count { it.symbol in collectedElements }
        androidx.compose.material3.FilterChip(
          selected = selectedCategory == cat,
          onClick = { selectedCategory = if (selectedCategory == cat) null else cat },
          label = { Text("${cat.labelEs} ($catUnlocked/${catElements.size})") },
          colors = androidx.compose.material3.FilterChipDefaults.filterChipColors(
            selectedContainerColor = cat.color,
            selectedLabelColor = GunmetalDark,
          ),
        )
      }
    }

    // Organized Sections by Fixed Classification
    categoriesToDisplay.forEach { cat ->
      val allInCat = remember(cat) {
        PeriodicElementsData.allElements
          .filter { it.category == cat }
          .sortedBy { it.atomicNumber }
      }
      val visibleInCat = if (showOnlyCollected) {
        allInCat.filter { it.symbol in collectedElements }
      } else {
        allInCat
      }
      val unlockedCount = allInCat.count { it.symbol in collectedElements }

      if (visibleInCat.isNotEmpty() || !showOnlyCollected) {
        Surface(
          color = BunkerSurface,
          shape = RoundedCornerShape(14.dp),
          border = BorderStroke(1.2.dp, cat.color.copy(alpha = 0.65f)),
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
                Box(
                  modifier = Modifier
                    .size(10.dp)
                    .alpha(if (unlockedCount > 0) pulseAlpha else 0.45f)
                    .clip(androidx.compose.foundation.shape.CircleShape)
                    .background(cat.color),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                  text = cat.labelEs.uppercase(),
                  style = MaterialTheme.typography.labelLarge,
                  color = cat.color,
                )
              }
              Text(
                text = "$unlockedCount / ${allInCat.size} desbloqueados",
                style = MaterialTheme.typography.labelSmall,
                color = if (unlockedCount == allInCat.size) ChemEmerald else TextSecondary,
              )
            }

            visibleInCat.forEach { el ->
              val isCollected = el.symbol in collectedElements
              if (isCollected) {
                UnlockedVaultElementCard(el = el)
              } else {
                LockedVaultElementCard(
                  atomicNumber = el.atomicNumber,
                  categoryColor = cat.color,
                  requiresHigherBoss = el.atomicNumber > maxAllowedAtomicNumber,
                )
              }
            }
          }
        }
      }
    }

    if (showOnlyCollected && collectedElements.isEmpty()) {
      Surface(
        color = BunkerElevated,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BunkerBorder),
        modifier = Modifier.fillMaxWidth(),
      ) {
        Text(
          text = "Aún no has recolectado cápsulas elementales. Sal del laboratorio y derrota zombies en la selva.",
          style = MaterialTheme.typography.bodyMedium,
          color = TextMuted,
          modifier = Modifier.padding(14.dp),
        )
      }
    }
  }
}

@Composable
private fun UnlockedVaultElementCard(el: com.example.chemistry.ChemicalElement) {
  Surface(
    color = BunkerElevated,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, el.category.color.copy(alpha = 0.7f)),
    modifier = Modifier.fillMaxWidth(),
  ) {
    Column(
      modifier = Modifier.padding(12.dp),
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
          modifier = Modifier
            .size(48.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(el.category.color.copy(alpha = 0.2f))
            .border(1.5.dp, el.category.color, RoundedCornerShape(10.dp)),
          contentAlignment = Alignment.Center,
        ) {
          Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
              text = "${el.atomicNumber}",
              style = MaterialTheme.typography.labelSmall,
              color = el.category.color,
            )
            Text(
              text = el.symbol,
              style = MaterialTheme.typography.titleMedium,
              fontWeight = FontWeight.ExtraBold,
              color = TextPrimary,
            )
          }
        }
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Text("${el.atomicNumber}. ${el.nameEs}", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
            Spacer(Modifier.width(6.dp))
            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = ChemEmerald, modifier = Modifier.size(14.dp))
          }
          Text(
            text = "Masa: ${el.atomicMass} u • Config: ${el.electronConfig} • Estado: ${el.state25C}",
            style = MaterialTheme.typography.labelSmall,
            color = el.category.color,
          )
        }
      }

      // Atomic particles & chemical behavior row
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        VaultStatChip("Protones (p⁺)", "${el.protons}", Modifier.weight(1f))
        VaultStatChip("Electrones (e⁻)", "${el.electrons}", Modifier.weight(1f))
        VaultStatChip("Neutrones (n⁰)", "${el.neutrons}", Modifier.weight(1f))
        VaultStatChip("Valencias", el.valences, Modifier.weight(1.1f))
        VaultStatChip("Oxidación", el.oxidationStates, Modifier.weight(1.4f))
      }

      Text(
        text = "Electronegatividad: ${el.electronegativity?.toString() ?: "N/D"} • Grupo ${el.group}, Período ${el.period} — ${el.summaryEs}",
        style = MaterialTheme.typography.bodyMedium,
        color = TextSecondary,
      )
    }
  }
}

@Composable
private fun LockedVaultElementCard(
  atomicNumber: Int,
  categoryColor: androidx.compose.ui.graphics.Color,
  requiresHigherBoss: Boolean,
) {
  val bossRequirement = when {
    atomicNumber <= 54 -> "Vence a Dalton (Ol. 10)"
    atomicNumber <= 86 -> "Vence a Schrödinger (Ol. 20)"
    else -> "Vence a Bohr (Ol. 30)"
  }
  Surface(
    color = GunmetalDark.copy(alpha = 0.65f),
    shape = RoundedCornerShape(10.dp),
    border = BorderStroke(1.dp, BunkerBorder.copy(alpha = 0.4f)),
    modifier = Modifier
      .fillMaxWidth(),
  ) {
    Row(
      modifier = Modifier
        .padding(horizontal = 12.dp, vertical = 9.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
          modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(BunkerSurface.copy(alpha = 0.6f))
            .border(1.dp, categoryColor.copy(alpha = 0.25f), RoundedCornerShape(8.dp)),
          contentAlignment = Alignment.Center,
        ) {
          Icon(
            imageVector = Icons.Default.Lock,
            contentDescription = null,
            tint = if (requiresHigherBoss) HazardAmber.copy(alpha = 0.7f) else TextMuted.copy(alpha = 0.7f),
            modifier = Modifier.size(16.dp),
          )
        }
        Spacer(Modifier.width(10.dp))
        Column {
          Text(
            text = "Z = $atomicNumber",
            style = MaterialTheme.typography.labelLarge,
            color = TextMuted,
          )
          Text(
            text = if (requiresHigherBoss) bossRequirement else "Disponible en cápsulas de la selva",
            style = MaterialTheme.typography.labelSmall,
            color = if (requiresHigherBoss) HazardAmber.copy(alpha = 0.78f) else TextMuted.copy(alpha = 0.65f),
          )
        }
      }
      Text(
        text = if (requiresHigherBoss) "JEFE" else "PENDIENTE",
        style = MaterialTheme.typography.labelSmall,
        color = if (requiresHigherBoss) HazardAmber.copy(alpha = 0.75f) else TextMuted.copy(alpha = 0.6f),
      )
    }
  }
}

@Composable
private fun VaultStatChip(label: String, value: String, modifier: Modifier = Modifier) {
  Surface(
    color = GunmetalDark,
    shape = RoundedCornerShape(8.dp),
    modifier = modifier,
  ) {
    Column(modifier = Modifier.padding(horizontal = 6.dp, vertical = 5.dp)) {
      Text(label, style = MaterialTheme.typography.labelSmall, color = TextMuted, maxLines = 1)
      Text(value, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = TextPrimary, maxLines = 1)
    }
  }
}
