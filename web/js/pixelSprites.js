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

const PIXEL_PINE_MATRIX = [
  '.......kkkk.......',
  '......kLLLLk......',
  '.....kLLMMMLk.....',
  '....kLLMMMMMDk....',
  '.....kDDDDDDk.....',
  '....kLLMMMMMMk....',
  '...kLLMMMMMMMDk...',
  '..kLLMMMDDDDMDDk..',
  '...kkDDDDDDDDkk...',
  '..kLLMMMMMMMMMDk..',
  '.kLLMMMMDDDDMMMDk.',
  'kLLMMMDDDDDDDDMDDk',
  '.kkkDDDDDDDDDDkkk.',
  '.......kttk.......',
  '.......ktTk.......',
  '......kkttkk......',
];

export function getPixelPineTreeSprite() {
  return bakeMatrix('env_pixel_pine', PIXEL_PINE_MATRIX, {
    k: '#152817',
    L: '#63CC52',
    M: '#34913A',
    D: '#1D5E29',
    t: '#5B3820',
    T: '#7C4D2D',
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

// ---------------------------------------------------------------------------
// 4. PHASE 2 ALIEN UFO SPRITE (matches uploaded UFO alien reference)
//    Tall translucent cyan dome, green alien with dark-teal almond eyes,
//    silver/grey UFO saucer with yellow porthole lights & 3 dark landing legs.
// ---------------------------------------------------------------------------
const ALIEN_UFO_FRAMES = [
  [
    '.......kkkkkk.......',
    '.....kkcccccckk.....',
    '....kccCCcccccck....',
    '...kccCcgggggccck...',
    '..kccCcgggggggccck..',
    '..kccCggeegggeegck..',
    '..kccCgeeeeggeeeck..',
    '..kccCgeEeeegEeeck..',
    '..kccCgggeegggggck..',
    '..kcccgggggggggcck..',
    '..kcccckggggkcccck..',
    '..kcccgkkkkkggccck..',
    '..kcckggggggggkcck..',
    '.kkkkkkkkkkkkkkkkkk.',
    'kssssssyyyyyyssssssk',
    '.kssyyssyyssyyssyyk.',
    '.kkkkkkkkkkkkkkkkkk.',
    '..kmmmmmmmmmmmmmmk..',
    '...kkmmmmmmmmmmkk...',
    '..kdk....kk....kdk..',
    '.kdk.....kk.....kdk.',
    '.kk......kk......kk.',
  ],
  [
    '.......kkkkkk.......',
    '.....kkcccccckk.....',
    '....kccCCcccccck....',
    '...kccCcgggggccck...',
    '..kccCcgggggggccck..',
    '..kccCggeegggeegck..',
    '..kccCgeeeeggeeeck..',
    '..kccCgeEeeegEeeck..',
    '..kccCgggeegggggck..',
    '..kcccgggggggggcck..',
    '..kcccckggggkcccck..',
    '..kcccgkkkkkggccck..',
    '..kcckggggggggkcck..',
    '.kkkkkkkkkkkkkkkkkk.',
    'kssssyysyssyysyssssk',
    '.kssyyyyssssyyyyssk.',
    '.kkkkkkkkkkkkkkkkkk.',
    '..kmmmmmmmmmmmmmmk..',
    '...kkmmmmmmmmmmkk...',
    '..kdk....kk....kdk..',
    '.kdk.....kk.....kdk.',
    '.kk......kk......kk.',
  ],
];

const ALIEN_UFO_PALETTES = {
  ZOMBIE_SOLDIER: {
    k: '#11161C',
    c: '#8AE8FA', // Translucent cyan dome
    C: '#D6F9FF', // Glass dome highlight
    g: '#2DB55D', // Green alien skin
    e: '#0C4759', // Dark-teal almond eye outer
    E: '#19748D', // Eye inner sheen
    s: '#D5DCE2', // Silver saucer top rim
    m: '#90A0AB', // Saucer lower metallic hull
    y: '#FFD026', // Yellow porthole lights
    d: '#45545E', // Landing legs
  },
  TOXIC_ZOMBIE: {
    k: '#11161C',
    c: '#9CF5C8',
    C: '#E5FFF2',
    g: '#64DD17',
    e: '#0B463A',
    E: '#14806A',
    s: '#CFD8DC',
    m: '#7E9187',
    y: '#C6FF00',
    d: '#3E4D46',
  },
  SPITTER_ZOMBIE: {
    k: '#14111D',
    c: '#9CE7FF',
    C: '#E1F5FE',
    g: '#43C57E',
    e: '#311B5C',
    E: '#5E35B1',
    s: '#CFD8DC',
    m: '#8A84A3',
    y: '#EA80FC',
    d: '#433E54',
  },
  FROST_ZOMBIE: {
    k: '#0D1721',
    c: '#A7F3FF',
    C: '#FFFFFF',
    g: '#4AD4B8',
    e: '#0D3B5E',
    E: '#1E6CA8',
    s: '#E1EDF2',
    m: '#89A4B3',
    y: '#40E8FF',
    d: '#415563',
  },
  HAZMAT_BOMBER: {
    k: '#1A1310',
    c: '#92E9FA',
    C: '#E0FAFF',
    g: '#2EB85E',
    e: '#0C4759',
    E: '#19748D',
    s: '#D7CCC8',
    m: '#8D7B74',
    y: '#FF7043',
    d: '#4E3E39',
  },
  KAMIKAZE_ZOMBIE: {
    k: '#1C0E12',
    c: '#FFA6B8',
    C: '#FFE5EC',
    g: '#2DB55D',
    e: '#4A0D1C',
    E: '#880E4F',
    s: '#CFD8DC',
    m: '#907A82',
    y: '#FF3D57',
    d: '#4A363D',
  },
  ZOMBIE_BRUTE: {
    k: '#11161C',
    c: '#7EE2FA',
    C: '#D6F9FF',
    g: '#22994D',
    e: '#0A3C4C',
    E: '#19748D',
    s: '#B0BEC5',
    m: '#607D8B',
    y: '#FFB300',
    d: '#37474F',
  },
};

export function getAlienUfoPixelSprite(kind, frameIdx, flash = false) {
  const f = frameIdx % 2;
  const normalizedKind = ALIEN_UFO_PALETTES[kind] ? kind : 'ZOMBIE_SOLDIER';
  const key = `alien_ufo_${normalizedKind}_${f}_${flash ? 'flash' : 'norm'}`;
  let palette = ALIEN_UFO_PALETTES[normalizedKind];
  if (flash) {
    palette = Object.fromEntries(Object.keys(palette).map((ch) => [ch, '#FFFFFF']));
  }
  return bakeMatrix(key, ALIEN_UFO_FRAMES[f], palette);
}

// ---------------------------------------------------------------------------
// 5. POST-ALFRED NOBEL ROBOT MECH SPRITE (matches uploaded crimson mech reference)
//    Dark-plum crimson armor, angled shoulder horns, lime-green slanted eyes,
//    stocky armored stance, and bright amber-gold jagged energy blade.
// ---------------------------------------------------------------------------
const ROBOT_MECH_FRAMES = [
  [
    '.k............kkk.....',
    '.kG...k.......kLkk..k.',
    '.kGk..kL......kLLk.kLk',
    '.kGk..kk......kLLkkLk.',
    '.kGG..kLk....kkkkkkLk.',
    '.kGGk.kLLk..kkLLMMMMk.',
    '.kmGGk.kMMkkMMLMMMMk..',
    '.kmGGMk.kMMkMeekkeek..',
    '.kmMMGk.kMMkMekeekeMk.',
    '..kMMGkkkMMkMppkkppok.',
    '..kMMMMMkkkkMMMMMMMk..',
    '...kMMMMMMMMMkkMMMk...',
    '....kMMMMMMMk..kMMMk..',
    '....kMMLLLLMk..kMMMk..',
    '...kMMkMMMMMk...kMMk..',
    '...kMk.kMMMk....kMk...',
    '..kLMk.kMMk.....kLMk..',
    '..kMMk..........kMMk..',
    '.kkkkk..........kkkkk.',
    '......................',
  ],
  [
    '.k.............kkk....',
    '.kG...k........kLkk.k.',
    '.kGk..kL.......kLLkkLk',
    '.kGk..kk.......kLLkLk.',
    '.kGG..kLk.....kkkkkLk.',
    '.kGGk.kLLk...kkLLMMMk.',
    '.kmGGk.kMMk.kMMLMMMMk.',
    '.kmGGMk.kMMkMeekkeek..',
    '.kmMMGk.kMMkMekeekeMk.',
    '..kMMGkkkMMkMppkkppok.',
    '..kMMMMMkkkkMMMMMMMk..',
    '...kMMMMMMMMMkkMMMk...',
    '....kMMMMMMMk..kMMMk..',
    '....kMMLLLLMk..kMMMk..',
    '...kMMkMMMMMk...kMMk..',
    '....kMk.kMMMk...kMk...',
    '....kLMk.kMMk...kLMk..',
    '....kMMk........kMMk..',
    '...kkkkk........kkkkk.',
    '......................',
  ],
];

const ROBOT_MECH_PALETTES = {
  ZOMBIE_SOLDIER: {
    k: '#260815', // Deep maroon-black outline
    M: '#6E183C', // Crimson armor body
    L: '#B72B60', // Lighter magenta armor plate highlight
    m: '#4C1129', // Blade spine shadow
    e: '#76FF03', // Bright lime-green slanted eyes
    p: '#FF5287', // Pink faceplate cheek vents
    o: '#FF9800', // Amber vent dot
    G: '#FFB300', // Bright amber-gold jagged energy blade
  },
  TOXIC_ZOMBIE: {
    k: '#161F0D',
    M: '#33691E',
    L: '#689F38',
    m: '#1B3A10',
    e: '#C6FF00',
    p: '#76FF03',
    o: '#FFD600',
    G: '#76FF03',
  },
  SPITTER_ZOMBIE: {
    k: '#1E0B2B',
    M: '#5B1A7A',
    L: '#9C27B0',
    m: '#3A0E52',
    e: '#00E5FF',
    p: '#EA80FC',
    o: '#FF80AB',
    G: '#E040FB',
  },
  FROST_ZOMBIE: {
    k: '#0C1C2E',
    M: '#164E78',
    L: '#2980B9',
    m: '#0F3352',
    e: '#00E5FF',
    p: '#80DEEA',
    o: '#FFFFFF',
    G: '#40C4FF',
  },
  HAZMAT_BOMBER: {
    k: '#29130B',
    M: '#8C2D12',
    L: '#D84315',
    m: '#541908',
    e: '#FFEA00',
    p: '#FF9100',
    o: '#FF3D00',
    G: '#FFC400',
  },
  KAMIKAZE_ZOMBIE: {
    k: '#2B060D',
    M: '#9B1124',
    L: '#E53935',
    m: '#610915',
    e: '#FFEA00',
    p: '#FF5252',
    o: '#FFEA00',
    G: '#FF5722',
  },
  ZOMBIE_BRUTE: {
    k: '#1B0712',
    M: '#5A1332',
    L: '#AD1457',
    m: '#380A1E',
    e: '#76FF03',
    p: '#FF4081',
    o: '#FFB300',
    G: '#FFD54F',
  },
};

export function getRobotMechPixelSprite(kind, frameIdx, flash = false) {
  const f = frameIdx % 2;
  const normalizedKind = ROBOT_MECH_PALETTES[kind] ? kind : 'ZOMBIE_SOLDIER';
  const key = `robot_mech_${normalizedKind}_${f}_${flash ? 'flash' : 'norm'}`;
  let palette = ROBOT_MECH_PALETTES[normalizedKind];
  if (flash) {
    palette = Object.fromEntries(Object.keys(palette).map((ch) => [ch, '#FFFFFF']));
  }
  return bakeMatrix(key, ROBOT_MECH_FRAMES[f], palette);
}

// ---------------------------------------------------------------------------
// 6. VAMPIRE FACTION PIXEL SPRITES (Wave 31-40 Gothic Crimson Legion)
//    Widow's peak hair, pale undead skin, glowing crimson eyes & white fangs,
//    high-collared Dracula cape with crimson/variant lining, clawed stride.
// ---------------------------------------------------------------------------
const VAMPIRE_CLASSIC_FRAMES = [
  // Frame 0: flared high-collar cape & clawed lunge
  [
    '......kkkkkkkk......',
    '....kkhhhhhhhhkk....',
    '...khhHhhhhhhhhhk...',
    '...khhhkssssskhhk...',
    '..kskhhssssssskhsk..',
    '..k.kssyyssyysssk...',
    '....ksssfssfsssk....',
    '..kkksssssssssskkk..',
    '.krrkcccttttccckrrk.',
    'krrkccctttttttcckrrk',
    'krc.kctttttttsssk.rk',
    'kk..kcttttttkkkk..kk',
    '....kccppppppcck....',
    '...kcckppkkppkcck...',
    '...kkk.kppk.kppk....',
    '.......kkkk..kkkk...',
  ],
  // Frame 1: swept cape & alternate stride
  [
    '......kkkkkkkk......',
    '....kkhhhhhhhhkk....',
    '...khhHhhhhhhhhhk...',
    '...khhhkssssskhhk...',
    '..kskhhssssssskhsk..',
    '..k.kssyyssyysssk...',
    '....ksssfssfsssk....',
    '..kkksssssssssskkk..',
    '.krrkcccttttccckrrk.',
    '.krkccctttttttcckrk.',
    '.kk.kctttttttssskkk.',
    '....kcttttttkkkk....',
    '....kccppppppcck....',
    '....kccppkkppcck....',
    '.....k.kppkkppk.....',
    '.......kkkk.kkkk....',
  ],
];

// Blood-Alchemist Bomber Vampire (hooded cloak + unstable crimson/amber blood vial)
const VAMPIRE_BOMBER_FRAMES = [
  [
    '......kkkkkkkk......',
    '....kkcccccccckk....',
    '...kccHhhhhhhhhck...',
    '...kcchkssssskhck...',
    '..kcckssyyssyyssk...',
    '...kcksssfssfsssk...',
    '..kkkccssssssssckk..',
    '.krrkcctttttttvVvk..',
    'krrkcctttttsssvVvk..',
    'kk..kctttttkkkvVvk..',
    '....kccppppppcck....',
    '...kcckppkkppkcck...',
    '...kkk.kppk.kppk....',
    '.......kkkk..kkkk...',
  ],
  [
    '......kkkkkkkk......',
    '....kkcccccccckk....',
    '...kccHhhhhhhhhck...',
    '...kcchkssssskhck...',
    '..kcckssyyssyyssk...',
    '...kcksssfssfsssk...',
    '..kkkccssssssssckk..',
    '.krrkcctttttttvVvk..',
    '.krkcctttttsssvFvk..',
    '.kk.kctttttkkkvVvk..',
    '....kccppppppcck....',
    '....kccppkkppcck....',
    '.....k.kppkkppk.....',
    '.......kkkk.kkkk....',
  ],
];

// Bat-Winged Kamikaze Vampire (wide flapping wings + pulsing volatile blood core)
const VAMPIRE_KAMIKAZE_FRAMES = [
  [
    '.kk..............kk.',
    'krrk..kkkkkkkk..krrk',
    'kccrkhhHhhhhhhkrcrrk',
    'kcccrkhsssssskhcrcck',
    '.kccckssyyssyysscck.',
    '..kk.ksssfssfssskk..',
    '....kkccttVVttcck...',
    '...kcccttVFFVttcck..',
    '...k..kctttttck..k..',
    '......kpppppppk.....',
    '.....kppk...kppk....',
    '.....kkkk...kkkk....',
  ],
  [
    '......kkkkkkkk......',
    '....kkhHhhhhhhkk....',
    '...khhhsssssshhhk...',
    '...khhssyyssyysshk..',
    '..kkhhsssfssfsssSk..',
    '.krrkcctttVVttccrrk.',
    'kccrkccttVFFVttccrck',
    'kcck.kctttttttck.kck',
    'kk....kpppppppk...kk',
    '......kppk.kppk.....',
    '......kkkk.kkkk.....',
    '....................',
  ],
];

const VAMPIRE_PALETTES = {
  ZOMBIE_SOLDIER: {
    k: '#140914', // Deep gothic black-plum outline
    h: '#1F1829', // Midnight widow's-peak hair
    H: '#44355B', // Hair sheen
    s: '#E7DCE6', // Pale moonlight skin
    S: '#C8B8C8', // Skin shade
    y: '#FF1744', // Glowing ruby vampire eyes
    f: '#FFFFFF', // Razor white fangs
    c: '#261124', // Dark bat cape outer
    r: '#B71C1C', // Crimson inner cape collar & lining
    t: '#5B112B', // Aristocratic crimson vest
    p: '#1B1A26', // Dark gothic trousers/boots
  },
  TOXIC_ZOMBIE: {
    k: '#0E1912',
    h: '#16291D',
    H: '#2E593C',
    s: '#D4EAD8',
    S: '#A9CBB1',
    y: '#76FF03', // Venomous neon green eyes
    f: '#FFFFFF',
    c: '#182A1D',
    r: '#43A047', // Plague emerald cape lining
    t: '#2E5934',
    p: '#17231C',
  },
  SPITTER_ZOMBIE: {
    k: '#160B24',
    h: '#25143D',
    H: '#4B2878',
    s: '#E6D6F0',
    S: '#C3A8D6',
    y: '#EA80FC', // Arcane magenta eyes
    f: '#FFFFFF',
    c: '#2A1242',
    r: '#AA00FF', // Blood-magic violet lining
    t: '#6A1B9A',
    p: '#1F1633',
  },
  FROST_ZOMBIE: {
    k: '#0B1726',
    h: '#CFD8DC', // Frosted silver-white hair
    H: '#FFFFFF',
    s: '#E1F5FE', // Ice-pale complexion
    S: '#B3E5FC',
    y: '#00E5FF', // Glacial cyan eyes
    f: '#FFFFFF',
    c: '#132B47',
    r: '#29B6F6', // Frost-blue cape lining
    t: '#1E4C73',
    p: '#162436',
  },
  ZOMBIE_BRUTE: {
    k: '#1A070D',
    h: '#2B111C',
    H: '#63263E',
    s: '#DFCFD6',
    S: '#B8A0AA',
    y: '#FFB300', // Imperial amber-gold vampire lord eyes
    f: '#FFFFFF',
    c: '#3B0819',
    r: '#FF3D57', // Royal crimson mantle
    t: '#78142C',
    p: '#24141D',
  },
  HAZMAT_BOMBER: {
    k: '#190A10',
    h: '#241524',
    H: '#4B2B4B',
    s: '#E6D7DE',
    S: '#C2ACB6',
    y: '#FF6E40',
    f: '#FFFFFF',
    c: '#2E101E',
    r: '#D84315',
    t: '#4A1828',
    v: '#FF3D00', // Volatile blood bomb vial
    V: '#FFAB00',
    F: '#FFEA00',
    p: '#1D1821',
  },
  KAMIKAZE_ZOMBIE: {
    k: '#1D070B',
    h: '#260E18',
    H: '#5C1E36',
    s: '#EAD8DE',
    S: '#C7AAB5',
    y: '#FFEA00',
    f: '#FFFFFF',
    c: '#3A0A18',
    r: '#E53935', // Crimson bat-wing membrane
    t: '#521222',
    V: '#FF3D00',
    F: '#FFEA00',
    p: '#1E141C',
  },
};

export function getVampirePixelSprite(kind, frameIdx, flash = false) {
  const f = frameIdx % 2;
  const normalizedKind = VAMPIRE_PALETTES[kind] ? kind : 'ZOMBIE_SOLDIER';
  const key = `vampire_${normalizedKind}_${f}_${flash ? 'flash' : 'norm'}`;
  let palette = VAMPIRE_PALETTES[normalizedKind];
  if (flash) {
    palette = Object.fromEntries(Object.keys(palette).map((ch) => [ch, '#FFFFFF']));
  }
  if (normalizedKind === 'HAZMAT_BOMBER') {
    return bakeMatrix(key, VAMPIRE_BOMBER_FRAMES[f], palette);
  }
  if (normalizedKind === 'KAMIKAZE_ZOMBIE') {
    return bakeMatrix(key, VAMPIRE_KAMIKAZE_FRAMES[f], palette);
  }
  return bakeMatrix(key, VAMPIRE_CLASSIC_FRAMES[f], palette);
}

// ---------------------------------------------------------------------------
// 7. BOSS & UNLOCKABLE BOSS HERO SPRITES
//    - PROFE_FER (Final Boss ONLY): Exact solo reference doctor/professor
//      (brown shoulder-length hair, glasses, teal collar, long white lab coat
//      with thick dark center opening, stethoscope, "A" chest badge, hip pockets)
//    - DALTON, SCHRODINGER, BOHR, ALFRED_NOBEL: Derived from the 6-scientist
//      pixel sheet, each upgraded with unmistakable characteristic gear/props.
// ---------------------------------------------------------------------------
const PROFE_FER_FRAMES = [
  // Frame 0: stride A (24 cols x 28 rows)
  [
    '.......kkkkkkkkkk.......',
    '.....kkhhhhhhhhhhkk.....',
    '....khhHhhhhhhhhsshk....',
    '....khhhhhhhsssssshhk...',
    '....khhhhhsssssssshhk...',
    '....khhhseeeeseeeessk...',
    '....khhhegegeegegeehk...',
    '.....khhseeeeseeeessk...',
    '.....khhhSSSSSSSSShk....',
    '......kkkCCkSSkCCkkk....',
    '.....kcccckcttkccckk....',
    '....kcccccWkttkWcccck...',
    '....kcckWckkttkWkWcck...',
    '...kcccCCckkkkkkWkkck...',
    '...kcccCCCkkkkkkWWkck...',
    '...kccCccCcckkcccccck...',
    '...kcckCCkcckkcckCCkk...',
    '...ksskccCcckkccCccsk...',
    '...ksskccCcckkccCccsk...',
    '....kk.kccCckkccCckkk...',
    '.......kcCCckkcCCck.....',
    '.......kcccckkcccck.....',
    '.......kkkkkkkkkkkk.....',
    '........kppk..kppk......',
    '........kpPk..kPpk......',
    '........kppk..kppk......',
    '.......kWWck..kcWWk.....',
    '.......kkkkk..kkkkk.....',
  ],
  // Frame 1: stride B (24 cols x 28 rows)
  [
    '.......kkkkkkkkkk.......',
    '.....kkhhhhhhhhhhkk.....',
    '....khhHhhhhhhhhsshk....',
    '....khhhhhhhsssssshhk...',
    '....khhhhhsssssssshhk...',
    '....khhhseeeeseeeessk...',
    '....khhhegegeegegeehk...',
    '.....khhseeeeseeeessk...',
    '.....khhhSSSSSSSSShk....',
    '......kkkCCkSSkCCkkk....',
    '.....kcccckcttkccckk....',
    '....kcccccWkttkWcccck...',
    '....kcckWckkttkWkWcck...',
    '...kcccCCckkkkkkWkkck...',
    '...kcccCCCkkkkkkWWkck...',
    '...kccCccCcckkcccccck...',
    '...kcckCCkcckkcckCCkk...',
    '...ksskccCcckkccCccsk...',
    '...ksskccCcckkccCccsk...',
    '....kk.kccCckkccCckkk...',
    '.......kcCCckkcCCck.....',
    '.......kcccckkcccck.....',
    '.......kkkkkkkkkkkk.....',
    '........kppk..kppk......',
    '.......kppk....kppk.....',
    '.......kpPk....kPpk.....',
    '......kWWck....kcWWk....',
    '......kkkkk....kkkkk....',
  ],
];

// DALTON: Bald round-glasses scientist (top-right of scientists sheet)
// + raised glowing cyan graduated test tube + cyan atomic emblem on coat
const DALTON_BOSS_FRAMES = [
  [
    '......................',
    '......kkkkkkkk........',
    '.....ksHHsssssk...kkk.',
    '....kssHsssssssk..kCk.',
    '....kssssssssssk..kck.',
    '...ksssseeeseeesk.kCk.',
    '...ksskeggeeggekskkck.',
    '....kssseeeseeesk.kck.',
    '....kssssssssssk..kck.',
    '.....kkSSSSSSkk...ksk.',
    '....kkwwkttkwwkk..ksk.',
    '...kwwwwkttkwwwwkkwk..',
    '...kwwwwwtkwwwwwwwwk..',
    '..kwwkwwcCkwwkwwwwwk..',
    '..kwwkwwcckwwkwwkkk...',
    '..ksskwwwwwwwwk.......',
    '..ksskwwwwwwwwk.......',
    '...kk.kwwwwwwk........',
    '......kwwkkwwk........',
    '......kppkkppk........',
    '......kppkkppk........',
    '.....kwwpk.kpwwk......',
    '.....kkkk...kkkk......',
    '......................',
  ],
  [
    '......................',
    '......kkkkkkkk........',
    '.....ksHHsssssk...kkk.',
    '....kssHsssssssk..kck.',
    '....kssssssssssk..kCk.',
    '...ksssseeeseeesk.kck.',
    '...ksskeggeeggekskkCk.',
    '....kssseeeseeesk.kck.',
    '....kssssssssssk..kck.',
    '.....kkSSSSSSkk...ksk.',
    '....kkwwkttkwwkk..ksk.',
    '...kwwwwkttkwwwwkkwk..',
    '...kwwwwwtkwwwwwwwwk..',
    '..kwwkwwcCkwwkwwwwwk..',
    '..kwwkwwcckwwkwwkkk...',
    '..ksskwwwwwwwwk.......',
    '..ksskwwwwwwwwk.......',
    '...kk.kwwwwwwk........',
    '......kwwkkwwk........',
    '.....kppk..kppk.......',
    '.....kppk..kppk.......',
    '....kwwpk..kpwwk......',
    '....kkkk....kkkk......',
    '......................',
  ],
];

// SCHRODINGER: Neat-haired round-glasses scientist (top-mid / bottom-mid of sheet)
// + magenta quantum cat-ear headband + raised glowing quantum cat-box/orb
const SCHRODINGER_BOSS_FRAMES = [
  [
    '....kk........kk......',
    '...kaakkkkkkkkaak.....',
    '...kaahhhhhhhhaak.....',
    '...khhmhhhhhhmhhk.kkk.',
    '...khhsssssssshhk.kqQk',
    '..ksssseeeseeessk.kqqk',
    '..ksskeggeeggeksk.kssk',
    '...kssseeeseeessk.ksk.',
    '...kssssssssssssk.kwk.',
    '....kkSSSSSSSSkk.kwwk.',
    '...kkwwkttkwwkkkkwwk..',
    '..kwwwwkttkwwwwwwwwk..',
    '..kwwwwwtkwwwwwwkkk...',
    '..kwwkwwwwwwwwwk......',
    '..kwwkwwwwwwwwwk......',
    '..ksskwwwwwwwwk.......',
    '...kk.kwwwwwwk........',
    '......kwwkkwwk........',
    '......kppkkppk........',
    '......kppkkppk........',
    '.....kwwpk.kpwwk......',
    '.....kkkk...kkkk......',
    '......................',
    '......................',
  ],
  [
    '....kk........kk......',
    '...kaakkkkkkkkaak.....',
    '...kaahhhhhhhhaak.....',
    '...khhmhhhhhhmhhk.kkk.',
    '...khhsssssssshhk.kQqk',
    '..ksssseeeseeessk.kqqk',
    '..ksskeggeeggeksk.kssk',
    '...kssseeeseeessk.ksk.',
    '...kssssssssssssk.kwk.',
    '....kkSSSSSSSSkk.kwwk.',
    '...kkwwkttkwwkkkkwwk..',
    '..kwwwwkttkwwwwwwwwk..',
    '..kwwwwwtkwwwwwwkkk...',
    '..kwwkwwwwwwwwwk......',
    '..kwwkwwwwwwwwwk......',
    '..ksskwwwwwwwwk.......',
    '...kk.kwwwwwwk........',
    '......kwwkkwwk........',
    '.....kppk..kppk.......',
    '.....kppk..kppk.......',
    '....kwwpk..kpwwk......',
    '....kkkk....kkkk......',
    '......................',
    '......................',
  ],
];

// BOHR: Fluffy wavy gray hair scientist pointing at glowing yellow lightbulb
// (exact match to bottom-right scientist in scientists sheet) + gold lapel
const BOHR_BOSS_FRAMES = [
  [
    '...............kkk....',
    '....kkkkkkkkk..kyYk...',
    '...khhmhhmhhhk.kyyk...',
    '..khhhhhhhhhhhk.kok...',
    '..khhsssssssshhk......',
    '.kssssseeeseeessk.kk..',
    '.kssskeggeeggeks..ksk.',
    '..ksssseeeseeessk.ksk.',
    '..kssssssssssssk..kwk.',
    '...kkSSSSSSSSkk..kwwk.',
    '..kkwwkttkwwkkkkkwwk..',
    '.kwwwwkttkwwwwwwwwwk..',
    '.kwwwwwtkwwwwwwwkkk...',
    '.kwwkwwwwwwwwwwk......',
    '.kwwkwwwwwwwwwwk......',
    '.ksskwwwwwwwwwk.......',
    '..kk.kwwwwwwwk........',
    '.....kwwwkkwwk........',
    '.....kppk..kppk.......',
    '.....kppk..kppk.......',
    '....kwwpk..kpwwk......',
    '....kkkk....kkkk......',
    '......................',
    '......................',
  ],
  [
    '...............kkk....',
    '....kkkkkkkkk..kYYk...',
    '...khhmhhmhhhk.kyyk...',
    '..khhhhhhhhhhhk.kok...',
    '..khhsssssssshhk......',
    '.kssssseeeseeessk.kk..',
    '.kssskeggeeggeks..ksk.',
    '..ksssseeeseeessk.ksk.',
    '..kssssssssssssk..kwk.',
    '...kkSSSSSSSSkk..kwwk.',
    '..kkwwkttkwwkkkkkwwk..',
    '.kwwwwkttkwwwwwwwwwk..',
    '.kwwwwwtkwwwwwwwkkk...',
    '.kwwkwwwwwwwwwwk......',
    '.kwwkwwwwwwwwwwk......',
    '.ksskwwwwwwwwwk.......',
    '..kk.kwwwwwwwk........',
    '.....kwwwkkwwk........',
    '......kppkkppk........',
    '......kppkkppk........',
    '.....kwwpk.kpwwk......',
    '.....kkkk...kkkk......',
    '......................',
    '......................',
  ],
];

// ALFRED NOBEL: Fluffy wavy gray hair + bushy mustache (bottom-left scientist)
// + amber blast glasses, red dynamite chest sash & raised lit dynamite stick
const ALFRED_NOBEL_FRAMES = [
  [
    '..................yf..',
    '....kkkkkkkkk.....kfk.',
    '...khhmhhmhhhk...krrk.',
    '..khhhhhhhhhhhk..kdrk.',
    '..khhsssssssshhk.krrk.',
    '.kssssseeeseeessk.ksk.',
    '.kssskeggeeggeksk.ksk.',
    '..kssssMMMMMMsssk.kwk.',
    '..ksssSMMMMMMSsk.kwwk.',
    '...kkSSSSSSSSkk.kwwk..',
    '..kkwwdrrrrrdwwkwwk...',
    '.kwwwwkrrrrrkwwwwk....',
    '.kwwwwdrrrrrdwwkkk....',
    '.kwwkwwwwwwwwwwk......',
    '.kwwkwwwwwwwwwwk......',
    '.ksskwwwwwwwwwk.......',
    '..kk.kwwwwwwwk........',
    '.....kwwwkkwwk........',
    '.....kppk..kppk.......',
    '.....kppk..kppk.......',
    '....kwwpk..kpwwk......',
    '....kkkk....kkkk......',
    '......................',
    '......................',
  ],
  [
    '..................fy..',
    '....kkkkkkkkk.....kyk.',
    '...khhmhhmhhhk...krrk.',
    '..khhhhhhhhhhhk..kdrk.',
    '..khhsssssssshhk.krrk.',
    '.kssssseeeseeessk.ksk.',
    '.kssskeggeeggeksk.ksk.',
    '..kssssMMMMMMsssk.kwk.',
    '..ksssSMMMMMMSsk.kwwk.',
    '...kkSSSSSSSSkk.kwwk..',
    '..kkwwdrrrrrdwwkwwk...',
    '.kwwwwkrrrrrkwwwwk....',
    '.kwwwwdrrrrrdwwkkk....',
    '.kwwkwwwwwwwwwwk......',
    '.kwwkwwwwwwwwwwk......',
    '.ksskwwwwwwwwwk.......',
    '..kk.kwwwwwwwk........',
    '.....kwwwkkwwk........',
    '......kppkkppk........',
    '......kppkkppk........',
    '.....kwwpk.kpwwk......',
    '.....kkkk...kkkk......',
    '......................',
    '......................',
  ],
];

const BOSS_PALETTES = {
  PROFE_FER: {
    k: '#171922', // Crisp pixel outline & dark front coat strip/stethoscope
    h: '#3E312B', // Dark brown shoulder-length hair
    H: '#5A4840', // Hair highlight
    s: '#E6B79D', // Warm skin
    S: '#C9947A', // Chin/neck shading
    g: '#DCE5EE', // Glasses lenses
    e: '#222634', // Glasses frame & eyes
    t: '#2A898C', // Teal shirt collar
    c: '#D6E1EC', // White/pale-blue lab coat
    C: '#AEBED0', // Coat fold/pocket shading
    W: '#F4F8FC', // Coat highlight / "A" chest badge / white shoes
    p: '#222634', // Dark pants
    P: '#3A4157', // Pants highlight
  },
  DALTON: {
    k: '#1D1E26',
    s: '#D89A6C', // Tan scientist skin
    S: '#B6774C', // Skin shadow
    H: '#F0C298', // Bald dome highlight
    g: '#E4EEF5', // Round glasses
    e: '#252936', // Eyes & glasses rim
    w: '#E5EBF0', // White lab coat
    W: '#BCC6D0', // Coat shading
    t: '#00ACC1', // Cyan atomic inner tie
    c: '#00E5FF', // Glowing cyan test tube fluid & pocket badge
    C: '#B2FFFF', // Test tube specular highlight
    p: '#38414C', // Dark pants/shoe soles
  },
  SCHRODINGER: {
    k: '#1D1E26',
    h: '#626874', // Neat dark-gray scientist hair
    H: '#8A919E',
    m: '#8A919E',
    s: '#D89A6C',
    S: '#B6774C',
    g: '#E4EEF5',
    e: '#252936',
    w: '#E5EBF0',
    W: '#BCC6D0',
    a: '#FF78C4', // Signature quantum cat-ear headband
    t: '#AB47BC', // Violet quantum collar
    q: '#FF78C4', // Glowing Schrödinger quantum box/orb
    Q: '#FCE4EC',
    p: '#38414C',
  },
  BOHR: {
    k: '#1D1E26',
    h: '#8E96A0', // Fluffy Einstein-style gray hair
    m: '#CFD8DC', // Silver hair waves
    s: '#D89A6C',
    S: '#B6774C',
    g: '#E4EEF5',
    e: '#252936',
    w: '#E5EBF0',
    W: '#BCC6D0',
    t: '#FFB300', // Golden orbital collar
    y: '#FFEA00', // Floating glowing lightbulb
    Y: '#FFFDE7', // Lightbulb filament shine
    o: '#78909C', // Lightbulb screw base
    p: '#38414C',
  },
  ALFRED_NOBEL: {
    k: '#1D1E26',
    h: '#8D949E', // Fluffy gray hair
    m: '#CFD8DC',
    M: '#E0E4E8', // Bushy gray mustache
    s: '#D89A6C',
    S: '#B6774C',
    g: '#FFE082', // Amber-tinted blast glasses
    e: '#252936',
    w: '#E5EBF0', // Lab coat
    W: '#BCC6D0',
    r: '#D32F2F', // Red dynamite sash & held bundle
    d: '#263238', // Dynamite strap bands
    y: '#FFEA00', // Fuse spark
    f: '#FF5722', // Fuse ember
    p: '#38414C',
  },
};

export function getBossPixelSprite(bossKind, frameIdx, flash = false) {
  const normalized = BOSS_PALETTES[bossKind] ? bossKind : 'DALTON';
  const f = frameIdx % 2;
  const key = `boss_${normalized}_${f}_${flash ? 'flash' : 'norm'}`;
  let palette = BOSS_PALETTES[normalized];
  if (flash) {
    palette = Object.fromEntries(Object.keys(palette).map((ch) => [ch, '#FFFFFF']));
  }
  const frames =
    normalized === 'PROFE_FER'
      ? PROFE_FER_FRAMES
      : normalized === 'SCHRODINGER'
        ? SCHRODINGER_BOSS_FRAMES
        : normalized === 'BOHR'
          ? BOHR_BOSS_FRAMES
          : normalized === 'ALFRED_NOBEL'
            ? ALFRED_NOBEL_FRAMES
            : DALTON_BOSS_FRAMES;
  return bakeMatrix(key, frames[f], palette);
}

// ---------------------------------------------------------------------------
// 8. PLAYABLE HERO COMBAT BODY SPRITES (no static side-hanging arms;
//    articulated arms & unique hero weapons are drawn live along aimAngleRad)
// ---------------------------------------------------------------------------
const HERO_COMMANDO_BODY_FRAMES = [
  [
    '.......kkkkkk.......',
    '.....kkhhhhhhkk.....',
    '....khhHhhhhHhhk....',
    '....khhhhhhhhhhk....',
    '...kkhhggggggggkk...',
    '...kshgvvvvvvvgsk...',
    '....kkgvvWWvvvgk....',
    '.....kgvvvvvvvgk....',
    '.....kkgrrrrrgk.....',
    '...kkbbkrrrrrrkk....',
    '..kbbbkccmmmccck....',
    '..kbbkccmmmmmcck....',
    '..kbbkcmmccmmcmk....',
    '..kbbkccmmmmmcck....',
    '...kkk.kcccccck.....',
    '.......kppppppk.....',
    '......kppk..kppk....',
    '......kppk..kppk....',
    '.....kbbbk..kbbbk...',
    '.....kkkk....kkkk...',
  ],
  [
    '.......kkkkkk.......',
    '.....kkhhhhhhkk.....',
    '....khhHhhhhHhhk....',
    '....khhhhhhhhhhk....',
    '...kkhhggggggggkk...',
    '...kshgvvvvvvvgsk...',
    '....kkgvvWWvvvgk....',
    '.....kgvvvvvvvgk....',
    '.....kkgrrrrrgk.....',
    '...kkbbkrrrrrrkk....',
    '..kbbbkccmmmccck....',
    '..kbbkccmmmmmcck....',
    '..kbbkcmmccmmcmk....',
    '..kbbkccmmmmmcck....',
    '...kkk.kcccccck.....',
    '.......kppppppk.....',
    '......kppkkppk......',
    '......kbbkkbbk......',
    '......kkkk.kkkk.....',
    '....................',
  ],
];

const DALTON_BODY_FRAMES = [
  [
    '.......kkkkkkkk.....',
    '......ksHHsssssk....',
    '.....kssHsssssssk...',
    '.....kssssssssssk...',
    '....ksssseeeseeesk..',
    '....ksskeggeeggeksk.',
    '.....kssseeeseeesk..',
    '.....kssssssssssk...',
    '......kkSSSSSSkk....',
    '.....kkwwkttkwwkk...',
    '....kwwwwkttkwwwwk..',
    '....kwwwwwtkwwwwwk..',
    '....kwwcCkwwkwwwwk..',
    '....kwwcckwwkwwwwk..',
    '.....kwwwwwwwwwwk...',
    '.....kwwwwwwwwwwk...',
    '......kwwkkwwk......',
    '......kppkkppk......',
    '.....kppk..kppk.....',
    '....kwwpk..kpwwk....',
    '....kkkk....kkkk....',
  ],
  [
    '.......kkkkkkkk.....',
    '......ksHHsssssk....',
    '.....kssHsssssssk...',
    '.....kssssssssssk...',
    '....ksssseeeseeesk..',
    '....ksskeggeeggeksk.',
    '.....kssseeeseeesk..',
    '.....kssssssssssk...',
    '......kkSSSSSSkk....',
    '.....kkwwkttkwwkk...',
    '....kwwwwkttkwwwwk..',
    '....kwwwwwtkwwwwwk..',
    '....kwwcCkwwkwwwwk..',
    '....kwwcckwwkwwwwk..',
    '.....kwwwwwwwwwwk...',
    '.....kwwwwwwwwwwk...',
    '......kwwkkwwk......',
    '.....kppk..kppk.....',
    '.....kppk..kppk.....',
    '....kwwpk..kpwwk....',
    '....kkkk....kkkk....',
  ],
];

const SCHRODINGER_BODY_FRAMES = [
  [
    '....kk........kk....',
    '...kaakkkkkkkkaak...',
    '...kaahhhhhhhhaak...',
    '...khhmhhhhhhmhhk...',
    '...khhsssssssshhk...',
    '..ksssseeeseeessk...',
    '..ksskeggeeggeksk...',
    '...kssseeeseeessk...',
    '...kssssssssssssk...',
    '....kkSSSSSSSSkk....',
    '...kkwwkttkwwkk.....',
    '..kwwwwkttkwwwwk....',
    '..kwwqQkttkwwwwk....',
    '..kwwqqkwwwwwwwk....',
    '...kwwwwwwwwwwk.....',
    '...kwwwwwwwwwwk.....',
    '....kwwkkwwk........',
    '....kppkkppk........',
    '...kppk..kppk.......',
    '..kwwpk..kpwwk......',
    '..kkkk....kkkk......',
  ],
  [
    '....kk........kk....',
    '...kaakkkkkkkkaak...',
    '...kaahhhhhhhhaak...',
    '...khhmhhhhhhmhhk...',
    '...khhsssssssshhk...',
    '..ksssseeeseeessk...',
    '..ksskeggeeggeksk...',
    '...kssseeeseeessk...',
    '...kssssssssssssk...',
    '....kkSSSSSSSSkk....',
    '...kkwwkttkwwkk.....',
    '..kwwwwkttkwwwwk....',
    '..kwwQqkttkwwwwk....',
    '..kwwqqkwwwwwwwk....',
    '...kwwwwwwwwwwk.....',
    '...kwwwwwwwwwwk.....',
    '....kwwkkwwk........',
    '...kppk..kppk.......',
    '...kppk..kppk.......',
    '..kwwpk..kpwwk......',
    '..kkkk....kkkk......',
  ],
];

const BOHR_BODY_FRAMES = [
  [
    '....kkkkkkkkk.......',
    '...khhmhhmhhhk......',
    '..khhhhhhhhhhhk.....',
    '..khhsssssssshhk....',
    '.kssssseeeseeessk...',
    '.kssskeggeeggeks....',
    '..ksssseeeseeessk...',
    '..kssssssssssssk....',
    '...kkSSSSSSSSkk.....',
    '..kkwwkttkwwkk......',
    '.kwwwwkttkwwwwk.....',
    '.kwwwyYkttkwwwk.....',
    '.kwwwyykwwwwwwk.....',
    '..kwwwwwwwwwwk......',
    '..kwwwwwwwwwwk......',
    '...kwwwkkwwk........',
    '...kppkkppk.........',
    '..kppk..kppk........',
    '.kwwpk..kpwwk.......',
    '.kkkk....kkkk.......',
  ],
  [
    '....kkkkkkkkk.......',
    '...khhmhhmhhhk......',
    '..khhhhhhhhhhhk.....',
    '..khhsssssssshhk....',
    '.kssssseeeseeessk...',
    '.kssskeggeeggeks....',
    '..ksssseeeseeessk...',
    '..kssssssssssssk....',
    '...kkSSSSSSSSkk.....',
    '..kkwwkttkwwkk......',
    '.kwwwwkttkwwwwk.....',
    '.kwwwYYkttkwwwk.....',
    '.kwwwyykwwwwwwk.....',
    '..kwwwwwwwwwwk......',
    '..kwwwwwwwwwwk......',
    '...kwwwkkwwk........',
    '..kppk..kppk........',
    '..kppk..kppk........',
    '.kwwpk..kpwwk.......',
    '.kkkk....kkkk.......',
  ],
];

const ALFRED_NOBEL_BODY_FRAMES = [
  [
    '....kkkkkkkkk.......',
    '...khhmhhmhhhk......',
    '..khhhhhhhhhhhk.....',
    '..khhsssssssshhk....',
    '.kssssseeeseeessk...',
    '.kssskeggeeggeksk...',
    '..kssssMMMMMMsssk...',
    '..ksssSMMMMMMSsk....',
    '...kkSSSSSSSSkk.....',
    '..kkwwdrrrrrdwwk....',
    '.kwwwwkrrrrrkwwwk...',
    '.kwwwwdrrrrrdwwwk...',
    '.kwwwwkrrrrrkwwwk...',
    '..kwwwwwwwwwwwwk....',
    '..kwwwwwwwwwwwwk....',
    '...kwwwkkwwk........',
    '...kppkkppk.........',
    '..kppk..kppk........',
    '.kwwpk..kpwwk.......',
    '.kkkk....kkkk.......',
  ],
  [
    '....kkkkkkkkk.......',
    '...khhmhhmhhhk......',
    '..khhhhhhhhhhhk.....',
    '..khhsssssssshhk....',
    '.kssssseeeseeessk...',
    '.kssskeggeeggeksk...',
    '..kssssMMMMMMsssk...',
    '..ksssSMMMMMMSsk....',
    '...kkSSSSSSSSkk.....',
    '..kkwwdrrrrrdwwk....',
    '.kwwwwkrrrrrkwwwk...',
    '.kwwwwdrrrrrdwwwk...',
    '.kwwwwkrrrrrkwwwk...',
    '..kwwwwwwwwwwwwk....',
    '..kwwwwwwwwwwwwk....',
    '...kwwwkkwwk........',
    '..kppk..kppk........',
    '..kppk..kppk........',
    '.kwwpk..kpwwk.......',
    '.kkkk....kkkk.......',
  ],
];

const PROFE_FER_BODY_FRAMES = [
  [
    '......kkkkkkkkkk......',
    '....kkhhhhhhhhhhkk....',
    '...khhHhhhhhhhhsshk...',
    '...khhhhhhhsssssshhk..',
    '...khhhhhsssssssshhk..',
    '...khhhseeeeseeeessk..',
    '...khhhegegeegegeehk..',
    '....khhseeeeseeeessk..',
    '....khhhSSSSSSSSShk...',
    '.....kkkCCkSSkCCkkk...',
    '....kcccckcttkccck....',
    '...kcccccWkttkWccck...',
    '...kcckWckkttkWkWck...',
    '...kccCCckkkkkkWkkck..',
    '...kccCCCkkkkkkWWkck..',
    '...kccCccCcckkccccck..',
    '...kcckCCkcckkcckCCk..',
    '....kkccCcckkccCcck...',
    '......kcCCckkcCCck....',
    '......kcccckkcccck....',
    '......kkkkkkkkkkkk....',
    '.......kppk..kppk.....',
    '.......kpPk..kPpk.....',
    '......kWWck..kcWWk....',
    '......kkkkk..kkkkk....',
  ],
  [
    '......kkkkkkkkkk......',
    '....kkhhhhhhhhhhkk....',
    '...khhHhhhhhhhhsshk...',
    '...khhhhhhhsssssshhk..',
    '...khhhhhsssssssshhk..',
    '...khhhseeeeseeeessk..',
    '...khhhegegeegegeehk..',
    '....khhseeeeseeeessk..',
    '....khhhSSSSSSSSShk...',
    '.....kkkCCkSSkCCkkk...',
    '....kcccckcttkccck....',
    '...kcccccWkttkWccck...',
    '...kcckWckkttkWkWck...',
    '...kccCCckkkkkkWkkck..',
    '...kccCCCkkkkkkWWkck..',
    '...kccCccCcckkccccck..',
    '...kcckCCkcckkcckCCk..',
    '....kkccCcckkccCcck...',
    '......kcCCckkcCCck....',
    '......kcccckkcccck....',
    '......kkkkkkkkkkkk....',
    '......kppk....kppk....',
    '......kpPk....kPpk....',
    '.....kWWck....kcWWk...',
    '.....kkkkk....kkkkk...',
  ],
];

export function getHeroBodyPixelSprite(heroId, frameIdx, styleTheme = {}) {
  const f = frameIdx % 2;
  if (heroId === 'COMMANDO') {
    const visor = styleTheme.visor || '#F49B38';
    const trim = styleTheme.trim || '#6E754E';
    const key = `hero_body_commando_${f}_${visor}_${trim}`;
    return bakeMatrix(key, HERO_COMMANDO_BODY_FRAMES[f], {
      k: '#111210',
      h: '#5C3B24',
      H: '#8A6238',
      s: '#E8B088',
      g: '#90A4AE',
      v: visor,
      W: '#FFF5E1',
      r: '#4A4E52',
      b: '#2A4A75',
      c: '#6E754E',
      m: '#4B3629',
      p: '#2D3D52',
    });
  }

  const normalized = BOSS_PALETTES[heroId] ? heroId : 'DALTON';
  const key = `hero_body_${normalized}_${f}`;
  const frames =
    normalized === 'PROFE_FER'
      ? PROFE_FER_BODY_FRAMES
      : normalized === 'SCHRODINGER'
        ? SCHRODINGER_BODY_FRAMES
        : normalized === 'BOHR'
          ? BOHR_BODY_FRAMES
          : normalized === 'ALFRED_NOBEL'
            ? ALFRED_NOBEL_BODY_FRAMES
            : DALTON_BODY_FRAMES;
  return bakeMatrix(key, frames[f], BOSS_PALETTES[normalized]);
}


