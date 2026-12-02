import {
  BOSS_KINDS,
  COLORS,
  ENEMY_KINDS,
  LABS_BY_TYPE,
  PLAYABLE_HEROES,
  WEAPON_TYPES,
} from './constants.js';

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

  const bgGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  bgGrad.addColorStop(0, '#132217');
  bgGrad.addColorStop(0.5, '#1A2D1D');
  bgGrad.addColorStop(1, '#142418');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.scale(cameraZoom, cameraZoom);
  ctx.translate(-camX, -camY);

  drawJungleTerrainAndTrails(ctx, state, camX, camY, viewWorldW, viewWorldH);

  for (const dec of state.jungleDecor) {
    if (dec.kind === 'PALM_TREE') continue;
    if (dec.x < camX - 140 || dec.x > camX + viewWorldW + 140) continue;
    if (dec.y < camY - 140 || dec.y > camY + viewWorldH + 140) continue;
    drawJungleDecorItem(ctx, dec, pulse);
  }

  for (const lab of state.labs) {
    const isNear = state.nearbyLab?.type === lab.type;
    drawLaboratoryBuilding(ctx, lab, isNear, pulse);
  }

  for (const obs of state.obstacles) {
    if (obs.x + obs.width < camX - 100 || obs.x - obs.width > camX + viewWorldW + 100) continue;
    if (obs.y + obs.height < camY - 100 || obs.y - obs.height > camY + viewWorldH + 100) continue;
    drawObstacle(ctx, obs, pulse);
  }

  for (const pickup of state.pickups) {
    drawPickup(ctx, pickup, pulse);
  }

  for (const enemy of state.enemies) {
    if (enemy.x < camX - 160 || enemy.x > camX + viewWorldW + 160) continue;
    if (enemy.y < camY - 160 || enemy.y > camY + viewWorldH + 160) continue;
    const isLocked = state.lockedTargetEnemyId === enemy.id;
    drawZombieEnemy(ctx, enemy, isLocked, pulse);
  }

  drawPlayerHero(ctx, state.player, pulse);

  for (const proj of state.projectiles) {
    drawProjectile(ctx, proj, pulse);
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
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = '#FFF59D';
    ctx.lineWidth = 4;
    drawCircle(ctx, exp.x, exp.y, radius * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  for (const dec of state.jungleDecor) {
    if (dec.kind !== 'PALM_TREE') continue;
    if (dec.x < camX - 180 || dec.x > camX + viewWorldW + 180) continue;
    if (dec.y < camY - 180 || dec.y > camY + viewWorldH + 180) continue;
    drawJungleDecorItem(ctx, dec, pulse);
  }

  // Perimeter border
  ctx.strokeStyle = 'rgba(255, 179, 0, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, state.worldWidth - 32, state.worldHeight - 32);

  ctx.restore();

  drawLabWaypoints(ctx, state, camX, camY, viewW, viewH, cameraZoom);

  if (
    settings.controlMode === 'PC' &&
    settings.pcAimMode === 'MOUSE' &&
    state.phase === 'PLAYING' &&
    uiOptions.mouseScreen
  ) {
    drawMouseReticle(ctx, uiOptions.mouseScreen.x, uiOptions.mouseScreen.y, pulse);
  }
}

function drawMouseReticle(ctx, mx, my, pulse) {
  ctx.save();
  ctx.strokeStyle = `rgba(0, 229, 255, ${(0.72 + 0.25 * pulse).toFixed(2)})`;
  ctx.lineWidth = 2;
  drawCircle(ctx, mx, my, 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx - 18, my);
  ctx.lineTo(mx - 7, my);
  ctx.moveTo(mx + 7, my);
  ctx.lineTo(mx + 18, my);
  ctx.moveTo(mx, my - 18);
  ctx.lineTo(mx, my - 7);
  ctx.moveTo(mx, my + 7);
  ctx.lineTo(mx, my + 18);
  ctx.stroke();
  ctx.fillStyle = '#00E5FF';
  drawCircle(ctx, mx, my, 2.5);
  ctx.fill();
  ctx.restore();
}

function drawJungleTerrainAndTrails(ctx, state, camX, camY, viewW, viewH) {
  const tile = 160;
  const startX = Math.max(0, Math.floor(camX / tile) * tile);
  const endX = Math.min(state.worldWidth, camX + viewW + tile);
  const startY = Math.max(0, Math.floor(camY / tile) * tile);
  const endY = Math.min(state.worldHeight, camY + viewH + tile);

  ctx.strokeStyle = '#213825';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = startX; x <= endX; x += tile) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
  }
  for (let y = startY; y <= endY; y += tile) {
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#2D4D31';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let gx = startX + 42; gx < endX; gx += tile) {
    for (let gy = startY + 55; gy < endY; gy += tile) {
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 5, gy - 9);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 7, gy - 8);
    }
  }
  ctx.stroke();

  const cx = 1800;
  const cy = 1200;
  for (const lab of state.labs) {
    ctx.strokeStyle = '#312E22';
    ctx.lineWidth = 74;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lab.x, lab.y);
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = lab.accentColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(lab.x, lab.y);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#2A362C';
  drawCircle(ctx, cx, cy, 118);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 179, 0, 0.5)';
  ctx.lineWidth = 4;
  drawCircle(ctx, cx, cy, 118);
  ctx.stroke();
}

