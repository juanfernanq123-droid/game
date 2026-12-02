package com.example.chemistry

import java.math.BigInteger
import kotlin.math.abs

data class BalancedTerm(
  val coefficient: Int,
  val formula: String,
  val atoms: Map<String, Int>,
)

data class ElementCountCheck(
  val symbol: String,
  val elementName: String,
  val reactantCount: Int,
  val productCount: Int,
)

data class BalancedEquationResult(
  val reactants: List<BalancedTerm>,
  val products: List<BalancedTerm>,
  val formattedEquation: String,
  val elementChecks: List<ElementCountCheck>,
  val reactionType: String,
  val explanationSteps: List<String>,
)

data class MolarMassBreakdown(
  val symbol: String,
  val nameEs: String,
  val count: Int,
  val atomicMass: Double,
  val subtotalMass: Double,
  val percentage: Double,
)

data class MolarMassResult(
  val formula: String,
  val totalMolarMass: Double,
  val breakdown: List<MolarMassBreakdown>,
)

sealed interface BalanceOutcome {
  data class Success(val result: BalancedEquationResult) : BalanceOutcome

  data class Error(val message: String) : BalanceOutcome
}

private data class Fraction(val num: BigInteger, val den: BigInteger) {
  companion object {
    val ZERO = Fraction(BigInteger.ZERO, BigInteger.ONE)
    val ONE = Fraction(BigInteger.ONE, BigInteger.ONE)

    fun of(n: Long): Fraction = Fraction(BigInteger.valueOf(n), BigInteger.ONE)
  }

  fun normalized(): Fraction {
    if (den == BigInteger.ZERO) throw ArithmeticException("Division by zero")
    if (num == BigInteger.ZERO) return ZERO
    val sign = if (den < BigInteger.ZERO) -1 else 1
    val n = if (sign < 0) num.negate() else num
    val d = if (sign < 0) den.negate() else den
    val g = n.abs().gcd(d)
    return Fraction(n / g, d / g)
  }

  operator fun plus(other: Fraction): Fraction =
    Fraction(num * other.den + other.num * den, den * other.den).normalized()

  operator fun minus(other: Fraction): Fraction =
    Fraction(num * other.den - other.num * den, den * other.den).normalized()

  operator fun times(other: Fraction): Fraction =
    Fraction(num * other.num, den * other.den).normalized()

  operator fun div(other: Fraction): Fraction =
    Fraction(num * other.den, den * other.num).normalized()

  fun negate(): Fraction = Fraction(num.negate(), den).normalized()
}

object ChemicalBalancer {
  private val subscriptMap =
    mapOf(
      '₀' to '0',
      '₁' to '1',
      '₂' to '2',
      '₃' to '3',
      '₄' to '4',
      '₅' to '5',
      '₆' to '6',
      '₇' to '7',
      '₈' to '8',
      '₉' to '9',
    )

  private val toSubscriptMap =
    mapOf(
      '0' to '₀',
      '1' to '₁',
      '2' to '₂',
      '3' to '₃',
      '4' to '₄',
      '5' to '₅',
      '6' to '₆',
      '7' to '₇',
      '8' to '₈',
      '9' to '₉',
    )

  fun normalizeInput(raw: String): String {
    val sb = StringBuilder(raw.length)
    for (ch in raw) {
      sb.append(subscriptMap[ch] ?: ch)
    }
    return sb.toString()
      .replace("→", "->")
      .replace("=>", "->")
      .replace("=", "->")
      .trim()
  }

  fun formatFormulaWithSubscripts(formula: String): String {
    val clean = stripLeadingCoefficient(normalizeInput(formula))
    val sb = StringBuilder()
    for (i in clean.indices) {
      val ch = clean[i]
      if (ch.isDigit() && i > 0 && (clean[i - 1].isLetter() || clean[i - 1] == ')' || clean[i - 1] == ']')) {
        sb.append(toSubscriptMap[ch] ?: ch)
      } else {
        sb.append(ch)
      }
    }
    return sb.toString()
  }

  private fun stripLeadingCoefficient(term: String): String {
    var i = 0
    while (i < term.length && term[i].isDigit()) i++
    return term.substring(i).trim()
  }

