package com.example.labs

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoFixHigh
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.SuggestionChipDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.chemistry.BalanceOutcome
import com.example.chemistry.BalancedEquationResult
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

@Composable
fun EquationBalancerLabScreen(
  collectedElements: Set<String>,
) {
  val initialEq = remember(collectedElements) {
    if (setOf("H", "O").all { it in collectedElements }) "H2 + O2 -> H2O" else ""
  }
  var equationInput by remember { mutableStateOf(initialEq) }
  var outcome by remember { mutableStateOf<BalanceOutcome?>(if (initialEq.isNotEmpty()) ChemicalBalancer.balance(initialEq) else null) }
  var lockedElementsError by remember { mutableStateOf<List<String>>(emptyList()) }

  val unlockedQuickTokens = remember(collectedElements) {
    val base = mutableListOf(" + ", " -> ", "(", ")", "2", "3")
    if ("H" in collectedElements && "O" in collectedElements) base += "H2O"
    if ("O" in collectedElements) base += "O2"
    if ("H" in collectedElements) base += "H2"
    if ("C" in collectedElements && "O" in collectedElements) base += "CO2"
    if ("H" in collectedElements && "Cl" in collectedElements) base += "HCl"
    if ("Na" in collectedElements && "O" in collectedElements && "H" in collectedElements) base += "NaOH"
    base
  }

  fun attemptBalance(rawEq: String) {
    val used = ChemicalBalancer.extractElementsFromEquation(rawEq)
    val missing = (used - collectedElements).sorted()
    if (missing.isNotEmpty()) {
      lockedElementsError = missing
      outcome = null
    } else if (rawEq.isBlank()) {
      lockedElementsError = emptyList()
      outcome = BalanceOutcome.Error("Escribe una ecuación química usando tus elementos conseguidos.")
    } else {
      lockedElementsError = emptyList()
      outcome = ChemicalBalancer.balance(rawEq)
    }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 14.dp, vertical = 10.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    // Unlocked Elements Inventory Strip
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(12.dp),
      border = BorderStroke(1.dp, PlasmaCyan.copy(alpha = 0.5f)),
      modifier = Modifier.fillMaxWidth(),
    ) {
      Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = "ELEMENTOS DISPONIBLES PARA BALANCEO (${collectedElements.size})",
          style = MaterialTheme.typography.labelSmall,
          color = PlasmaCyan,
        )
        Text(
          text = if (collectedElements.isEmpty()) {
            "Ninguno aún. Recoge cápsulas elementales derrotando zombies en la selva."
          } else {
            collectedElements.sorted().joinToString(" • ")
          },
          style = MaterialTheme.typography.bodyMedium,
          color = if (collectedElements.isEmpty()) DangerCrimson else ChemEmerald,
        )
      }
    }

    // Input Panel
    Surface(
      color = BunkerSurface,
      shape = RoundedCornerShape(16.dp),
      border = BorderStroke(1.5.dp, HazardAmber.copy(alpha = 0.7f)),
    ) {
      Column(
        modifier = Modifier.padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Text(
          text = "MOTOR DE BALANCEO AUTOMÁTICO (GAUSS-JORDAN)",
          style = MaterialTheme.typography.labelLarge,
          color = HazardAmber,
        )
        OutlinedTextField(
          value = equationInput,
          onValueChange = { equationInput = it },
          label = { Text("Ecuación química (solo elementos conseguidos)") },
          placeholder = { Text("Ej: H2 + O2 -> H2O") },
          trailingIcon = {
            if (equationInput.isNotEmpty()) {
              IconButton(onClick = { equationInput = "" }) {
                Icon(Icons.Default.Clear, contentDescription = "Limpiar ecuación", tint = TextSecondary)
              }
            }
          },
          textStyle = MaterialTheme.typography.labelLarge.copy(fontSize = 15.sp),
          singleLine = true,
          colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = HazardAmber,
            unfocusedBorderColor = BunkerBorder,
            focusedContainerColor = BunkerElevated,
            unfocusedContainerColor = BunkerElevated,
            focusedTextColor = TextPrimary,
            unfocusedTextColor = TextPrimary,
          ),
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("balancer_input"),
        )

        // Quick formula tokens row (only tokens from collected elements!)
        Row(
          modifier = Modifier.horizontalScroll(rememberScrollState()),
          horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          unlockedQuickTokens.forEach { tok ->
            SuggestionChip(
              onClick = { equationInput += tok },
              label = { Text(tok.trim().ifEmpty { tok }, style = MaterialTheme.typography.labelSmall) },
              colors = SuggestionChipDefaults.suggestionChipColors(
                containerColor = BunkerElevated,
                labelColor = PlasmaCyan,
              ),
            )
          }
        }

        Button(
          onClick = { attemptBalance(equationInput) },
          colors = ButtonDefaults.buttonColors(containerColor = HazardAmber, contentColor = GunmetalDark),
          shape = RoundedCornerShape(12.dp),
          modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .testTag("balance_submit_button"),
        ) {
          Icon(Icons.Default.AutoFixHigh, contentDescription = null)
          Spacer(Modifier.width(8.dp))
          Text("BALANCEAR AUTOMÁTICAMENTE", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.ExtraBold)
        }
      }
    }

    // Preset Equations (only allow unlocked presets; hide details of locked presets!)
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
      Text("REACCIONES DE PRUEBA", style = MaterialTheme.typography.labelSmall, color = TextMuted)
      LazyRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(vertical = 2.dp),
      ) {
        items(ChemicalBalancer.presetEquations) { (title, eq) ->
          val reqElements = ChemicalBalancer.extractElementsFromEquation(eq)
          val isUnlocked = reqElements.isNotEmpty() && reqElements.all { it in collectedElements }
          AssistChip(
            onClick = {
              if (isUnlocked) {
                equationInput = eq
                attemptBalance(eq)
              } else {
                lockedElementsError = (reqElements - collectedElements).sorted()
                outcome = null
              }
            },
            leadingIcon = {
              if (!isUnlocked) {
                Icon(Icons.Default.Lock, contentDescription = "Bloqueado", tint = DangerCrimson, modifier = Modifier.size(16.dp))
              }
            },
            label = {
              Text(
                text = if (isUnlocked) title else "$title (Bloqueado)",
                style = MaterialTheme.typography.labelSmall,
              )
            },
            colors = AssistChipDefaults.assistChipColors(
              containerColor = BunkerSurface,
              labelColor = if (isUnlocked) TextPrimary else TextMuted,
            ),
            border = BorderStroke(1.dp, if (isUnlocked) ChemEmerald.copy(alpha = 0.6f) else BunkerBorder),
          )
        }
      }
    }

    // Locked Elements Error
    if (lockedElementsError.isNotEmpty()) {
      Surface(
        color = DangerCrimson.copy(alpha = 0.14f),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.5.dp, DangerCrimson),
        modifier = Modifier.fillMaxWidth(),
      ) {
        Row(
          modifier = Modifier.padding(14.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Icon(Icons.Default.Lock, contentDescription = null, tint = DangerCrimson)
          Spacer(Modifier.width(10.dp))
          Column {
            Text(
              text = "REACCIÓN BLOQUEADA",
              style = MaterialTheme.typography.labelLarge,
              color = DangerCrimson,
            )
            Text(
              text = "No puedes balancear ecuaciones con elementos que aún no consigues en combate. Recoge más cápsulas en la selva (faltan ${lockedElementsError.size} elemento(s)).",
              style = MaterialTheme.typography.bodyMedium,
              color = TextPrimary,
            )
          }
        }
      }
    }

    // Outcome Card
    when (val res = outcome) {
      null -> Unit
      is BalanceOutcome.Error -> {
        Surface(
          color = DangerCrimson.copy(alpha = 0.14f),
          shape = RoundedCornerShape(14.dp),
          border = BorderStroke(1.5.dp, DangerCrimson),
          modifier = Modifier.fillMaxWidth(),
        ) {
          Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Icon(Icons.Default.Warning, contentDescription = null, tint = DangerCrimson)
            Spacer(Modifier.width(10.dp))
            Text(res.message, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
          }
        }
      }
      is BalanceOutcome.Success -> {
        BalancedResultCard(res.result)
      }
    }
  }
}

