export const COLORS = {
  gunmetalDark: '#0E1310',
  bunkerSurface: '#17201B',
  bunkerElevated: '#212D26',
  bunkerBorder: '#33473B',
  chemEmerald: '#00E676',
  chemEmeraldDim: '#0A5C36',
  hazardAmber: '#FFB300',
  hazardAmberDim: '#5C4200',
  blasterOrange: '#FF5722',
  plasmaCyan: '#00E5FF',
  dangerCrimson: '#FF3D57',
  royalViolet: '#D580FF',
  lovePink: '#FF4F9A',
  textPrimary: '#F0F6F2',
  textSecondary: '#A7BDB0',
  textMuted: '#72897B',
};

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;
export const PLAYER_SPAWN_X = 1800;
export const PLAYER_SPAWN_Y = 1200;

export const DALTON_SHIELD_COOLDOWN_MS = 45000;

export const HERO_STYLE_THEMES = {
  CLASSIC: { id: 'CLASSIC', label: 'Táctico Clásico', visor: '#80DEEA', trim: '#00E676' },
  NEON_CYBER: { id: 'NEON_CYBER', label: 'Neón Cian', visor: '#00E5FF', trim: '#18FFFF' },
  CRIMSON_VANGUARD: { id: 'CRIMSON_VANGUARD', label: 'Carmesí Élite', visor: '#FF8A80', trim: '#FF3D57' },
  SOLAR_GOLD: { id: 'SOLAR_GOLD', label: 'Oro Alquímico', visor: '#FFF59D', trim: '#FFB300' },
};

export const LAB_DEFINITIONS = [
  {
    type: 'PERIODIC_TABLE',
    id: 'lab_alfa',
    code: 'LAB ALFA',
    icon: '⚛',
    title: 'Tabla Periódica Interactiva',
    subtitle: '118 elementos • Valencias, oxidación y partículas',
    accentColor: '#00E5FF',
    x: 700,
    y: 1220,
    width: 176,
    height: 130,
  },
  {
    type: 'BALANCER',
    id: 'lab_beta',
    code: 'LAB BETA',
    icon: '⚖',
    title: 'Balanceador de Ecuaciones',
    subtitle: 'Balanceo automático con tus elementos',
    accentColor: '#FFB300',
    x: 2860,
    y: 660,
    width: 176,
    height: 130,
  },
  {
    type: 'REACTIONS_MOLAR',
    id: 'lab_gamma',
    code: 'LAB GAMMA',
    icon: '⚗',
    title: 'Mezclas y Masa Molar',
    subtitle: 'Realiza mezclas con elementos conseguidos',
    accentColor: '#00E676',
    x: 2900,
    y: 1780,
    width: 176,
    height: 130,
  },
  {
    type: 'CHEM_CHALLENGE',
    id: 'lab_delta',
    code: 'LAB DELTA',
    icon: '⚡',
    title: 'Misión: Desafío Químico',
    subtitle: 'Resuelve retos para ganar cargas de mejora y escudo',
    accentColor: '#FF5722',
    x: 820,
    y: 500,
    width: 176,
    height: 130,
  },
  {
    type: 'ELEMENT_VAULT',
    id: 'lab_epsilon',
    code: 'LAB ÉPSILON',
    icon: '🧬',
    title: 'Bóveda de Colección',
    subtitle: 'Clasificación fija y fichas atómicas completas',
    accentColor: '#D580FF',
    x: 1800,
    y: 2020,
    width: 176,
    height: 130,
  },
  {
    type: 'NOMENCLATURE',
    id: 'lab_zeta',
    code: 'LAB ZETA',
    icon: '📘',
    title: 'Nomenclatura Química',
    subtitle: 'Sistemática, Stock y Tradicional de compuestos y mezclas',
    accentColor: '#FF4F9A',
    x: 1800,
    y: 380,
    width: 176,
    height: 130,
  },
];

export const LABS_BY_TYPE = Object.fromEntries(LAB_DEFINITIONS.map((l) => [l.type, l]));

