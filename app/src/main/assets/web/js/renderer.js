import {
  BOSS_KINDS,
  COLORS,
  ENEMY_KINDS,
  HERO_STYLE_THEMES,
  PLAYABLE_HEROES,
  WEAPON_TYPES,
} from './constants.js';
import {
  getAlienUfoPixelSprite,
  getBossPixelSprite,
  getGrassPatternCanvas,
  getHeroBodyPixelSprite,
  getPixelBushSprite,
  getPixelPineTreeSprite,
  getPixelTentSprite,
  getPixelTreeSprite,
  getRobotMechPixelSprite,
  getVampirePixelSprite,
  getZombiePixelSprite,
} from './pixelSprites.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCircle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function drawHeartShape(ctx, cx, cy, size) {
  const topY = cy - size * 0.38;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.85);
  ctx.bezierCurveTo(
    cx - size * 1.35, cy + size * 0.15,
    cx - size * 1.15, topY - size * 0.65,
    cx, topY + size * 0.15
  );
  ctx.bezierCurveTo(
    cx + size * 1.15, topY - size * 0.65,
    cx + size * 1.35, cy + size * 0.15,
    cx, cy + size * 0.85
  );
  ctx.closePath();
}

export function computeCameraView({
  viewW,
  viewH,
  worldWidth,
  worldHeight,
  playerX,
  playerY,
  settings = {},
}) {
  const mode = settings.controlMode === 'PC' ? 'PC' : 'CELULAR';
  const safeW = Math.max(1, viewW);
  const safeH = Math.max(1, viewH);
  const isPortrait = safeH > safeW;

  let baseScale = 1;
  let userZoom = 1;
  if (mode === 'PC') {
    baseScale = clamp(Math.min(safeW / 1480, safeH / 880), 0.72, 1.45);
    userZoom = clamp(Number(settings.pcCameraZoom ?? 1.0), 0.60, 1.50);
  } else {
    const targetW = isPortrait ? 780 : 1280;
    const targetH = isPortrait ? 920 : 660;
    baseScale = clamp(Math.min(safeW / targetW, safeH / targetH), 0.48, 1.08);
    userZoom = clamp(Number(settings.mobileCameraZoom ?? 1.0), 0.70, 1.40);
  }

  const cameraZoom = clamp(baseScale * userZoom, 0.36, 2.0);
  const viewWorldW = safeW / cameraZoom;
  const viewWorldH = safeH / cameraZoom;

  const camX = viewWorldW >= worldWidth
    ? -(viewWorldW - worldWidth) / 2
    : clamp(playerX - viewWorldW / 2, 0, worldWidth - viewWorldW);
  const camY = viewWorldH >= worldHeight
    ? -(viewWorldH - worldHeight) / 2
    : clamp(playerY - viewWorldH / 2, 0, worldHeight - viewWorldH);

  return {
    mode,
    baseScale,
    userZoom,
    cameraZoom,
    viewWorldW,
    viewWorldH,
    camX,
    camY,
  };
}

export function renderWorld(ctx, viewW, viewH, state, nowMs, settings = {}, uiOptions = {}) {
  if (viewW < 80 || viewH < 60) return;

  const pulse = Math.sin(nowMs * 0.006) * 0.5 + 0.5;
  const cam = computeCameraView({
    viewW,
    viewH,
    worldWidth: state.worldWidth,
    worldHeight: state.worldHeight,
    playerX: state.player.x,
    playerY: state.player.y,
    settings,
  });
  const { camX, camY, viewWorldW, viewWorldH, cameraZoom } = cam;
  const styleTheme = HERO_STYLE_THEMES[settings.heroStyle] || HERO_STYLE_THEMES.CLASSIC;

  // Lush 16-bit grassy meadow backdrop matching reference art
  ctx.fillStyle = '#56A92D';
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(cameraZoom, cameraZoom);
  ctx.translate(-camX, -camY);

  drawJungleTerrainAndTrails(ctx, state, camX, camY, viewWorldW, viewWorldH, nowMs);

  for (const dec of state.jungleDecor) {
    if (dec.kind === 'PALM_TREE' || dec.kind === 'PINE_TREE') continue;
    if (dec.x < camX - 160 || dec.x > camX + viewWorldW + 160) continue;
    if (dec.y < camY - 160 || dec.y > camY + viewWorldH + 160) continue;
    drawJungleDecorItem(ctx, dec, pulse, nowMs);
  }

  for (const lab of state.labs) {
    const isNear = !state.coopActive && state.nearbyLab?.type === lab.type;
    drawLaboratoryBuilding(ctx, lab, isNear, pulse, nowMs, Boolean(state.coopActive));
  }

  for (const obs of state.obstacles) {
    if (obs.x + obs.width < camX - 100 || obs.x - obs.width > camX + viewWorldW + 100) continue;
    if (obs.y + obs.height < camY - 100 || obs.y - obs.height > camY + viewWorldH + 100) continue;
    drawObstacle(ctx, obs, pulse);
  }

  for (const pickup of state.pickups) {
    drawPickup(ctx, pickup, pulse);
  }

  for (const hz of (state.hazards || [])) {
    drawDynamiteGroundZone(ctx, hz, pulse);
  }

  for (const enemy of state.enemies) {
    if (enemy.x < camX - 180 || enemy.x > camX + viewWorldW + 180) continue;
    if (enemy.y < camY - 180 || enemy.y > camY + viewWorldH + 180) continue;
    const isLocked = state.lockedTargetEnemyId === enemy.id;
    drawEnemyEntity(ctx, enemy, isLocked, pulse);
  }

  if (Array.isArray(state.coopRemotePlayers)) {
    for (const rp of state.coopRemotePlayers) {
      const rx = rp.displayX ?? rp.x ?? 0;
      const ry = rp.displayY ?? rp.y ?? 0;
      if (rx < camX - 180 || rx > camX + viewWorldW + 180) continue;
      if (ry < camY - 180 || ry > camY + viewWorldH + 180) continue;
      drawRemotePlayer(ctx, rp, pulse, nowMs);
    }
  }

  drawPlayerHero(ctx, state.player, pulse, styleTheme, (state.coopDownedMs || 0) > 0);

  for (const proj of state.projectiles) {
    drawProjectile(ctx, proj, pulse);
  }

  for (const hz of (state.hazards || [])) {
    drawDynamiteFlightStick(ctx, hz, pulse);
  }

  for (const exp of state.explosions) {
    const progress = clamp(exp.ageMs / exp.durationMs, 0, 1);
    const radius = exp.maxRadius * (0.25 + 0.85 * progress);
    const alpha = clamp(1 - progress, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * 0.45;
    ctx.fillStyle = exp.color;
    drawCircle(ctx, exp.x, exp.y, radius);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.88;
    ctx.strokeStyle = '#FFF59D';
    ctx.lineWidth = 4;
    drawCircle(ctx, exp.x, exp.y, radius * 0.56);
    ctx.stroke();
    ctx.restore();
  }

  for (const dec of state.jungleDecor) {
    if (dec.kind !== 'PALM_TREE' && dec.kind !== 'PINE_TREE') continue;
    if (dec.x < camX - 190 || dec.x > camX + viewWorldW + 190) continue;
    if (dec.y < camY - 190 || dec.y > camY + viewWorldH + 190) continue;
    drawJungleDecorItem(ctx, dec, pulse, nowMs);
  }

  drawAmbientSpores(ctx, camX, camY, viewWorldW, viewWorldH, nowMs);

  // Wooden/stone pixel perimeter border
  ctx.strokeStyle = '#3B5E25';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, state.worldWidth - 24, state.worldHeight - 24);
  ctx.strokeStyle = '#8C9487';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, state.worldWidth - 36, state.worldHeight - 36);

  ctx.restore();

  drawLabWaypoints(ctx, state, camX, camY, viewW, viewH, cameraZoom);
  drawTeammateWaypoints(ctx, state, camX, camY, viewW, viewH, cameraZoom);

  if (
    settings.controlMode === 'PC' &&
    settings.pcAimMode === 'MOUSE' &&
    state.phase === 'PLAYING' &&
    uiOptions.mouseScreen
  ) {
    drawMouseReticle(ctx, uiOptions.mouseScreen.x, uiOptions.mouseScreen.y, pulse, styleTheme.visor);
  }
}

function drawAmbientSpores(ctx, camX, camY, viewW, viewH, nowMs) {
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const seedX = ((i * 397 + 113) % 1000) / 1000;
    const seedY = ((i * 613 + 277) % 1000) / 1000;
    const wx = camX + ((seedX * viewW + Math.sin(nowMs * 0.0005 + i) * 45 + viewW) % viewW);
    const wy = camY + ((seedY * viewH + Math.cos(nowMs * 0.0004 + i * 1.7) * 35 + viewH) % viewH);
    const alpha = 0.20 + 0.25 * (Math.sin(nowMs * 0.003 + i * 2.1) * 0.5 + 0.5);
    ctx.fillStyle = i % 3 === 0 ? `rgba(0, 230, 118, ${alpha.toFixed(2)})` : `rgba(255, 241, 118, ${alpha.toFixed(2)})`;
    drawCircle(ctx, wx, wy, i % 3 === 0 ? 3.2 : 2.2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMouseReticle(ctx, mx, my, pulse, color = '#00E5FF') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.75 + 0.25 * pulse;
  ctx.lineWidth = 2;
  drawCircle(ctx, mx, my, 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx - 19, my);
  ctx.lineTo(mx - 7, my);
  ctx.moveTo(mx + 7, my);
  ctx.lineTo(mx + 19, my);
  ctx.moveTo(mx, my - 19);
  ctx.lineTo(mx, my - 7);
  ctx.moveTo(mx, my + 7);
  ctx.lineTo(mx, my + 19);
  ctx.stroke();
  ctx.fillStyle = color;
  drawCircle(ctx, mx, my, 2.5);
  ctx.fill();
  ctx.restore();
}

function drawJungleTerrainAndTrails(ctx, state, camX, camY, viewW, viewH, nowMs) {
  const tileCanvas = getGrassPatternCanvas();
  const drawX = Math.max(0, Math.floor(camX / 256) * 256);
  const drawY = Math.max(0, Math.floor(camY / 256) * 256);
  const drawW = Math.min(state.worldWidth, camX + viewW + 256) - drawX;
  const drawH = Math.min(state.worldHeight, camY + viewH + 256) - drawY;

  if (tileCanvas) {
    const pattern = ctx.createPattern(tileCanvas, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(drawX, drawY, Math.max(0, drawW), Math.max(0, drawH));
    }
  } else {
    ctx.fillStyle = '#63B836';
    ctx.fillRect(drawX, drawY, Math.max(0, drawW), Math.max(0, drawH));
  }

  // Northern stone cliff ridge accent matching reference background top-right
  if (camY < 180) {
    ctx.fillStyle = '#7A746E';
    ctx.fillRect(0, 0, state.worldWidth, 64);
    ctx.fillStyle = '#9E968E';
    for (let x = 20; x < state.worldWidth; x += 68) {
      ctx.fillRect(x, 12, 48, 38);
    }
    ctx.fillStyle = '#4B9426';
    ctx.fillRect(0, 0, state.worldWidth, 18);
  }

  const cx = 1800;
  const cy = 1200;

  // Winding sandy-beige dirt paths connecting central camp/ruins to every laboratory
  for (const lab of state.labs) {
    ctx.strokeStyle = '#9D8E55';
    ctx.lineWidth = 88;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lab.x, lab.y);
    ctx.stroke();

    ctx.strokeStyle = '#D6C78B';
    ctx.lineWidth = 70;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lab.x, lab.y);
    ctx.stroke();

    ctx.strokeStyle = '#E4D8A4';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lab.x, lab.y);
    ctx.stroke();

    // Subtle colored guide dashes along the sandy road
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = lab.accentColor;
    ctx.setLineDash([12, 22]);
    ctx.lineDashOffset = -(nowMs * 0.03);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lab.x, lab.y);
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineCap = 'butt';

  // Central Ruined Stone Courtyard & Camp Clearing (from meadow ruins reference)
  ctx.fillStyle = '#8F9689';
  drawRoundedRect(ctx, cx - 120, cy - 110, 240, 220, 12);
  ctx.fill();
  ctx.strokeStyle = '#576057';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Flagstone grid inside central clearing
  ctx.fillStyle = '#A6ADA0';
  for (let fx = -98; fx < 98; fx += 44) {
    for (let fy = -88; fy < 88; fy += 38) {
      ctx.fillRect(cx + fx, cy + fy, 36, 30);
    }
  }
  // Center stone pedestal / square hatch
  ctx.fillStyle = '#6C756A';
  ctx.fillRect(cx - 26, cy - 26, 52, 52);
  ctx.strokeStyle = '#3B423A';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 26, cy - 26, 52, 52);
  ctx.fillStyle = '#4B524A';
  ctx.fillRect(cx - 14, cy - 14, 28, 28);

  // Scenic survivor field tents near camps (purely decorative)
  const tentSprite = getPixelTentSprite();
  const campLocations = [
    [1510, 1110],
    [2095, 1105],
    [950, 1240],
    [2700, 740],
  ];
  for (const [tx, ty] of campLocations) {
    if (tx < camX - 140 || tx > camX + viewW + 140 || ty < camY - 140 || ty > camY + viewH + 140) continue;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 28, 38, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (tentSprite) {
      ctx.drawImage(tentSprite, Math.round(tx - 36), Math.round(ty - 24), 72, 52);
    }
    // Camp supply barrels beside tent
    ctx.fillStyle = '#7A4B2A';
    ctx.fillRect(tx + 38, ty + 6, 14, 18);
    ctx.strokeStyle = '#2B2219';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx + 38, ty + 6, 14, 18);
  }
}