  fun parseFormula(rawFormula: String): Map<String, Int>? {
    val formula = stripLeadingCoefficient(normalizeInput(rawFormula)).replace(" ", "")
    if (formula.isEmpty()) return null

    val stack = ArrayDeque<MutableMap<String, Int>>()
    stack.addLast(mutableMapOf())
    var i = 0

    while (i < formula.length) {
      val ch = formula[i]
      when {
        ch == '(' || ch == '[' -> {
          stack.addLast(mutableMapOf())
          i++
        }
        ch == ')' || ch == ']' -> {
          if (stack.size <= 1) return null
          val group = stack.removeLast()
          i++
          var mult = 0
          while (i < formula.length && formula[i].isDigit()) {
            mult = mult * 10 + (formula[i] - '0')
            i++
          }
          val factor = if (mult == 0) 1 else mult
          val top = stack.last()
          for ((el, count) in group) {
            top[el] = (top[el] ?: 0) + count * factor
          }
        }
        ch.isUpperCase() -> {
          val start = i
          i++
          while (i < formula.length && formula[i].isLowerCase()) i++
          val symbol = formula.substring(start, i)
          if (PeriodicElementsData.bySymbol[symbol] == null) return null
          var count = 0
          while (i < formula.length && formula[i].isDigit()) {
            count = count * 10 + (formula[i] - '0')
            i++
          }
          val qty = if (count == 0) 1 else count
          val top = stack.last()
          top[symbol] = (top[symbol] ?: 0) + qty
        }
        else -> return null
      }
    }

    if (stack.size != 1) return null
    val result = stack.last()
    return if (result.isEmpty()) null else result
  }

  fun extractElementsFromFormula(rawFormula: String): Set<String> =
    parseFormula(rawFormula)?.keys ?: emptySet()

  fun extractElementsFromEquation(rawEquation: String): Set<String> {
    val normalized = normalizeInput(rawEquation)
    val sides = normalized.split("->")
    val terms = sides.flatMap { side ->
      side.split("+").map { it.trim() }.filter { it.isNotEmpty() }
    }
    return terms.flatMap { term ->
      parseFormula(stripLeadingCoefficient(term))?.keys ?: emptySet()
    }.toSet()
  }

