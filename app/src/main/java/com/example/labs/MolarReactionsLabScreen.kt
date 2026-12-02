package com.example.labs

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Science
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.chemistry.BalanceOutcome
import com.example.chemistry.ChemicalBalancer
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

private data class MixtureRecipe(
  val title: String,
  val equation: String,
  val productFormula: String,
  val resultNote: String,
)

@Composable
fun MolarReactionsLabScreen(
  collectedElements: Set<String>,
) {
  val initialFormula = remember(collectedElements) {
    if (setOf("H", "O").all { it in collectedElements }) "H2O" else ""
  }
  var formulaInput by remember { mutableStateOf(initialFormula) }
  var completedMixtures by remember { mutableStateOf<Set<String>>(emptySet()) }

  val sampleFormulas = listOf("H2O", "H2O2", "H2SO4", "C6H12O6", "Ca(OH)2", "Al2(SO4)3", "NaCl", "Fe2O3")
  val synthesisPairs = remember {
    listOf(
      MixtureRecipe("Agua (Síntesis H₂ + O₂)", "H2 + O2 -> H2O", "H2O", "Mezcla exotérmica limpia que genera agua destilada."),
      MixtureRecipe("Peróxido de Hidrógeno", "H2 + O2 -> H2O2", "H2O2", "Solución antiséptica oxidante."),
      MixtureRecipe("Sal Común (Na + Cl)", "Na + Cl2 -> NaCl", "NaCl", "Cristalización iónica de cloruro de sodio."),
      MixtureRecipe("Óxido Férrico (Fe + O)", "Fe + O2 -> Fe2O3", "Fe2O3", "Oxidación metálica formando hematita."),
      MixtureRecipe("Ácido Clorhídrico + Magnesio", "Mg + HCl -> MgCl2 + H2", "MgCl2", "Liberación efervescente de hidrógeno gaseoso."),
      MixtureRecipe("Combustión de Metano", "CH4 + O2 -> CO2 + H2O", "CO2", "Reacción completa de hidrocarburo."),
    )
  }

  val usedElements = remember(formulaInput) { ChemicalBalancer.extractElementsFromFormula(formulaInput) }
  val missingFormulaElements = remember(usedElements, collectedElements) {
    (usedElements - collectedElements).sorted()
  }
  val canInspectFormula = formulaInput.isNotBlank() && usedElements.isNotEmpty() && missingFormulaElements.isEmpty()
  val molarResult = remember(formulaInput, canInspectFormula) {
    if (canInspectFormula) ChemicalBalancer.calculateMolarMass(formulaInput) else null
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 14.dp, vertical = 10.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    // Progression notice
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(12.dp),
      border = BorderStroke(1.dp, ChemEmerald.copy(alpha = 0.55f)),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = "ELEMENTOS DISPONIBLES PARA MEZCLAS (${collectedElements.size})",
          style = MaterialTheme.typography.labelSmall,
          color = ChemEmerald,
        )
        Text(
          text = if (collectedElements.isEmpty()) {
            "Sin elementos aún. Recoge cápsulas en la selva para calcular masas o hacer mezclas."
          } else {
            collectedElements.sorted().joinToString(" • ")
          },
          style = MaterialTheme.typography.bodyMedium,
          color = if (collectedElements.isEmpty()) DangerCrimson else TextPrimary,
        )
      }
    }

    // Molar Mass Calculator Card
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(16.dp),
      border = BorderStroke(1.5.dp, ChemEmerald.copy(alpha = 0.7f)),
    ) {
      Column(
        modifier = Modifier.padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Text("CALCULADORA DE MASA MOLAR Y COMPOSICIÓN %", style = MaterialTheme.typography.labelLarge, color = ChemEmerald)
        OutlinedTextField(
          value = formulaInput,
          onValueChange = { formulaInput = it },
          label = { Text("Fórmula química (solo con elementos conseguidos)") },
          placeholder = { Text("Ej: H2O") },
          singleLine = true,
          textStyle = MaterialTheme.typography.labelLarge.copy(fontSize = 16.sp),
          colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = ChemEmerald,
            unfocusedBorderColor = BunkerBorder,
            focusedContainerColor = BunkerElevated,
            unfocusedContainerColor = BunkerElevated,
            focusedTextColor = TextPrimary,
            unfocusedTextColor = TextPrimary,
          ),
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("molar_formula_input"),
        )

        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          items(sampleFormulas) { f ->
            val req = ChemicalBalancer.extractElementsFromFormula(f)
            val unlocked = req.isNotEmpty() && req.all { it in collectedElements }
            AssistChip(
              onClick = {
                formulaInput = if (unlocked) f else f
              },
              leadingIcon = {
                if (!unlocked) {
                  Icon(Icons.Default.Lock, contentDescription = "Bloqueado", tint = DangerCrimson, modifier = Modifier.size(14.dp))
                }
              },
              label = {
                Text(
                  text = if (unlocked) ChemicalBalancer.formatFormulaWithSubscripts(f) else "Bloqueado",
                  style = MaterialTheme.typography.labelSmall,
                )
              },
              colors = AssistChipDefaults.assistChipColors(
                containerColor = BunkerElevated,
                labelColor = if (unlocked) ChemEmerald else TextMuted,
              ),
              border = BorderStroke(1.dp, if (unlocked) ChemEmerald.copy(alpha = 0.5f) else BunkerBorder),
            )
          }
        }

        if (missingFormulaElements.isNotEmpty()) {
          Surface(
            color = DangerCrimson.copy(alpha = 0.14f),
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, DangerCrimson),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
              Icon(Icons.Default.Lock, contentDescription = null, tint = DangerCrimson)
              Spacer(Modifier.width(8.dp))
              Text(
                text = "No puedes ver la masa molar ni realizar análisis con elementos que aún no consigues en la selva.",
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary,
              )
            }
          }
        } else if (molarResult == null) {
          Text(
            text = "Ingresa una fórmula válida usando tus elementos conseguidos (ej. H2O).",
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary,
          )
        } else {
          Surface(
            color = GunmetalDark,
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, BunkerBorder),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Row(
              modifier = Modifier.padding(14.dp),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column {
                Text(molarResult.formula, style = MaterialTheme.typography.headlineMedium, color = TextPrimary)
                Text("Masa molar total", style = MaterialTheme.typography.labelSmall, color = TextMuted)
              }
              Text(
                text = String.format(Locale.US, "%.3f g/mol", molarResult.totalMolarMass),
                style = MaterialTheme.typography.headlineMedium,
                color = ChemEmerald,
              )
            }
          }

          molarResult.breakdown.forEach { item ->
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
              ) {
                Text(
                  text = "${item.symbol} (${item.nameEs}) ×${item.count}",
                  style = MaterialTheme.typography.bodyMedium,
                  color = TextPrimary,
                )
                Text(
                  text = String.format(Locale.US, "%.2f g/mol (%.1f%%)", item.subtotalMass, item.percentage),
                  style = MaterialTheme.typography.labelSmall,
                  color = HazardAmber,
                )
              }
              LinearProgressIndicator(
                progress = { (item.percentage / 100.0).toFloat().coerceIn(0f, 1f) },
                modifier = Modifier
                  .fillMaxWidth()
                  .height(6.dp)
                  .clip(RoundedCornerShape(3.dp)),
                color = PlasmaCyan,
                trackColor = BunkerElevated,
              )
            }
          }
        }
      }
    }

    // Local Mixture Synthesizer (no jumping to another lab!)
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(16.dp),
      border = BorderStroke(1.5.dp, PlasmaCyan.copy(alpha = 0.6f)),
    ) {
      Column(
        modifier = Modifier.padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Icon(Icons.Default.Science, contentDescription = null, tint = PlasmaCyan)
          Spacer(Modifier.width(8.dp))
          Text("SINTETIZADOR DE MEZCLAS Y REACCIONES", style = MaterialTheme.typography.labelLarge, color = PlasmaCyan)
        }
        Text(
          text = "Solo puedes sintetizar y ver detalles de mezclas cuyos elementos ya hayas conseguido en la selva:",
          style = MaterialTheme.typography.bodyMedium,
          color = TextSecondary,
        )
        synthesisPairs.forEach { recipe ->
          val req = ChemicalBalancer.extractElementsFromEquation(recipe.equation)
          val isUnlocked = req.isNotEmpty() && req.all { it in collectedElements }
          val isMixed = recipe.title in completedMixtures

          Surface(
            color = BunkerElevated,
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, if (isUnlocked) PlasmaCyan.copy(alpha = 0.45f) else BunkerBorder),
            modifier = Modifier.fillMaxWidth(),
          ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Column(modifier = Modifier.weight(1f)) {
                  Text(
                    text = if (isUnlocked) recipe.title else "${recipe.title} (Bloqueada)",
                    style = MaterialTheme.typography.labelLarge,
                    color = if (isUnlocked) HazardAmber else TextMuted,
                  )
                  Text(
                    text = if (isUnlocked) {
                      val balanced = ChemicalBalancer.balance(recipe.equation)
                      if (balanced is BalanceOutcome.Success) balanced.result.formattedEquation else recipe.equation
                    } else {
                      "Faltan ${(req - collectedElements).size} elemento(s) por conseguir en combate"
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (isUnlocked) TextPrimary else TextMuted,
                  )
                }

                if (isUnlocked) {
                  Button(
                    onClick = {
                      completedMixtures = completedMixtures + recipe.title
                      formulaInput = recipe.productFormula
                    },
                    colors = ButtonDefaults.buttonColors(
                      containerColor = if (isMixed) ChemEmerald else PlasmaCyan,
                      contentColor = GunmetalDark,
                    ),
                    shape = RoundedCornerShape(8.dp),
                  ) {
                    Text(if (isMixed) "MEZCLADO ✓" else "MEZCLAR", fontWeight = FontWeight.Bold)
                  }
                } else {
                  Icon(Icons.Default.Lock, contentDescription = "Mezcla bloqueada", tint = DangerCrimson)
                }
              }

              if (isUnlocked && isMixed) {
                val productMass = ChemicalBalancer.calculateMolarMass(recipe.productFormula)
                Row(verticalAlignment = Alignment.CenterVertically) {
                  Icon(Icons.Default.CheckCircle, contentDescription = null, tint = ChemEmerald, modifier = Modifier.size(16.dp))
                  Spacer(Modifier.width(6.dp))
                  Text(
                    text = "${recipe.resultNote} (${productMass?.let { String.format(Locale.US, "%.2f g/mol", it.totalMolarMass) } ?: ""})",
                    style = MaterialTheme.typography.labelSmall,
                    color = ChemEmerald,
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