function drawJungleDecorItem(ctx, dec, pulse, nowMs = 0) {
  const { x, y, scale: s, kind } = dec;
  if (kind === 'WATER_PUDDLE') {
    // Stone-rimmed pixel camp well / meadow spring with lily pad glint
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    drawCircle(ctx, x + 2, y + 4, 27 * s);
    ctx.fill();
    ctx.fillStyle = '#576057';
    drawCircle(ctx, x, y, 26 * s);
    ctx.fill();
    ctx.fillStyle = '#9AA198';
    drawCircle(ctx, x, y, 21 * s);
    ctx.fill();
    ctx.fillStyle = '#0288D1';
    drawCircle(ctx, x, y, 16 * s);
    ctx.fill();
    ctx.fillStyle = '#29B6F6';
    drawCircle(ctx, x - 2 * s, y - 2 * s, 12 * s);
    ctx.fill();
    ctx.fillStyle = '#4EB332';
    drawCircle(ctx, x + 6 * s, y + 4 * s, 4.5 * s);
    ctx.fill();
    ctx.fillStyle = `rgba(225, 245, 254, ${(0.45 + 0.25 * pulse).toFixed(2)})`;
    ctx.fillRect(x - 8 * s, y - 7 * s, 9 * s, 3.5 * s);
  } else if (kind === 'FERN_PATCH') {
    const bushSprite = getPixelBushSprite();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12 * s, 24 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (bushSprite) {
      const w = 52 * s;
      const h = 30 * s;
      ctx.drawImage(bushSprite, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
    }
  } else if (kind === 'FLOWER_BED') {
    ctx.fillStyle = '#3F8422';
    ctx.beginPath();
    ctx.ellipse(x, y + 2 * s, 22 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4EB332';
    ctx.beginPath();
    ctx.ellipse(x - 2 * s, y, 17 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const blooms = [
      [-10, -3, '#FFF176'],
      [-1, -6, '#FF80AB'],
      [9, -2, '#81D4FA'],
      [-5, 5, '#FFCC80'],
      [7, 5, '#FFF59D'],
    ];
    for (const [bx, by, col] of blooms) {
      ctx.fillStyle = col;
      drawCircle(ctx, x + bx * s, y + by * s, 3.3 * s);
      ctx.fill();
      ctx.fillStyle = '#FFB300';
      drawCircle(ctx, x + bx * s, y + by * s, 1.3 * s);
      ctx.fill();
    }
  } else if (kind === 'MOSS_ROCKS') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12 * s, 26 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#262D27';
    drawRoundedRect(ctx, x - 23 * s, y - 15 * s, 32 * s, 25 * s, 7);
    ctx.fill();
    ctx.fillStyle = '#798175';
    drawRoundedRect(ctx, x - 21 * s, y - 13 * s, 28 * s, 21 * s, 6);
    ctx.fill();
    ctx.fillStyle = '#A6ADA0';
    ctx.fillRect(x - 18 * s, y - 11 * s, 18 * s, 8 * s);
    ctx.fillStyle = '#4EB332';
    ctx.fillRect(x - 19 * s, y - 14 * s, 15 * s, 6 * s);
    ctx.fillStyle = '#262D27';
    drawRoundedRect(ctx, x + 5 * s, y - 5 * s, 18 * s, 16 * s, 5);
    ctx.fill();
    ctx.fillStyle = '#8C9487';
    drawRoundedRect(ctx, x + 7 * s, y - 3 * s, 14 * s, 12 * s, 4);
    ctx.fill();
  } else if (kind === 'RUIN_PILLAR') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18 * s, 22 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Base plinth
    ctx.fillStyle = '#576057';
    ctx.fillRect(x - 16 * s, y + 4 * s, 32 * s, 14 * s);
    ctx.strokeStyle = '#20261F';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x - 16 * s, y + 4 * s, 32 * s, 14 * s);
    // Fluted stone column
    ctx.fillStyle = '#8F9689';
    ctx.fillRect(x - 11 * s, y - 26 * s, 22 * s, 32 * s);
    ctx.strokeRect(x - 11 * s, y - 26 * s, 22 * s, 32 * s);
    ctx.fillStyle = '#ADB5A8';
    ctx.fillRect(x - 7 * s, y - 24 * s, 5 * s, 28 * s);
    // Cracked top capital + moss vine
    ctx.fillStyle = '#6C756A';
    ctx.fillRect(x - 14 * s, y - 32 * s, 28 * s, 8 * s);
    ctx.strokeRect(x - 14 * s, y - 32 * s, 28 * s, 8 * s);
    ctx.fillStyle = '#4EB332';
    ctx.fillRect(x - 10 * s, y - 31 * s, 14 * s, 6 * s);
    ctx.fillRect(x + 2 * s, y - 16 * s, 8 * s, 12 * s);
  } else if (kind === 'CAMP_TORCH') {
    const flicker = Math.sin(nowMs * 0.015 + x) * 0.5 + 0.5;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14 * s, 13 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Warm flickering ground light pool
    ctx.fillStyle = `rgba(255, 193, 7, ${(0.18 + 0.14 * flicker).toFixed(2)})`;
    drawCircle(ctx, x, y - 18 * s, (26 + 5 * flicker) * s);
    ctx.fill();
    // Timber post & crossarm
    ctx.fillStyle = '#5D4037';
    ctx.fillRect(x - 3 * s, y - 26 * s, 6 * s, 40 * s);
    ctx.strokeStyle = '#2B1D11';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3 * s, y - 26 * s, 6 * s, 40 * s);
    ctx.fillStyle = '#6D4C41';
    ctx.fillRect(x - 3 * s, y - 28 * s, 16 * s, 4 * s);
    // Hanging iron lantern
    ctx.fillStyle = '#263238';
    ctx.fillRect(x + 7 * s, y - 25 * s, 9 * s, 12 * s);
    ctx.fillStyle = flicker > 0.35 ? '#FFEA00' : '#FF9800';
    ctx.fillRect(x + 9 * s, y - 22 * s, 5 * s, 7 * s);
  } else if (kind === 'PINE_TREE') {
    const pineSprite = getPixelPineTreeSprite();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18 * s, 32 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (pineSprite) {
      const w = Math.round(86 * s);
      const h = Math.round(92 * s);
      ctx.drawImage(pineSprite, Math.round(x - w / 2), Math.round(y - h + 24 * s), w, h);
    }
  } else if (kind === 'PALM_TREE') {
    const treeSprite = getPixelTreeSprite();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.ellipse(x, y + 20 * s, 36 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (treeSprite) {
      const w = Math.round(92 * s);
      const h = Math.round(92 * s);
      ctx.drawImage(treeSprite, Math.round(x - w / 2), Math.round(y - h + 26 * s), w, h);
    }
  }
}

