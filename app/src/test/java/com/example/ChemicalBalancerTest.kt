package com.example

import com.example.chemistry.BalanceOutcome
import com.example.chemistry.ChemicalBalancer
import com.example.chemistry.PeriodicElementsData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ChemicalBalancerTest {
  @Test
  fun periodicTableContainsAll118Elements() {
    assertEquals(118, PeriodicElementsData.allElements.size)
    assertEquals("Hidrógeno", PeriodicElementsData.byAtomicNumber[1]?.nameEs)
    assertEquals("Oganesón", PeriodicElementsData.byAtomicNumber[118]?.nameEs)
  }

  @Test
  fun balancesComplexRedoxAndParenthesesEquations() {
    val kmno4 = ChemicalBalancer.balance("KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2")
    assertTrue(kmno4 is BalanceOutcome.Success)
    val res1 = (kmno4 as BalanceOutcome.Success).result
    assertEquals(listOf(2, 16), res1.reactants.map { it.coefficient })
    assertEquals(listOf(2, 2, 8, 5), res1.products.map { it.coefficient })

    val sulfate = ChemicalBalancer.balance("Al2(SO4)3 + Ca(OH)2 -> Al(OH)3 + CaSO4")
    assertTrue(sulfate is BalanceOutcome.Success)
    val res2 = (sulfate as BalanceOutcome.Success).result
    assertEquals(listOf(1, 3), res2.reactants.map { it.coefficient })
    assertEquals(listOf(2, 3), res2.products.map { it.coefficient })
  }

  @Test
  fun detectsMismatchedElements() {
    val invalid = ChemicalBalancer.balance("H2 + O2 -> CO2")
    assertTrue(invalid is BalanceOutcome.Error)
  }

  @Test
  fun calculatesMolarMassCorrectly() {
    val water = ChemicalBalancer.calculateMolarMass("H2O")
    assertNotNull(water)
    assertEquals(18.015, water!!.totalMolarMass, 0.01)
  }

  @Test
  fun extractsElementsFromFormulaAndEquation() {
    assertEquals(setOf("Al", "S", "O"), ChemicalBalancer.extractElementsFromFormula("Al2(SO4)3"))
    assertEquals(setOf("Fe", "O"), ChemicalBalancer.extractElementsFromEquation("4 Fe + 3 O2 -> 2 Fe2O3"))
  }
}
