import { ELEMENTS_BY_SYMBOL } from './elements.js';

const SUBSCRIPT_TO_ASCII = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
};

const ASCII_TO_SUBSCRIPT = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
};

function gcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function lcm(a, b) {
  if (a === 0n || b === 0n) return 1n;
  const aa = a < 0n ? -a : a;
  const bb = b < 0n ? -b : b;
  return (aa / gcd(aa, bb)) * bb;
}

class Fraction {
  constructor(num, den = 1n) {
    if (den === 0n) throw new Error('Division by zero');
    if (num === 0n) {
      this.num = 0n;
      this.den = 1n;
      return;
    }
    const n = den < 0n ? -num : num;
    const d = den < 0n ? -den : den;
    const g = gcd(n, d);
    this.num = n / g;
    this.den = d / g;
  }
  static of(n) { return new Fraction(BigInt(n), 1n); }
  add(o) { return new Fraction(this.num * o.den + o.num * this.den, this.den * o.den); }
  sub(o) { return new Fraction(this.num * o.den - o.num * this.den, this.den * o.den); }
  mul(o) { return new Fraction(this.num * o.num, this.den * o.den); }
  div(o) { return new Fraction(this.num * o.den, this.den * o.num); }
  neg() { return new Fraction(-this.num, this.den); }
}

const ZERO = new Fraction(0n, 1n);
const ONE = new Fraction(1n, 1n);

export const PRESET_EQUATIONS = [
  ['Combustión del Propano', 'C3H8 + O2 -> CO2 + H2O'],
  ['Síntesis del Amoníaco', 'N2 + H2 -> NH3'],
  ['Oxidación del Hierro', 'Fe + O2 -> Fe2O3'],
  ['Fotosíntesis', 'CO2 + H2O -> C6H12O6 + O2'],
  ['Neutralización (Ácido-Base)', 'H2SO4 + NaOH -> Na2SO4 + H2O'],
  ['Redox Permanganato', 'KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2'],
  ['Termita Aluminotérmica', 'Fe2O3 + Al -> Al2O3 + Fe'],
  ['Precipitación Compleja', 'Al2(SO4)3 + Ca(OH)2 -> Al(OH)3 + CaSO4'],
];

export function normalizeInput(raw) {
  let out = '';
  for (const ch of String(raw ?? '')) {
    out += SUBSCRIPT_TO_ASCII[ch] || ch;
  }
  return out
    .replaceAll('→', '->')
    .replaceAll('=>', '->')
    .replaceAll('=', '->')
    .trim();
}

function stripLeadingCoefficient(term) {
  return String(term ?? '').replace(/^\d+/, '').trim();
}

export function formatFormulaWithSubscripts(formula) {
  const clean = stripLeadingCoefficient(normalizeInput(formula));
  let out = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const prev = i > 0 ? clean[i - 1] : '';
    if (/[0-9]/.test(ch) && i > 0 && (/[A-Za-z]/.test(prev) || prev === ')' || prev === ']')) {
      out += ASCII_TO_SUBSCRIPT[ch] || ch;
    } else {
      out += ch;
    }
  }
  return out;
}

export function parseFormula(rawFormula) {
  const formula = stripLeadingCoefficient(normalizeInput(rawFormula)).replace(/\s+/g, '');
  if (!formula) return null;

  const stack = [new Map()];
  let i = 0;

  while (i < formula.length) {
    const ch = formula[i];
    if (ch === '(' || ch === '[') {
      stack.push(new Map());
      i++;
    } else if (ch === ')' || ch === ']') {
      if (stack.length <= 1) return null;
      const group = stack.pop();
      i++;
      let mult = 0;
      while (i < formula.length && /[0-9]/.test(formula[i])) {
        mult = mult * 10 + Number(formula[i]);
        i++;
      }
      const factor = mult === 0 ? 1 : mult;
      const top = stack[stack.length - 1];
      for (const [el, count] of group.entries()) {
        top.set(el, (top.get(el) || 0) + count * factor);
      }
    } else if (/[A-Z]/.test(ch)) {
      const start = i;
      i++;
      while (i < formula.length && /[a-z]/.test(formula[i])) i++;
      const symbol = formula.slice(start, i);
      if (!ELEMENTS_BY_SYMBOL.has(symbol)) return null;
      let count = 0;
      while (i < formula.length && /[0-9]/.test(formula[i])) {
        count = count * 10 + Number(formula[i]);
        i++;
      }
      const qty = count === 0 ? 1 : count;
      const top = stack[stack.length - 1];
      top.set(symbol, (top.get(symbol) || 0) + qty);
    } else {
      return null;
    }
  }

  if (stack.length !== 1) return null;
  const result = stack[0];
  if (result.size === 0) return null;
  return Object.fromEntries(result.entries());
}

export function extractElementsFromFormula(rawFormula) {
  const parsed = parseFormula(rawFormula);
  return parsed ? new Set(Object.keys(parsed)) : new Set();
}