function drawLabUniqueApparatus(ctx, lab, left, top, w, h, cx, accent, pulse, nowMs) {
  const roofPeakY = top - 12;
  ctx.save();
  if (lab.type === 'PERIODIC_TABLE') {
    // Rotating dual atomic orbital rings above roof peak + glowing periodic plaque
    const rot = nowMs * 0.0022;
    ctx.save();
    ctx.translate(cx, roofPeakY - 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    for (const tilt of [0.55, -0.55]) {
      ctx.save();
      ctx.rotate(tilt + rot * 0.2);
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#E0F7FA';
    drawCircle(ctx, Math.cos(rot * 2) * 18, Math.sin(rot * 2) * 7, 3.2);
    ctx.fill();
    ctx.restore();
  } else if (lab.type === 'BALANCER') {
    // Tilting golden analytical balance beam above the roof
    const tilt = Math.sin(nowMs * 0.0028) * 0.16;
    ctx.save();
    ctx.translate(cx, roofPeakY - 4);
    ctx.strokeStyle = '#FFB300';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -4);
    ctx.stroke();
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(22, -4);
    ctx.stroke();
    for (const side of [-20, 20]) {
      ctx.strokeStyle = '#FFE082';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(side, -4);
      ctx.lineTo(side - 5, 7);
      ctx.moveTo(side, -4);
      ctx.lineTo(side + 5, 7);
      ctx.stroke();
      ctx.fillStyle = '#FFB300';
      ctx.fillRect(side - 7, 7, 14, 4);
    }
    ctx.restore();
  } else if (lab.type === 'REACTIONS_MOLAR') {
    // Twin bubbling emerald reaction flasks & copper condenser pipe on left wall
    const bub = (nowMs * 0.025) % 16;
    ctx.fillStyle = '#263238';
    drawRoundedRect(ctx, left + 10, top + 20, 20, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#00E676';
    drawCircle(ctx, left + 20, top + 38, 8);
    ctx.fill();
    ctx.fillStyle = '#B9F6CA';
    drawCircle(ctx, left + 19, top + 34 - bub * 0.6, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#90A4AE';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(left + 20, top + 20);
    ctx.lineTo(left + 20, top + 8);
    ctx.lineTo(left + 38, top + 8);
    ctx.stroke();
  } else if (lab.type === 'CHEM_CHALLENGE') {
    // Twin Tesla spark electrodes crackling across the roof
    for (const ex of [cx - 26, cx + 26]) {
      ctx.fillStyle = '#455A64';
      ctx.fillRect(ex - 4, top + 2, 8, 16);
      ctx.fillStyle = '#FF7043';
      drawCircle(ctx, ex, top, 5.5);
      ctx.fill();
    }
    ctx.strokeStyle = pulse > 0.4 ? '#FFEA00' : '#FF5722';
    ctx.lineWidth = 2.4;
    const j = Math.sin(nowMs * 0.03) * 5;
    ctx.beginPath();
    ctx.moveTo(cx - 22, top);
    ctx.lineTo(cx - 8, top - 6 + j);
    ctx.lineTo(cx + 8, top + 4 - j);
    ctx.lineTo(cx + 22, top);
    ctx.stroke();
  } else if (lab.type === 'ELEMENT_VAULT') {
    // Faceted violet crystal spire above roof crest
    ctx.save();
    ctx.translate(cx, roofPeakY - 2);
    ctx.fillStyle = `rgba(213, 128, 255, ${(0.28 + 0.25 * pulse).toFixed(2)})`;
    drawCircle(ctx, 0, 0, 16);
    ctx.fill();
    ctx.fillStyle = '#D580FF';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F3E5F5';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  } else if (lab.type === 'NOMENCLATURE') {
    // Glowing molecular triad bond crest above roof peak
    const bob = Math.sin(nowMs * 0.004) * 2.5;
    ctx.save();
    ctx.translate(cx, roofPeakY - 3 + bob);
    ctx.strokeStyle = '#FCE4EC';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(0, -6);
    ctx.lineTo(12, 5);
    ctx.stroke();
    ctx.fillStyle = '#FF4F9A';
    drawCircle(ctx, 0, -6, 6);
    ctx.fill();
    ctx.fillStyle = '#00E5FF';
    drawCircle(ctx, -12, 5, 4.5);
    ctx.fill();
    drawCircle(ctx, 12, 5, 4.5);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawLaboratoryBuilding(ctx, lab, isNear, pulse, nowMs, disabledInCoop = false) {
  const accent = disabledInCoop ? '#72897B' : lab.accentColor;
  const w = lab.width;
  const h = lab.height;
  const left = Math.round(lab.x - w / 2);
  const top = Math.round(lab.y - h / 2);
  const cx = Math.round(lab.x);
  const cy = Math.round(lab.y);

  // 1. Blended sandy dirt, cobble border & moss courtyard pad
  ctx.save();
  ctx.fillStyle = '#9D8E55';
  drawRoundedRect(ctx, left - 28, top - 16, w + 56, h + 44, 14);
  ctx.fill();
  ctx.fillStyle = '#C9BC7C';
  drawRoundedRect(ctx, left - 21, top - 10, w + 42, h + 32, 10);
  ctx.fill();

  // Meadow moss & wild grass tufts overlapping the pad edges
  const mossOffsets = [
    [-26, -16], [w + 10, -16], [-26, h + 10], [w + 12, h + 10],
    [w * 0.22, -16], [w * 0.72, h + 16], [-24, h * 0.45], [w + 14, h * 0.52],
  ];
  for (const [mx, my] of mossOffsets) {
    ctx.fillStyle = '#4EB332';
    ctx.fillRect(left + mx, top + my, 14, 10);
    ctx.fillStyle = '#73CC49';
    ctx.fillRect(left + mx + 2, top + my + 2, 8, 5);
  }

  // Flagstone path stepping up to the outpost entrance
  for (let i = 0; i < 3; i++) {
    const sy = top + h + 4 + i * 10;
    ctx.fillStyle = '#798174';
    ctx.fillRect(cx - 19 + (i % 2) * 2, sy, 38, 7);
    ctx.fillStyle = '#9EA79A';
    ctx.fillRect(cx - 17 + (i % 2) * 2, sy + 1, 34, 4);
  }

  // Subtle dashed interaction ring (disabled in Co-op, brightens when player approaches in Solo)
  if (!disabledInCoop) {
    ctx.globalAlpha = isNear ? 0.22 + 0.16 * pulse : 0.06;
    ctx.fillStyle = accent;
    drawCircle(ctx, cx, cy, 148);
    ctx.fill();
    ctx.setLineDash([8, 8]);
    ctx.globalAlpha = isNear ? 0.92 : 0.26;
    ctx.strokeStyle = accent;
    ctx.lineWidth = isNear ? 3.5 : 1.8;
    drawCircle(ctx, cx, cy, 148);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 2. Ground drop shadow under building
  ctx.fillStyle = 'rgba(18, 28, 16, 0.42)';
  ctx.fillRect(left + 4, top + 10, w, h);

  // 3. Stone-brick & timber walls (lower half of outpost)
  const wallTop = top + Math.round(h * 0.44);
  const wallH = Math.round(h * 0.56);
  ctx.fillStyle = '#6E7668';
  ctx.fillRect(left, wallTop, w, wallH);
  ctx.fillStyle = '#899284';
  for (let row = 0; row < 3; row++) {
    const ry = wallTop + 4 + row * 18;
    const shift = (row % 2) * 14;
    for (let bx = left + 8 + shift; bx < left + w - 22; bx += 28) {
      ctx.fillRect(bx, ry, 20, 12);
    }
  }
  ctx.fillStyle = '#7A4B2A';
  ctx.fillRect(left, wallTop, 9, wallH);
  ctx.fillRect(left + w - 9, wallTop, 9, wallH);
  ctx.fillRect(left + 6, wallTop, w - 12, 6);
  ctx.strokeStyle = '#20261F';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, wallTop, w, wallH);

  // Side steel/brass lab storage cylinder & pipe on left exterior
  ctx.fillStyle = '#37474F';
  drawRoundedRect(ctx, left - 18, wallTop + 10, 14, 34, 5);
  ctx.fill();
  ctx.strokeStyle = '#1B2226';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(left - 15, wallTop + 18, 8, 16);

  // 4. Timber porch & warm doorway + illuminated windows
  ctx.fillStyle = '#261911';
  ctx.fillRect(cx - 17, top + h - 34, 34, 34);
  ctx.strokeStyle = '#8C5B38';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 17, top + h - 34, 34, 34);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.35 + 0.25 * pulse;
  ctx.fillRect(cx - 12, top + h - 29, 24, 28);
  for (const wx of [left + 20, left + w - 40]) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#241B14';
    ctx.fillRect(wx - 2, wallTop + 14, 24, 20);
    ctx.fillStyle = '#FFE082';
    ctx.globalAlpha = 0.72 + 0.2 * pulse;
    ctx.fillRect(wx + 1, wallTop + 17, 18, 14);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#7A4B2A';
    ctx.fillRect(wx + 9, wallTop + 17, 2, 14);
  }
  ctx.restore();

  // Twin porch flower planters & lanterns flanking entrance
  for (const side of [-1, 1]) {
    const px = cx + side * 26;
    ctx.fillStyle = '#7A4B2A';
    ctx.fillRect(px - 6, top + h - 6, 12, 9);
    ctx.fillStyle = '#4EB332';
    drawCircle(ctx, px, top + h - 8, 6);
    ctx.fill();
    ctx.fillStyle = accent;
    drawCircle(ctx, px, top + h - 10, 2.5);
    ctx.fill();
  }

  const lanternX = cx - 28;
  const lanternY = top + h - 24;
  ctx.fillStyle = 'rgba(255, 193, 7, 0.28)';
  drawCircle(ctx, lanternX, lanternY, 13 + pulse * 3);
  ctx.fill();
  ctx.fillStyle = '#FFB300';
  ctx.fillRect(lanternX - 3, lanternY - 4, 6, 7);

  // 5. Pitched field-shingle gable roof
  const roofH = Math.round(h * 0.56);
  ctx.fillStyle = '#4B5B4A';
  ctx.beginPath();
  ctx.moveTo(left - 10, wallTop + 6);
  ctx.lineTo(cx, top - 12);
  ctx.lineTo(left + w + 10, wallTop + 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#5F715D';
  ctx.beginPath();
  ctx.moveTo(left - 8, wallTop + 5);
  ctx.lineTo(cx, top - 10);
  ctx.lineTo(cx, wallTop + 5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#2B352A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(left - 10, wallTop + 6);
  ctx.lineTo(cx, top - 12);
  ctx.lineTo(left + w + 10, wallTop + 6);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillRect(left - 4, wallTop - 2, w + 8, 6);
  ctx.fillStyle = '#7A4B2A';
  ctx.fillRect(left - 6, wallTop + 4, w + 12, 4);

  // 6. Alchemical Skylight Dome & Lab Emblem + Unique Exterior Apparatus
  const domeY = top + Math.round(roofH * 0.44);
  ctx.save();
  ctx.globalAlpha = 0.28 + 0.34 * pulse;
  ctx.fillStyle = accent;
  drawCircle(ctx, cx, domeY, 24);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#1E2A22';
  drawCircle(ctx, cx, domeY, 18);
  ctx.fill();
  ctx.strokeStyle = '#9C6D3E';
  ctx.lineWidth = 3;
  drawCircle(ctx, cx, domeY, 18);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  drawCircle(ctx, cx, domeY, 15);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lab.icon || '⚗', cx, domeY + 1);

  if (!disabledInCoop) {
    drawLabUniqueApparatus(ctx, lab, left, top, w, h, cx, accent, pulse, nowMs);
  }

  // 7. Side camp crates & barrels
  ctx.fillStyle = '#9C6D3E';
  ctx.fillRect(left + w + 5, top + h - 22, 16, 16);
  ctx.strokeStyle = '#2B1D11';
  ctx.lineWidth = 2;
  ctx.strokeRect(left + w + 5, top + h - 22, 16, 16);
  ctx.beginPath();
  ctx.moveTo(left + w + 5, top + h - 22);
  ctx.lineTo(left + w + 21, top + h - 6);
  ctx.stroke();
  ctx.fillStyle = '#8B5A2B';
  drawCircle(ctx, left - 11, top + h - 14, 7);
  ctx.fill();
  ctx.strokeStyle = '#2B1D11';
  ctx.stroke();
  drawCircle(ctx, left - 11, top + h - 30, 6.5);
  ctx.fill();
  ctx.stroke();

  // 8. Fluttering Field Flag on roof side
  const wave = Math.sin(nowMs * 0.008) * 3;
  const poleX = left + w - 18;
  const poleY = top + 10;
  ctx.strokeStyle = '#5D4037';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(poleX, poleY + 14);
  ctx.lineTo(poleX, poleY - 18);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(poleX, poleY - 17);
  ctx.lineTo(poleX + 18, poleY - 12 + wave);
  ctx.lineTo(poleX, poleY - 6);
  ctx.closePath();
  ctx.fill();

  // 9. Wooden hanging signboard above peak
  ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  const metrics = ctx.measureText(lab.code);
  const tagW = metrics.width + 22;
  const tagH = 24;
  const tagLeft = cx - tagW / 2;
  const tagTop = top - tagH - 22;

  ctx.fillStyle = '#4A311E';
  drawRoundedRect(ctx, tagLeft, tagTop, tagW, tagH, 6);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.2;
  drawRoundedRect(ctx, tagLeft, tagTop, tagW, tagH, 6);
  ctx.stroke();

  ctx.fillStyle = disabledInCoop ? '#90A4AE' : '#FFF8E1';
  ctx.fillText(disabledInCoop ? `${lab.code} (SOLO)` : lab.code, cx, tagTop + tagH / 2 + 1);

  if (isNear && !disabledInCoop) {
    const pText = '[E] ENTRAR';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    const pm = ctx.measureText(pText);
    const pw = pm.width + 20;
    const ph = 24;
    const pt = top + h + 16;
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, cx - pw / 2, pt, pw, ph, 8);
    ctx.fill();
    ctx.fillStyle = '#0E1310';
    ctx.fillText(pText, cx, pt + ph / 2 + 1);
  }
}

function drawObstacle(ctx, obs, pulse) {
  const left = obs.x - obs.width / 2;
  const top = obs.y - obs.height / 2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  if (obs.kind === 'ACID_VAT') {
    drawCircle(ctx, obs.x, obs.y + 6, obs.width / 2);
    ctx.fill();
  } else {
    ctx.fillRect(left + 3, top + 6, obs.width, obs.height);
  }

  if (obs.kind === 'SANDBAG') {
    // Pixel wooden camp palisade & barricade
    ctx.fillStyle = '#9C6D3E';
    ctx.fillRect(left, top, obs.width, obs.height);
    ctx.strokeStyle = '#2B1D11';
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, obs.width, obs.height);
    ctx.fillStyle = '#C6955A';
    for (let sx = left + 4; sx < left + obs.width - 12; sx += 18) {
      ctx.fillRect(sx, top + 4, 14, obs.height - 8);
      ctx.strokeRect(sx, top + 4, 14, obs.height - 8);
    }
  } else if (obs.kind === 'JUNGLE_LOG') {
    ctx.fillStyle = '#7A4B2A';
    ctx.fillRect(left, top, obs.width, obs.height);
    ctx.strokeStyle = '#2B1D11';
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, obs.width, obs.height);
    ctx.fillStyle = '#4EB332';
    ctx.fillRect(left + 16, top + 4, 34, 11);
    ctx.fillStyle = '#D7B377';
    ctx.fillRect(left + obs.width - 18, top + 8, 12, obs.height - 16);
  } else if (obs.kind === 'ACID_VAT') {
    ctx.fillStyle = '#37474F';
    drawCircle(ctx, obs.x, obs.y, obs.width / 2);
    ctx.fill();
    ctx.fillStyle = `rgba(118, 255, 3, ${(0.72 + 0.25 * pulse).toFixed(2)})`;
    drawCircle(ctx, obs.x, obs.y, obs.width * 0.34);
    ctx.fill();
    ctx.strokeStyle = '#141B1E';
    ctx.lineWidth = 4;
    drawCircle(ctx, obs.x, obs.y, obs.width / 2);
    ctx.stroke();
  } else {
    // Mossy stone ruin blocks matching reference world walls
    ctx.fillStyle = '#8C9487';
    ctx.fillRect(left, top, obs.width, obs.height);
    ctx.strokeStyle = '#262D27';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(left, top, obs.width, obs.height);
    // Stone brick joints
    ctx.fillStyle = '#A6ADA0';
    ctx.fillRect(left + 6, top + 6, obs.width * 0.42, obs.height * 0.4);
    ctx.fillRect(left + obs.width * 0.52, top + obs.height * 0.48, obs.width * 0.4, obs.height * 0.42);
    ctx.strokeStyle = '#4F574E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left + 4, obs.y);
    ctx.lineTo(left + obs.width - 4, obs.y);
    ctx.moveTo(obs.x, top + 4);
    ctx.lineTo(obs.x, obs.y);
    ctx.stroke();
    // Green pixel moss trim
    ctx.fillStyle = '#4EB332';
    ctx.fillRect(left + 8, top + 2, 26, 9);
    ctx.fillRect(left + obs.width - 28, top + obs.height - 11, 20, 8);
  }
}

function drawPickup(ctx, pickup, pulse) {
  const bob = Math.sin(pickup.ageMs * 0.006) * 4;
  const cx = pickup.x;
  const cy = pickup.y + bob;
  const spin = pickup.ageMs * 0.004;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp ground shadow beneath floating pickup
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, pickup.y + 16, 14 - bob * 0.4, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pickup.kind === 'MEDKIT') {
    ctx.fillStyle = `rgba(255, 61, 87, ${(0.22 + 0.16 * pulse).toFixed(2)})`;
    drawCircle(ctx, cx, cy, 22);
    ctx.fill();

    // Carrying handle on top of medical case
    ctx.strokeStyle = '#37474F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 12);
    ctx.lineTo(cx - 5, cy - 16);
    ctx.lineTo(cx + 5, cy - 16);
    ctx.lineTo(cx + 5, cy - 12);
    ctx.stroke();

    // White tactical enamel case + metallic latches
    ctx.fillStyle = '#F5F7FA';
    drawRoundedRect(ctx, cx - 15, cy - 12, 30, 23, 6);
    ctx.fill();
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#78909C';
    ctx.fillRect(cx - 15, cy - 7, 3, 6);
    ctx.fillRect(cx + 12, cy - 7, 3, 6);

    // Bold crimson cross
    ctx.fillStyle = '#E53935';
    ctx.fillRect(cx - 3, cy - 8, 6, 15);
    ctx.fillRect(cx - 7.5, cy - 3.5, 15, 6);
    ctx.fillStyle = '#FF8A80';
    ctx.fillRect(cx - 1.5, cy - 6.5, 2, 4);
  } else if (pickup.kind === 'ELEMENT_CAPSULE') {
    // Glowing atomic containment pod + orbiting electron spark
    ctx.fillStyle = `rgba(0, 229, 255, ${(0.26 + 0.22 * pulse).toFixed(2)})`;
    drawCircle(ctx, cx, cy, 25);
    ctx.fill();

    // Rotating dashed orbital containment ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin * 0.65);
    ctx.strokeStyle = 'rgba(0, 230, 118, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    drawCircle(ctx, 0, 0, 21);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Titanium end-caps (top & bottom of containment capsule)
    ctx.fillStyle = '#37474F';
    drawRoundedRect(ctx, cx - 11, cy - 19, 22, 7, 3);
    ctx.fill();
    drawRoundedRect(ctx, cx - 11, cy + 12, 22, 7, 3);
    ctx.fill();
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(cx - 11, cy - 19, 22, 6);
    ctx.strokeRect(cx - 11, cy + 13, 22, 6);

    // Glowing glass isotope cylinder
    ctx.fillStyle = '#082530';
    drawRoundedRect(ctx, cx - 15, cy - 14, 30, 28, 9);
    ctx.fill();
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner glass specular glare
    ctx.fillStyle = 'rgba(178, 255, 255, 0.35)';
    drawRoundedRect(ctx, cx - 11, cy - 11, 5, 14, 2);
    ctx.fill();

    // Element chemical symbol
    ctx.fillStyle = '#E0FFFF';
    ctx.font = '900 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(pickup.elementSymbol || 'Fe', cx, cy + 1);

    // Orbiting electron spark
    const ex = cx + Math.cos(spin * 1.9) * 21;
    const ey = cy + Math.sin(spin * 1.9) * 21;
    ctx.fillStyle = '#00E676';
    drawCircle(ctx, ex, ey, 3.8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawCircle(ctx, ex, ey, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

function getHeroArmAndWeaponStyle(heroId, styleTheme) {
  switch (heroId) {
    case 'DALTON':
      return { sleeve: '#E5EBF0', cuff: '#00ACC1', hand: '#D89A6C', accent: '#00E5FF', muzzleDist: 36 };
    case 'SCHRODINGER':
      return { sleeve: '#E5EBF0', cuff: '#AB47BC', hand: '#D89A6C', accent: '#FF78C4', muzzleDist: 35 };
    case 'BOHR':
      return { sleeve: '#E5EBF0', cuff: '#FFB300', hand: '#D89A6C', accent: '#FFB300', muzzleDist: 37 };
    case 'ALFRED_NOBEL':
      return { sleeve: '#E5EBF0', cuff: '#D32F2F', hand: '#D89A6C', accent: '#FF7043', muzzleDist: 36 };
    case 'PROFE_FER':
      return { sleeve: '#D6E1EC', cuff: '#2A898C', hand: '#E6B79D', accent: '#FF4F9A', muzzleDist: 37 };
    case 'COMMANDO':
    default:
      return {
        sleeve: '#6E754E',
        cuff: '#4B3629',
        hand: '#E8B088',
        accent: styleTheme?.trim || '#00E676',
        muzzleDist: 36,
      };
  }
}

function drawArticulatedWeaponAndArms(ctx, px, py, player, heroAccent, styleTheme, pulse) {
  const heroId = player.hero || 'COMMANDO';
  const dir = player.facingRight ? 1 : -1;
  const aim = player.aimAngleRad || 0;
  const flipY = Math.cos(aim) < 0 ? -1 : 1;
  const gear = getHeroArmAndWeaponStyle(heroId, styleTheme);
  const recoil = player.muzzleFlashMs > 0 ? -2.8 : 0;

  // Anchor shoulder right on the hero's upper torso side
  const shoulderX = px + dir * 2;
  const shoulderY = py - 2;

  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(aim);
  ctx.scale(1, flipY);
  ctx.translate(recoil, 0);

  // 1. REAR SUPPORT ARM (reaches forward from chest/back shoulder to support handguard)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#171922';
  ctx.lineWidth = 7.2;
  ctx.beginPath();
  ctx.moveTo(3, -3);
  ctx.lineTo(12, 5);
  ctx.lineTo(20, 2);
  ctx.stroke();

  ctx.strokeStyle = gear.sleeve;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(3, -3);
  ctx.lineTo(12, 5);
  ctx.lineTo(18, 2.5);
  ctx.stroke();

  // Support hand gripping under the weapon barrel/foregrip
  ctx.fillStyle = gear.hand;
  drawCircle(ctx, 20.5, 2, 3.6);
  ctx.fill();
  ctx.strokeStyle = '#171922';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 2. DISTINCT UNIQUE WEAPON PER HERO
  if (heroId === 'DALTON') {
    // Atomic Accelerator Rifle: glowing cyan reactor core + twin copper/cyan accelerator coils
    ctx.fillStyle = '#263238';
    drawRoundedRect(ctx, 2, -4.5, 18, 9, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Angled grip
    ctx.fillStyle = '#37474F';
    ctx.fillRect(7, 4, 5, 8);
    // Barrel & magnetic containment coils
    ctx.fillStyle = '#B0BEC5';
    ctx.fillRect(18, -2.8, 17, 5.6);
    ctx.strokeRect(18, -2.8, 17, 5.6);
    // Glowing atomic plasma bulb
    ctx.fillStyle = '#00E5FF';
    drawCircle(ctx, 13, -3.5, 4.4);
    ctx.fill();
    ctx.fillStyle = '#E0FFFF';
    drawCircle(ctx, 13, -4, 1.8);
    ctx.fill();
    // Twin cyan coil rings around barrel
    ctx.fillStyle = '#00ACC1';
    ctx.fillRect(22, -4.8, 3, 9.6);
    ctx.fillRect(28, -4.8, 3, 9.6);
    ctx.fillStyle = '#00E5FF';
    ctx.fillRect(34, -3.5, 3, 7);
  } else if (heroId === 'SCHRODINGER') {
    // Quantum Feline Emitter: plum/violet frame + glowing pink quantum orb + cat-ear sights
    ctx.fillStyle = '#2A1638';
    drawRoundedRect(ctx, 2, -5, 19, 9.5, 3);
    ctx.fill();
    ctx.strokeStyle = '#14091D';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#4A235A';
    ctx.fillRect(7, 4, 5, 8);
    // Cat-ear holographic sight fins
    ctx.fillStyle = '#FF78C4';
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.lineTo(10, -10.5);
    ctx.lineTo(12.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -5);
    ctx.lineTo(15.5, -10.5);
    ctx.lineTo(17.5, -5);
    ctx.closePath();
    ctx.fill();
    // Open quantum orb chamber & flared resonance barrel
    ctx.fillStyle = '#7E57C2';
    ctx.fillRect(21, -2.8, 13, 5.6);
    ctx.fillStyle = '#FF78C4';
    drawCircle(ctx, 21, 0, 4.8);
    ctx.fill();
    ctx.fillStyle = '#FCE4EC';
    drawCircle(ctx, 21, -1, 2);
    ctx.fill();
    ctx.fillStyle = '#FF78C4';
    ctx.fillRect(33, -4.2, 3.5, 8.4);
  } else if (heroId === 'BOHR') {
    // Planetary Solar Staff-Rifle: walnut stock, brass receiver, twin golden orbital gyro rings
    ctx.fillStyle = '#5D4037';
    drawRoundedRect(ctx, -2, -2.5, 15, 6.5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#4E342E';
    ctx.fillRect(7, 3.5, 5, 8);
    ctx.fillStyle = '#D4A017';
    drawRoundedRect(ctx, 11, -4, 15, 7.5, 2);
    ctx.fill();
    ctx.strokeStyle = '#261808';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Long brass emitter shaft
    ctx.fillStyle = '#FFE082';
    ctx.fillRect(25, -2, 12, 4);
    // Concentric golden planetary gyro ring at tip
    ctx.strokeStyle = '#FFB300';
    ctx.lineWidth = 2.2;
    drawCircle(ctx, 31, 0, 6.8);
    ctx.stroke();
    ctx.fillStyle = '#FFEA00';
    drawCircle(ctx, 31, 0, 3);
    ctx.fill();
  } else if (heroId === 'ALFRED_NOBEL') {
    // Heavy Dynamite Drum Launcher: dark iron frame, revolving red dynamite drum, flared brass muzzle
    ctx.fillStyle = '#37474F';
    drawRoundedRect(ctx, 0, -4, 16, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#5D4037';
    ctx.fillRect(6, 4, 5.5, 8.5);
    // Oversized revolving drum loaded with red dynamite stick
    ctx.fillStyle = '#263238';
    drawCircle(ctx, 17, -1, 7.5);
    ctx.fill();
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#D32F2F';
    ctx.fillRect(13, -4.5, 9, 3.5);
    ctx.fillRect(13, 0.5, 9, 3.5);
    // Wide flared mortar barrel + brass band
    ctx.fillStyle = '#546E7A';
    ctx.fillRect(23, -4, 12, 8);
    ctx.strokeRect(23, -4, 12, 8);
    ctx.fillStyle = '#FFB300';
    ctx.fillRect(32, -5.2, 4, 10.4);
  } else if (heroId === 'PROFE_FER') {
    // Bio-Heart Starlight Carbine: pearl-white & teal clinical railgun + glowing pink heart crystal core
    ctx.fillStyle = '#DCE5EE';
    drawRoundedRect(ctx, 1, -4.5, 22, 8.5, 3);
    ctx.fill();
    ctx.strokeStyle = '#171922';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = '#2A898C';
    ctx.fillRect(7, 4, 5, 8);
    ctx.fillRect(11, -4.5, 11, 3);
    // Heart crystal energy core
    ctx.fillStyle = '#FF4F9A';
    drawHeartShape(ctx, 16, -0.5, 4.2);
    ctx.fill();
    // Precision split rail barrel
    ctx.fillStyle = '#2A898C';
    ctx.fillRect(23, -3.5, 13, 2.5);
    ctx.fillRect(23, 1, 13, 2.5);
    ctx.fillStyle = '#FF80AB';
    ctx.fillRect(24, -1, 11, 2);
  } else {
    // COMMANDO: Tactical Chemical Carbine (scales thicker with heavy caliber / multi-barrel)
    const heavy = (player.bulletSizeMultiplier || 1) > 1.05;
    const barrelH = heavy ? 6.5 : 5;
    // Buttstock & grip & curved ammo mag
    ctx.fillStyle = '#2D3D52';
    drawRoundedRect(ctx, -3, -3, 10, 7.5, 2);
    ctx.fill();
    ctx.fillStyle = '#3E2723';
    ctx.fillRect(7, 3.5, 5, 8.5);
    ctx.fillStyle = '#37474F';
    ctx.fillRect(15, 4, 4.5, 9);
    // Olive-gunmetal upper receiver
    ctx.fillStyle = '#455A64';
    drawRoundedRect(ctx, 5, -5, 18, 9, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#11161C';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Glowing chemical reagent tube mounted on top rail
    ctx.fillStyle = gear.accent;
    drawRoundedRect(ctx, 10, -7.2, 11, 3.2, 1.5);
    ctx.fill();
    // Ventilated barrel & muzzle brake
    ctx.fillStyle = '#90A4AE';
    ctx.fillRect(23, -barrelH / 2, 12, barrelH);
    ctx.strokeRect(23, -barrelH / 2, 12, barrelH);
    ctx.fillStyle = '#263238';
    ctx.fillRect(32, -barrelH / 2 - 1, 4.5, barrelH + 2);
  }

  // 3. FRONT TRIGGER ARM & HAND (overlaps receiver rear cleanly onto the pistol grip)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#171922';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(-2, 2);
  ctx.lineTo(3.5, 7);
  ctx.lineTo(9, 4.5);
  ctx.stroke();

  ctx.strokeStyle = gear.sleeve;
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(-2, 2);
  ctx.lineTo(3.5, 7);
  ctx.lineTo(8, 5);
  ctx.stroke();

  // Cuff accent
  ctx.fillStyle = gear.cuff;
  drawCircle(ctx, 7.5, 5.2, 2.6);
  ctx.fill();

  // Trigger hand gripping handle
  ctx.fillStyle = gear.hand;
  drawCircle(ctx, 9.5, 4.5, 3.8);
  ctx.fill();
  ctx.strokeStyle = '#171922';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 4. MUZZLE FLASH aligned right at the barrel tip
  if (player.muzzleFlashMs > 0) {
    const mx = gear.muzzleDist + 4;
    ctx.fillStyle = heroId === 'COMMANDO' ? '#FFF59D' : heroAccent;
    ctx.globalAlpha = 0.85;
    drawCircle(ctx, mx, 0, 9.5);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawCircle(ctx, mx - 2, 0, 4.5);
    ctx.fill();
  }

  ctx.restore();
}

function drawPlayerHero(ctx, player, pulse, styleTheme, isDowned = false) {
  if (player.invulnMs > 0 && Math.floor(player.invulnMs / 70) % 2 === 0) return;

  ctx.save();
  if (isDowned) ctx.globalAlpha = 0.45;

  const px = player.x;
  const py = player.y;
  const dir = player.facingRight ? 1 : -1;
  const heroDef = PLAYABLE_HEROES[player.hero] || PLAYABLE_HEROES.COMMANDO;
  const heroAccent = player.hero === 'COMMANDO' ? styleTheme.trim : heroDef.accentColor;

  ctx.save();
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = heroAccent;
  drawCircle(ctx, px, py, 32);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(px, py + 21, 19, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.shield > 0) {
    ctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
    drawCircle(ctx, px, py, 34);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.8)';
    ctx.lineWidth = 2.2;
    drawCircle(ctx, px, py, 34);
    ctx.stroke();
  }

  // Hero-specific passive visual auras behind/around body
  if (player.hero === 'DALTON') {
    if (player.heroShieldActive && player.heroShieldHp > 0) {
      const sRatio = clamp(player.heroShieldHp / Math.max(1, player.heroShieldMaxHp), 0.2, 1);
      ctx.fillStyle = `rgba(0, 229, 255, ${(0.18 + 0.14 * pulse) * sRatio})`;
      drawCircle(ctx, px, py, 46);
      ctx.fill();
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 3.2;
      drawCircle(ctx, px, py, 46);
      ctx.stroke();
    } else if (player.heroShieldRechargeMs > 0) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255, 179, 0, 0.5)';
      ctx.lineWidth = 2;
      drawCircle(ctx, px, py, 44);
      ctx.stroke();
      ctx.restore();
    }
  } else if (player.hero === 'SCHRODINGER') {
    ctx.strokeStyle = `rgba(255, 120, 196, ${(0.28 + 0.16 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    drawCircle(ctx, px, py, 36);
    ctx.stroke();
  } else if (player.hero === 'BOHR') {
    ctx.strokeStyle = 'rgba(255, 179, 0, 0.35)';
    ctx.lineWidth = 1.8;
    drawCircle(ctx, px, py, 74);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 112, 67, 0.35)';
    drawCircle(ctx, px, py, 108);
    ctx.stroke();

    const eCount = clamp(player.bohrElectronCount || 4, 4, 7);
    const o = player.heroOrbitAngle;
    for (let i = 0; i < eCount; i++) {
      const inner = i < 3;
      const orbitR = inner ? 74 : 108;
      const phase = inner
        ? o + (i * Math.PI * 2) / Math.min(3, eCount)
        : o * 1.4 + ((i - 3) * Math.PI * 2) / Math.max(1, eCount - 3);
      const ex = px + Math.cos(phase) * orbitR;
      const ey = py + Math.sin(phase) * orbitR;
      ctx.fillStyle = 'rgba(255, 179, 0, 0.42)';
      drawCircle(ctx, ex, ey, 13);
      ctx.fill();
      ctx.fillStyle = '#FFEA00';
      drawCircle(ctx, ex, ey, 7.5);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      drawCircle(ctx, ex, ey, 3.2);
      ctx.fill();
    }
  } else if (player.hero === 'PROFE_FER') {
    ctx.strokeStyle = `rgba(255, 79, 154, ${(0.3 + 0.18 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    drawCircle(ctx, px, py, 36);
    ctx.stroke();
    ctx.fillStyle = '#FF4F9A';
    drawHeartShape(ctx, px, py - 35, 5.2);
    ctx.fill();
  } else if (player.hero === 'ALFRED_NOBEL') {
    ctx.strokeStyle = `rgba(255, 112, 67, ${(0.28 + 0.16 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    drawCircle(ctx, px, py, 36);
    ctx.stroke();
  }

  const isMoving = Math.hypot(player.vx, player.vy) > 10;
  const frameIdx = isMoving ? Math.floor(player.walkAnimPhase * 0.55) % 2 : 0;

  if (player.hero === 'COMMANDO') {
    // Iconic red fire-axe holstered at his back hip
    ctx.save();
    ctx.translate(px - dir * 13, py + 4);
    ctx.rotate(dir * -0.55);
    ctx.fillStyle = '#5D4037';
    ctx.fillRect(-2, -12, 4, 22);
    ctx.fillStyle = '#D32F2F';
    ctx.fillRect(-7, 4, 11, 8);
    ctx.fillStyle = '#ECEFF1';
    ctx.fillRect(-9, 5, 3, 7);
    ctx.restore();
  }

  const bodySprite = getHeroBodyPixelSprite(player.hero || 'COMMANDO', frameIdx, styleTheme);
  if (bodySprite) {
    const spriteW = player.hero === 'PROFE_FER' ? 52 : 54;
    const spriteH = player.hero === 'PROFE_FER' ? 60 : player.hero === 'COMMANDO' ? 54 : 56;
    ctx.save();
    ctx.translate(px, py - 3);
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bodySprite, -spriteW / 2, -spriteH / 2, spriteW, spriteH);
    ctx.restore();
  } else {
    ctx.fillStyle = heroAccent;
    drawRoundedRect(ctx, px - 14, py - 9, 28, 22, 6);
    ctx.fill();
  }

  // Articulated arms physically gripping the hero's unique weapon along aimAngleRad
  drawArticulatedWeaponAndArms(ctx, px, py, player, heroAccent, styleTheme, pulse);

  ctx.restore();

  if (isDowned) {
    ctx.save();
    ctx.font = '800 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#FF5252';
    ctx.fillText('💀 CAÍDO', px, py - 42);
    ctx.restore();
  }
}

function drawRemotePlayer(ctx, rp, pulse, nowMs) {
  const px = rp.displayX ?? rp.x ?? 0;
  const py = rp.displayY ?? rp.y ?? 0;
  const styleTheme = HERO_STYLE_THEMES[rp.heroStyle] || HERO_STYLE_THEMES.CLASSIC;
  const isDowned = !rp.alive || (rp.hp || 0) <= 0;

  const synthetic = {
    x: px,
    y: py,
    vx: rp.vx || 0,
    vy: rp.vy || 0,
    aimAngleRad: rp.aimAngleRad || 0,
    facingRight: rp.facingRight !== false,
    invulnMs: 0,
    muzzleFlashMs: rp.muzzleFlashMs || 0,
    walkAnimPhase: rp.walkAnimPhase || 0,
    shield: rp.shield || 0,
    hero: PLAYABLE_HEROES[rp.hero] ? rp.hero : 'COMMANDO',
    heroShieldActive: Boolean(rp.heroShieldActive),
    heroShieldHp: rp.heroShieldHp || 0,
    heroShieldMaxHp: Math.max(1, rp.heroShieldMaxHp || 120),
    heroShieldRechargeMs: 0,
    bohrElectronCount: 4,
    heroOrbitAngle: nowMs * 0.0046,
  };

  drawPlayerHero(ctx, synthetic, pulse, styleTheme, false);

  ctx.save();
  if (isDowned) ctx.globalAlpha = 0.7;
  const hpMax = Math.max(1, rp.maxHp || 100);
  const ratio = clamp((rp.hp || 0) / hpMax, 0, 1);
  const barW = 44;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(px - barW / 2, py - 41, barW, 5);
  ctx.fillStyle = isDowned ? '#FF5252' : '#00E5FF';
  ctx.fillRect(px - barW / 2, py - 41, barW * ratio, 5);

  const label = isDowned
    ? `💀 ${String(rp.playerName || 'Aliado').slice(0, 16)}`
    : String(rp.playerName || 'Aliado').slice(0, 16);
  ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(14, 19, 16, 0.78)';
  const tw = ctx.measureText(label).width + 10;
  drawRoundedRect(ctx, px - tw / 2, py - 60, tw, 16, 5);
  ctx.fill();
  ctx.fillStyle = isDowned ? '#FF8A80' : '#00E5FF';
  ctx.fillText(label, px, py - 46);
  ctx.restore();
}

function drawProjectile(ctx, proj, pulse) {
  if (proj.kind === 'LETHAL_HEART' || proj.kind === 'HERO_HEART') {
    const isLethal = proj.kind === 'LETHAL_HEART';
    ctx.save();
    ctx.fillStyle = isLethal
      ? `rgba(255, 61, 87, ${(0.35 + 0.25 * pulse).toFixed(2)})`
      : 'rgba(255, 79, 154, 0.30)';
    drawCircle(ctx, proj.x, proj.y, proj.radius * 1.65);
    ctx.fill();

    ctx.fillStyle = isLethal ? '#FF1744' : '#FF4F9A';
    drawHeartShape(ctx, proj.x, proj.y, proj.radius * 0.92);
    ctx.fill();
    ctx.strokeStyle = '#FFD1E6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (proj.kind === 'QUANTUM_CAT') {
    const cx = proj.x;
    const cy = proj.y;
    ctx.fillStyle = `rgba(255, 120, 196, ${(0.3 + 0.2 * pulse).toFixed(2)})`;
    drawCircle(ctx, cx, cy, 22);
    ctx.fill();
    ctx.fillStyle = '#2D1633';
    drawRoundedRect(ctx, cx - 13, cy - 11, 26, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#FF78C4';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, cx - 13, cy - 11, 26, 22, 6);
    ctx.stroke();

    ctx.fillStyle = '#FF78C4';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 9);
    ctx.lineTo(cx - 13, cy - 19);
    ctx.lineTo(cx - 3, cy - 11);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 11, cy - 9);
    ctx.lineTo(cx + 13, cy - 19);
    ctx.lineTo(cx + 3, cy - 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#00E676';
    drawCircle(ctx, cx - 5, cy - 2, 2.5);
    ctx.fill();
    drawCircle(ctx, cx + 5, cy - 2, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy + 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.stroke();
  } else if (proj.kind === 'ATOMIC_SPHERE') {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = proj.color;
    drawCircle(ctx, proj.x, proj.y, proj.radius * 2.2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0A2430';
    drawCircle(ctx, proj.x, proj.y, proj.radius);
    ctx.fill();
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 2.8;
    drawCircle(ctx, proj.x, proj.y, proj.radius);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    drawCircle(ctx, proj.x, proj.y, proj.radius * 0.42);
    ctx.fill();
  } else if (proj.kind === 'HERO_DYNAMITE') {
    const cx = proj.x;
    const cy = proj.y;
    const spin = (proj.lifeMs || 0) * 0.015;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin);
    ctx.fillStyle = 'rgba(255, 112, 67, 0.35)';
    drawCircle(ctx, 0, 0, proj.radius * 1.7);
    ctx.fill();
    ctx.fillStyle = '#D32F2F';
    drawRoundedRect(ctx, -9, -5, 18, 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#1E1410';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#263238';
    ctx.fillRect(-3, -5, 6, 10);
    // Lit fuse & spark
    ctx.strokeStyle = '#D7CCC8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, -2);
    ctx.lineTo(14, -6);
    ctx.stroke();
    ctx.fillStyle = pulse > 0.4 ? '#FFEA00' : '#FF5722';
    drawCircle(ctx, 15, -7, 4);
    ctx.fill();
    ctx.restore();
  } else {
    // Piercing tracer tail when bullet has pierceChance
    if (proj.fromPlayer && proj.pierceChance > 0) {
      const ang = Math.atan2(proj.vy, proj.vx);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
      ctx.lineWidth = Math.max(2.5, proj.radius * 0.7);
      ctx.beginPath();
      ctx.moveTo(proj.x, proj.y);
      ctx.lineTo(proj.x - Math.cos(ang) * 20, proj.y - Math.sin(ang) * 20);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = proj.color;
    drawCircle(ctx, proj.x, proj.y, proj.radius * 2.1);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = proj.color;
    drawCircle(ctx, proj.x, proj.y, proj.radius);
    ctx.fill();
    ctx.fillStyle = proj.kind === 'ORBIT_BOLT' ? '#FFF59D' : '#FFFFFF';
    drawCircle(ctx, proj.x, proj.y, proj.radius * 0.48);
    ctx.fill();
  }
}

function drawDynamiteGroundZone(ctx, hz, pulse) {
  const total = Math.max(1, hz.totalFuseMs || 1450);
  const progress = clamp(1 - (hz.fuseMs || 0) / total, 0, 1);
  const r = Math.max(24, hz.radius || 132);
  const tx = hz.targetX;
  const ty = hz.targetY;

  ctx.save();
  // 1. Translucent blast damage area fill (grows brighter as detonation nears)
  ctx.fillStyle = `rgba(255, 72, 34, ${(0.14 + 0.24 * progress + 0.06 * pulse).toFixed(2)})`;
  drawCircle(ctx, tx, ty, r);
  ctx.fill();

  // 2. Exact outer damage distance boundary (crisp dashed danger ring)
  ctx.strokeStyle = progress > 0.72 ? '#FFEA00' : '#FF5722';
  ctx.lineWidth = progress > 0.72 ? 4 : 3;
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -progress * 48;
  drawCircle(ctx, tx, ty, r);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. Expanding inner shockwave ring showing exact countdown ratio toward blast boundary
  ctx.fillStyle = `rgba(255, 196, 0, ${(0.18 + 0.16 * progress).toFixed(2)})`;
  drawCircle(ctx, tx, ty, Math.max(8, r * progress));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 234, 0, 0.85)';
  ctx.lineWidth = 2;
  drawCircle(ctx, tx, ty, Math.max(8, r * progress));
  ctx.stroke();

  // 4. Exact landing target crosshair & countdown pill
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  drawCircle(ctx, tx, ty, 15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx - 21, ty);
  ctx.lineTo(tx + 21, ty);
  ctx.moveTo(tx, ty - 21);
  ctx.lineTo(tx, ty + 21);
  ctx.stroke();

  const secLeft = Math.max(0.1, (hz.fuseMs || 0) / 1000).toFixed(1);
  const label = `💣 ${secLeft}s`;
  ctx.font = '900 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = ctx.measureText(label).width + 12;
  ctx.fillStyle = 'rgba(18, 12, 10, 0.86)';
  drawRoundedRect(ctx, tx - tw / 2, ty + 18, tw, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#FF7043';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = progress > 0.72 ? '#FFEA00' : '#FFAB91';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tx, ty + 27);
  ctx.restore();
}

function drawDynamiteFlightStick(ctx, hz, pulse) {
  const total = Math.max(1, hz.totalFuseMs || 1450);
  const progress = clamp(1 - (hz.fuseMs || 0) / total, 0, 1);
  // Flight hits the target slightly before fuse finishes, then sits ticking on the ground
  const arcT = clamp(progress / 0.78, 0, 1);
  const sx = hz.startX ?? hz.targetX;
  const sy = hz.startY ?? hz.targetY;
  const curX = sx + (hz.targetX - sx) * arcT;
  const curY = sy + (hz.targetY - sy) * arcT - Math.sin(arcT * Math.PI) * 110;

  ctx.save();
  ctx.translate(curX, curY);
  ctx.rotate(arcT < 1 ? arcT * Math.PI * 3.5 : Math.sin(progress * 28) * 0.25);

  // Triple dynamite bundle
  ctx.fillStyle = '#D32F2F';
  drawRoundedRect(ctx, -10, -7, 20, 14, 3);
  ctx.fill();
  ctx.strokeStyle = '#1C100D';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#263238';
  ctx.fillRect(-3, -7, 6, 14);

  // Fuse & bright spark
  ctx.strokeStyle = '#EFEBE9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, -3);
  ctx.lineTo(15, -9);
  ctx.stroke();
  ctx.fillStyle = pulse > 0.5 || progress > 0.75 ? '#FFEA00' : '#FF5722';
  drawCircle(ctx, 16, -10, 4.5 + pulse * 1.5);
  ctx.fill();
  ctx.restore();
}

function drawEnemyEntity(ctx, enemy, isLocked, pulse) {
  const ex = enemy.x;
  const ey = enemy.y;
  const def = ENEMY_KINDS[enemy.kind];
  const flash = enemy.hitFlashMs > 0;
  const sway = Math.sin(enemy.walkPhase) * 4;
  const dir = enemy.facingRight ? 1 : -1;
  const faction = enemy.faction || 'ZOMBIE';

  if (isLocked) {
    ctx.strokeStyle = `rgba(255, 179, 0, ${(0.8 + 0.2 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.8;
    drawCircle(ctx, ex, ey, def.radius + 10);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(ex, ey + def.radius * 0.55 + 5, def.radius * 0.78, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.kind === 'BOSS') {
    drawBossEntity(ctx, enemy, ex, ey, dir, flash, pulse);
  } else if (enemy.kind === 'KAMIKAZE_ZOMBIE') {
    drawKamikazeEnemy(ctx, ex, ey, dir, sway, flash, pulse, faction, enemy);
  } else if (faction === 'ALIEN') {
    drawAlienEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  } else if (faction === 'VAMPIRE') {
    drawVampireEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  } else if (faction === 'ROBOT') {
    drawRobotEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  } else {
    drawZombieFactionEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  }

  // HP & Shield bars
  if (enemy.hp < enemy.maxHp || enemy.kind === 'BOSS') {
    const barW = enemy.kind === 'BOSS' ? 104 : def.radius * 2;
    const ratio = clamp(enemy.hp / enemy.maxHp, 0, 1);
    const barY = ey - def.radius - (enemy.kind === 'BOSS' ? 18 : 16);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.67)';
    ctx.fillRect(ex - barW / 2, barY, barW, 6);
    ctx.fillStyle = enemy.bossKind ? BOSS_KINDS[enemy.bossKind].accentColor : COLORS.dangerCrimson;
    ctx.fillRect(ex - barW / 2, barY, barW * ratio, 6);

    if (enemy.bossKind === 'DALTON' && enemy.forceFieldActive && enemy.forceFieldMaxHp > 0) {
      const sRatio = clamp(enemy.forceFieldHp / enemy.forceFieldMaxHp, 0, 1);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.67)';
      ctx.fillRect(ex - barW / 2, barY - 8, barW, 5);
      ctx.fillStyle = COLORS.plasmaCyan;
      ctx.fillRect(ex - barW / 2, barY - 8, barW * sRatio, 5);
    }
  }
}

function drawKamikazeEnemy(ctx, ex, ey, dir, sway, flash, pulse, faction, enemy) {
  // Pulsing red/orange detonation warning ring
  ctx.strokeStyle = `rgba(255, 61, 87, ${(0.5 + 0.45 * pulse).toFixed(2)})`;
  ctx.lineWidth = 2.6;
  drawCircle(ctx, ex, ey, 28 + pulse * 6);
  ctx.stroke();

  if (faction === 'ZOMBIE') {
    const frameIdx = Math.abs(Math.floor(sway * 1.4)) % 2;
    const sprite = getZombiePixelSprite('KAMIKAZE_ZOMBIE', frameIdx, flash);
    if (sprite) {
      ctx.save();
      ctx.translate(ex, ey - 2);
      ctx.scale(dir, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, -25, -26, 50, 46);
      ctx.restore();
    }
  } else if (faction === 'ALIEN' && enemy) {
    drawAlienEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  } else if (faction === 'VAMPIRE' && enemy) {
    drawVampireEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  } else if (faction === 'ROBOT' && enemy) {
    drawRobotEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse);
  } else {
    const bodyColor = faction === 'ALIEN' ? '#00BFA5' : '#880E4F';
    ctx.fillStyle = flash ? '#FFFFFF' : bodyColor;
    drawRoundedRect(ctx, ex - 12, ey - 8, 24, 22, 7);
    ctx.fill();
    ctx.fillStyle = pulse > 0.5 ? '#FFEA00' : '#FF3D57';
    drawCircle(ctx, ex, ey + 2, 7);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : faction === 'ALIEN' ? '#80CBC4' : '#F8BBD0';
    drawCircle(ctx, ex, ey - 15, 10);
    ctx.fill();
    ctx.fillStyle = '#FF1744';
    drawCircle(ctx, ex + dir * 4, ey - 16, 2.8);
    ctx.fill();
  }

  // Warning '!' spark
  ctx.fillStyle = '#FFEA00';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('💥', ex, ey - 31 + sway * 0.25);
}

function drawAlienEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse) {
  const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
  const rScale = isBrute ? 1.42 : 1.0;
  const frameIdx = sway >= 0 ? 0 : 1;
  const bob = Math.sin(enemy.walkPhase * 0.65) * 3;
  const sprite = getAlienUfoPixelSprite(enemy.kind, frameIdx, flash);

  // Subtle cyan UFO antigravity glow
  ctx.fillStyle = `rgba(110, 232, 255, ${(0.18 + 0.12 * pulse).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(ex, ey + 14 * rScale, 20 * rScale, 7 * rScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (sprite) {
    const w = Math.round(52 * rScale);
    const h = Math.round(58 * rScale);
    ctx.save();
    ctx.translate(ex, ey - 4 + bob);
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = flash ? '#FFFFFF' : '#2DB55D';
    drawCircle(ctx, ex, ey - 12 + bob, 14 * rScale);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#90A0AB';
    drawRoundedRect(ctx, ex - 18 * rScale, ey + bob, 36 * rScale, 10 * rScale, 5);
    ctx.fill();
  }
}

function drawRobotEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse) {
  const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
  const rScale = isBrute ? 1.42 : 1.0;
  const frameIdx = sway >= 0 ? 0 : 1;
  const sprite = getRobotMechPixelSprite(enemy.kind, frameIdx, flash);

  // Crimson/gold reactor glow under mech
  ctx.fillStyle = `rgba(255, 179, 0, ${(0.16 + 0.12 * pulse).toFixed(2)})`;
  drawCircle(ctx, ex, ey, 24 * rScale);
  ctx.fill();

  if (sprite) {
    const w = Math.round(56 * rScale);
    const h = Math.round(52 * rScale);
    ctx.save();
    ctx.translate(ex, ey - 2);
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = flash ? '#FFFFFF' : '#6E183C';
    drawRoundedRect(ctx, ex - 14 * rScale, ey - 12 * rScale, 28 * rScale, 26 * rScale, 5);
    ctx.fill();
    ctx.fillStyle = '#76FF03';
    ctx.fillRect(ex - 4 * rScale, ey - 6 * rScale, 8 * rScale, 4 * rScale);
  }
}

function drawVampireEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse) {
  const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
  const size = isBrute ? 70 : 50;
  const frameIdx = sway >= 0 ? 0 : 1;

  // Gothic blood-mist & variant atmospheric aura under sprite
  if (enemy.kind === 'TOXIC_ZOMBIE') {
    ctx.fillStyle = `rgba(118, 255, 3, ${(0.20 + 0.14 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 24);
    ctx.fill();
  } else if (enemy.kind === 'SPITTER_ZOMBIE') {
    ctx.fillStyle = `rgba(213, 0, 249, ${(0.22 + 0.14 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 25);
    ctx.fill();
  } else if (enemy.kind === 'FROST_ZOMBIE') {
    ctx.fillStyle = `rgba(0, 229, 255, ${(0.20 + 0.14 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 25);
    ctx.fill();
  } else if (enemy.kind === 'HAZMAT_BOMBER') {
    ctx.fillStyle = `rgba(255, 87, 34, ${(0.24 + 0.16 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 26);
    ctx.fill();
  } else if (isBrute) {
    ctx.fillStyle = `rgba(255, 23, 68, ${(0.22 + 0.14 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey, 36);
    ctx.fill();
  } else {
    ctx.fillStyle = `rgba(183, 28, 28, ${(0.18 + 0.12 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 24);
    ctx.fill();
  }

  const sprite = getVampirePixelSprite(enemy.kind, frameIdx, flash);
  if (sprite) {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -size / 2, -size / 2 - 4, size, size);
    ctx.restore();
  } else {
    ctx.fillStyle = flash ? '#FFFFFF' : '#4A001F';
    drawCircle(ctx, ex, ey, isBrute ? 30 : 20);
    ctx.fill();
  }
}

function drawZombieFactionEnemy(ctx, enemy, ex, ey, dir, sway, flash, pulse) {
  const isBrute = enemy.kind === 'ZOMBIE_BRUTE';
  const size = isBrute ? 68 : 48;
  const frameIdx = sway >= 0 ? 0 : 1;

  // Type-specific atmospheric pixel hints underneath/around the chibi sprite
  if (enemy.kind === 'TOXIC_ZOMBIE') {
    ctx.fillStyle = `rgba(118, 255, 3, ${(0.22 + 0.16 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 24);
    ctx.fill();
  } else if (enemy.kind === 'SPITTER_ZOMBIE') {
    ctx.fillStyle = 'rgba(186, 104, 200, 0.24)';
    drawCircle(ctx, ex, ey + 2, 24);
    ctx.fill();
  } else if (enemy.kind === 'FROST_ZOMBIE') {
    ctx.fillStyle = `rgba(0, 229, 255, ${(0.22 + 0.14 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 25);
    ctx.fill();
    ctx.fillStyle = '#E0F7FA';
    ctx.fillRect(ex - 20, ey - 16 + sway * 0.4, 4, 4);
    ctx.fillRect(ex + 17, ey - 12 - sway * 0.4, 4, 4);
  } else if (enemy.kind === 'HAZMAT_BOMBER') {
    ctx.fillStyle = `rgba(255, 112, 67, ${(0.28 + 0.18 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 2, 28);
    ctx.fill();
  } else if (isBrute) {
    ctx.fillStyle = 'rgba(255, 82, 82, 0.22)';
    drawCircle(ctx, ex, ey, 36);
    ctx.fill();
  }

  const sprite = getZombiePixelSprite(enemy.kind, frameIdx, flash);
  if (sprite) {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -size / 2, -size / 2 - 4, size, size);
    ctx.restore();
  } else {
    ctx.fillStyle = flash ? '#FFFFFF' : '#329648';
    drawCircle(ctx, ex, ey, isBrute ? 30 : 20);
    ctx.fill();
  }
}

function drawBossEntity(ctx, enemy, ex, ey, dir, flash, pulse) {
  const bossKind = enemy.bossKind || 'DALTON';
  const boss = BOSS_KINDS[bossKind] || BOSS_KINDS.DALTON;
  const frameIdx = Math.sin(enemy.walkPhase || 0) >= 0 ? 0 : 1;

  ctx.save();
  ctx.globalAlpha = 0.24 + 0.14 * pulse;
  ctx.fillStyle = boss.accentColor;
  drawCircle(ctx, ex, ey, 58);
  ctx.fill();
  ctx.restore();

  // Distinctive characteristic visual aura per boss
  if (bossKind === 'PROFE_FER') {
    // Floating lethal heart halo around the final boss character
    const hAngle = enemy.bohrOrbitAngle || 0;
    for (let i = 0; i < 4; i++) {
      const a = hAngle + (i * Math.PI) / 2;
      ctx.fillStyle = '#FF4F9A';
      drawHeartShape(ctx, ex + Math.cos(a) * 68, ey + Math.sin(a) * 68, 7.5);
      ctx.fill();
    }
  } else if (bossKind === 'ALFRED_NOBEL') {
    // Blazing ember danger halo around Alfred Nobel
    ctx.strokeStyle = `rgba(255, 112, 67, ${(0.45 + 0.25 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    drawCircle(ctx, ex, ey, 56);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const sprite = getBossPixelSprite(bossKind, frameIdx, flash);
  if (sprite) {
    const spriteW = bossKind === 'PROFE_FER' ? 74 : 74;
    const spriteH = bossKind === 'PROFE_FER' ? 86 : 80;
    ctx.save();
    ctx.translate(ex, ey - 4);
    ctx.scale(dir, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -spriteW / 2, -spriteH / 2, spriteW, spriteH);
    ctx.restore();
  } else {
    ctx.fillStyle = flash ? '#FFFFFF' : boss.accentColor;
    drawCircle(ctx, ex, ey, 34);
    ctx.fill();
  }

  if (bossKind === 'ALFRED_NOBEL') {
    // Live glowing fuse glint near his raised dynamite bundle
    ctx.fillStyle = pulse > 0.5 ? '#FFEA00' : '#FF5722';
    drawCircle(ctx, ex + dir * 24, ey - 38, 4.5 + pulse * 2);
    ctx.fill();
  } else if (bossKind === 'DALTON') {
    ctx.fillStyle = `rgba(0, 229, 255, ${(0.35 + 0.3 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex + dir * 25, ey - 28, 8 + pulse * 2);
    ctx.fill();
  } else if (bossKind === 'SCHRODINGER') {
    ctx.fillStyle = `rgba(255, 120, 196, ${(0.38 + 0.3 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex + dir * 25, ey - 26, 9 + pulse * 2);
    ctx.fill();
  } else if (bossKind === 'BOHR') {
    ctx.fillStyle = `rgba(255, 234, 0, ${(0.36 + 0.28 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex + dir * 23, ey - 32, 10 + pulse * 2.5);
    ctx.fill();
  } else if (bossKind === 'PROFE_FER') {
    ctx.fillStyle = '#FF4F9A';
    drawHeartShape(ctx, ex + dir * 24, ey + 2, 5.5 + pulse * 1.2);
    ctx.fill();
  }

  if (enemy.bossKind === 'DALTON' && enemy.forceFieldActive) {
    const ratio = enemy.forceFieldMaxHp > 0 ? clamp(enemy.forceFieldHp / enemy.forceFieldMaxHp, 0.15, 1) : 1;
    ctx.fillStyle = `rgba(0, 229, 255, ${((0.16 + 0.14 * pulse) * ratio).toFixed(2)})`;
    drawCircle(ctx, ex, ey, 68);
    ctx.fill();
    ctx.strokeStyle = `rgba(0, 229, 255, ${(0.45 + 0.55 * ratio).toFixed(2)})`;
    ctx.lineWidth = 3.5 + 2 * ratio;
    drawCircle(ctx, ex, ey, 68);
    ctx.stroke();
  } else if (enemy.bossKind === 'SCHRODINGER') {
    ctx.strokeStyle = 'rgba(255, 120, 196, 0.55)';
    ctx.lineWidth = 3;
    drawCircle(ctx, ex, ey, 58);
    ctx.stroke();
  } else if (enemy.bossKind === 'BOHR') {
    ctx.strokeStyle = 'rgba(255, 179, 0, 0.45)';
    ctx.lineWidth = 2;
    drawCircle(ctx, ex, ey, 78);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 87, 34, 0.45)';
    drawCircle(ctx, ex, ey, 114);
    ctx.stroke();
    const o = enemy.bohrOrbitAngle;
    const els = [
      [ex + Math.cos(o) * 78, ey + Math.sin(o) * 78],
      [ex + Math.cos(o + Math.PI) * 78, ey + Math.sin(o + Math.PI) * 78],
      [ex + Math.cos(o * 1.45 + 1.57) * 114, ey + Math.sin(o * 1.45 + 1.57) * 114],
      [ex + Math.cos(o * 1.45 + 4.71) * 114, ey + Math.sin(o * 1.45 + 4.71) * 114],
    ];
    for (const [elx, ely] of els) {
      ctx.fillStyle = 'rgba(255, 179, 0, 0.4)';
      drawCircle(ctx, elx, ely, 16);
      ctx.fill();
      ctx.fillStyle = '#FFEA00';
      drawCircle(ctx, elx, ely, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      drawCircle(ctx, elx, ely, 4.5);
      ctx.fill();
    }
  }

  ctx.fillStyle = boss.accentColor;
  ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(boss.displayName, ex, ey - 74);
}

function drawLabWaypoints(ctx, state, camX, camY, viewW, viewH, cameraZoom = 1) {
  if (state.coopActive || viewW < 160 || viewH < 120) return;
  const centerX = viewW / 2;
  const centerY = viewH / 2;
  const ringRx = Math.max(100, viewW * 0.43);
  const ringRy = Math.max(70, viewH * 0.36);

  for (const lab of state.labs) {
    const sx = (lab.x - camX) * cameraZoom;
    const sy = (lab.y - camY) * cameraZoom;
    if (sx >= 40 && sx <= viewW - 40 && sy >= 40 && sy <= viewH - 40) continue;

    const angle = Math.atan2(lab.y - state.player.y, lab.x - state.player.x);
    const wx = centerX + Math.cos(angle) * ringRx;
    const wy = centerY + Math.sin(angle) * ringRy;

    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = lab.accentColor;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(angle) * 14, wy + Math.sin(angle) * 14);
    ctx.lineTo(wx + Math.cos(angle + 2.4) * 10, wy + Math.sin(angle + 2.4) * 10);
    ctx.lineTo(wx + Math.cos(angle - 2.4) * 10, wy + Math.sin(angle - 2.4) * 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const distM = Math.floor(Math.hypot(lab.x - state.player.x, lab.y - state.player.y) / 10);
    const shortCode = lab.code.replace('LAB ', '').slice(0, 1);
    const text = `${shortCode} ${distM}m`;
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    const w = ctx.measureText(text).width;
    const lx = clamp(wx, 10 + w / 2, viewW - w / 2 - 10);
    const ly = clamp(wy + 18, 14, viewH - 12);
    ctx.fillStyle = lab.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, lx, ly);
  }
}

function drawTeammateWaypoints(ctx, state, camX, camY, viewW, viewH, cameraZoom = 1) {
  if (viewW < 160 || viewH < 120 || !Array.isArray(state.coopRemotePlayers) || !state.coopRemotePlayers.length) return;
  const centerX = viewW / 2;
  const centerY = viewH / 2;
  const ringRx = Math.max(95, viewW * 0.40);
  const ringRy = Math.max(65, viewH * 0.34);

  for (const rp of state.coopRemotePlayers) {
    const rx = rp.displayX ?? rp.x ?? 0;
    const ry = rp.displayY ?? rp.y ?? 0;
    const sx = (rx - camX) * cameraZoom;
    const sy = (ry - camY) * cameraZoom;
    if (sx >= 32 && sx <= viewW - 32 && sy >= 32 && sy <= viewH - 32) continue;

    const isDowned = !rp.alive || (rp.hp || 0) <= 0;
    const color = isDowned ? '#FF8A80' : '#00E5FF';
    const angle = Math.atan2(ry - state.player.y, rx - state.player.x);
    const wx = centerX + Math.cos(angle) * ringRx;
    const wy = centerY + Math.sin(angle) * ringRy;

    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0E1310';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(angle) * 16, wy + Math.sin(angle) * 16);
    ctx.lineTo(wx + Math.cos(angle + 2.35) * 11, wy + Math.sin(angle + 2.35) * 11);
    ctx.lineTo(wx + Math.cos(angle - 2.35) * 11, wy + Math.sin(angle - 2.35) * 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const distM = Math.floor(Math.hypot(rx - state.player.x, ry - state.player.y) / 10);
    const shortName = String(rp.playerName || 'Aliado').slice(0, 12);
    const label = `${shortName} ${distM}m`;
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const w = ctx.measureText(label).width + 10;
    const lx = clamp(wx, 10 + w / 2, viewW - w / 2 - 10);
    const ly = clamp(wy + 20, 16, viewH - 14);
    ctx.fillStyle = 'rgba(14, 19, 16, 0.85)';
    drawRoundedRect(ctx, lx - w / 2, ly - 9, w, 18, 5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly);
    ctx.restore();
  }
}

export function renderRadarMap(ctx, width, height, state, fullMap = false) {
  ctx.fillStyle = fullMap ? '#08110A' : '#0A140C';
  ctx.fillRect(0, 0, width, height);
  if (width <= 0 || height <= 0 || state.worldWidth <= 0 || state.worldHeight <= 0) return;

  let ox = 0;
  let oy = 0;
  let sx = width / state.worldWidth;
  let sy = height / state.worldHeight;

  if (fullMap) {
    const pad = 8;
    const availW = Math.max(10, width - pad * 2);
    const availH = Math.max(10, height - pad * 2);
    const scale = Math.min(availW / state.worldWidth, availH / state.worldHeight);
    sx = scale;
    sy = scale;
    const mapW = state.worldWidth * scale;
    const mapH = state.worldHeight * scale;
    ox = (width - mapW) / 2;
    oy = (height - mapH) / 2;

    ctx.fillStyle = '#0E1B12';
    ctx.fillRect(ox, oy, mapW, mapH);
    ctx.strokeStyle = 'rgba(255, 179, 0, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, mapW, mapH);

    const baseX = ox + 1800 * scale;
    const baseY = oy + 1200 * scale;
    for (const lab of state.labs) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = lab.accentColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(ox + lab.x * scale, oy + lab.y * scale);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255, 179, 0, 0.35)';
    ctx.lineWidth = 1.5;
    drawCircle(ctx, baseX, baseY, 8);
    ctx.stroke();
  }

  for (const obs of state.obstacles) {
    ctx.fillStyle = fullMap ? '#3E4D42' : '#2D3C31';
    ctx.fillRect(
      ox + (obs.x - obs.width / 2) * sx,
      oy + (obs.y - obs.height / 2) * sy,
      Math.max(fullMap ? 3 : 2, obs.width * sx),
      Math.max(fullMap ? 3 : 2, obs.height * sy)
    );
  }

  for (const pickup of state.pickups) {
    ctx.fillStyle = pickup.kind === 'ELEMENT_CAPSULE' ? COLORS.plasmaCyan : COLORS.chemEmerald;
    drawCircle(ctx, ox + pickup.x * sx, oy + pickup.y * sy, fullMap ? 4 : 2.2);
    ctx.fill();
  }

  for (const lab of state.labs) {
    const lx = ox + lab.x * sx;
    const ly = oy + lab.y * sy;
    if (state.coopActive) {
      ctx.fillStyle = 'rgba(114, 137, 123, 0.35)';
      drawCircle(ctx, lx, ly, fullMap ? 6 : 3);
      ctx.fill();
      continue;
    }
    if (fullMap) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = lab.accentColor;
      drawCircle(ctx, lx, ly, 14);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = lab.accentColor;
    drawCircle(ctx, lx, ly, fullMap ? 9 : 4.5);
    ctx.fill();
  }

  for (const enemy of state.enemies) {
    ctx.fillStyle = enemy.bossKind ? BOSS_KINDS[enemy.bossKind].accentColor : COLORS.dangerCrimson;
    const r = enemy.kind === 'BOSS' ? (fullMap ? 8 : 4.5) : (fullMap ? 4 : 2.4);
    drawCircle(ctx, ox + enemy.x * sx, oy + enemy.y * sy, r);
    ctx.fill();
  }

  for (const hz of (state.hazards || [])) {
    const hx = ox + hz.targetX * sx;
    const hy = oy + hz.targetY * sy;
    const hr = Math.max(fullMap ? 7 : 4, (hz.radius || 132) * sx);
    ctx.strokeStyle = '#FF7043';
    ctx.lineWidth = fullMap ? 2 : 1.3;
    drawCircle(ctx, hx, hy, hr);
    ctx.stroke();
    ctx.fillStyle = '#FFEA00';
    drawCircle(ctx, hx, hy, fullMap ? 3 : 1.8);
    ctx.fill();
  }

  if (Array.isArray(state.coopRemotePlayers)) {
    for (const rp of state.coopRemotePlayers) {
      const rx = ox + (rp.displayX ?? rp.x ?? 0) * sx;
      const ry = oy + (rp.displayY ?? rp.y ?? 0) * sy;
      ctx.fillStyle = !rp.alive || (rp.hp || 0) <= 0 ? '#FF8A80' : '#00E5FF';
      drawCircle(ctx, rx, ry, fullMap ? 5.5 : 3.2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = fullMap ? 1.5 : 1;
      ctx.stroke();
    }
  }

  const pHeroColor = (PLAYABLE_HEROES[state.player.hero] || PLAYABLE_HEROES.COMMANDO).accentColor;
  const px = ox + state.player.x * sx;
  const py = oy + state.player.y * sy;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = pHeroColor;
  drawCircle(ctx, px, py, fullMap ? 12 : 6.5);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#FFFFFF';
  drawCircle(ctx, px, py, fullMap ? 6.5 : 3.8);
  ctx.fill();
}