export const WORLD_OBSTACLES = [
  { id: 'o1', x: 1600, y: 1020, width: 110, height: 44, kind: 'SANDBAG' },
  { id: 'o2', x: 1920, y: 1020, width: 110, height: 44, kind: 'SANDBAG' },
  { id: 'o3', x: 1600, y: 1340, width: 110, height: 44, kind: 'SANDBAG' },
  { id: 'o4', x: 1920, y: 1340, width: 110, height: 44, kind: 'SANDBAG' },
  { id: 'o5', x: 1210, y: 920, width: 118, height: 44, kind: 'JUNGLE_LOG' },
  { id: 'o6', x: 1260, y: 1490, width: 74, height: 74, kind: 'ACID_VAT' },
  { id: 'o7', x: 2340, y: 890, width: 118, height: 44, kind: 'JUNGLE_LOG' },
  { id: 'o8', x: 2350, y: 1520, width: 74, height: 74, kind: 'ACID_VAT' },
  { id: 'o9', x: 450, y: 860, width: 88, height: 88, kind: 'STONE_RUIN' },
  { id: 'o10', x: 3160, y: 1140, width: 88, height: 88, kind: 'STONE_RUIN' },
  { id: 'o11', x: 1420, y: 560, width: 86, height: 86, kind: 'STONE_RUIN' },
  { id: 'o12', x: 2180, y: 1920, width: 86, height: 86, kind: 'STONE_RUIN' },
  { id: 'o13', x: 1040, y: 1780, width: 104, height: 48, kind: 'SANDBAG' },
  { id: 'o14', x: 2540, y: 1180, width: 104, height: 48, kind: 'SANDBAG' },
];