  fun balance(rawEquation: String): BalanceOutcome {
    val normalized = normalizeInput(rawEquation)
    val sides = normalized.split("->")
    if (sides.size != 2) {
      return BalanceOutcome.Error("Usa '->' o '=' para separar reactivos y productos. Ej: Fe + O2 -> Fe2O3")
    }

    val rawReactants = sides[0].split("+").map { it.trim() }.filter { it.isNotEmpty() }
    val rawProducts = sides[1].split("+").map { it.trim() }.filter { it.isNotEmpty() }

    if (rawReactants.isEmpty() || rawProducts.isEmpty()) {
      return BalanceOutcome.Error("Ingresa al menos un reactivo y un producto separados por '+'.")
    }

    val reactantMaps = mutableListOf<Pair<String, Map<String, Int>>>()
    for (r in rawReactants) {
      val clean = stripLeadingCoefficient(r)
      val parsed = parseFormula(clean)
        ?: return BalanceOutcome.Error("Fórmula no reconocida en reactivos: '$r'. Verifica mayúsculas (ej. Fe, Cl, Na).")
      reactantMaps += clean to parsed
    }

    val productMaps = mutableListOf<Pair<String, Map<String, Int>>>()
    for (p in rawProducts) {
      val clean = stripLeadingCoefficient(p)
      val parsed = parseFormula(clean)
        ?: return BalanceOutcome.Error("Fórmula no reconocida en productos: '$p'. Verifica mayúsculas (ej. H2O, Ca(OH)2).")
      productMaps += clean to parsed
    }

    val reactantElements = reactantMaps.flatMap { it.second.keys }.toSet()
    val productElements = productMaps.flatMap { it.second.keys }.toSet()
    if (reactantElements != productElements) {
      val missingInProducts = reactantElements - productElements
      val missingInReactants = productElements - reactantElements
      val details = buildString {
        if (missingInProducts.isNotEmpty()) append("Faltan en productos: ${missingInProducts.joinToString()}. ")
        if (missingInReactants.isNotEmpty()) append("Faltan en reactivos: ${missingInReactants.joinToString()}.")
      }
      return BalanceOutcome.Error("Los elementos no coinciden en ambos lados. $details")
    }

    val elements = reactantElements.sorted()
    val numVars = reactantMaps.size + productMaps.size
    val numRows = elements.size

    // Build matrix A (numRows x numVars): reactants positive, products negative
    val matrix = Array(numRows) { r ->
      Array(numVars) { c ->
        val elem = elements[r]
        if (c < reactantMaps.size) {
          Fraction.of((reactantMaps[c].second[elem] ?: 0).toLong())
        } else {
          Fraction.of(-(productMaps[c - reactantMaps.size].second[elem] ?: 0).toLong())
        }
      }
    }

    // Gauss-Jordan RREF
    var pivotRow = 0
    val pivotCols = mutableListOf<Int>()
    for (col in 0 until numVars) {
      if (pivotRow >= numRows) break
      var maxRow = -1
      for (r in pivotRow until numRows) {
        if (matrix[r][col].num != BigInteger.ZERO) {
          maxRow = r
          break
        }
      }
      if (maxRow == -1) continue

      val temp = matrix[pivotRow]
      matrix[pivotRow] = matrix[maxRow]
      matrix[maxRow] = temp

      val pivotVal = matrix[pivotRow][col]
      for (c in col until numVars) {
        matrix[pivotRow][c] = matrix[pivotRow][c] / pivotVal
      }

      for (r in 0 until numRows) {
        if (r != pivotRow && matrix[r][col].num != BigInteger.ZERO) {
          val factor = matrix[r][col]
          for (c in col until numVars) {
            matrix[r][c] = matrix[r][c] - factor * matrix[pivotRow][c]
          }
        }
      }
      pivotCols += col
      pivotRow++
    }

    val freeCols = (0 until numVars).filter { it !in pivotCols }
    if (freeCols.isEmpty()) {
      return BalanceOutcome.Error("La ecuación no tiene solución estequiométrica no trivial.")
    }

    // Solve with free variables = 1 (supports standard single-degree-of-freedom and multi-component reactions)
    val solution = Array(numVars) { Fraction.ZERO }
    for (f in freeCols) solution[f] = Fraction.ONE
    for (i in pivotCols.indices) {
      val pCol = pivotCols[i]
      var sum = Fraction.ZERO
      for (f in freeCols) {
        sum += matrix[i][f] * solution[f]
      }
      solution[pCol] = sum.negate()
    }

    // Scale fractions to smallest positive integers
    var commonDen = BigInteger.ONE
    for (frac in solution) {
      commonDen = lcm(commonDen, frac.den)
    }

    var coeffs = solution.map { (it.num * (commonDen / it.den)) }
    if (coeffs.all { it < BigInteger.ZERO }) {
      coeffs = coeffs.map { it.negate() }
    }
    if (coeffs.any { it <= BigInteger.ZERO }) {
      return BalanceOutcome.Error("No es posible balancear esta ecuación con coeficientes positivos enteros.")
    }

    var overallGcd = coeffs.first().abs()
    for (c in coeffs.drop(1)) {
      overallGcd = overallGcd.gcd(c.abs())
    }
    val finalCoeffs = coeffs.map { (it / overallGcd).toInt() }

    val balancedReactants = reactantMaps.mapIndexed { idx, (formula, atoms) ->
      BalancedTerm(finalCoeffs[idx], formatFormulaWithSubscripts(formula), atoms)
    }
    val balancedProducts = productMaps.mapIndexed { idx, (formula, atoms) ->
      BalancedTerm(finalCoeffs[reactantMaps.size + idx], formatFormulaWithSubscripts(formula), atoms)
    }

    val leftText = balancedReactants.joinToString(" + ") {
      if (it.coefficient == 1) it.formula else "${it.coefficient} ${it.formula}"
    }
    val rightText = balancedProducts.joinToString(" + ") {
      if (it.coefficient == 1) it.formula else "${it.coefficient} ${it.formula}"
    }

    val checks = elements.map { sym ->
      val rCount = balancedReactants.sumOf { it.coefficient * (it.atoms[sym] ?: 0) }
      val pCount = balancedProducts.sumOf { it.coefficient * (it.atoms[sym] ?: 0) }
      val elName = PeriodicElementsData.bySymbol[sym]?.nameEs ?: sym
      ElementCountCheck(sym, elName, rCount, pCount)
    }

    val rType = classifyReaction(balancedReactants, balancedProducts)
    val steps = buildExplanationSteps(elements, balancedReactants, balancedProducts, checks)

    return BalanceOutcome.Success(
      BalancedEquationResult(
        reactants = balancedReactants,
        products = balancedProducts,
        formattedEquation = "$leftText → $rightText",
        elementChecks = checks,
        reactionType = rType,
        explanationSteps = steps,
      )
    )
  }

