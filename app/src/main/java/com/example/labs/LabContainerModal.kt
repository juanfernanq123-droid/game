package com.example.labs

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.game.GameUiState
import com.example.game.LabType
import com.example.ui.theme.BunkerBorder
import com.example.ui.theme.BunkerSurface
import com.example.ui.theme.GunmetalDark
import com.example.ui.theme.TextPrimary

@Composable
fun LabContainerModal(
  labType: LabType,
  gameState: GameUiState,
  onClose: () -> Unit,
  onRewardWeapon: (Boolean) -> Unit,
) {
  BackHandler { onClose() }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(GunmetalDark.copy(alpha = 0.96f))
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .onPreviewKeyEvent { ev ->
        if (ev.type == KeyEventType.KeyDown && ev.key == Key.Escape) {
          onClose()
          true
        } else {
          false
        }
      },
  ) {
    Column(modifier = Modifier.fillMaxSize()) {
      // Tactical Lab Header Bar
      Surface(
        color = BunkerSurface,
        border = BorderStroke(1.dp, BunkerBorder),
        modifier = Modifier.fillMaxWidth(),
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 10.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
            IconButton(
              onClick = onClose,
              modifier = Modifier.testTag("lab_back_button"),
            ) {
              Icon(
                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                contentDescription = "Volver al mapa",
                tint = labType.accentColor,
              )
            }
            Spacer(Modifier.width(4.dp))
            Column {
              Surface(
                color = labType.accentColor.copy(alpha = 0.16f),
                shape = RoundedCornerShape(6.dp),
              ) {
                Text(
                  text = labType.code,
                  style = MaterialTheme.typography.labelSmall,
                  color = labType.accentColor,
                  modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                )
              }
              Text(
                text = labType.title,
                style = MaterialTheme.typography.titleLarge,
                color = TextPrimary,
              )
            }
          }

          Surface(
            onClick = onClose,
            color = labType.accentColor.copy(alpha = 0.18f),
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, labType.accentColor),
            modifier = Modifier.testTag("lab_exit_chip"),
          ) {
            Row(
              modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Icon(Icons.Default.Close, contentDescription = "Salir del laboratorio", tint = labType.accentColor)
              Spacer(Modifier.width(4.dp))
              Text("SALIR [ESC]", style = MaterialTheme.typography.labelSmall, color = labType.accentColor)
            }
          }
        }
      }

      // Active Lab Content (strictly isolated: player must exit and walk manually to switch labs)
      Box(modifier = Modifier.weight(1f)) {
        when (labType) {
          LabType.PERIODIC_TABLE ->
            PeriodicTableLabScreen(
              collectedElements = gameState.collectedElements,
              maxAllowedAtomicNumber = gameState.maxAllowedAtomicNumber,
              bossesDefeatedCount = gameState.bossesDefeatedCount,
            )
          LabType.BALANCER ->
            EquationBalancerLabScreen(
              collectedElements = gameState.collectedElements,
            )
          LabType.REACTIONS_MOLAR ->
            MolarReactionsLabScreen(
              collectedElements = gameState.collectedElements,
            )
          LabType.CHEM_CHALLENGE ->
            ChemChallengeLabScreen(
              onRewardWeapon = onRewardWeapon,
              onReturnToBattle = onClose,
            )
          LabType.ELEMENT_VAULT ->
            ElementVaultLabScreen(
              collectedElements = gameState.collectedElements,
              maxAllowedAtomicNumber = gameState.maxAllowedAtomicNumber,
              bossesDefeatedCount = gameState.bossesDefeatedCount,
            )
        }
      }
    }
  }
}