export const JUNGLE_DECOR = [
  // Lush Broadleaf & Palm Canopy Trees (outer meadow & scenic groves)
  { x: 260, y: 280, scale: 1.2, kind: 'PALM_TREE' },
  { x: 520, y: 240, scale: 1.05, kind: 'PINE_TREE' },
  { x: 1120, y: 260, scale: 1.1, kind: 'PALM_TREE' },
  { x: 1380, y: 240, scale: 1.15, kind: 'PINE_TREE' },
  { x: 2220, y: 260, scale: 1.1, kind: 'PALM_TREE' },
  { x: 2480, y: 230, scale: 1.2, kind: 'PINE_TREE' },
  { x: 3260, y: 310, scale: 1.22, kind: 'PALM_TREE' },
  { x: 3410, y: 580, scale: 1.1, kind: 'PINE_TREE' },
  { x: 240, y: 680, scale: 1.1, kind: 'PINE_TREE' },
  { x: 290, y: 1580, scale: 1.18, kind: 'PALM_TREE' },
  { x: 460, y: 2050, scale: 1.12, kind: 'PINE_TREE' },
  { x: 840, y: 2120, scale: 1.15, kind: 'PALM_TREE' },
  { x: 1320, y: 2140, scale: 1.1, kind: 'PALM_TREE' },
  { x: 2280, y: 2150, scale: 1.15, kind: 'PINE_TREE' },
  { x: 2620, y: 2080, scale: 1.18, kind: 'PALM_TREE' },
  { x: 3290, y: 1960, scale: 1.15, kind: 'PALM_TREE' },
  { x: 3390, y: 1480, scale: 1.12, kind: 'PINE_TREE' },
  { x: 3120, y: 920, scale: 1.05, kind: 'PALM_TREE' },
  { x: 440, y: 1280, scale: 1.05, kind: 'PINE_TREE' },
  { x: 1080, y: 680, scale: 1.0, kind: 'PINE_TREE' },
  { x: 2520, y: 520, scale: 1.05, kind: 'PALM_TREE' },
  { x: 1460, y: 1620, scale: 1.08, kind: 'PINE_TREE' },
  { x: 2140, y: 1640, scale: 1.05, kind: 'PALM_TREE' },
  { x: 2680, y: 1360, scale: 1.05, kind: 'PINE_TREE' },
  { x: 880, y: 1640, scale: 1.1, kind: 'PALM_TREE' },

  // Flowering Wild Bushes & Fern Clusters
  { x: 1500, y: 820, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 2080, y: 830, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 960, y: 1540, scale: 1.05, kind: 'FERN_PATCH' },
  { x: 2560, y: 1460, scale: 1.05, kind: 'FERN_PATCH' },
  { x: 2480, y: 700, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 640, y: 760, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 1340, y: 760, scale: 0.9, kind: 'FERN_PATCH' },
  { x: 2240, y: 720, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 1480, y: 1480, scale: 0.9, kind: 'FERN_PATCH' },
  { x: 2090, y: 1470, scale: 0.9, kind: 'FERN_PATCH' },
  { x: 660, y: 1780, scale: 1.05, kind: 'FERN_PATCH' },
  { x: 1180, y: 1920, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 2420, y: 1900, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 3060, y: 1620, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 3080, y: 520, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 1660, y: 580, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 1940, y: 580, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 1640, y: 1840, scale: 0.95, kind: 'FERN_PATCH' },
  { x: 1960, y: 1840, scale: 0.95, kind: 'FERN_PATCH' },

  // Mossy Boulders & Rock Formations
  { x: 560, y: 1080, scale: 1.0, kind: 'MOSS_ROCKS' },
  { x: 2980, y: 1280, scale: 1.0, kind: 'MOSS_ROCKS' },
  { x: 860, y: 840, scale: 0.95, kind: 'MOSS_ROCKS' },
  { x: 1360, y: 420, scale: 1.05, kind: 'MOSS_ROCKS' },
  { x: 2240, y: 440, scale: 1.0, kind: 'MOSS_ROCKS' },
  { x: 2740, y: 1060, scale: 0.95, kind: 'MOSS_ROCKS' },
  { x: 1440, y: 1820, scale: 1.05, kind: 'MOSS_ROCKS' },
  { x: 2120, y: 1780, scale: 0.95, kind: 'MOSS_ROCKS' },
  { x: 760, y: 1460, scale: 0.9, kind: 'MOSS_ROCKS' },
  { x: 2980, y: 2040, scale: 1.1, kind: 'MOSS_ROCKS' },
  { x: 460, y: 480, scale: 1.0, kind: 'MOSS_ROCKS' },

  // Wildflower Meadow Beds
  { x: 1660, y: 920, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 1940, y: 920, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 1660, y: 1460, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 1940, y: 1460, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 1020, y: 1120, scale: 1.05, kind: 'FLOWER_BED' },
  { x: 2560, y: 1020, scale: 1.05, kind: 'FLOWER_BED' },
  { x: 1120, y: 1380, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 2440, y: 1380, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 720, y: 980, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 2880, y: 920, scale: 1.0, kind: 'FLOWER_BED' },
  { x: 1580, y: 2060, scale: 1.05, kind: 'FLOWER_BED' },
  { x: 2020, y: 2060, scale: 1.05, kind: 'FLOWER_BED' },

  // Stone-Rimmed Meadow Springs
  { x: 1650, y: 1640, scale: 1.0, kind: 'WATER_PUDDLE' },
  { x: 2150, y: 1140, scale: 0.9, kind: 'WATER_PUDDLE' },
  { x: 1120, y: 1140, scale: 0.9, kind: 'WATER_PUDDLE' },
  { x: 2660, y: 1680, scale: 0.95, kind: 'WATER_PUDDLE' },
  { x: 960, y: 740, scale: 0.9, kind: 'WATER_PUDDLE' },

  // Ancient Mossy Ruin Pillars
  { x: 1480, y: 1020, scale: 1.0, kind: 'RUIN_PILLAR' },
  { x: 2120, y: 1020, scale: 1.0, kind: 'RUIN_PILLAR' },
  { x: 1480, y: 1380, scale: 1.0, kind: 'RUIN_PILLAR' },
  { x: 2120, y: 1380, scale: 1.0, kind: 'RUIN_PILLAR' },
  { x: 1560, y: 480, scale: 1.05, kind: 'RUIN_PILLAR' },
  { x: 2040, y: 480, scale: 1.05, kind: 'RUIN_PILLAR' },

  // Warm Camp Lantern Posts along central crossroads
  { x: 1650, y: 1075, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 1950, y: 1075, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 1650, y: 1325, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 1950, y: 1325, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 920, y: 1210, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 2660, y: 770, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 2680, y: 1660, scale: 1.0, kind: 'CAMP_TORCH' },
  { x: 1800, y: 640, scale: 1.0, kind: 'CAMP_TORCH' },
];

export const WEAPON_TYPES = {
  PISTOL: { id: 'PISTOL', label: 'CARABINA QUÍMICA', fireIntervalMs: 210, damage: 28, bulletSpeed: 960, color: '#FFD54F' },
};