export function extractElementsFromEquation(rawEquation) {
  const normalized = normalizeInput(rawEquation);
  const sides = normalized.split('->');
  const set = new Set();
  for (const side of sides) {
    for (const rawTerm of side.split('+')) {
      const t = stripLeadingCoefficient(rawTerm.trim());
      if (!t) continue;
      const parsed = parseFormula(t);
      if (parsed) {
        for (const key of Object.keys(parsed)) set.add(key);
      }
    }
  }
  return set;
}

function sameAtoms(atoms, expected) {
  const keys = Object.keys(atoms);
  const eKeys = Object.keys(expected);
  if (keys.length !== eKeys.length) return false;
  return eKeys.every((k) => atoms[k] === expected[k]);
}

function classifyReaction(reactants, products) {
  const hasO2 = reactants.some((t) => sameAtoms(t.atoms, { O: 2 }));
  const hasCO2 = products.some((t) => sameAtoms(t.atoms, { C: 1, O: 2 }));
  const hasH2O = products.some((t) => sameAtoms(t.atoms, { H: 2, O: 1 }));
  if (hasO2 && hasCO2 && hasH2O) return 'Combustión completa';
  if (reactants.length > 1 && products.length === 1) return 'Síntesis (Combinación)';
  if (reactants.length === 1 && products.length > 1) return 'Descomposición';
  const hasAcid = reactants.some((t) => ('H' in t.atoms && 'Cl' in t.atoms) || 'S' in t.atoms);
  const hasBase = reactants.some((t) => 'O' in t.atoms && 'H' in t.atoms);
  if (hasAcid && hasBase && hasH2O) return 'Neutralización Ácido-Base';
  return 'Reacción Redox / Sustitución';
}

