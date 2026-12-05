import {
  ALL_ELEMENTS,
  ELEMENTS_BY_GRID,
  ELEMENTS_BY_Z,
  ELEMENT_CATEGORY_LIST,
} from './elements.js';
import {
  PRESET_EQUATIONS,
  balanceEquation,
  calculateMolarMass,
  extractElementsFromEquation,
  extractElementsFromFormula,
  formatFormulaWithSubscripts,
} from './chemistry.js';
import {
  CHALLENGE_BANK,
  LABS_BY_TYPE,
  NOMENCLATURE_COMPOUNDS,
  NOMENCLATURE_FAMILIES,
  SYNTHESIS_RECIPES,
  bossTierDescription,
  maxAtomicNumberForBossTier,
} from './constants.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export class LabModalController {
  constructor(containerEl, { onRewardWeapon, onClose }) {
    this.container = containerEl;
    this.onRewardWeapon = onRewardWeapon;
    this.onClose = onClose;

    // Isolated per-lab UI state
    this.ptSearch = '';
    this.ptCategory = null;
    this.ptSelectedZ = 1;

    this.balInput = 'H2 + O2 -> H2O';
    this.balOutcome = null;
    this.balMissing = [];

    this.molInput = 'H2O';
    this.completedMixtures = new Set();

    this.chalIndex = 0;
    this.chalSelectedOption = null;
    this.chalCorrectCount = 0;
    this.chalCompleted = false;

    this.vaultCategory = null;
    this.vaultOnlyCollected = false;

    this.nomSearch = '';
    this.nomFamily = null;
    this.nomOnlyOwned = false;
  }

  render(labType, simState) {
    if (!labType) {
      this.container.innerHTML = '';
      return;
    }

    const labDef = LABS_BY_TYPE[labType];
    const collected = simState.collectedElements;
    const bossCount = simState.bossesDefeatedCount;
    const maxZ = maxAtomicNumberForBossTier(bossCount);

    let bodyHtml = '';
    if (labType === 'PERIODIC_TABLE') {
      if (!collected.has(ELEMENTS_BY_Z.get(this.ptSelectedZ)?.symbol)) {
        const firstOwned = ALL_ELEMENTS.find((e) => collected.has(e.symbol));
        if (firstOwned) this.ptSelectedZ = firstOwned.atomicNumber;
      }
      bodyHtml = this._renderPeriodicTable(collected, bossCount, maxZ);
    } else if (labType === 'BALANCER') {
      bodyHtml = this._renderBalancer(collected);
    } else if (labType === 'REACTIONS_MOLAR') {
      bodyHtml = this._renderMolarReactions(collected);
    } else if (labType === 'CHEM_CHALLENGE') {
      bodyHtml = this._renderChallenge();
    } else if (labType === 'ELEMENT_VAULT') {
      bodyHtml = this._renderVault(collected, bossCount, maxZ);
    } else if (labType === 'NOMENCLATURE') {
      bodyHtml = this._renderNomenclature(collected);
    }

    const prevScrollTop = this.container.querySelector('.lab-scroll')?.scrollTop || 0;
    const prevPtScrollLeft = this.container.querySelector('.pt-matrix-scroll')?.scrollLeft || 0;

    const isDelta = labType === 'CHEM_CHALLENGE';
    const isWorkspace =
      labType === 'PERIODIC_TABLE' ||
      labType === 'BALANCER' ||
      labType === 'REACTIONS_MOLAR';
    this.container.innerHTML = `
      <div class="lab-shell ${isDelta ? 'lab-delta-compact' : ''} ${isWorkspace ? 'lab-workspace-shell' : ''}" style="border-color: ${labDef.accentColor}">
        <div class="lab-topbar">
          <div class="lab-topbar-title">
            <span class="lab-badge" style="color: ${labDef.accentColor}; border-color: ${labDef.accentColor}">${esc(labDef.code)}</span>
            <div>
              <div class="lab-title">${esc(labDef.title)}</div>
              <div class="lab-subtitle">${esc(labDef.subtitle)}</div>
            </div>
          </div>
          <button type="button" class="btn-outline" data-action="close-lab">SALIR AL COMBATE</button>
        </div>
        <div class="lab-scroll ${isDelta ? 'lab-delta-scroll' : ''} ${isWorkspace ? 'lab-workspace-scroll' : ''}">
          ${bodyHtml}
        </div>
      </div>
    `;

    const nextScroll = this.container.querySelector('.lab-scroll');
    if (nextScroll && prevScrollTop > 0) nextScroll.scrollTop = prevScrollTop;
    const nextPt = this.container.querySelector('.pt-matrix-scroll');
    if (nextPt && prevPtScrollLeft > 0) nextPt.scrollLeft = prevPtScrollLeft;

    this._bindEvents(labType, simState);
  }

  _renderPeriodicTable(collected, bossCount, maxZ) {
    const q = this.ptSearch.trim().toLowerCase();
    const matching = new Set();
    for (const el of ALL_ELEMENTS) {
      const catOk = !this.ptCategory || el.category.id === this.ptCategory;
      const owned = collected.has(el.symbol);
      const qOk = !q
        ? true
        : owned
          ? el.symbol.toLowerCase().includes(q) || el.nameEs.toLowerCase().includes(q) || String(el.atomicNumber) === q
          : String(el.atomicNumber) === q;
      if (catOk && qOk) matching.add(el.atomicNumber);
    }

    const pct = Math.min(100, Math.round((collected.size / 118) * 100));
    const chips = [
      `<button type="button" class="chip ${!this.ptCategory ? 'chip-active' : ''}" data-pt-cat="">Todos (118)</button>`,
      ...ELEMENT_CATEGORY_LIST.map((cat) => `
        <button type="button" class="chip ${this.ptCategory === cat.id ? 'chip-active' : ''}" data-pt-cat="${cat.id}" style="${this.ptCategory === cat.id ? `background:${cat.color};color:#0E1310;border-color:${cat.color}` : ''}">
          <span class="dot" style="background:${cat.color}"></span>${esc(cat.labelEs)}
        </button>
      `),
    ].join('');

    let gridRows = '';
    for (let row = 1; row <= 10; row++) {
      if (row === 8) {
        gridRows += '<div class="pt-gap-row"></div>';
        continue;
      }
      let cells = '';
      for (let col = 1; col <= 18; col++) {
        const el = ELEMENTS_BY_GRID.get(`${row},${col}`);
        if (!el) {
          let marker = '';
          if (row === 6 && col === 3) marker = '57-71';
          if (row === 7 && col === 3) marker = '89-103';
          cells += `<div class="pt-empty">${marker}</div>`;
        } else {
          const isMatch = matching.has(el.atomicNumber);
          const isSelected = this.ptSelectedZ === el.atomicNumber;
          const isCollected = collected.has(el.symbol);
          const isBossGated = el.atomicNumber > maxZ;
          const alpha = !isMatch ? 0.16 : !isCollected && isBossGated ? 0.24 : !isCollected ? 0.42 : 1;
          const style = isSelected && isCollected
            ? `background:${el.category.color};color:#0E1310;border-color:#F0F6F2;opacity:${alpha}`
            : isCollected
              ? `border-color:${el.category.color};opacity:${alpha}`
              : `opacity:${alpha}`;
          cells += `
            <button type="button" class="pt-tile ${isSelected ? 'selected' : ''} ${isCollected ? 'owned' : 'locked'}" data-pt-z="${el.atomicNumber}" style="${style}">
              <span class="pt-z">${el.atomicNumber}</span>
              <span class="pt-lock">${isCollected ? '★' : '🔒'}</span>
              <span class="pt-sym">${isCollected ? esc(el.symbol) : '—'}</span>
              <span class="pt-name">${isCollected ? esc(el.nameEs) : isBossGated ? 'Jefe' : 'Apagado'}</span>
            </button>
          `;
        }
      }
      gridRows += `<div class="pt-row">${cells}</div>`;
    }

    const sel = ELEMENTS_BY_Z.get(this.ptSelectedZ) || ALL_ELEMENTS[0];
    const selCollected = collected.has(sel.symbol);
    const selBossGated = sel.atomicNumber > maxZ;

    let inspectorHtml = '';
    if (!selCollected) {
      const hint =
        sel.atomicNumber <= 20 ? 'Disponible en tu nivel actual — derrota zombies en la selva para obtener esta cápsula.' :
        sel.atomicNumber <= 54 ? 'Bloqueado por nivel: derrota al Jefe Dalton (Oleada 10) para habilitar este rango atómico.' :
        sel.atomicNumber <= 86 ? 'Bloqueado por nivel: derrota al Jefe Schrödinger (Oleada 20) para habilitar este rango.' :
        'Bloqueado por nivel: derrota al Jefe Bohr (Oleada 30) para habilitar los elementos finales.';
      inspectorHtml = `
        <div class="lab-card locked-inspector">
          <div class="lock-box ${selBossGated ? 'crimson' : ''}">🔒</div>
          <div>
            <div class="inspector-locked-title" style="color:${selBossGated ? '#FF3D57' : '#72897B'}">Z = ${sel.atomicNumber} — FICHA BLOQUEADA</div>
            <p class="muted-copy">${esc(hint)}</p>
          </div>
        </div>
      `;
    } else {
      inspectorHtml = `
        <div class="lab-card inspector-card" style="border-color:${sel.category.color}">
          <div class="inspector-top">
            ${this._renderBohrSvg(sel)}
            <div class="inspector-meta">
              <div class="inspector-head">
                <span style="color:${sel.category.color};font-weight:800">#${sel.atomicNumber}</span>
                <strong class="inspector-sym">${esc(sel.symbol)}</strong>
                <span class="inspector-name">${esc(sel.nameEs)}</span>
              </div>
              <div class="amber-line">${esc(sel.category.labelEs)} • ${esc(sel.state25C)} • G${sel.group}/P${sel.period}</div>
              <div class="emerald-line">p⁺ ${sel.protons} &nbsp;•&nbsp; e⁻ ${sel.electrons} &nbsp;•&nbsp; n⁰ ${sel.neutrons}</div>
            </div>
          </div>
          <div class="stat-grid compact">
            <div class="stat-pill"><span>Valencias</span><strong>${esc(sel.valences)}</strong></div>
            <div class="stat-pill"><span>Oxidación</span><strong>${esc(sel.oxidationStates)}</strong></div>
            <div class="stat-pill"><span>Masa</span><strong>${sel.atomicMass} u</strong></div>
            <div class="stat-pill"><span>Config. e⁻</span><strong>${esc(sel.electronConfig)}</strong></div>
            <div class="stat-pill"><span>Electroneg.</span><strong>${sel.electronegativity ?? 'N/D'}</strong></div>
          </div>
          <p class="muted-copy inspector-summary">${esc(sel.summaryEs)}</p>
        </div>
      `;
    }

    return `
      <div class="lab-toolbar">
        <div class="lab-toolbar-row">
          <div class="lab-progress-inline">
            <strong class="emerald-text small-label">CAPTURADOS ${collected.size}/118</strong>
            <div class="progress-bar small"><div class="progress-fill" style="width:${pct}%"></div></div>
            <span class="amber-text small-label">${esc(bossTierDescription(bossCount))}</span>
          </div>
          <div class="search-row compact-search">
            <input id="pt-search-input" class="tactical-input compact-input" type="search" value="${esc(this.ptSearch)}" placeholder="Buscar símbolo, nombre o Z..." autocomplete="off" />
            ${this.ptSearch ? '<button type="button" class="btn-outline small" id="pt-clear-search">✕</button>' : ''}
          </div>
        </div>
        <div class="chip-scroll">${chips}</div>
      </div>
      <div class="lab-split-alpha">
        <div class="lab-card lab-alpha-matrix-card">
          <div class="row-between">
            <span class="cyan-text small-label">TABLA PERIÓDICA (18 GRUPOS × 7 PERÍODOS)</span>
            <span class="muted-label small-label">Toca un elemento →</span>
          </div>
          <div class="pt-matrix-scroll">${gridRows}</div>
        </div>
        <div class="lab-alpha-inspector-col">
          ${inspectorHtml}
        </div>
      </div>
    `;
  }

  _renderBohrSvg(el) {
    const e = el.electrons;
    const s1 = Math.min(2, e);
    const s2 = Math.min(8, Math.max(0, e - s1));
    const s3 = Math.min(18, Math.max(0, e - s1 - s2));
    const shells = [s1, s2, s3].filter((n) => n > 0);
    const accent = el.category.color;
    let rings = '';
    shells.forEach((count, idx) => {
      const r = 34 * ((idx + 1) / Math.max(1, shells.length));
      const shown = Math.min(8, count);
      const dur = idx % 2 === 0 ? '4s' : '3s';
      const dir = idx % 2 === 0 ? '360' : '-360';
      let dots = '';
      for (let i = 0; i < shown; i++) {
        const a = (i / shown) * Math.PI * 2;
        const ex = 44 + Math.cos(a) * r;
        const ey = 44 + Math.sin(a) * r;
        dots += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="2.6" fill="#80DEEA" />`;
      }
      rings += `
        <circle cx="44" cy="44" r="${r.toFixed(1)}" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="1.5" />
        <g>
          <animateTransform attributeName="transform" type="rotate" from="0 44 44" to="${dir} 44 44" dur="${dur}" repeatCount="indefinite" />
          ${dots}
        </g>
      `;
    });
    return `
      <svg class="bohr-svg" viewBox="0 0 88 88" width="76" height="76" style="border-color:${accent}">
        <circle cx="44" cy="44" r="9.5" fill="${accent}" fill-opacity="0.28" />
        <circle cx="44" cy="44" r="6" fill="${accent}" />
        ${rings}
      </svg>
    `;
  }

  _renderBalancer(collected) {
    const sorted = [...collected].sort();
    const tokens = [' + ', ' -> ', '(', ')', '2', '3'];
    if (collected.has('H') && collected.has('O')) tokens.push('H2O');
    if (collected.has('O')) tokens.push('O2');
    if (collected.has('H')) tokens.push('H2');
    if (collected.has('C') && collected.has('O')) tokens.push('CO2');
    if (collected.has('H') && collected.has('Cl')) tokens.push('HCl');
    if (collected.has('Na') && collected.has('O') && collected.has('H')) tokens.push('NaOH');

    if (this.balOutcome === null && collected.has('H') && collected.has('O') && this.balInput === 'H2 + O2 -> H2O') {
      this.balOutcome = balanceEquation(this.balInput);
    }

    const presetsHtml = PRESET_EQUATIONS.map(([title, eq], idx) => {
      const req = extractElementsFromEquation(eq);
      const unlocked = req.size > 0 && [...req].every((s) => collected.has(s));
      return `
        <button type="button" class="chip ${unlocked ? 'chip-unlocked' : 'chip-locked'}" data-bal-preset="${idx}">
          ${unlocked ? '' : '🔒 '}${esc(unlocked ? title : `${title}`)}
        </button>
      `;
    }).join('');

    let resultHtml = `
      <div class="lab-card" style="border-color:var(--border)">
        <strong class="cyan-text small-label">RESULTADO ESTEQUIOMÉTRICO</strong>
        <p class="muted-copy">Selecciona una reacción de prueba o escribe una ecuación a la izquierda y pulsa BALANCEAR.</p>
      </div>
    `;
    if (this.balMissing.length > 0) {
      resultHtml = `
        <div class="lab-card error-card">
          <strong class="crimson-text">🔒 REACCIÓN BLOQUEADA</strong>
          <p class="muted-copy">No puedes balancear ecuaciones con elementos que aún no consigues en combate. Faltan ${this.balMissing.length} elemento(s): ${esc(this.balMissing.join(', '))}.</p>
        </div>
      `;
    } else if (this.balOutcome && !this.balOutcome.ok) {
      resultHtml = `
        <div class="lab-card error-card">
          <strong class="crimson-text">⚠ AVISO</strong>
          <p class="muted-copy">${esc(this.balOutcome.error)}</p>
        </div>
      `;
    } else if (this.balOutcome?.ok) {
      const res = this.balOutcome.result;
      const eqTerms = (terms) =>
        terms.map((t) => `${t.coefficient > 1 ? `<span class="amber-text">${t.coefficient}</span> ` : ''}${esc(t.formula)}`).join(' + ');
      const checksRows = res.elementChecks.map((c) => `
        <div class="check-row">
          <span>${esc(c.symbol)} (${esc(c.elementName)})</span>
          <span class="amber-text">${c.reactantCount}</span>
          <span class="amber-text">${c.productCount}</span>
          <span class="emerald-text">✓</span>
        </div>
      `).join('');

      resultHtml = `
        <div class="lab-card success-card lab-result-card">
          <div class="row-between">
            <strong class="emerald-text">✓ ECUACIÓN BALANCEADA</strong>
            <span class="cyan-pill">${esc(res.reactionType)}</span>
          </div>
          <div class="equation-display">${eqTerms(res.reactants)} <span class="emerald-text">→</span> ${eqTerms(res.products)}</div>
          <div class="small-label muted-label">VERIFICACIÓN POR ELEMENTO</div>
          <div class="check-table">
            <div class="check-row head"><span>Elemento</span><span>React.</span><span>Prod.</span><span>OK</span></div>
            ${checksRows}
          </div>
          <div class="small-label muted-label">ANÁLISIS ESTEQUIOMÉTRICO</div>
          <div class="lab-steps-list">
            ${res.explanationSteps.map((s) => `<div class="muted-copy">${esc(s)}</div>`).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div class="lab-split-two">
        <div class="lab-split-col">
          <div class="lab-card">
            <div class="row-between">
              <span class="cyan-text small-label">TUS ELEMENTOS (${collected.size})</span>
              <span class="muted-label small-label">${sorted.length ? 'Listos para combinar' : 'Sin cápsulas'}</span>
            </div>
            <div class="${sorted.length ? 'emerald-text small-label' : 'crimson-text muted-copy'}">
              ${sorted.length ? esc(sorted.join(' • ')) : 'Recoge cápsulas elementales derrotando zombies en la selva.'}
            </div>
          </div>
          <div class="lab-card" style="border-color:#FFB300">
            <div class="amber-text small-label">MOTOR DE BALANCEO (GAUSS-JORDAN)</div>
            <div class="search-row">
              <input id="bal-eq-input" class="tactical-input" type="text" value="${esc(this.balInput)}" placeholder="Ej: H2 + O2 -> H2O" autocomplete="off" />
              <button type="button" class="btn-amber" id="bal-submit-btn">BALANCEAR</button>
            </div>
            <div class="token-grid">
              ${tokens.map((tok) => `<button type="button" class="chip" data-bal-token="${esc(tok)}">${esc(tok.trim() || tok)}</button>`).join('')}
            </div>
          </div>
          <div class="lab-card">
            <div class="amber-text small-label">REACCIONES RÁPIDAS</div>
            <div class="chip-wrap">${presetsHtml}</div>
          </div>
        </div>
        <div class="lab-split-col lab-split-scroll">
          ${resultHtml}
        </div>
      </div>
    `;
  }

  _renderMolarReactions(collected) {
    const sorted = [...collected].sort();
    const samples = ['H2O', 'H2O2', 'H2SO4', 'C6H12O6', 'Ca(OH)2', 'Al2(SO4)3', 'NaCl', 'Fe2O3'];
    const sampleChips = samples.map((f) => {
      const req = extractElementsFromFormula(f);
      const unlocked = req.size > 0 && [...req].every((s) => collected.has(s));
      return `<button type="button" class="chip ${unlocked ? 'chip-unlocked' : 'chip-locked'}" data-mol-sample="${esc(f)}">${unlocked ? esc(formatFormulaWithSubscripts(f)) : '🔒'}</button>`;
    }).join('');

    const used = extractElementsFromFormula(this.molInput);
    const missing = [...used].filter((s) => !collected.has(s)).sort();
    const canInspect = this.molInput.trim() && used.size > 0 && missing.length === 0;
    const molar = canInspect ? calculateMolarMass(this.molInput) : null;

    let molarHtml = '';
    if (missing.length > 0) {
      molarHtml = `<div class="lab-card error-card">🔒 Faltan elementos por conseguir en la selva (${esc(missing.join(', '))}) para analizar esta fórmula.</div>`;
    } else if (!molar) {
      molarHtml = `<p class="muted-copy">Ingresa una fórmula válida usando tus elementos conseguidos (ej. H2O).</p>`;
    } else {
      molarHtml = `
        <div class="equation-display row-between compact-eq">
          <div>
            <strong style="font-size:1.15rem">${esc(molar.formula)}</strong>
            <div class="muted-label small-label">Masa molar total</div>
          </div>
          <strong class="emerald-text" style="font-size:1.15rem">${molar.totalMolarMass.toFixed(3)} g/mol</strong>
        </div>
        <div class="breakdown-list">
          ${molar.breakdown.map((b) => `
            <div class="breakdown-row">
              <div class="row-between small-label">
                <span>${esc(b.symbol)} (${esc(b.nameEs)}) ×${b.count}</span>
                <span class="amber-text">${b.subtotalMass.toFixed(2)} g/mol (${b.percentage.toFixed(1)}%)</span>
              </div>
              <div class="progress-bar small"><div class="progress-fill cyan" style="width:${Math.min(100, b.percentage).toFixed(1)}%"></div></div>
            </div>
          `).join('')}
        </div>
      `;
    }

    const recipesHtml = SYNTHESIS_RECIPES.map((rec, idx) => {
      const req = extractElementsFromEquation(rec.equation);
      const unlocked = req.size > 0 && [...req].every((s) => collected.has(s));
      const isMixed = this.completedMixtures.has(rec.title);
      const balanced = unlocked ? balanceEquation(rec.equation) : null;
      const eqText = balanced?.ok ? balanced.result.formattedEquation : rec.equation;
      const mass = isMixed ? calculateMolarMass(rec.productFormula) : null;

      return `
        <div class="recipe-row ${unlocked ? 'unlocked' : ''}">
          <div class="recipe-info">
            <div class="${unlocked ? 'amber-text' : 'muted-label'} small-label" style="font-weight:800">${esc(unlocked ? rec.title : `${rec.title} (Bloqueada)`)}</div>
            <div class="muted-copy" style="font-size:0.76rem">${unlocked ? esc(eqText) : `Faltan ${[...req].filter((s) => !collected.has(s)).length} elemento(s)`}</div>
            ${unlocked && isMixed ? `<div class="emerald-text small-label">✓ ${esc(rec.resultNote)} (${mass ? `${mass.totalMolarMass.toFixed(2)} g/mol` : ''})</div>` : ''}
          </div>
          ${unlocked
            ? `<button type="button" class="${isMixed ? 'btn-emerald' : 'btn-cyan'} btn-compact" data-mix-idx="${idx}">${isMixed ? 'MEZCLADO ✓' : 'MEZCLAR'}</button>`
            : '<span class="crimson-text">🔒</span>'}
        </div>
      `;
    }).join('');

    return `
      <div class="lab-split-two">
        <div class="lab-split-col">
          <div class="lab-card">
            <div class="emerald-text small-label">ELEMENTOS DISPONIBLES (${collected.size})</div>
            <div class="${sorted.length ? 'small-label' : 'crimson-text muted-copy'}">${sorted.length ? esc(sorted.join(' • ')) : 'Sin elementos aún. Recoge cápsulas en la selva.'}</div>
          </div>
          <div class="lab-card" style="border-color:#00E676">
            <div class="emerald-text small-label">CALCULADORA DE MASA MOLAR Y %</div>
            <div class="search-row">
              <input id="mol-formula-input" class="tactical-input compact-input" type="text" value="${esc(this.molInput)}" placeholder="Ej: H2O" autocomplete="off" />
            </div>
            <div class="chip-wrap">${sampleChips}</div>
            ${molarHtml}
          </div>
        </div>
        <div class="lab-split-col lab-split-scroll">
          <div class="lab-card" style="border-color:#00E5FF">
            <div class="cyan-text small-label">⚗ SINTETIZADOR DE MEZCLAS Y REACCIONES</div>
            <div class="recipe-list">${recipesHtml}</div>
          </div>
        </div>
      </div>
    `;
  }

  _renderChallenge() {
    if (this.chalCompleted) {
      return `
        <div class="lab-card challenge-card challenge-done-card" style="border-color:#FF5722">
          <div class="amber-text" style="font-size:1.35rem;font-weight:900">🏆 ¡BOTÍN QUÍMICO DESBLOQUEADO!</div>
          <p class="muted-copy">Completaste los retos con ${this.chalCorrectCount}/${CHALLENGE_BANK.length} aciertos. Tu personaje recibió cargas de mejora acumuladas, escudo y salud en el campo de batalla.</p>
          <button type="button" class="btn-emerald" data-action="close-lab">VOLVER AL COMBATE</button>
        </div>
      `;
    }
    const q = CHALLENGE_BANK[this.chalIndex];
    const letters = ['A', 'B', 'C', 'D'];
    const pipsHtml = CHALLENGE_BANK.map((_, i) => {
      const cls = i < this.chalIndex ? 'done' : i === this.chalIndex ? 'current' : '';
      return `<span class="challenge-pip ${cls}"></span>`;
    }).join('');

    const optsHtml = q.options.map((opt, idx) => {
      const answered = this.chalSelectedOption !== null;
      const isCorrect = idx === q.correctIndex;
      const isPicked = idx === this.chalSelectedOption;
      const cls = !answered ? '' : isCorrect ? 'correct' : isPicked ? 'wrong' : '';
      return `
        <button type="button" class="challenge-opt ${cls}" data-chal-opt="${idx}" ${answered ? 'disabled' : ''}>
          <span class="challenge-opt-key">${letters[idx] || idx + 1}</span>
          <span class="challenge-opt-text">${esc(opt)}</span>
        </button>
      `;
    }).join('');

    let footerHtml = '';
    if (this.chalSelectedOption !== null) {
      const won = this.chalSelectedOption === q.correctIndex;
      footerHtml = `
        <div class="challenge-footer-row">
          <div class="challenge-feedback ${won ? 'success' : 'warn'}">
            <strong class="${won ? 'emerald-text' : 'amber-text'}">${won ? '¡CORRECTO! +400 PTS, Escudo y Salud' : 'REVISIÓN QUÍMICA'}</strong>
            <span>${esc(q.explanation)}</span>
          </div>
          <button type="button" class="btn-amber challenge-next-btn" id="chal-next-btn">${this.chalIndex < CHALLENGE_BANK.length - 1 ? 'SIGUIENTE ▶' : 'FINALIZAR ✓'}</button>
        </div>
      `;
    } else {
      footerHtml = `
        <div class="challenge-hint-bar">
          <span class="muted-label small-label">Selecciona una respuesta para validar y obtener escudo, salud y botín químico.</span>
        </div>
      `;
    }

    return `
      <div class="lab-card challenge-card" style="border-color:#FF5722">
        <div class="row-between challenge-head-row">
          <div class="row-gap">
            <span class="orange-text small-label">RETO ${this.chalIndex + 1}/${CHALLENGE_BANK.length}</span>
            <div class="challenge-pips">${pipsHtml}</div>
          </div>
          <span class="emerald-text small-label">ACIERTOS: ${this.chalCorrectCount}/${CHALLENGE_BANK.length}</span>
        </div>
        <div class="challenge-prompt">${esc(q.prompt)}</div>
        <div class="challenge-opts">${optsHtml}</div>
        ${footerHtml}
      </div>
    `;
  }

  _renderVault(collected, bossCount, maxZ) {
    const pct = Math.min(100, Math.round((collected.size / 118) * 100));
    const chips = [
      `<button type="button" class="chip ${!this.vaultCategory ? 'chip-active' : ''}" data-vault-cat="">Todas (${collected.size}/118)</button>`,
      ...ELEMENT_CATEGORY_LIST.map((cat) => {
        const list = ALL_ELEMENTS.filter((e) => e.category.id === cat.id);
        const ownedCount = list.filter((e) => collected.has(e.symbol)).length;
        return `
          <button type="button" class="chip ${this.vaultCategory === cat.id ? 'chip-active' : ''}" data-vault-cat="${cat.id}" style="${this.vaultCategory === cat.id ? `background:${cat.color};color:#0E1310;border-color:${cat.color}` : ''}">
            ${esc(cat.labelEs)} (${ownedCount}/${list.length})
          </button>
        `;
      }),
    ].join('');

    const cats = this.vaultCategory
      ? ELEMENT_CATEGORY_LIST.filter((c) => c.id === this.vaultCategory)
      : ELEMENT_CATEGORY_LIST;

    const sections = cats.map((cat) => {
      const allInCat = ALL_ELEMENTS.filter((e) => e.category.id === cat.id);
      const visible = this.vaultOnlyCollected ? allInCat.filter((e) => collected.has(e.symbol)) : allInCat;
      const unlockedCount = allInCat.filter((e) => collected.has(e.symbol)).length;
      if (!visible.length && this.vaultOnlyCollected) return '';

      const ownedCards = [];
      const lockedTiles = [];
      for (const el of visible) {
        if (collected.has(el.symbol)) {
          ownedCards.push(`
            <div class="vault-card" style="border-color:${cat.color}">
              <div class="vault-head">
                <div class="vault-badge" style="border-color:${cat.color};color:${cat.color}">
                  <small>${el.atomicNumber}</small>
                  <strong>${esc(el.symbol)}</strong>
                </div>
                <div>
                  <div><strong>${el.atomicNumber}. ${esc(el.nameEs)}</strong> <span class="emerald-text">✓</span></div>
                  <div class="small-label" style="color:${cat.color}">${el.atomicMass} u • ${esc(el.electronConfig)} • ${esc(el.state25C)}</div>
                </div>
              </div>
              <div class="stat-grid compact">
                <div class="stat-pill"><span>p⁺ / e⁻ / n⁰</span><strong>${el.protons} / ${el.electrons} / ${el.neutrons}</strong></div>
                <div class="stat-pill"><span>Valencias</span><strong>${esc(el.valences)}</strong></div>
                <div class="stat-pill"><span>Oxidación</span><strong>${esc(el.oxidationStates)}</strong></div>
                <div class="stat-pill"><span>EN / Pos</span><strong>${el.electronegativity ?? 'N/D'} • G${el.group}/P${el.period}</strong></div>
              </div>
              <div class="muted-copy" style="font-size:0.75rem;margin:0">${esc(el.summaryEs)}</div>
            </div>
          `);
        } else {
          const gated = el.atomicNumber > maxZ;
          const reqText = el.atomicNumber <= 54 ? 'Vence a Dalton (Ol.10)' : el.atomicNumber <= 86 ? 'Vence a Schrödinger (Ol.20)' : 'Vence a Bohr (Ol.30)';
          lockedTiles.push(`
            <div class="vault-locked-tile">
              <strong>🔒 Z=${el.atomicNumber}</strong>
              <span class="${gated ? 'amber-text' : 'muted-label'} small-label">${gated ? reqText : 'En selva'}</span>
            </div>
          `);
        }
      }

      return `
        <div class="lab-card" style="border-color:${cat.color}">
          <div class="row-between">
            <strong style="color:${cat.color}">${esc(cat.labelEs.toUpperCase())}</strong>
            <span class="small-label">${unlockedCount} / ${allInCat.length} desbloqueados</span>
          </div>
          ${ownedCards.length ? `<div class="vault-grid">${ownedCards.join('')}</div>` : ''}
          ${lockedTiles.length ? `<div class="vault-locked-grid">${lockedTiles.join('')}</div>` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="lab-toolbar">
        <div class="lab-toolbar-row">
          <div class="lab-progress-inline">
            <strong class="amber-text small-label">★ COLECCIÓN ${collected.size}/118</strong>
            <div class="progress-bar small"><div class="progress-fill" style="width:${pct}%"></div></div>
            <span class="emerald-text small-label">${esc(bossTierDescription(bossCount))} (Z≤${maxZ})</span>
          </div>
          <button type="button" class="chip ${this.vaultOnlyCollected ? 'chip-active' : ''}" id="vault-filter-toggle">
            ${this.vaultOnlyCollected ? '✓ Solo conseguidos' : 'Ver todos (118)'}
          </button>
        </div>
        <div class="chip-scroll">${chips}</div>
      </div>
      ${sections || '<div class="lab-card muted-copy">Aún no has recolectado cápsulas elementales. Derrota zombies en la selva.</div>'}
    `;
  }

  _renderNomenclature(collected) {
    const q = this.nomSearch.trim().toLowerCase();
    const famMap = Object.fromEntries(NOMENCLATURE_FAMILIES.map((f) => [f.id, f]));

    const filtered = NOMENCLATURE_COMPOUNDS.filter((c) => {
      if (this.nomFamily && c.family !== this.nomFamily) return false;
      const req = extractElementsFromFormula(c.formula);
      const ownedAll = req.size > 0 && [...req].every((s) => collected.has(s));
      if (this.nomOnlyOwned && !ownedAll) return false;
      if (!q) return true;
      return (
        c.formula.toLowerCase().includes(q) ||
        c.systematic.toLowerCase().includes(q) ||
        c.stock.toLowerCase().includes(q) ||
        c.traditional.toLowerCase().includes(q)
      );
    });

    const familyChips = [
      `<button type="button" class="chip ${!this.nomFamily ? 'chip-active' : ''}" data-nom-fam="">Todas (${NOMENCLATURE_COMPOUNDS.length})</button>`,
      ...NOMENCLATURE_FAMILIES.map((f) => {
        const count = NOMENCLATURE_COMPOUNDS.filter((c) => c.family === f.id).length;
        const active = this.nomFamily === f.id;
        return `
          <button type="button" class="chip ${active ? 'chip-active' : ''}" data-nom-fam="${f.id}" style="${active ? `background:${f.color};color:#0E1310;border-color:${f.color}` : ''}">
            <span class="dot" style="background:${f.color}"></span>${esc(f.label)} (${count})
          </button>
        `;
      }),
    ].join('');

    const cardsHtml = filtered.map((c) => {
      const fam = famMap[c.family] || { label: c.family, color: '#FF4F9A' };
      const req = extractElementsFromFormula(c.formula);
      const ownedAll = req.size > 0 && [...req].every((s) => collected.has(s));
      const missingSyms = [...req].filter((s) => !collected.has(s));

      return `
        <div class="nom-card ${ownedAll ? 'owned' : ''}" style="border-color:${ownedAll ? fam.color : 'var(--border)'}">
          <div class="row-between">
            <div class="row-gap">
              <strong class="nom-formula" style="color:${fam.color}">${esc(formatFormulaWithSubscripts(c.formula))}</strong>
              <span class="nom-fam-pill" style="border-color:${fam.color};color:${fam.color}">${esc(fam.label)}</span>
            </div>
            <span class="small-label ${ownedAll ? 'emerald-text' : 'muted-label'}">
              ${ownedAll ? '✓ Completo' : `Faltan: ${esc(missingSyms.join(', '))}`}
            </span>
          </div>
          <div class="small-label amber-text">Ox: ${esc(c.oxidationNote)}</div>
          <div class="nom-systems-grid">
            <div class="nom-sys-box sys">
              <span class="nom-sys-label">SISTEMÁTICA (IUPAC)</span>
              <strong>${esc(c.systematic)}</strong>
            </div>
            <div class="nom-sys-box stock">
              <span class="nom-sys-label">STOCK (ROMANOS)</span>
              <strong>${esc(c.stock)}</strong>
            </div>
            <div class="nom-sys-box trad">
              <span class="nom-sys-label">TRADICIONAL (OSO / ICO)</span>
              <strong>${esc(c.traditional)}</strong>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="lab-toolbar">
        <div class="lab-toolbar-row">
          <div class="row-gap">
            <strong style="color:#FF4F9A" class="small-label">📘 NOMENCLATURA (${filtered.length}/${NOMENCLATURE_COMPOUNDS.length})</strong>
            <div class="nom-legend-row">
              <span class="nom-legend-pill sys"><strong>IUPAC:</strong> griegos</span>
              <span class="nom-legend-pill stock"><strong>Stock:</strong> romanos</span>
              <span class="nom-legend-pill trad"><strong>Trad:</strong> -oso/-ico</span>
            </div>
          </div>
          <div class="search-row compact-search">
            <input id="nom-search-input" class="tactical-input compact-input" type="search" value="${esc(this.nomSearch)}" placeholder="Buscar fórmula o nombre..." autocomplete="off" />
            ${this.nomSearch ? '<button type="button" class="btn-outline small" id="nom-clear-search">✕</button>' : ''}
            <button type="button" class="chip ${this.nomOnlyOwned ? 'chip-active' : ''}" id="nom-owned-toggle">
              ${this.nomOnlyOwned ? '✓ Con mis elem.' : 'Ver todos'}
            </button>
          </div>
        </div>
        <div class="chip-scroll">${familyChips}</div>
      </div>
      <div class="nom-grid">
        ${cardsHtml || '<div class="lab-card muted-copy">No se encontraron compuestos con ese filtro.</div>'}
      </div>
    `;
  }

  _bindEvents(labType, simState) {
    this.container.querySelectorAll('[data-action="close-lab"]').forEach((btn) => {
      btn.addEventListener('click', () => this.onClose());
    });

    if (labType === 'PERIODIC_TABLE') {
      const search = this.container.querySelector('#pt-search-input');
      search?.addEventListener('input', (e) => {
        this.ptSearch = e.target.value;
        this.render(labType, simState);
        const again = this.container.querySelector('#pt-search-input');
        again?.focus();
        again?.setSelectionRange(this.ptSearch.length, this.ptSearch.length);
      });
      this.container.querySelector('#pt-clear-search')?.addEventListener('click', () => {
        this.ptSearch = '';
        this.render(labType, simState);
      });
      this.container.querySelectorAll('[data-pt-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = btn.getAttribute('data-pt-cat') || null;
          this.ptCategory = this.ptCategory === cat ? null : cat;
          this.render(labType, simState);
        });
      });
      this.container.querySelectorAll('[data-pt-z]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.ptSelectedZ = Number(btn.getAttribute('data-pt-z'));
          this.render(labType, simState);
        });
      });
    } else if (labType === 'BALANCER') {
      const input = this.container.querySelector('#bal-eq-input');
      input?.addEventListener('input', (e) => {
        this.balInput = e.target.value;
      });
      const attempt = (raw) => {
        const used = extractElementsFromEquation(raw);
        const missing = [...used].filter((s) => !simState.collectedElements.has(s)).sort();
        if (missing.length > 0) {
          this.balMissing = missing;
          this.balOutcome = null;
        } else if (!raw.trim()) {
          this.balMissing = [];
          this.balOutcome = { ok: false, error: 'Escribe una ecuación química usando tus elementos conseguidos.' };
        } else {
          this.balMissing = [];
          this.balOutcome = balanceEquation(raw);
        }
        this.render(labType, simState);
      };
      this.container.querySelector('#bal-submit-btn')?.addEventListener('click', () => attempt(this.balInput));
      this.container.querySelectorAll('[data-bal-token]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.balInput += btn.getAttribute('data-bal-token') || '';
          this.render(labType, simState);
        });
      });
      this.container.querySelectorAll('[data-bal-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-bal-preset'));
          const [, eq] = PRESET_EQUATIONS[idx];
          const req = extractElementsFromEquation(eq);
          if ([...req].every((s) => simState.collectedElements.has(s))) {
            this.balInput = eq;
            attempt(eq);
          } else {
            this.balMissing = [...req].filter((s) => !simState.collectedElements.has(s)).sort();
            this.balOutcome = null;
            this.render(labType, simState);
          }
        });
      });
    } else if (labType === 'REACTIONS_MOLAR') {
      const input = this.container.querySelector('#mol-formula-input');
      input?.addEventListener('input', (e) => {
        this.molInput = e.target.value;
        this.render(labType, simState);
        const again = this.container.querySelector('#mol-formula-input');
        again?.focus();
        again?.setSelectionRange(this.molInput.length, this.molInput.length);
      });
      this.container.querySelectorAll('[data-mol-sample]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.molInput = btn.getAttribute('data-mol-sample') || '';
          this.render(labType, simState);
        });
      });
      this.container.querySelectorAll('[data-mix-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rec = SYNTHESIS_RECIPES[Number(btn.getAttribute('data-mix-idx'))];
          this.completedMixtures.add(rec.title);
          this.molInput = rec.productFormula;
          this.render(labType, simState);
        });
      });
    } else if (labType === 'CHEM_CHALLENGE') {
      this.container.querySelectorAll('[data-chal-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.chalSelectedOption !== null) return;
          const idx = Number(btn.getAttribute('data-chal-opt'));
          this.chalSelectedOption = idx;
          if (idx === CHALLENGE_BANK[this.chalIndex].correctIndex) {
            this.chalCorrectCount += 1;
            this.onRewardWeapon(this.chalCorrectCount >= 3);
          }
          this.render(labType, simState);
        });
      });
      this.container.querySelector('#chal-next-btn')?.addEventListener('click', () => {
        if (this.chalIndex < CHALLENGE_BANK.length - 1) {
          this.chalIndex += 1;
          this.chalSelectedOption = null;
        } else {
          this.chalCompleted = true;
        }
        this.render(labType, simState);
      });
    } else if (labType === 'ELEMENT_VAULT') {
      this.container.querySelector('#vault-filter-toggle')?.addEventListener('click', () => {
        this.vaultOnlyCollected = !this.vaultOnlyCollected;
        this.render(labType, simState);
      });
      this.container.querySelectorAll('[data-vault-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = btn.getAttribute('data-vault-cat') || null;
          this.vaultCategory = this.vaultCategory === cat ? null : cat;
          this.render(labType, simState);
        });
      });
    } else if (labType === 'NOMENCLATURE') {
      const search = this.container.querySelector('#nom-search-input');
      search?.addEventListener('input', (e) => {
        this.nomSearch = e.target.value;
        this.render(labType, simState);
        const again = this.container.querySelector('#nom-search-input');
        again?.focus();
        again?.setSelectionRange(this.nomSearch.length, this.nomSearch.length);
      });
      this.container.querySelector('#nom-clear-search')?.addEventListener('click', () => {
        this.nomSearch = '';
        this.render(labType, simState);
      });
      this.container.querySelector('#nom-owned-toggle')?.addEventListener('click', () => {
        this.nomOnlyOwned = !this.nomOnlyOwned;
        this.render(labType, simState);
      });
      this.container.querySelectorAll('[data-nom-fam]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fam = btn.getAttribute('data-nom-fam') || null;
          this.nomFamily = this.nomFamily === fam ? null : fam;
          this.render(labType, simState);
        });
      });
    }
  }
}