export const ENEMY_KINDS = {
  ZOMBIE_SOLDIER: { id: 'ZOMBIE_SOLDIER', maxHp: 54, speed: 116, radius: 22, scoreValue: 110 },
  TOXIC_ZOMBIE: { id: 'TOXIC_ZOMBIE', maxHp: 42, speed: 176, radius: 20, scoreValue: 130 },
  SPITTER_ZOMBIE: { id: 'SPITTER_ZOMBIE', maxHp: 58, speed: 102, radius: 21, scoreValue: 150 },
  FROST_ZOMBIE: { id: 'FROST_ZOMBIE', maxHp: 64, speed: 146, radius: 21, scoreValue: 165 },
  HAZMAT_BOMBER: { id: 'HAZMAT_BOMBER', maxHp: 76, speed: 158, radius: 24, scoreValue: 195 },
  KAMIKAZE_ZOMBIE: { id: 'KAMIKAZE_ZOMBIE', maxHp: 44, speed: 226, radius: 21, scoreValue: 210 },
  ZOMBIE_BRUTE: { id: 'ZOMBIE_BRUTE', maxHp: 170, speed: 82, radius: 32, scoreValue: 360 },
  BOSS: { id: 'BOSS', maxHp: 1150, speed: 92, radius: 44, scoreValue: 2000 },
};

export const ENEMY_FACTIONS = {
  ZOMBIE: { id: 'ZOMBIE', label: 'Horda Zombie' },
  ALIEN: { id: 'ALIEN', label: 'Invasión Alienígena' },
  VAMPIRE: { id: 'VAMPIRE', label: 'Legión Vampírica' },
  ROBOT: { id: 'ROBOT', label: 'Legión Robótica' },
};

export function factionForBossCount(bossesDefeatedCount) {
  if (bossesDefeatedCount <= 0) return 'ZOMBIE';
  if (bossesDefeatedCount < 3) return 'ALIEN';
  if (bossesDefeatedCount === 3) return 'VAMPIRE';
  return 'ROBOT';
}

export const BOSS_KINDS = {
  DALTON: {
    id: 'DALTON',
    displayName: 'JEFE DALTON',
    abilityLabel: 'Escudo Atómico (45s al romperse) + Escolta',
    maxHp: 2400,
    speed: 104,
    accentColor: '#00E5FF',
    isFinal: false,
  },
  SCHRODINGER: {
    id: 'SCHRODINGER',
    displayName: 'JEFE SCHRÖDINGER',
    abilityLabel: 'Ráfaga de Gatos Cuánticos',
    maxHp: 3100,
    speed: 122,
    accentColor: '#FF78C4',
    isFinal: false,
  },
  BOHR: {
    id: 'BOHR',
    displayName: 'JEFE BOHR',
    abilityLabel: 'Órbitas Planetarias Aceleradas',
    maxHp: 3800,
    speed: 115,
    accentColor: '#FFB300',
    isFinal: false,
  },
  ALFRED_NOBEL: {
    id: 'ALFRED_NOBEL',
    displayName: 'JEFE ALFRED NOBEL',
    abilityLabel: 'Dinamita Telegráfica (marca punto de caída y distancia)',
    maxHp: 4500,
    speed: 112,
    accentColor: '#FF7043',
    isFinal: false,
  },
  PROFE_FER: {
    id: 'PROFE_FER',
    displayName: 'Profe Fer',
    abilityLabel: 'Corazones Letales (1 toque mortal sin escudo)',
    maxHp: 5400,
    speed: 124,
    accentColor: '#FF4F9A',
    isFinal: true,
  },
};

export const MID_BOSS_ORDER = ['DALTON', 'SCHRODINGER', 'BOHR', 'ALFRED_NOBEL'];
export const FINAL_BOSS_ID = 'PROFE_FER';
export const BOSS_ORDER = [...MID_BOSS_ORDER, FINAL_BOSS_ID];

export function bossForWave(wave) {
  if (wave <= 0 || wave % 10 !== 0) return null;
  const idx = Math.floor(wave / 10) - 1;
  if (idx < MID_BOSS_ORDER.length) return MID_BOSS_ORDER[idx];
  return FINAL_BOSS_ID;
}

export function maxAtomicNumberForBossTier(bossesDefeatedCount) {
  if (bossesDefeatedCount <= 0) return 20;
  if (bossesDefeatedCount === 1) return 54;
  if (bossesDefeatedCount === 2) return 86;
  return 118;
}

export function bossTierDescription(bossesDefeatedCount) {
  if (bossesDefeatedCount <= 0) return 'Fase Zombie • Nivel 1 • Jefe: Dalton';
  if (bossesDefeatedCount === 1) return 'Fase Alien • Nivel 2 • Jefe: Schrödinger';
  if (bossesDefeatedCount === 2) return 'Fase Alien • Nivel 3 • Jefe: Bohr';
  if (bossesDefeatedCount === 3) return 'Fase Vampiro • Jefe: Alfred Nobel';
  if (bossesDefeatedCount === 4) return 'Fase Robot • Jefe Final: Profe Fer';
  return 'Fase Robot • ¡Profe Fer derrotado!';
}