function drawJungleDecorItem(ctx, dec, pulse) {
  const { x, y, scale: s, kind } = dec;
  if (kind === 'WATER_PUDDLE') {
    ctx.fillStyle = 'rgba(25, 75, 78, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, 42 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(77, 208, 225, ${(0.2 + 0.12 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x - 4 * s, y - 2 * s, 22 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'FERN_PATCH') {
    ctx.fillStyle = 'rgba(46, 107, 56, 0.65)';
    for (let i = 0; i <= 4; i++) {
      const ang = i * 1.25;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(ang) * 14 * s, y + Math.sin(ang) * 10 * s, 11 * s, 6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1E4A26';
    drawCircle(ctx, x, y, 7 * s);
    ctx.fill();
  } else if (kind === 'MOSS_ROCKS') {
    ctx.fillStyle = '#47504A';
    drawCircle(ctx, x - 10 * s, y, 20 * s);
    ctx.fill();
    ctx.fillStyle = '#39423C';
    drawCircle(ctx, x + 12 * s, y + 6 * s, 14 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 110, 63, 0.7)';
    drawCircle(ctx, x - 10 * s, y - 6 * s, 11 * s);
    ctx.fill();
  } else if (kind === 'PALM_TREE') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 17 * s, 24 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 14 * s);
    ctx.lineTo(x + 6 * s, y - 42 * s);
    ctx.stroke();

    const crownX = x + 6 * s;
    const crownY = y - 42 * s;
    for (let i = 0; i <= 5; i++) {
      const ang = i * 1.047;
      const tipX = crownX + Math.cos(ang) * 44 * s;
      const tipY = crownY + Math.sin(ang) * 32 * s;
      ctx.strokeStyle = 'rgba(46, 125, 50, 0.62)';
      ctx.lineWidth = 11 * s;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(102, 187, 106, 0.45)';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.moveTo(crownX, crownY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
}

function drawLaboratoryBuilding(ctx, lab, isNear, pulse) {
  const accent = lab.accentColor;
  const left = lab.x - lab.width / 2;
  const top = lab.y - lab.height / 2;

  ctx.save();
  ctx.globalAlpha = isNear ? 0.25 + 0.18 * pulse : 0.10;
  ctx.fillStyle = accent;
  drawCircle(ctx, lab.x, lab.y, 145);
  ctx.fill();
  ctx.globalAlpha = isNear ? 0.9 : 0.35;
  ctx.strokeStyle = accent;
  ctx.lineWidth = isNear ? 4 : 2;
  drawCircle(ctx, lab.x, lab.y, 145);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#101915';
  drawRoundedRect(ctx, left, top, lab.width, lab.height, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = isNear ? 4.5 : 2.5;
  drawRoundedRect(ctx, left, top, lab.width, lab.height, 14);
  ctx.stroke();

  ctx.fillStyle = '#20312A';
  drawRoundedRect(ctx, left + 14, top + 14, lab.width - 28, lab.height - 44, 8);
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.4 + 0.45 * pulse;
  ctx.fillStyle = accent;
  drawCircle(ctx, lab.x, lab.y - 12, 16);
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.fillRect(lab.x - 26, lab.y + lab.height / 2 - 14, 52, 14);
  ctx.restore();

  ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  const metrics = ctx.measureText(lab.code);
  const tagW = metrics.width + 20;
  const tagH = 26;
  const tagLeft = lab.x - tagW / 2;
  const tagTop = top - tagH - 10;

  ctx.fillStyle = 'rgba(13, 20, 16, 0.94)';
  drawRoundedRect(ctx, tagLeft, tagTop, tagW, tagH, 8);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, tagLeft, tagTop, tagW, tagH, 8);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lab.code, lab.x, tagTop + tagH / 2 + 1);

  if (isNear) {
    const pText = '[E] ENTRAR';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    const pm = ctx.measureText(pText);
    const pw = pm.width + 18;
    const ph = 24;
    const pt = lab.y + lab.height / 2 + 10;
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, lab.x - pw / 2, pt, pw, ph, 8);
    ctx.fill();
    ctx.fillStyle = '#0E1310';
    ctx.fillText(pText, lab.x, pt + ph / 2 + 1);
  }
}

