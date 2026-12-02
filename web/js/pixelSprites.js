// Crisp 16-bit procedural pixel-art sprite & terrain cache (zero external assets required)
// Safely returns null canvases in headless Node test environments without DOM.

const spriteCache = new Map();

function createOffscreenCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function bakeMatrix(key, rows, palette) {
  if (spriteCache.has(key)) return spriteCache.get(key);
  const h = rows.length;
  const w = rows[0]?.length || 1;
  const canvas = createOffscreenCanvas(w, h);
  if (!canvas) {
    spriteCache.set(key, null);
    return null;
  }
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  spriteCache.set(key, canvas);
  return canvas;
}

// ---------------------------------------------------------------------------
// 1. HERO: Survivor with goggles, gas mask, camo jacket, blue backpack & axe
//    Reference: brown messy hair, orange-tinted visor goggles, dark respirator,
//    blue backpack, mottled olive-brown-grey jacket, dark pants, brown boots.
// ---------------------------------------------------------------------------
const HERO_SURVIVOR_FRAMES = [
  // Frame 0: walk stride A
  [
    '.......kkkkkk.......',
    '.....kkhhhhhhkk.....',
    '....khhHhhhhHhhk....',
    '....khhhhhhhhhhk....',
    '...kkhhggggggggkk...',
    '...kshgvvvvvvvgsk...',
    '..kkssgvvWWvvvgsk...',
    '..k..kgvvvvvvvgk....',
    '.....kkgrrrrrgk.....',
    '...kkbbkrrrrrrkk....',
    '..kbbbkccmmmccckk...',
    '..kbbkccmmmmmccck...',
    '..kbbkcmmccmmcmck...',
    '..kbkssccmmccssck...',
    '..ksk.kcccccck..k...',
    '..ksk.kppppppk......',
    '......kppkkppk......',
    '......kppkkppk......',
    '.....kbbbk.kbbbk....',
    '.....kkkk...kkkk....',
  ],
  // Frame 1: walk stride B
  [
    '.......kkkkkk.......',
    '.....kkhhhhhhkk.....',
    '....khhHhhhhHhhk....',
    '....khhhhhhhhhhk....',
    '...kkhhggggggggkk...',
    '...kshgvvvvvvvgsk...',
    '..kkssgvvWWvvvgsk...',
    '..k..kgvvvvvvvgk....',
    '.....kkgrrrrrgk.....',
    '...kkbbkrrrrrrkk....',
    '..kbbbkccmmmccckk...',
    '..kbbkccmmmmmccck...',
    '..kbbkcmmccmmcmck...',
    '..kbkssccmmccssck...',
    '..ksk.kcccccck..k...',
    '......kppppppk......',
    '.....kppk..kppk.....',
    '.....kbbk..kbbk.....',
    '.....kkkk..kkkk.....',
    '....................',
  ],
];

export function getHeroSurvivorSprite(frameIdx, styleTheme = {}) {
  const f = frameIdx % 2;
  const visor = styleTheme.visor || '#F49B38';
  const trim = styleTheme.trim || '#6E754E';
  const key = `hero_survivor_${f}_${visor}_${trim}`;
  return bakeMatrix(key, HERO_SURVIVOR_FRAMES[f], {
    k: '#111210', // Crisp black pixel outline
    h: '#5C3B24', // Messy brown hair
    H: '#8A6238', // Hair highlight
    s: '#E8B088', // Skin ear / hands
    g: '#90A4AE', // Silver goggle rim
    v: visor,     // Amber/themed tinted visor
    W: '#FFF5E1', // Goggle lens specular glare
    r: '#4A4E52', // Gas mask respirator
    b: '#2A4A75', // Blue backpack & boots
    c: '#6E754E', // Olive camo jacket
    m: '#4B3629', // Camo dark brown patch / boots
    p: '#2D3D52', // Dark tactical trousers
  });
}