export const PLAYABLE_HEROES = {
  COMMANDO: {
    id: 'COMMANDO',
    displayName: 'COMANDO',
    subtitle: 'Soldado Químico',
    abilityDescription: 'Disparo personalizable: balas grandes, disparo múltiple (hasta 5) y perforación progresiva.',
    accentColor: '#00E676',
    unlockBoss: null,
  },
  DALTON: {
    id: 'DALTON',
    displayName: 'DALTON',
    subtitle: 'Maestro Atómico',
    abilityDescription: 'Esferas atómicas en abanico + Escudo Atómico absorbente (45s de recarga al romperse).',
    accentColor: '#00E5FF',
    unlockBoss: 'DALTON',
  },
  SCHRODINGER: {
    id: 'SCHRODINGER',
    displayName: 'SCHRÖDINGER',
    subtitle: 'Señor Cuántico',
    abilityDescription: 'Gatos Cuánticos teledirigidos con explosión en área y mejoras exclusivas de enjambre.',
    accentColor: '#FF78C4',
    unlockBoss: 'SCHRODINGER',
  },
  BOHR: {
    id: 'BOHR',
    displayName: 'BOHR',
    subtitle: 'Núcleo Planetario',
    abilityDescription: 'Electrones orbitales giratorios + ráfaga orbital con mejoras exclusivas de órbita.',
    accentColor: '#FFB300',
    unlockBoss: 'BOHR',
  },
  ALFRED_NOBEL: {
    id: 'ALFRED_NOBEL',
    displayName: 'ALFRED NOBEL',
    subtitle: 'Maestro Explosivo',
    abilityDescription: 'Lanza cargas de dinamita con radio marcado en el suelo y mejoras de detonación en área.',
    accentColor: '#FF7043',
    unlockBoss: 'ALFRED_NOBEL',
  },
  PROFE_FER: {
    id: 'PROFE_FER',
    displayName: 'Profe Fer',
    subtitle: 'Jefe Final Supremo',
    abilityDescription: 'Ráfaga de corazones energéticos de alto impacto + carisma letal en la selva.',
    accentColor: '#FF4F9A',
    unlockBoss: 'PROFE_FER',
  },
};

export const UPGRADE_RARITIES = {
  COMUN: { id: 'COMUN', label: 'COMÚN', color: '#90A4AE', baseWeight: 0.74 },
  RARO: { id: 'RARO', label: 'RARO', color: '#00E5FF', baseWeight: 0.21 },
  LEGENDARIO: { id: 'LEGENDARIO', label: 'LEGENDARIO', color: '#FFB300', baseWeight: 0.05 },
};

export const UPGRADE_STAT_KINDS = [
  'SPEED',
  'DAMAGE',
  'LUCK',
  'FIRE_RATE',
  'ARMOR',
  'HEAVY_CALIBER',
  'MULTISHOT',
  'PIERCE',
  'DALTON_SPREAD',
  'DALTON_SHIELD_REGEN',
  'DALTON_CORE',
  'SCHRO_SWARM',
  'SCHRO_BLAST',
  'SCHRO_TRACKING',
  'BOHR_ELECTRON',
  'BOHR_SPIN',
  'BOHR_BOLT',
  'NOBEL_RADIUS',
  'NOBEL_VOLLEY',
  'FER_HEART_WAVE',
  'FER_AURA',
];