function drawObstacle(ctx, obs, pulse) {
  const left = obs.x - obs.width / 2;
  const top = obs.y - obs.height / 2;

  if (obs.kind === 'SANDBAG') {
    ctx.fillStyle = '#7B6947';
    drawRoundedRect(ctx, left, top, obs.width, obs.height, 12);
    ctx.fill();
    ctx.strokeStyle = '#4A3E27';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, left, top, obs.width, obs.height, 12);
    ctx.stroke();
    ctx.strokeStyle = '#5D4E32';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(obs.x - obs.width * 0.2, top);
    ctx.lineTo(obs.x - obs.width * 0.2, top + obs.height);
    ctx.moveTo(obs.x + obs.width * 0.2, top);
    ctx.lineTo(obs.x + obs.width * 0.2, top + obs.height);
    ctx.stroke();
  } else if (obs.kind === 'JUNGLE_LOG') {
    ctx.fillStyle = '#5D4037';
    drawRoundedRect(ctx, left, top, obs.width, obs.height, 14);
    ctx.fill();
    ctx.strokeStyle = '#3E2723';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, left, top, obs.width, obs.height, 14);
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 142, 60, 0.75)';
    drawRoundedRect(ctx, left + 18, top + 4, 32, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#8D6E63';
    drawCircle(ctx, left + obs.width - 10, obs.y, 12);
    ctx.fill();
  } else if (obs.kind === 'ACID_VAT') {
    ctx.fillStyle = '#263238';
    drawCircle(ctx, obs.x, obs.y, obs.width / 2);
    ctx.fill();
    ctx.fillStyle = `rgba(0, 230, 118, ${(0.65 + 0.3 * pulse).toFixed(2)})`;
    drawCircle(ctx, obs.x, obs.y, obs.width * 0.34);
    ctx.fill();
    ctx.strokeStyle = '#B0BEC5';
    ctx.lineWidth = 4;
    drawCircle(ctx, obs.x, obs.y, obs.width / 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#545E58';
    drawRoundedRect(ctx, left, top, obs.width, obs.height, 10);
    ctx.fill();
    ctx.strokeStyle = '#2F3733';
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, left, top, obs.width, obs.height, 10);
    ctx.stroke();
    ctx.strokeStyle = '#2E7D32';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(left + 8, top + 8);
    ctx.lineTo(left + obs.width - 10, top + obs.height - 10);
    ctx.stroke();
  }
}