export function balanceEquation(rawEquation) {
  const normalized = normalizeInput(rawEquation);
  const sides = normalized.split('->');
  if (sides.length !== 2) {
    return { ok: false, error: "Usa '->' o '=' para separar reactivos y productos. Ej: Fe + O2 -> Fe2O3" };
  }

  const rawReactants = sides[0].split('+').map((s) => s.trim()).filter(Boolean);
  const rawProducts = sides[1].split('+').map((s) => s.trim()).filter(Boolean);

  if (!rawReactants.length || !rawProducts.length) {
    return { ok: false, error: "Ingresa al menos un reactivo y un producto separados por '+'." };
  }

  const reactantMaps = [];
  for (const r of rawReactants) {
    const clean = stripLeadingCoefficient(r);
    const parsed = parseFormula(clean);
    if (!parsed) {
      return { ok: false, error: `Fórmula no reconocida en reactivos: '${r}'. Verifica mayúsculas (ej. Fe, Cl, Na).` };
    }
    reactantMaps.push([clean, parsed]);
  }

  const productMaps = [];
  for (const p of rawProducts) {
    const clean = stripLeadingCoefficient(p);
    const parsed = parseFormula(clean);
    if (!parsed) {
      return { ok: false, error: `Fórmula no reconocida en productos: '${p}'. Verifica mayúsculas (ej. H2O, Ca(OH)2).` };
    }
    productMaps.push([clean, parsed]);
  }

  const rEls = new Set(reactantMaps.flatMap(([, m]) => Object.keys(m)));
  const pEls = new Set(productMaps.flatMap(([, m]) => Object.keys(m)));

  const missingInProducts = [...rEls].filter((x) => !pEls.has(x));
  const missingInReactants = [...pEls].filter((x) => !rEls.has(x));
  if (missingInProducts.length || missingInReactants.length) {
    let details = '';
    if (missingInProducts.length) details += `Faltan en productos: ${missingInProducts.join(', ')}. `;
    if (missingInReactants.length) details += `Faltan en reactivos: ${missingInReactants.join(', ')}.`;
    return { ok: false, error: `Los elementos no coinciden en ambos lados. ${details}` };
  }

  const elements = [...rEls].sort();
  const numVars = reactantMaps.length + productMaps.length;
  const numRows = elements.length;

  const matrix = Array.from({ length: numRows }, (_, r) =>
    Array.from({ length: numVars }, (__, c) => {
      const sym = elements[r];
      if (c < reactantMaps.length) {
        return Fraction.of(reactantMaps[c][1][sym] || 0);
      }
      return Fraction.of(-(productMaps[c - reactantMaps.length][1][sym] || 0));
    })
  );

  // Gauss-Jordan RREF
  let pivotRow = 0;
  const pivotCols = [];
  for (let col = 0; col < numVars; col++) {
    if (pivotRow >= numRows) break;
    let maxRow = -1;
    for (let r = pivotRow; r < numRows; r++) {
      if (matrix[r][col].num !== 0n) {
        maxRow = r;
        break;
      }
    }
    if (maxRow === -1) continue;

    [matrix[pivotRow], matrix[maxRow]] = [matrix[maxRow], matrix[pivotRow]];

    const pivotVal = matrix[pivotRow][col];
    for (let c = col; c < numVars; c++) {
      matrix[pivotRow][c] = matrix[pivotRow][c].div(pivotVal);
    }

    for (let r = 0; r < numRows; r++) {
      if (r !== pivotRow && matrix[r][col].num !== 0n) {
        const factor = matrix[r][col];
        for (let c = col; c < numVars; c++) {
          matrix[r][c] = matrix[r][c].sub(factor.mul(matrix[pivotRow][c]));
        }
      }
    }
    pivotCols.push(col);
    pivotRow++;
  }

  const pivotSet = new Set(pivotCols);
  const freeCols = [];
  for (let c = 0; c < numVars; c++) {
    if (!pivotSet.has(c)) freeCols.push(c);
  }
  if (!freeCols.length) {
    return { ok: false, error: 'La ecuación no tiene solución estequiométrica no trivial.' };
  }

  const solution = Array.from({ length: numVars }, () => ZERO);
  for (const f of freeCols) solution[f] = ONE;
  for (let i = 0; i < pivotCols.length; i++) {
    const pCol = pivotCols[i];
    let sum = ZERO;
    for (const f of freeCols) {
      sum = sum.add(matrix[i][f].mul(solution[f]));
    }
    solution[pCol] = sum.neg();
  }

  let commonDen = 1n;
  for (const frac of solution) {
    commonDen = lcm(commonDen, frac.den);
  }

  let coeffs = solution.map((f) => f.num * (commonDen / f.den));
  if (coeffs.every((c) => c < 0n)) {
    coeffs = coeffs.map((c) => -c);
  }
  if (coeffs.some((c) => c <= 0n)) {
    return { ok: false, error: 'No es posible balancear esta ecuación con coeficientes positivos enteros.' };
  }

  let overallGcd = coeffs[0] < 0n ? -coeffs[0] : coeffs[0];
  for (let i = 1; i < coeffs.length; i++) {
    overallGcd = gcd(overallGcd, coeffs[i]);
  }
  const finalCoeffs = coeffs.map((c) => Number(c / overallGcd));

  const balancedReactants = reactantMaps.map(([formula, atoms], idx) => ({
    coefficient: finalCoeffs[idx],
    formula: formatFormulaWithSubscripts(formula),
    atoms,
  }));
  const balancedProducts = productMaps.map(([formula, atoms], idx) => ({
    coefficient: finalCoeffs[reactantMaps.length + idx],
    formula: formatFormulaWithSubscripts(formula),
    atoms,
  }));

  const leftText = balancedReactants.map((t) => (t.coefficient === 1 ? t.formula : `${t.coefficient} ${t.formula}`)).join(' + ');
  const rightText = balancedProducts.map((t) => (t.coefficient === 1 ? t.formula : `${t.coefficient} ${t.formula}`)).join(' + ');

  const elementChecks = elements.map((sym) => {
    const reactantCount = balancedReactants.reduce((acc, t) => acc + t.coefficient * (t.atoms[sym] || 0), 0);
    const productCount = balancedProducts.reduce((acc, t) => acc + t.coefficient * (t.atoms[sym] || 0), 0);
    const elName = ELEMENTS_BY_SYMBOL.get(sym)?.nameEs || sym;
    return { symbol: sym, elementName: elName, reactantCount, productCount };
  });

  const reactionType = classifyReaction(balancedReactants, balancedProducts);
  const coeffSummary = [...balancedReactants, ...balancedProducts].map((t) => `${t.formula}: ×${t.coefficient}`).join(' | ');
  const verified = elementChecks.map((c) => `${c.symbol}: ${c.reactantCount}=${c.productCount}`).join(', ');
  const explanationSteps = [
    `1. Elementos identificados (${elements.length}): ${elements.join(', ')}.`,
    `2. Matriz estequiométrica (${elements.length} filas × ${numVars} especies) reducida por Gauss-Jordan (RREF).`,
    `3. Coeficientes enteros mínimos: ${coeffSummary}.`,
    `4. Conservación de masa verificada: ${verified}.`,
  ];

  return {
    ok: true,
    result: {
      reactants: balancedReactants,
      products: balancedProducts,
      formattedEquation: `${leftText} → ${rightText}`,
      elementChecks,
      reactionType,
      explanationSteps,
    },
  };
}

export function calculateMolarMass(rawFormula) {
  const clean = stripLeadingCoefficient(normalizeInput(rawFormula)).replace(/\s+/g, '');
  const atoms = parseFormula(clean);
  if (!atoms) return null;

  let total = 0;
  const rawEntries = [];
  for (const [sym, count] of Object.entries(atoms)) {
    const el = ELEMENTS_BY_SYMBOL.get(sym);
    if (!el) return null;
    const sub = el.atomicMass * count;
    total += sub;
    rawEntries.push({ el, count, sub });
  }

  const breakdown = rawEntries
    .map(({ el, count, sub }) => ({
      symbol: el.symbol,
      nameEs: el.nameEs,
      count,
      atomicMass: el.atomicMass,
      subtotalMass: sub,
      percentage: total > 0 ? (sub / total) * 100 : 0,
    }))
    .sort((a, b) => b.subtotalMass - a.subtotalMass);

  return {
    formula: formatFormulaWithSubscripts(clean),
    totalMolarMass: total,
    breakdown,
  };
}
