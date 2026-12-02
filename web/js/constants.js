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
  textPrimary: '#F0F6F2',
  textSecondary: '#A7BDB0',
  textMuted: '#72897B',
};

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;
export const PLAYER_SPAWN_X = 1800;
export const PLAYER_SPAWN_Y = 1200;

export const LAB_DEFINITIONS = [
  {
    type: 'PERIODIC_TABLE',
    id: 'lab_alfa',
    code: 'LAB ALFA',
    title: 'Tabla Periódica Interactiva',
    subtitle: '118 elementos • Valencias, oxidación y partículas',
    accentColor: '#00E5FF',
    x: 700,
    y: 1220,
    width: 172,
    height: 128,
  },
  {
    type: 'BALANCER',
    id: 'lab_beta',
    code: 'LAB BETA',
    title: 'Balanceador de Ecuaciones',
    subtitle: 'Balanceo automático con tus elementos',
    accentColor: '#FFB300',
    x: 2860,
    y: 660,
    width: 172,
    height: 128,
  },
  {
    type: 'REACTIONS_MOLAR',
    id: 'lab_gamma',
    code: 'LAB GAMMA',
    title: 'Mezclas y Masa Molar',
    subtitle: 'Realiza mezclas con elementos conseguidos',
    accentColor: '#00E676',
    x: 2900,
    y: 1780,
    width: 172,
    height: 128,
  },
  {
    type: 'CHEM_CHALLENGE',
    id: 'lab_delta',
    code: 'LAB DELTA',
    title: 'Misión: Desafío Químico',
    subtitle: 'Resuelve retos para mejorar tu arma',
    accentColor: '#FF5722',
    x: 820,
    y: 500,
    width: 172,
    height: 128,
  },
  {
    type: 'ELEMENT_VAULT',
    id: 'lab_epsilon',
    code: 'LAB ÉPSILON',
    title: 'Bóveda de Colección',
    subtitle: 'Clasificación fija y fichas atómicas completas',
    accentColor: '#D580FF',
    x: 1800,
    y: 2020,
    width: 172,
    height: 128,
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
  { x: 320, y: 360, scale: 1.15, kind: 'PALM_TREE' },
  { x: 1180, y: 310, scale: 1.0, kind: 'PALM_TREE' },
  { x: 2160, y: 340, scale: 1.1, kind: 'PALM_TREE' },
  { x: 3240, y: 420, scale: 1.2, kind: 'PALM_TREE' },
  { x: 340, y: 1680, scale: 1.1, kind: 'PALM_TREE' },
  { x: 1280, y: 2060, scale: 1.05, kind: 'PALM_TREE' },
  { x: 2460, y: 2100, scale: 1.15, kind: 'PALM_TREE' },
  { x: 3280, y: 1980, scale: 1.1, kind: 'PALM_TREE' },
  { x: 1500, y: 820, scale: 0.9, kind: 'FERN_PATCH' },
  { x: 2080, y: 830, scale: 0.9, kind: 'FERN_PATCH' },
  { x: 960, y: 1540, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 2560, y: 1460, scale: 1.0, kind: 'FERN_PATCH' },
  { x: 560, y: 1080, scale: 0.95, kind: 'MOSS_ROCKS' },
  { x: 2980, y: 1280, scale: 0.95, kind: 'MOSS_ROCKS' },
  { x: 1650, y: 1640, scale: 1.0, kind: 'WATER_PUDDLE' },
  { x: 2150, y: 1140, scale: 0.9, kind: 'WATER_PUDDLE' },
  { x: 1120, y: 1140, scale: 0.9, kind: 'WATER_PUDDLE' },
  { x: 2480, y: 700, scale: 0.95, kind: 'FERN_PATCH' },
];

export const WEAPON_TYPES = {
  PISTOL: { id: 'PISTOL', label: 'PISTOLA', fireIntervalMs: 200, damage: 28, bulletSpeed: 940, color: '#FFD54F' },
  HEAVY_MG: { id: 'HEAVY_MG', label: 'HEAVY MG [H]', fireIntervalMs: 100, damage: 26, bulletSpeed: 1100, color: '#FF7043' },
  PLASMA: { id: 'PLASMA', label: 'PLASMA [P]', fireIntervalMs: 240, damage: 62, bulletSpeed: 880, color: '#00E676' },
};

export const ENEMY_KINDS = {
  ZOMBIE_SOLDIER: { id: 'ZOMBIE_SOLDIER', maxHp: 54, speed: 116, radius: 22, scoreValue: 110 },
  TOXIC_ZOMBIE: { id: 'TOXIC_ZOMBIE', maxHp: 42, speed: 176, radius: 20, scoreValue: 130 },
  SPITTER_ZOMBIE: { id: 'SPITTER_ZOMBIE', maxHp: 58, speed: 102, radius: 21, scoreValue: 150 },
  FROST_ZOMBIE: { id: 'FROST_ZOMBIE', maxHp: 64, speed: 146, radius: 21, scoreValue: 165 },
  HAZMAT_BOMBER: { id: 'HAZMAT_BOMBER', maxHp: 76, speed: 158, radius: 24, scoreValue: 195 },
  ZOMBIE_BRUTE: { id: 'ZOMBIE_BRUTE', maxHp: 170, speed: 82, radius: 32, scoreValue: 360 },
  BOSS: { id: 'BOSS', maxHp: 1150, speed: 92, radius: 44, scoreValue: 2000 },
};

export const BOSS_KINDS = {
  DALTON: {
    id: 'DALTON',
    displayName: 'JEFE DALTON',
    abilityLabel: 'Campo de Fuerza Atómico + Escolta',
    maxHp: 2400,
    speed: 104,
    accentColor: '#00E5FF',
  },
  SCHRODINGER: {
    id: 'SCHRODINGER',
    displayName: 'JEFE SCHRÖDINGER',
    abilityLabel: 'Ráfaga de Gatos Cuánticos',
    maxHp: 3000,
    speed: 122,
    accentColor: '#FF78C4',
  },
  BOHR: {
    id: 'BOHR',
    displayName: 'JEFE BOHR',
    abilityLabel: 'Órbitas Planetarias Aceleradas',
    maxHp: 3600,
    speed: 115,
    accentColor: '#FFB300',
  },
};

export const BOSS_ORDER = ['DALTON', 'SCHRODINGER', 'BOHR'];

export function maxAtomicNumberForBossTier(bossesDefeatedCount) {
  if (bossesDefeatedCount <= 0) return 20;
  if (bossesDefeatedCount === 1) return 54;
  if (bossesDefeatedCount === 2) return 86;
  return 118;
}

export function bossTierDescription(bossesDefeatedCount) {
  if (bossesDefeatedCount <= 0) return 'Nivel 1 (Z 1–20) • Vence a Dalton para ampliar';
  if (bossesDefeatedCount === 1) return 'Nivel 2 (Z 1–54) • Vence a Schrödinger para ampliar';
  if (bossesDefeatedCount === 2) return 'Nivel 3 (Z 1–86) • Vence a Bohr para habilitar todos';
  return 'Nivel Máximo (Z 1–118 habilitados)';
}

export const PLAYABLE_HEROES = {
  COMMANDO: {
    id: 'COMMANDO',
    displayName: 'COMANDO',
    subtitle: 'Soldado Químico',
    abilityDescription: 'Armamento clásico (Pistola, Heavy MG y Cañón de Plasma).',
    accentColor: '#00E676',
    unlockBoss: null,
  },
  DALTON: {
    id: 'DALTON',
    displayName: 'DALTON',
    subtitle: 'Maestro Atómico',
    abilityDescription: 'Disparo triple de esferas atómicas + Campo de Fuerza cíclico protector.',
    accentColor: '#00E5FF',
    unlockBoss: 'DALTON',
  },
  SCHRODINGER: {
    id: 'SCHRODINGER',
    displayName: 'SCHRÖDINGER',
    subtitle: 'Señor Cuántico',
    abilityDescription: 'Lanza Gatos Cuánticos teledirigidos que persiguen enemigos y explotan en área.',
    accentColor: '#FF78C4',
    unlockBoss: 'SCHRODINGER',
  },
  BOHR: {
    id: 'BOHR',
    displayName: 'BOHR',
    subtitle: 'Núcleo Planetario',
    abilityDescription: '4 electrones giran dañando zombies cercanos + ráfaga doble orbital.',
    accentColor: '#FFB300',
    unlockBoss: 'BOHR',
  },
};

export const UPGRADE_RARITIES = {
  COMUN: { id: 'COMUN', label: 'COMÚN', color: '#90A4AE', baseWeight: 0.74 },
  RARO: { id: 'RARO', label: 'RARO', color: '#00E5FF', baseWeight: 0.21 },
  LEGENDARIO: { id: 'LEGENDARIO', label: 'LEGENDARIO', color: '#FFB300', baseWeight: 0.05 },
};

export const UPGRADE_STAT_KINDS = ['SPEED', 'DAMAGE', 'LUCK', 'FIRE_RATE', 'ARSENAL', 'ARMOR'];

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

export const CORE_ELEMENT_POOL = [
  'H', 'O', 'C', 'N', 'Na', 'Cl', 'Fe', 'Ca', 'S', 'Mg', 'Al', 'K', 'Cu', 'Zn',
];

export const EXTENDED_ELEMENT_POOL = [
  'He', 'Li', 'Be', 'B', 'F', 'Ne', 'Si', 'P', 'Ar', 'Ti', 'Cr', 'Mn', 'Co', 'Ni',
  'Br', 'Ag', 'Sn', 'I', 'Xe', 'Ba', 'Pt', 'Au', 'Hg', 'Pb', 'U',
];
