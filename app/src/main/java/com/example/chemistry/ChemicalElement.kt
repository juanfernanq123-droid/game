package com.example.chemistry

import androidx.compose.ui.graphics.Color
import com.example.ui.theme.CatActinide
import com.example.ui.theme.CatAlkali
import com.example.ui.theme.CatAlkalineEarth
import com.example.ui.theme.CatHalogen
import com.example.ui.theme.CatLanthanide
import com.example.ui.theme.CatMetalloid
import com.example.ui.theme.CatNobleGas
import com.example.ui.theme.CatNonMetal
import com.example.ui.theme.CatPostTransition
import com.example.ui.theme.CatTransition
import kotlin.math.roundToInt

enum class ElementCategory(val labelEs: String, val color: Color) {
  NO_METALES("No metales reactivos", CatNonMetal),
  GASES_NOBLES("Gases nobles", CatNobleGas),
  ALCALINOS("Metales alcalinos", CatAlkali),
  ALCALINOTERREOS("Alcalinotérreos", CatAlkalineEarth),
  METALOIDES("Metaloides", CatMetalloid),
  HALOGENOS("Halógenos", CatHalogen),
  TRANSICION("Metales de transición", CatTransition),
  POST_TRANSICION("Otros metales", CatPostTransition),
  LANTANIDOS("Lantánidos", CatLanthanide),
  ACTINIDOS("Actínidos", CatActinide),
}

data class ChemicalElement(
  val atomicNumber: Int,
  val symbol: String,
  val nameEs: String,
  val atomicMass: Double,
  val category: ElementCategory,
  val group: Int,
  val period: Int,
  val gridRow: Int,
  val gridCol: Int,
  val state25C: String,
  val electronConfig: String,
  val electronegativity: Double?,
  val summaryEs: String,
) {
  val protons: Int
    get() = atomicNumber

  val electrons: Int
    get() = atomicNumber

  val neutrons: Int
    get() = (atomicMass.roundToInt() - atomicNumber).coerceAtLeast(0)

  val valences: String
    get() = atomicValenceAndOxidation(atomicNumber, group, category).first

  val oxidationStates: String
    get() = atomicValenceAndOxidation(atomicNumber, group, category).second
}

private fun atomicValenceAndOxidation(
  z: Int,
  group: Int,
  category: ElementCategory,
): Pair<String, String> =
  when (z) {
    1 -> "1" to "+1, -1"
    2 -> "0" to "0"
    3, 11, 19, 37, 55, 87 -> "1" to "+1"
    4, 12, 20, 38, 56, 88 -> "2" to "+2"
    5 -> "3" to "+3"
    6 -> "2, 4" to "-4, +2, +4"
    7 -> "3, 5" to "-3, +1, +2, +3, +4, +5"
    8 -> "2" to "-2, -1"
    9 -> "1" to "-1"
    10, 18 -> "0" to "0"
    13, 31, 49 -> "3" to "+3"
    14, 32 -> "2, 4" to "-4, +2, +4"
    15, 33, 51 -> "3, 5" to "-3, +3, +5"
    16, 34, 52 -> "2, 4, 6" to "-2, +2, +4, +6"
    17, 35 -> "1, 3, 5, 7" to "-1, +1, +3, +5, +7"
    21, 39 -> "3" to "+3"
    22, 40, 72 -> "2, 3, 4" to "+2, +3, +4"
    23, 41, 73 -> "2, 3, 4, 5" to "+2, +3, +4, +5"
    24 -> "2, 3, 6" to "+2, +3, +6"
    25 -> "2, 3, 4, 6, 7" to "+2, +3, +4, +6, +7"
    26, 27, 28 -> "2, 3" to "+2, +3"
    29 -> "1, 2" to "+1, +2"
    30, 48 -> "2" to "+2"
    36 -> "0, 2" to "0, +2"
    42, 74 -> "2, 4, 6" to "+2, +4, +6"
    43, 75 -> "4, 7" to "+4, +7"
    44, 76 -> "3, 4, 8" to "+3, +4, +8"
    45, 77 -> "3, 4" to "+3, +4"
    46, 78 -> "2, 4" to "+2, +4"
    47 -> "1" to "+1"
    50, 82 -> "2, 4" to "+2, +4"
    53 -> "1, 3, 5, 7" to "-1, +1, +5, +7"
    54 -> "0, 2, 4, 6" to "0, +2, +4, +6"
    58 -> "3, 4" to "+3, +4"
    63, 70 -> "2, 3" to "+2, +3"
    65 -> "3, 4" to "+3, +4"
    79 -> "1, 3" to "+1, +3"
    80 -> "1, 2" to "+1, +2"
    81 -> "1, 3" to "+1, +3"
    83 -> "3, 5" to "+3, +5"
    84 -> "2, 4" to "-2, +2, +4"
    85 -> "1, 3, 5" to "-1, +1, +5"
    86 -> "0, 2" to "0, +2"
    90 -> "4" to "+4"
    91 -> "4, 5" to "+4, +5"
    92, 93, 94, 95 -> "3, 4, 5, 6" to "+3, +4, +5, +6"
    else -> when (category) {
      ElementCategory.GASES_NOBLES -> "0" to "0"
      ElementCategory.ALCALINOS -> "1" to "+1"
      ElementCategory.ALCALINOTERREOS -> "2" to "+2"
      ElementCategory.LANTANIDOS -> "3" to "+3"
      ElementCategory.ACTINIDOS -> "3, 4" to "+3, +4"
      ElementCategory.HALOGENOS -> "1, 3, 5" to "-1, +1, +5"
      ElementCategory.POST_TRANSICION -> when (group) {
        13 -> "3" to "+3"
        14 -> "2, 4" to "+2, +4"
        15 -> "3, 5" to "+3, +5"
        else -> "2, 4" to "+2, +4"
      }
      else -> when (group) {
        3 -> "3" to "+3"
        4 -> "4" to "+4"
        5 -> "5" to "+5"
        6 -> "3, 6" to "+3, +6"
        7 -> "4, 7" to "+4, +7"
        8 -> "3, 4, 8" to "+3, +4, +8"
        9 -> "3" to "+3"
        10 -> "2, 4" to "+2, +4"
        11 -> "1, 3" to "+1, +3"
        12 -> "2" to "+2"
        else -> "2, 3" to "+2, +3"
      }
    }
  }

