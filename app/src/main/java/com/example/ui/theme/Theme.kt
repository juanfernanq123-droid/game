package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val MetalChemColorScheme =
  darkColorScheme(
    primary = ChemEmerald,
    onPrimary = GunmetalDark,
    primaryContainer = ChemEmeraldDim,
    onPrimaryContainer = TextPrimary,
    secondary = HazardAmber,
    onSecondary = GunmetalDark,
    secondaryContainer = HazardAmberDim,
    onSecondaryContainer = TextPrimary,
    tertiary = PlasmaCyan,
    onTertiary = GunmetalDark,
    background = GunmetalDark,
    onBackground = TextPrimary,
    surface = BunkerSurface,
    onSurface = TextPrimary,
    surfaceVariant = BunkerElevated,
    onSurfaceVariant = TextSecondary,
    outline = BunkerBorder,
    error = DangerCrimson,
    onError = TextPrimary,
  )

@Composable
fun MetalChemTheme(content: @Composable () -> Unit) {
  MaterialTheme(colorScheme = MetalChemColorScheme, typography = Typography, content = content)
}