export const CHALLENGE_BANK = [
  {
    prompt: 'Balancea la síntesis de agua:  __ H₂ + O₂ → __ H₂O. ¿Cuáles son los coeficientes para H₂ y H₂O?',
    options: ['2 y 2', '1 y 2', '2 y 1', '4 y 2'],
    correctIndex: 0,
    explanation: '2 H₂ + 1 O₂ → 2 H₂O conserva 4 átomos de H y 2 átomos de O en ambos lados.',
  },
  {
    prompt: '¿Qué elemento tiene número atómico Z = 26 y es fundamental en el acero y la hemoglobina?',
    options: ['Cobre (Cu)', 'Hierro (Fe)', 'Zinc (Zn)', 'Manganeso (Mn)'],
    correctIndex: 1,
    explanation: 'El Hierro (Fe) posee Z = 26 en el grupo 8 de los metales de transición.',
  },
  {
    prompt: 'En la reacción  N₂ + 3 H₂ → __ NH₃, ¿qué coeficiente balancea al amoníaco NH₃?',
    options: ['1', '2', '3', '4'],
    correctIndex: 1,
    explanation: 'Con 2 NH₃ se obtienen 2 átomos de N y 6 de H en ambos lados.',
  },
  {
    prompt: '¿Cuál es el único halógeno líquido a temperatura ambiente (25 °C)?',
    options: ['Cloro (Cl)', 'Flúor (F)', 'Bromo (Br)', 'Yodo (I)'],
    correctIndex: 2,
    explanation: 'El Bromo (Br, Z=35) es un líquido rojo pardo a temperatura ambiente.',
  },
  {
    prompt: 'Balancea la oxidación del hierro: __ Fe + __ O₂ → __ Fe₂O₃',
    options: ['2, 3, 1', '4, 3, 2', '3, 2, 1', '2, 2, 2'],
    correctIndex: 1,
    explanation: '4 Fe + 3 O₂ → 2 Fe₂O₃ iguala 4 Fe y 6 O en reactivos y productos.',
  },
];

export const SYNTHESIS_RECIPES = [
  {
    title: 'Agua (Síntesis H₂ + O₂)',
    equation: 'H2 + O2 -> H2O',
    productFormula: 'H2O',
    resultNote: 'Mezcla exotérmica limpia que genera agua destilada.',
  },
  {
    title: 'Peróxido de Hidrógeno',
    equation: 'H2 + O2 -> H2O2',
    productFormula: 'H2O2',
    resultNote: 'Solución antiséptica oxidante.',
  },
  {
    title: 'Sal Común (Na + Cl)',
    equation: 'Na + Cl2 -> NaCl',
    productFormula: 'NaCl',
    resultNote: 'Cristalización iónica de cloruro de sodio.',
  },
  {
    title: 'Óxido Férrico (Fe + O)',
    equation: 'Fe + O2 -> Fe2O3',
    productFormula: 'Fe2O3',
    resultNote: 'Oxidación metálica formando hematita.',
  },
  {
    title: 'Ácido Clorhídrico + Magnesio',
    equation: 'Mg + HCl -> MgCl2 + H2',
    productFormula: 'MgCl2',
    resultNote: 'Liberación efervescente de hidrógeno gaseoso.',
  },
  {
    title: 'Combustión de Metano',
    equation: 'CH4 + O2 -> CO2 + H2O',
    productFormula: 'CO2',
    resultNote: 'Reacción completa de hidrocarburo.',
  },
];

export const NOMENCLATURE_FAMILIES = [
  { id: 'OXIDOS_BASICOS', label: 'Óxidos Básicos', color: '#FF7043' },
  { id: 'OXIDOS_ACIDOS', label: 'Óxidos Ácidos (Anhídridos)', color: '#FFB300' },
  { id: 'HIDROXIDOS', label: 'Hidróxidos (Bases)', color: '#00E5FF' },
  { id: 'ACIDOS', label: 'Ácidos (Hidrácidos / Oxácidos)', color: '#00E676' },
  { id: 'HIDRUROS', label: 'Hidruros', color: '#D580FF' },
  { id: 'SALES', label: 'Sales y Mezclas Comunes', color: '#FF4F9A' },
];