@Composable
private fun BalancedResultCard(result: BalancedEquationResult) {
  Surface(
    color = BunkerSurface,
    shape = RoundedCornerShape(16.dp),
    border = BorderStroke(1.5.dp, ChemEmerald),
    modifier = Modifier
      .fillMaxWidth()
      .testTag("balancer_result_card"),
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
        Row(verticalAlignment = Alignment.CenterVertically) {
          Icon(Icons.Default.CheckCircle, contentDescription = null, tint = ChemEmerald, modifier = Modifier.size(18.dp))
          Spacer(Modifier.width(6.dp))
          Text("ECUACIÓN BALANCEADA", style = MaterialTheme.typography.labelLarge, color = ChemEmerald)
        }
        Surface(
          color = PlasmaCyan.copy(alpha = 0.15f),
          shape = RoundedCornerShape(8.dp),
        ) {
          Text(
            text = result.reactionType,
            style = MaterialTheme.typography.labelSmall,
            color = PlasmaCyan,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
          )
        }
      }

      // Highlighted Equation Display
      Surface(
        color = GunmetalDark,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, BunkerBorder),
        modifier = Modifier.fillMaxWidth(),
      ) {
        val annotated = buildAnnotatedString {
          result.reactants.forEachIndexed { idx, term ->
            if (idx > 0) append(" + ")
            if (term.coefficient > 1) {
              withStyle(SpanStyle(color = HazardAmber, fontWeight = FontWeight.ExtraBold)) {
                append("${term.coefficient}")
              }
            }
            withStyle(SpanStyle(color = TextPrimary, fontWeight = FontWeight.Bold)) {
              append(term.formula)
            }
          }
          withStyle(SpanStyle(color = ChemEmerald, fontWeight = FontWeight.Bold)) {
            append("  →  ")
          }
          result.products.forEachIndexed { idx, term ->
            if (idx > 0) append(" + ")
            if (term.coefficient > 1) {
              withStyle(SpanStyle(color = HazardAmber, fontWeight = FontWeight.ExtraBold)) {
                append("${term.coefficient}")
              }
            }
            withStyle(SpanStyle(color = TextPrimary, fontWeight = FontWeight.Bold)) {
              append(term.formula)
            }
          }
        }
        Text(
          text = annotated,
          style = MaterialTheme.typography.titleLarge.copy(fontSize = 19.sp),
          modifier = Modifier.padding(14.dp),
        )
      }

      // Atom Conservation Table
      Text("VERIFICACIÓN POR ELEMENTO", style = MaterialTheme.typography.labelSmall, color = TextMuted)
      Surface(
        color = BunkerElevated,
        shape = RoundedCornerShape(10.dp),
      ) {
        Column(modifier = Modifier.padding(10.dp)) {
          Row(modifier = Modifier.fillMaxWidth()) {
            Text("Elemento", style = MaterialTheme.typography.labelSmall, color = TextMuted, modifier = Modifier.weight(1.4f))
            Text("Reactivos", style = MaterialTheme.typography.labelSmall, color = TextMuted, modifier = Modifier.weight(1f))
            Text("Productos", style = MaterialTheme.typography.labelSmall, color = TextMuted, modifier = Modifier.weight(1f))
            Text("Estado", style = MaterialTheme.typography.labelSmall, color = TextMuted, modifier = Modifier.weight(0.6f))
          }
          HorizontalDivider(color = BunkerBorder, modifier = Modifier.padding(vertical = 6.dp))
          result.elementChecks.forEach { check ->
            Row(
              modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 3.dp),
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Text("${check.symbol} (${check.elementName})", style = MaterialTheme.typography.bodyMedium, color = TextPrimary, modifier = Modifier.weight(1.4f))
              Text("${check.reactantCount}", style = MaterialTheme.typography.labelLarge, color = HazardAmber, modifier = Modifier.weight(1f))
              Text("${check.productCount}", style = MaterialTheme.typography.labelLarge, color = HazardAmber, modifier = Modifier.weight(1f))
              Text("✓", style = MaterialTheme.typography.labelLarge, color = ChemEmerald, modifier = Modifier.weight(0.6f))
            }
          }
        }
      }

      // Step-by-step explanation
      Text("ANÁLISIS ESTEQUIMÉTRICO", style = MaterialTheme.typography.labelSmall, color = TextMuted)
      Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        result.explanationSteps.forEach { step ->
          Text(step, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
        }
      }
    }
  }
}