// ---------------------------------------------------------------------------
// 2. ZOMBIE FAMILY: Chibi pixel zombies facing RIGHT (flip horizontally for LEFT)
//    Reference: dark pixel outline, rounded head with exposed pink brain on top,
//    bright yellow asymmetric eyes, outstretched arms, colored shirt, blue pants.
// ---------------------------------------------------------------------------
const ZOMBIE_FRAME_0 = [
  '....kkkkkk......',
  '...kbbbsssk.....',
  '..kbBbbssssk....',
  '..kssssssssk....',
  '..kssssyyssyk...',
  '..ksssssssssk...',
  '...ksssssssk....',
  '...kktttttkkk...',
  '..kttttttttttk..',
  '..kttttsssssssk.',
  '..ktttkttttkkk..',
  '..ktttkttttk....',
  '...kkppppppk....',
  '...kppkkkppk....',
  '...kppk..kppk...',
  '...kkkk..kkkk...',
];

const ZOMBIE_FRAME_1 = [
  '....kkkkkk......',
  '...kbbbsssk.....',
  '..kbBbbssssk....',
  '..kssssssssk....',
  '..kssssyyssyk...',
  '..ksssssssssk...',
  '...ksssssssk....',
  '...kktttttkkk...',
  '..kttttttttttk..',
  '..kttttsssssssk.',
  '..ktttkttttkkk..',
  '..ktttkttttk....',
  '...kkppppppk....',
  '....kppkkppk....',
  '....kppkkppk....',
  '....kkkk.kkkk...',
];

// Hazmat Bomber variation (hazard visor + volatile chest canister)
const HAZMAT_ZOMBIE_FRAMES = [
  [
    '....kkkkkk......',
    '...kbbbsssk.....',
    '..khhbbssssk....',
    '..khhggyyssyk...',
    '..khhggsssssk...',
    '..khhhhhhhhk....',
    '...khhhhhhk.....',
    '..kkhhhhhhkkk...',
    '.khhhhhhhhfffk..',
    '.khhhhhsssfFfk..',
    '.khhhhkhhhfffk..',
    '..khhhkhhhk.....',
    '...kkppppppk....',
    '...kppkkkppk....',
    '...kppk..kppk...',
    '...kkkk..kkkk...',
  ],
  [
    '....kkkkkk......',
    '...kbbbsssk.....',
    '..khhbbssssk....',
    '..khhggyyssyk...',
    '..khhggsssssk...',
    '..khhhhhhhhk....',
    '...khhhhhhk.....',
    '..kkhhhhhhkkk...',
    '.khhhhhhhhfffk..',
    '.khhhhhsssfFfk..',
    '.khhhhkhhhfffk..',
    '..khhhkhhhk.....',
    '...kkppppppk....',
    '....kppkkppk....',
    '....kppkkppk....',
    '....kkkk.kkkk...',
  ],
];

// Kamikaze Zombie variation (nitro vest + fuse spark & frantic stride)
const KAMIKAZE_ZOMBIE_FRAMES = [
  [
    '........ff......',
    '....kkkkFk......',
    '...kbbbsssk.....',
    '..kbBbbssssk....',
    '..kssssyyssyk...',
    '..ksssssssssk...',
    '...ksssssssk....',
    '..kkttnnnntkk...',
    '..kttnFFnntsssk.',
    '..kttnnnnntkkk..',
    '..ktttnnnntk....',
    '...kkppppppk....',
    '..kppk....kppk..',
    '..kkkk....kkkk..',
  ],
  [
    '.......fFf......',
    '....kkkkkk......',
    '...kbbbsssk.....',
    '..kbBbbssssk....',
    '..kssssyyssyk...',
    '..ksssssssssk...',
    '...ksssssssk....',
    '..kkttnnnntkk...',
    '..kttnnFnntsssk.',
    '..kttnnnnntkkk..',
    '..ktttnnnntk....',
    '...kkppppppk....',
    '...kppkkppk.....',
    '...kkkk.kkkk....',
  ],
];