  fun calculateMolarMass(rawFormula: String): MolarMassResult? {
    val clean = stripLeadingCoefficient(normalizeInput(rawFormula)).replace(" ", "")
    val atoms = parseFormula(clean) ?: return null
    var total = 0.0
    val rawEntries = atoms.map { (sym, count) ->
      val el = PeriodicElementsData.bySymbol[sym] ?: return null
      val sub = el.atomicMass * count
      total += sub
      Triple(el, count, sub)
    }
    val breakdown = rawEntries.map { (el, count, sub) ->
      val pct = if (total > 0.0) (sub / total) * 100.0 else 0.0
      MolarMassBreakdown(el.symbol, el.nameEs, count, el.atomicMass, sub, pct)
    }.sortedByDescending { it.subtotalMass }
    return MolarMassResult(formatFormulaWithSubscripts(clean), total, breakdown)
  }

  private fun lcm(a: BigInteger, b: BigInteger): BigInteger {
    if (a == BigInteger.ZERO || b == BigInteger.ZERO) return BigInteger.ONE
    return (a / a.gcd(b)).abs() * b.abs()
  }

  private fun classifyReaction(
    reactants: List<BalancedTerm>,
    products: List<BalancedTerm>,
  ): String {
    val hasO2 = reactants.any { it.atoms.keys == setOf("O") && it.atoms["O"] == 2 }
    val hasCO2AndH2O = products.any { it.atoms == mapOf("C" to 1, "O" to 2) } &&
      products.any { it.atoms == mapOf("H" to 2, "O" to 1) }
    return when {
      hasO2 && hasCO2AndH2O -> "Combustión completa"
      reactants.size > 1 && products.size == 1 -> "Síntesis (Combinación)"
      reactants.size == 1 && products.size > 1 -> "Descomposición"
      reactants.any { "H" in it.atoms && "Cl" in it.atoms || "S" in it.atoms } &&
        reactants.any { "O" in it.atoms && "H" in it.atoms } &&
        products.any { it.atoms == mapOf("H" to 2, "O" to 1) } -> "Neutralización Ácido-Base"
      else -> "Reacción Redox / Sustitución"
    }
  }

  private fun buildExplanationSteps(
    elements: List<String>,
    reactants: List<BalancedTerm>,
    products: List<BalancedTerm>,
    checks: List<ElementCountCheck>,
  ): List<String> {
    val step1 = "1. Elementos identificados (${elements.size}): ${elements.joinToString(", ")}."
    val step2 = "2. Matriz estequiométrica (${elements.size} filas × ${reactants.size + products.size} especies) reducida por Gauss-Jordan (RREF)."
    val coeffSummary = (reactants + products).joinToString(" | ") { "${it.formula}: ×${it.coefficient}" }
    val step3 = "3. Coeficientes enteros mínimos: $coeffSummary."
    val verified = checks.joinToString(", ") { "${it.symbol}: ${it.reactantCount}=${it.productCount}" }
    val step4 = "4. Conservación de masa verificada: $verified."
    return listOf(step1, step2, step3, step4)
  }

  val presetEquations: List<Pair<String, String>> = listOf(
    "Combustión del Propano" to "C3H8 + O2 -> CO2 + H2O",
    "Síntesis del Amoníaco" to "N2 + H2 -> NH3",
    "Oxidación del Hierro" to "Fe + O2 -> Fe2O3",
    "Fotosíntesis" to "CO2 + H2O -> C6H12O6 + O2",
    "Neutralización (Ácido-Base)" to "H2SO4 + NaOH -> Na2SO4 + H2O",
    "Redox Permanganato" to "KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2",
    "Termita Aluminotérmica" to "Fe2O3 + Al -> Al2O3 + Fe",
    "Precipitación Compleja" to "Al2(SO4)3 + Ca(OH)2 -> Al(OH)3 + CaSO4",
  )
}