function drawPickup(ctx, pickup, pulse) {
  const bob = Math.sin(pickup.ageMs * 0.006) * 4;
  const cx = pickup.x;
  const cy = pickup.y + bob;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (pickup.kind === 'MEDKIT') {
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, cx - 14, cy - 12, 28, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#FF3D57';
    ctx.fillRect(cx - 3, cy - 8, 6, 16);
    ctx.fillRect(cx - 8, cy - 3, 16, 6);
  } else if (pickup.kind === 'HEAVY_MG') {
    ctx.fillStyle = '#FFB300';
    drawRoundedRect(ctx, cx - 16, cy - 14, 32, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#212121';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, cx - 16, cy - 14, 32, 28, 6);
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('H', cx, cy + 1);
  } else if (pickup.kind === 'PLASMA') {
    ctx.fillStyle = '#00E676';
    drawRoundedRect(ctx, cx - 16, cy - 14, 32, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#0E1310';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, cx - 16, cy - 14, 32, 28, 6);
    ctx.stroke();
    ctx.fillStyle = '#0E1310';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('P', cx, cy + 1);
  } else if (pickup.kind === 'ELEMENT_CAPSULE') {
    ctx.fillStyle = `rgba(0, 229, 255, ${(0.25 + 0.2 * pulse).toFixed(2)})`;
    drawCircle(ctx, cx, cy, 22);
    ctx.fill();
    ctx.fillStyle = '#0C2229';
    drawCircle(ctx, cx, cy, 15);
    ctx.fill();
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2.5;
    drawCircle(ctx, cx, cy, 15);
    ctx.stroke();
    ctx.fillStyle = '#00E5FF';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(pickup.elementSymbol || 'Fe', cx, cy + 1);
  }
}

function drawPlayerHero(ctx, player, pulse) {
  if (player.invulnMs > 0 && Math.floor(player.invulnMs / 70) % 2 === 0) return;

  const legOffset = Math.hypot(player.vx, player.vy) > 10 ? Math.sin(player.walkAnimPhase) * 6 : 0;
  const px = player.x;
  const py = player.y;
  const tailDir = player.facingRight ? -1 : 1;
  const heroDef = PLAYABLE_HEROES[player.hero] || PLAYABLE_HEROES.COMMANDO;
  const heroAccent = heroDef.accentColor;

  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = heroAccent;
  drawCircle(ctx, px, py, 29);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(px, py + 20, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.shield > 0) {
    ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
    drawCircle(ctx, px, py, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.75)';
    ctx.lineWidth = 2;
    drawCircle(ctx, px, py, 32);
    ctx.stroke();
  }

  if (player.hero === 'COMMANDO') {
    ctx.fillStyle = '#3E2723';
    ctx.fillRect(px - 11, py + 8 + legOffset, 8, 10);
    ctx.fillRect(px + 3, py + 8 - legOffset, 8, 10);

    ctx.fillStyle = '#ECEFF1';
    drawRoundedRect(ctx, px - 13, py - 8, 26, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#D84315';
    drawRoundedRect(ctx, px - 11, py - 6, 22, 14, 4);
    ctx.fill();

    ctx.fillStyle = '#FFCC80';
    drawCircle(ctx, px, py - 15, 10);
    ctx.fill();

    ctx.fillStyle = '#546E7A';
    ctx.beginPath();
    ctx.ellipse(px, py - 17, 12, 10, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FF1744';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(px + tailDir * 8, py - 17);
    ctx.lineTo(px + tailDir * 20, py - 14 + legOffset * 0.4);
    ctx.stroke();
  } else if (player.hero === 'DALTON') {
    if (player.heroShieldActive) {
      ctx.fillStyle = `rgba(0, 229, 255, ${(0.22 + 0.14 * pulse).toFixed(2)})`;
      drawCircle(ctx, px, py, 44);
      ctx.fill();
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 3.2;
      drawCircle(ctx, px, py, 44);
      ctx.stroke();
    }
    ctx.fillStyle = '#102A36';
    ctx.fillRect(px - 11, py + 8 + legOffset, 8, 10);
    ctx.fillRect(px + 3, py + 8 - legOffset, 8, 10);
    ctx.fillStyle = '#173A4A';
    drawRoundedRect(ctx, px - 14, py - 9, 28, 22, 7);
    ctx.fill();
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 2.2;
    drawRoundedRect(ctx, px - 14, py - 9, 28, 22, 7);
    ctx.stroke();
    ctx.fillStyle = '#00E5FF';
    drawCircle(ctx, px, py + 1, 5);
    ctx.fill();
    ctx.fillStyle = '#80DEEA';
    drawCircle(ctx, px, py - 15, 10.5);
    ctx.fill();
    ctx.strokeStyle = '#0D222B';
    ctx.lineWidth = 2;
    drawCircle(ctx, px, py - 15, 10.5);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    drawCircle(ctx, px - tailDir * 4, py - 16, 2.5);
    ctx.fill();
  } else if (player.hero === 'SCHRODINGER') {
    ctx.strokeStyle = `rgba(255, 120, 196, ${(0.28 + 0.16 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    drawCircle(ctx, px, py, 35);
    ctx.stroke();
    ctx.fillStyle = '#281231';
    ctx.fillRect(px - 11, py + 8 + legOffset, 8, 10);
    ctx.fillRect(px + 3, py + 8 - legOffset, 8, 10);
    ctx.fillStyle = '#3E194D';
    drawRoundedRect(ctx, px - 13, py - 8, 26, 20, 6);
    ctx.fill();
    ctx.strokeStyle = '#FF78C4';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, px - 13, py - 8, 26, 20, 6);
    ctx.stroke();
    ctx.fillStyle = '#FF78C4';
    drawCircle(ctx, px, py - 15, 10.5);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(px - 9, py - 21);
    ctx.lineTo(px - 12, py - 31);
    ctx.lineTo(px - 2, py - 24);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(px + 9, py - 21);
    ctx.lineTo(px + 12, py - 31);
    ctx.lineTo(px + 2, py - 24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#00E676';
    drawCircle(ctx, px - tailDir * 4, py - 16, 2.5);
    ctx.fill();
  } else if (player.hero === 'BOHR') {
    ctx.strokeStyle = 'rgba(255, 179, 0, 0.35)';
    ctx.lineWidth = 1.8;
    drawCircle(ctx, px, py, 74);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 112, 67, 0.35)';
    drawCircle(ctx, px, py, 108);
    ctx.stroke();

    const o = player.heroOrbitAngle;
    const electrons = [
      [px + Math.cos(o) * 74, py + Math.sin(o) * 74],
      [px + Math.cos(o + Math.PI) * 74, py + Math.sin(o + Math.PI) * 74],
      [px + Math.cos(o * 1.4 + 1.57) * 108, py + Math.sin(o * 1.4 + 1.57) * 108],
      [px + Math.cos(o * 1.4 + 4.71) * 108, py + Math.sin(o * 1.4 + 4.71) * 108],
    ];
    for (const [ex, ey] of electrons) {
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

    ctx.fillStyle = '#3A240B';
    ctx.fillRect(px - 11, py + 8 + legOffset, 8, 10);
    ctx.fillRect(px + 3, py + 8 - legOffset, 8, 10);
    ctx.fillStyle = '#422A10';
    drawRoundedRect(ctx, px - 13, py - 8, 26, 20, 6);
    ctx.fill();
    ctx.strokeStyle = '#FFB300';
    ctx.lineWidth = 2.2;
    drawRoundedRect(ctx, px - 13, py - 8, 26, 20, 6);
    ctx.stroke();
    ctx.fillStyle = '#FFB300';
    drawCircle(ctx, px, py - 15, 10.5);
    ctx.fill();
    ctx.fillStyle = '#FFF59D';
    drawCircle(ctx, px - tailDir * 4, py - 16, 3);
    ctx.fill();
  }

  // Weapon Barrel
  const gx = px + Math.cos(player.aimAngleRad) * 26;
  const gy = py + Math.sin(player.aimAngleRad) * 26;
  const barrelColor = player.hero === 'COMMANDO' ? WEAPON_TYPES[player.weapon].color : heroAccent;
  ctx.strokeStyle = '#CFD8DC';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(gx, gy);
  ctx.stroke();

  ctx.strokeStyle = barrelColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px + Math.cos(player.aimAngleRad) * 14, py + Math.sin(player.aimAngleRad) * 14);
  ctx.lineTo(gx, gy);
  ctx.stroke();

  if (player.muzzleFlashMs > 0) {
    ctx.fillStyle = player.hero === 'COMMANDO' ? '#FFF59D' : heroAccent;
    drawCircle(ctx, gx + Math.cos(player.aimAngleRad) * 6, gy + Math.sin(player.aimAngleRad) * 6, 11);
    ctx.fill();
  }
}

function drawProjectile(ctx, proj, pulse) {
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
  } else {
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

function drawZombieEnemy(ctx, enemy, isLocked, pulse) {
  const ex = enemy.x;
  const ey = enemy.y;
  const def = ENEMY_KINDS[enemy.kind];
  const flash = enemy.hitFlashMs > 0;
  const sway = Math.sin(enemy.walkPhase) * 4;
  const dir = enemy.facingRight ? 1 : -1;

  if (isLocked) {
    ctx.strokeStyle = `rgba(255, 179, 0, ${(0.8 + 0.2 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.8;
    drawCircle(ctx, ex, ey, def.radius + 10);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(ex, ey + def.radius * 0.55 + 5, def.radius * 0.75, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.kind === 'ZOMBIE_SOLDIER') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#6A4C93';
    drawRoundedRect(ctx, ex - 12, ey - 7, 24, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#21132E';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, ex - 12, ey - 7, 24, 22, 6);
    ctx.stroke();
    ctx.strokeStyle = flash ? '#FFFFFF' : '#A5D6A7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 2);
    ctx.lineTo(ex + dir * 21, ey - 4 + sway * 0.5);
    ctx.stroke();
    ctx.fillStyle = flash ? '#FFFFFF' : '#A5D6A7';
    drawCircle(ctx, ex, ey - 15, 10.5);
    ctx.fill();
    ctx.strokeStyle = '#1B2E1E';
    ctx.lineWidth = 2;
    drawCircle(ctx, ex, ey - 15, 10.5);
    ctx.stroke();
    ctx.fillStyle = '#FF1744';
    drawCircle(ctx, ex + dir * 4, ey - 16, 2.5);
    ctx.fill();
  } else if (enemy.kind === 'TOXIC_ZOMBIE') {
    ctx.fillStyle = `rgba(118, 255, 3, ${(0.22 + 0.15 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey, 24);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#76FF03';
    drawRoundedRect(ctx, ex - 11, ey - 6, 22, 20, 6);
    ctx.fill();
    ctx.strokeStyle = flash ? '#FFFFFF' : '#B2FF59';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 2);
    ctx.lineTo(ex + dir * 20, ey + sway * 0.6);
    ctx.stroke();
    ctx.fillStyle = flash ? '#FFFFFF' : '#CCFF90';
    drawCircle(ctx, ex, ey - 14, 10);
    ctx.fill();
    ctx.strokeStyle = '#0E1310';
    ctx.lineWidth = 2;
    drawCircle(ctx, ex, ey - 14, 10);
    ctx.stroke();
    ctx.fillStyle = '#FFEA00';
    drawCircle(ctx, ex + dir * 4, ey - 15, 2.8);
    ctx.fill();
  } else if (enemy.kind === 'ZOMBIE_BRUTE') {
    ctx.fillStyle = 'rgba(255, 82, 82, 0.2)';
    drawCircle(ctx, ex, ey, 36);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#4A304D';
    drawRoundedRect(ctx, ex - 22, ey - 16, 44, 36, 10);
    ctx.fill();
    ctx.strokeStyle = '#1A0F1D';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, ex - 22, ey - 16, 44, 36, 10);
    ctx.stroke();
    ctx.fillStyle = '#00E676';
    drawRoundedRect(ctx, ex - dir * 24 - 5, ey - 12, 12, 22, 4);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#81C784';
    drawCircle(ctx, ex + dir * 26, ey - 4 + sway * 0.4, 8);
    ctx.fill();
    drawCircle(ctx, ex, ey - 22, 14);
    ctx.fill();
    ctx.fillStyle = '#FFAB00';
    drawCircle(ctx, ex + dir * 5, ey - 23, 3.2);
    ctx.fill();
  } else if (enemy.kind === 'SPITTER_ZOMBIE') {
    ctx.fillStyle = 'rgba(186, 104, 200, 0.22)';
    drawCircle(ctx, ex, ey, 26);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#7B1FA2';
    drawRoundedRect(ctx, ex - 12, ey - 8, 24, 22, 7);
    ctx.fill();
    ctx.fillStyle = '#76FF03';
    drawCircle(ctx, ex - dir * 10, ey - 4, 6);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#CE93D8';
    drawCircle(ctx, ex, ey - 15, 10.5);
    ctx.fill();
    ctx.fillStyle = '#76FF03';
    drawCircle(ctx, ex + dir * 4, ey - 16, 3.2);
    ctx.fill();
  } else if (enemy.kind === 'FROST_ZOMBIE') {
    ctx.fillStyle = `rgba(0, 229, 255, ${(0.22 + 0.14 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey, 26);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#0288D1';
    drawRoundedRect(ctx, ex - 12, ey - 8, 24, 22, 6);
    ctx.fill();
    ctx.strokeStyle = '#B3E5FC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - 14, ey - 10);
    ctx.lineTo(ex - 20, ey - 20);
    ctx.moveTo(ex + 14, ey - 10);
    ctx.lineTo(ex + 20, ey - 20);
    ctx.stroke();
    ctx.fillStyle = flash ? '#FFFFFF' : '#80DEEA';
    drawCircle(ctx, ex, ey - 15, 10.5);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawCircle(ctx, ex + dir * 4, ey - 16, 2.8);
    ctx.fill();
  } else if (enemy.kind === 'HAZMAT_BOMBER') {
    ctx.fillStyle = `rgba(255, 112, 67, ${(0.28 + 0.16 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey, 30);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#FF6D00';
    drawRoundedRect(ctx, ex - 14, ey - 10, 28, 24, 8);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 23, 68, ${(0.7 + 0.3 * pulse).toFixed(2)})`;
    drawCircle(ctx, ex, ey + 1, 6);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#FFCC80';
    drawCircle(ctx, ex, ey - 16, 11);
    ctx.fill();
    ctx.fillStyle = '#263238';
    drawRoundedRect(ctx, ex - 7, ey - 20, 14, 7, 3);
    ctx.fill();
  } else if (enemy.kind === 'BOSS') {
    const boss = BOSS_KINDS[enemy.bossKind || 'DALTON'];
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.14 * pulse;
    ctx.fillStyle = boss.accentColor;
    drawCircle(ctx, ex, ey, 54);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = flash ? '#FFFFFF' : '#2A1F33';
    drawRoundedRect(ctx, ex - 30, ey - 22, 60, 46, 14);
    ctx.fill();
    ctx.strokeStyle = boss.accentColor;
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, ex - 30, ey - 22, 60, 46, 14);
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : boss.accentColor;
    drawCircle(ctx, ex, ey - 28, 18);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawCircle(ctx, ex + dir * 6, ey - 30, 4);
    ctx.fill();

    if (enemy.bossKind === 'DALTON' && enemy.forceFieldActive) {
      const ratio = enemy.forceFieldMaxHp > 0 ? clamp(enemy.forceFieldHp / enemy.forceFieldMaxHp, 0.15, 1) : 1;
      ctx.fillStyle = `rgba(0, 229, 255, ${((0.16 + 0.14 * pulse) * ratio).toFixed(2)})`;
      drawCircle(ctx, ex, ey, 66);
      ctx.fill();
      ctx.strokeStyle = `rgba(0, 229, 255, ${(0.45 + 0.55 * ratio).toFixed(2)})`;
      ctx.lineWidth = 3.5 + 2 * ratio;
      drawCircle(ctx, ex, ey, 66);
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
    ctx.font = '800 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(boss.displayName, ex, ey - 72);
  }

  // HP & Shield bars
  if (enemy.hp < enemy.maxHp || enemy.kind === 'BOSS') {
    const barW = enemy.kind === 'BOSS' ? 96 : def.radius * 2;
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

function drawLabWaypoints(ctx, state, camX, camY, viewW, viewH, cameraZoom = 1) {
  if (viewW < 160 || viewH < 120) return;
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
    ctx.globalAlpha = 0.85;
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
    ctx.fillStyle =
      pickup.kind === 'ELEMENT_CAPSULE' ? COLORS.plasmaCyan :
      pickup.kind === 'MEDKIT' && fullMap ? COLORS.chemEmerald : COLORS.hazardAmber;
    drawCircle(ctx, ox + pickup.x * sx, oy + pickup.y * sy, fullMap ? 4 : 2.2);
    ctx.fill();
  }

  for (const lab of state.labs) {
    const lx = ox + lab.x * sx;
    const ly = oy + lab.y * sy;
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