const ZOMBIE_PALETTES = {
  ZOMBIE_SOLDIER: {
    k: '#131C19',
    s: '#329648', // Rich pixel zombie green
    b: '#E57373', // Exposed pink brain
    B: '#FFCDD2', // Brain highlight
    y: '#FFE033', // Yellow zombie pixel eyes
    t: '#246B35', // Green zombie shirt
    p: '#1976D2', // Blue jeans
  },
  TOXIC_ZOMBIE: {
    k: '#101F12',
    s: '#76FF03', // Neon radioactive green skin
    b: '#C6FF00', // Glowing acid brain
    B: '#F4FF81',
    y: '#FFAB00',
    t: '#2E7D32',
    p: '#00695C',
  },
  SPITTER_ZOMBIE: {
    k: '#191224',
    s: '#4E8C76', // Murky bog-green skin
    b: '#EA80FC', // Swollen violet brain
    B: '#F8BBD0',
    y: '#FFE033',
    t: '#6A1B9A', // Purple tunic
    p: '#283593', // Indigo pants
  },
  FROST_ZOMBIE: {
    k: '#0E1F29',
    s: '#7CE0EC', // Frozen pale cyan skin
    b: '#F48FB1', // Frosted pink brain
    B: '#E0F7FA',
    y: '#FFEE58',
    t: '#0277BD', // Winter blue jacket
    p: '#1A237E',
  },
  ZOMBIE_BRUTE: {
    k: '#141418',
    s: '#4CAF50', // Heavy olive green skin
    b: '#EF5350', // Large scarred brain
    B: '#FFCDD2',
    y: '#FFC400',
    t: '#4A304D', // Ripped dark armored vest
    p: '#263238',
  },
  HAZMAT_BOMBER: {
    k: '#1B140E',
    s: '#4CAF50',
    b: '#FF8A80',
    h: '#FF8F00', // Hazmat yellow-orange suit
    g: '#37474F', // Broken dark visor
    y: '#FFE033',
    f: '#FF3D00', // Volatile barrel
    F: '#FFEA00', // Flashing fuse core
    p: '#37474F',
  },
  KAMIKAZE_ZOMBIE: {
    k: '#1C0E10',
    s: '#D34B42', // Red-crimson furious zombie skin
    b: '#FF6E40', // Overheated glowing brain
    B: '#FFCCBC',
    y: '#FFEA00',
    t: '#3E2723',
    n: '#B71C1C', // Nitro vest straps
    f: '#FF5722',
    F: '#FFEA00', // Flashing core & spark
    p: '#263238',
  },
};

export function getZombiePixelSprite(kind, frameIdx, flash = false) {
  const f = frameIdx % 2;
  const normalizedKind = ZOMBIE_PALETTES[kind] ? kind : 'ZOMBIE_SOLDIER';
  const key = `zombie_${normalizedKind}_${f}_${flash ? 'flash' : 'norm'}`;

  let palette = ZOMBIE_PALETTES[normalizedKind];
  if (flash) {
    palette = Object.fromEntries(
      Object.entries(palette).map(([ch, col]) => [ch, ch === 'k' ? '#FFFFFF' : '#FFFFFF'])
    );
  }

  if (normalizedKind === 'HAZMAT_BOMBER') {
    return bakeMatrix(key, HAZMAT_ZOMBIE_FRAMES[f], palette);
  }
  if (normalizedKind === 'KAMIKAZE_ZOMBIE') {
    return bakeMatrix(key, KAMIKAZE_ZOMBIE_FRAMES[f], palette);
  }
  return bakeMatrix(key, f === 0 ? ZOMBIE_FRAME_0 : ZOMBIE_FRAME_1, palette);
}