export const NOMENCLATURE_COMPOUNDS = [
  // Óxidos Básicos (Metal + O)
  {
    formula: 'FeO',
    family: 'OXIDOS_BASICOS',
    systematic: 'Monóxido de hierro',
    stock: 'Óxido de hierro (II)',
    traditional: 'Óxido ferroso',
    oxidationNote: 'Fe (+2), O (-2)',
  },
  {
    formula: 'Fe2O3',
    family: 'OXIDOS_BASICOS',
    systematic: 'Trióxido de dihierro',
    stock: 'Óxido de hierro (III)',
    traditional: 'Óxido férrico',
    oxidationNote: 'Fe (+3), O (-2)',
  },
  {
    formula: 'Cu2O',
    family: 'OXIDOS_BASICOS',
    systematic: 'Monóxido de dicobre',
    stock: 'Óxido de cobre (I)',
    traditional: 'Óxido cuproso',
    oxidationNote: 'Cu (+1), O (-2)',
  },
  {
    formula: 'CuO',
    family: 'OXIDOS_BASICOS',
    systematic: 'Monóxido de cobre',
    stock: 'Óxido de cobre (II)',
    traditional: 'Óxido cúprico',
    oxidationNote: 'Cu (+2), O (-2)',
  },
  {
    formula: 'Na2O',
    family: 'OXIDOS_BASICOS',
    systematic: 'Monóxido de disodio',
    stock: 'Óxido de sodio',
    traditional: 'Óxido sódico',
    oxidationNote: 'Na (+1), O (-2)',
  },
  {
    formula: 'CaO',
    family: 'OXIDOS_BASICOS',
    systematic: 'Monóxido de calcio',
    stock: 'Óxido de calcio',
    traditional: 'Óxido cálcico (cal viva)',
    oxidationNote: 'Ca (+2), O (-2)',
  },
  {
    formula: 'Al2O3',
    family: 'OXIDOS_BASICOS',
    systematic: 'Trióxido de dialuminio',
    stock: 'Óxido de aluminio',
    traditional: 'Óxido alumínico',
    oxidationNote: 'Al (+3), O (-2)',
  },
  // Óxidos Ácidos / Anhídridos (No Metal + O)
  {
    formula: 'CO',
    family: 'OXIDOS_ACIDOS',
    systematic: 'Monóxido de carbono',
    stock: 'Óxido de carbono (II)',
    traditional: 'Anhídrido carbonoso',
    oxidationNote: 'C (+2), O (-2)',
  },
  {
    formula: 'CO2',
    family: 'OXIDOS_ACIDOS',
    systematic: 'Dióxido de carbono',
    stock: 'Óxido de carbono (IV)',
    traditional: 'Anhídrido carbónico',
    oxidationNote: 'C (+4), O (-2)',
  },
  {
    formula: 'SO2',
    family: 'OXIDOS_ACIDOS',
    systematic: 'Dióxido de azufre',
    stock: 'Óxido de azufre (IV)',
    traditional: 'Anhídrido sulfuroso',
    oxidationNote: 'S (+4), O (-2)',
  },
  {
    formula: 'SO3',
    family: 'OXIDOS_ACIDOS',
    systematic: 'Trióxido de azufre',
    stock: 'Óxido de azufre (VI)',
    traditional: 'Anhídrido sulfúrico',
    oxidationNote: 'S (+6), O (-2)',
  },
  {
    formula: 'Cl2O',
    family: 'OXIDOS_ACIDOS',
    systematic: 'Monóxido de dicloro',
    stock: 'Óxido de cloro (I)',
    traditional: 'Anhídrido hipocloroso',
    oxidationNote: 'Cl (+1), O (-2)',
  },
  {
    formula: 'Cl2O7',
    family: 'OXIDOS_ACIDOS',
    systematic: 'Heptóxido de dicloro',
    stock: 'Óxido de cloro (VII)',
    traditional: 'Anhídrido perclórico',
    oxidationNote: 'Cl (+7), O (-2)',
  },
  // Hidróxidos (Metal + OH)
  {
    formula: 'NaOH',
    family: 'HIDROXIDOS',
    systematic: 'Hidróxido de sodio',
    stock: 'Hidróxido de sodio',
    traditional: 'Hidróxido sódico (sosa cáustica)',
    oxidationNote: 'Na (+1), OH (-1)',
  },
  {
    formula: 'Ca(OH)2',
    family: 'HIDROXIDOS',
    systematic: 'Dihidróxido de calcio',
    stock: 'Hidróxido de calcio',
    traditional: 'Hidróxido cálcico (cal apagada)',
    oxidationNote: 'Ca (+2), OH (-1)',
  },
  {
    formula: 'Fe(OH)2',
    family: 'HIDROXIDOS',
    systematic: 'Dihidróxido de hierro',
    stock: 'Hidróxido de hierro (II)',
    traditional: 'Hidróxido ferroso',
    oxidationNote: 'Fe (+2), OH (-1)',
  },
  {
    formula: 'Fe(OH)3',
    family: 'HIDROXIDOS',
    systematic: 'Trihidróxido de hierro',
    stock: 'Hidróxido de hierro (III)',
    traditional: 'Hidróxido férrico',
    oxidationNote: 'Fe (+3), OH (-1)',
  },
  {
    formula: 'Al(OH)3',
    family: 'HIDROXIDOS',
    systematic: 'Trihidróxido de aluminio',
    stock: 'Hidróxido de aluminio',
    traditional: 'Hidróxido alumínico',
    oxidationNote: 'Al (+3), OH (-1)',
  },
  // Ácidos
  {
    formula: 'HCl',
    family: 'ACIDOS',
    systematic: 'Cloruro de hidrógeno',
    stock: 'Cloruro de hidrógeno (ac.)',
    traditional: 'Ácido clorhídrico',
    oxidationNote: 'H (+1), Cl (-1)',
  },
  {
    formula: 'H2S',
    family: 'ACIDOS',
    systematic: 'Sulfuro de dihidrógeno',
    stock: 'Sulfuro de hidrógeno (ac.)',
    traditional: 'Ácido sulfhídrico',
    oxidationNote: 'H (+1), S (-2)',
  },
  {
    formula: 'H2SO4',
    family: 'ACIDOS',
    systematic: 'Tetraoxosulfato (VI) de hidrógeno',
    stock: 'Ácido tetraoxosulfúrico (VI)',
    traditional: 'Ácido sulfúrico',
    oxidationNote: 'H (+1), S (+6), O (-2)',
  },
  {
    formula: 'HNO3',
    family: 'ACIDOS',
    systematic: 'Trioxonitrato (V) de hidrógeno',
    stock: 'Ácido trioxonítrico (V)',
    traditional: 'Ácido nítrico',
    oxidationNote: 'H (+1), N (+5), O (-2)',
  },
  // Hidruros
  {
    formula: 'NaH',
    family: 'HIDRUROS',
    systematic: 'Monohidruro de sodio',
    stock: 'Hidruro de sodio',
    traditional: 'Hidruro sódico',
    oxidationNote: 'Na (+1), H (-1)',
  },
  {
    formula: 'NH3',
    family: 'HIDRUROS',
    systematic: 'Trihidruro de nitrógeno (Azano)',
    stock: 'Hidruro de nitrógeno (III)',
    traditional: 'Amoníaco',
    oxidationNote: 'N (-3), H (+1)',
  },
  {
    formula: 'CH4',
    family: 'HIDRUROS',
    systematic: 'Tetrahidruro de carbono',
    stock: 'Hidruro de carbono (IV)',
    traditional: 'Metano',
    oxidationNote: 'C (-4), H (+1)',
  },
  // Sales y Mezclas Comunes
  {
    formula: 'NaCl',
    family: 'SALES',
    systematic: 'Monocloruro de sodio',
    stock: 'Cloruro de sodio',
    traditional: 'Cloruro sódico (sal común)',
    oxidationNote: 'Na (+1), Cl (-1)',
  },
  {
    formula: 'FeCl3',
    family: 'SALES',
    systematic: 'Tricloruro de hierro',
    stock: 'Cloruro de hierro (III)',
    traditional: 'Cloruro férrico',
    oxidationNote: 'Fe (+3), Cl (-1)',
  },
  {
    formula: 'CaSO4',
    family: 'SALES',
    systematic: 'Tetraoxosulfato (VI) de calcio',
    stock: 'Sulfato de calcio',
    traditional: 'Sulfato cálcico (yeso)',
    oxidationNote: 'Ca (+2), S (+6), O (-2)',
  },
  {
    formula: 'H2O',
    family: 'SALES',
    systematic: 'Monóxido de dihidrógeno (Oxidano)',
    stock: 'Óxido de hidrógeno',
    traditional: 'Agua',
    oxidationNote: 'H (+1), O (-2)',
  },
  {
    formula: 'H2O2',
    family: 'SALES',
    systematic: 'Dióxido de dihidrógeno',
    stock: 'Peróxido de hidrógeno',
    traditional: 'Agua oxigenada',
    oxidationNote: 'H (+1), O (-1)',
  },
];

export const CORE_ELEMENT_POOL = [
  'H', 'O', 'C', 'N', 'Na', 'Cl', 'Fe', 'Ca', 'S', 'Mg', 'Al', 'K', 'Cu', 'Zn',
];

export const EXTENDED_ELEMENT_POOL = [
  'He', 'Li', 'Be', 'B', 'F', 'Ne', 'Si', 'P', 'Ar', 'Ti', 'Cr', 'Mn', 'Co', 'Ni',
  'Br', 'Ag', 'Sn', 'I', 'Xe', 'Ba', 'Pt', 'Au', 'Hg', 'Pb', 'U',
];