// ---------------------------------------------------------------------------
// 3. ENVIRONMENT TILES & PROPS (16-bit meadow grass, wildflowers, trees, ruins)
// ---------------------------------------------------------------------------
export function getGrassPatternCanvas() {
  const key = 'env_grass_tile_256';
  if (spriteCache.has(key)) return spriteCache.get(key);
  const size = 256;
  const canvas = createOffscreenCanvas(size, size);
  if (!canvas) {
    spriteCache.set(key, null);
    return null;
  }
  const ctx = canvas.getContext('2d');
  // Base vibrant meadow green matching reference image
  ctx.fillStyle = '#63B836';
  ctx.fillRect(0, 0, size, size);

  // Subtle checkered meadow patches (4px pixel clusters)
  const px = 4;
  for (let y = 0; y < size; y += px) {
    for (let x = 0; x < size; x += px) {
      const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      const mod = h % 100;
      if (mod < 18) {
        ctx.fillStyle = '#56A92D';
        ctx.fillRect(x, y, px, px);
      } else if (mod < 28) {
        ctx.fillStyle = '#73C942';
        ctx.fillRect(x, y, px, px);
      } else if (mod === 33) {
        // Dark grass tuft cluster
        ctx.fillStyle = '#3F8422';
        ctx.fillRect(x, y, px, px);
        ctx.fillRect(x + px, y - px, px, px);
      } else if (mod === 67) {
        // Tiny pixel wildflower
        const flowerColors = ['#FFF9C4', '#FFD54F', '#81D4FA', '#FFAB91'];
        ctx.fillStyle = '#3F8422';
        ctx.fillRect(x, y + px, px, px);
        ctx.fillStyle = flowerColors[(h >> 4) % flowerColors.length];
        ctx.fillRect(x, y, px, px);
      }
    }
  }
  spriteCache.set(key, canvas);
  return canvas;
}

const PIXEL_TREE_MATRIX = [
  '......kkkkkk......',
  '....kkLLLLLLkk....',
  '...kLLMMMMMMLLk...',
  '..kLMMMMMMMMMMLk..',
  '.kLMMLLMMMMLLMMDk.',
  '.kLMMMMDDDDMMMMDk.',
  'kLLMMMDDDDDDMMMDLk',
  'kLMMMMDDDDDDMMMMDk',
  'kDDMMMMMMMMMMMMDDk',
  '.kDDDDDDDDDDDDDDk.',
  '..kkDDDDDDDDDDkk..',
  '....kkkkttkkkk....',
  '.......kttk.......',
  '.......ktTk.......',
  '.......kttk.......',
  '......kkttkk......',
];

export function getPixelTreeSprite() {
  return bakeMatrix('env_pixel_tree', PIXEL_TREE_MATRIX, {
    k: '#1E3319',
    L: '#8CE04B', // Sunlit crown highlight
    M: '#56BD35', // Mid lush foliage
    D: '#358826', // Foliage shadow tier
    t: '#6E4427', // Tree trunk
    T: '#8D5A36', // Trunk bark highlight
  });
}

const PIXEL_TENT_MATRIX = [
  '.......kkkk.......',
  '......kcccck......',
  '.....kcCCCCck.....',
  '....kccCCCCcck....',
  '...kcccCCCCccck...',
  '..kccccCCCCcccck..',
  '.kcccccddddccccck.',
  '.kccccddddddcccck.',
  '.kccccddddddcccck.',
  '.kssccddddddccssk.',
  '.kkkkkkkkkkkkkkkk.',
];

export function getPixelTentSprite() {
  return bakeMatrix('env_pixel_tent', PIXEL_TENT_MATRIX, {
    k: '#2B2219',
    c: '#D8B78E', // Warm tan canvas tent
    C: '#EED6B3', // Sunlit tent ridge
    d: '#281E17', // Dark doorway
    s: '#A88760', // Side canvas shadow
  });
}

const PIXEL_BUSH_MATRIX = [
  '....kkkkkk....',
  '..kkLLLLLLkk..',
  '.kLLMMMMMMLLk.',
  'kLMfMMMMMMfMMk',
  'kLMMDDDDDDMMDk',
  '.kDDDDDDDDDDk.',
  '..kkkkkkkkkk..',
];

export function getPixelBushSprite() {
  return bakeMatrix('env_pixel_bush', PIXEL_BUSH_MATRIX, {
    k: '#1E3319',
    L: '#8CE04B',
    M: '#4EB332',
    D: '#307A22',
    f: '#FFF59D', // Little wildflower dot in shrub
  });
}
