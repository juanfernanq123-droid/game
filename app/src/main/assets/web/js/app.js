import {
  BOSS_KINDS,
  DALTON_SHIELD_COOLDOWN_MS,
  ENEMY_FACTIONS,
  PLAYABLE_HEROES,
  WEAPON_TYPES,
  bossTierDescription,
  factionForBossCount,
} from './constants.js';
import { GameAudioEngine } from './audio.js';
import {
  GameSimulation,
  UPGRADE_ALERT_DURATION_MS,
  serializeUpgradeCard,
} from './gameEngine.js';
import {
  computeCameraView,
  renderRadarMap,
  renderWorld,
} from './renderer.js';
import {
  getBossPixelSprite,
  getHeroSurvivorSprite,
} from './pixelSprites.js';
import {
  CloudSyncService,
  loadLocalSettings,
  saveLocalSettings,
} from './cloudSync.js';
import {
  CoopManager,
  normalizeRoomCode,
} from './coopManager.js';
import { LabModalController } from './labsUi.js';

const $ = (id) => document.getElementById(id);

function escapeHtml(raw) {
  return String(raw ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function installIosAntiZoomGuards() {
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gestureend', (e) => e.preventDefault(), { passive: false });

  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e) => {
      const target = e.target;
      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest('button, input, textarea, select, label, a, [role="button"], .upgrade-card-btn, .hero-card, .chip')
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastTouchEnd <= 280) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function detectDefaultDeviceMode() {
  const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const touchSmall = ('ontouchstart' in window || navigator.maxTouchPoints > 0) && Math.min(window.innerWidth, window.innerHeight) < 960;
  return coarse || touchSmall ? 'CELULAR' : 'PC';
}

async function bootstrap() {
  installIosAntiZoomGuards();
  registerServiceWorker();

  const savedSettings = loadLocalSettings();
  if (!savedSettings.controlMode) {
    savedSettings.controlMode = detectDefaultDeviceMode();
  }
  const audioEngine = new GameAudioEngine();
  audioEngine.musicEnabled = savedSettings.musicEnabled ?? true;
  audioEngine.musicVolume = Number(savedSettings.musicVolume ?? 0.65);
  audioEngine.sfxEnabled = savedSettings.sfxEnabled ?? true;
  audioEngine.sfxVolume = Number(savedSettings.sfxVolume ?? 0.75);

  const cloud = new CloudSyncService();

  let saveTimer = null;
  let rankTimer = null;
  let coop = null;

  const sim = new GameSimulation({
    initialSettings: savedSettings,
    onPlaySfx: (ev) => audioEngine.playSfx(ev),
    onTrackModeChange: (mode) => audioEngine.setTrackMode(mode),
    onSaveProgress: (st, immediate) => scheduleSaveProgress(st, immediate),
    onSyncRanking: (st, immediate) => scheduleSyncRanking(st, immediate),
    onCoopShotsFired: (shots) => coop?.queueGuestShots(shots),
    onCoopPickupClaimed: (pickupId) => coop?.queueGuestPickupClaim(pickupId),
  });

  coop = new CoopManager(cloud, {
    onWorldSnapshot: (snapshot) => {
      const wasLobby = sim.state.coopRoomStatus === 'LOBBY';
      sim.applyCoopWorldSnapshot(snapshot);
      if (wasLobby && snapshot?.status === 'PLAYING' && sim.state.showCoopModal) {
        sim.toggleCoopModal(false);
        syncAllDom();
      }
    },
    onGuestEvents: (ev) => {
      sim.ingestCoopGuestEvents(ev);
    },
    onStatusChange: () => {
      if (!coop.active && sim.state.coopActive) {
        sim.setCoopSession({ active: false, role: null });
      }
      syncAllDom();
    },
  });

  function getLocalPlayerName() {
    const coopInput = $('coop-name-input')?.value?.trim();
    const rankInput = $('ranking-name-input')?.value?.trim();
    const activeUid = cloud.getActiveUserId();
    const myRank = activeUid ? cloud.records.find((r) => r.uid === activeUid)?.displayName : null;
    const coopId = coop?.getMyId?.() || cloud.getCoopPlayerId();
    return coopInput || rankInput || myRank || cloud.currentUser?.displayName || `Soldado ${coopId.slice(-4)}`;
  }

  function buildProgressPayload(st) {
    const saveWave = st.phase === 'GAME_OVER' && st.diedAgainstBoss ? sim.getCheckpointWave() : st.waveNumber;
    return {
      collectedElements: [...st.collectedElements],
      currentWave: saveWave,
      bossesDefeatedCount: st.bossesDefeatedCount,
      lastClearedBossWave: st.lastClearedBossWave,
      score: st.score,
      enemiesDefeated: st.enemiesDefeated,
      upgradeTier: st.upgradeTier,
      nextUpgradeKillsTarget: st.nextUpgradeKillsTarget,
      speedMultiplier: st.player.speedMultiplier,
      damageMultiplier: st.player.damageMultiplier,
      fireRateMultiplier: st.player.fireRateMultiplier,
      luckBonus: st.player.luckBonus,
      bonusMaxHp: Math.max(0, st.player.maxHp - 100),
      shield: st.player.shield,
      bulletSizeMultiplier: st.player.bulletSizeMultiplier,
      multiShotCount: st.player.multiShotCount,
      pierceChance: st.player.pierceChance,
      daltonShotCount: st.player.daltonShotCount,
      daltonShieldCooldownReductionMs: st.player.daltonShieldCooldownReductionMs,
      schroCatCount: st.player.schroCatCount,
      schroBlastScale: st.player.schroBlastScale,
      schroTrackingBoost: st.player.schroTrackingBoost,
      bohrElectronCount: st.player.bohrElectronCount,
      bohrSpinBoost: st.player.bohrSpinBoost,
      bohrBoltCount: st.player.bohrBoltCount,
      ferHeartCount: st.player.ferHeartCount,
      ferHeartPower: st.player.ferHeartPower,
      pendingUpgradeCount: st.pendingUpgradeCount,
      acquiredUpgrades: st.acquiredUpgrades.map(serializeUpgradeCard),
      unlockedBossHeroes: [...st.unlockedBossHeroes],
      activeHero: st.player.hero,
    };
  }

  function scheduleSaveProgress(st, immediate = false) {
    if (st.coopActive || !cloud.currentUser) return;
    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) {
      cloud.savePlayerProgress(buildProgressPayload(st));
    } else {
      saveTimer = setTimeout(() => cloud.savePlayerProgress(buildProgressPayload(st)), 650);
    }
  }

  function scheduleSyncRanking(st, immediate = false) {
    if (st.coopActive || !cloud.currentUser) return;
    if (rankTimer) clearTimeout(rankTimer);
    const run = () => {
      if (sim.state.coopActive || !cloud.currentUser) return;
      const uid = cloud.getActiveUserId();
      if (!uid) return;
      cloud.syncRealtimeGlobalRank({
        fallbackPlayerName: cloud.currentUser?.displayName || cloud.currentUser?.email || `Soldado ${uid.slice(0, 5)}`,
        zombiesKilled: st.enemiesDefeated,
        waveReached: st.waveNumber,
        score: st.score,
        elementsUnlocked: st.collectedElements.size,
      });
    };
    if (immediate) run();
    else rankTimer = setTimeout(run, 550);
  }

  function persistSettings() {
    saveLocalSettings(sim.settings);
  }

  // Native Fullscreen + Horizontal Lock & iOS Safari Web Audio Unlock
  let fullscreenTried = false;
  async function ensureNativeFullscreenHorizontal() {
    fullscreenTried = true;
    try {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (req) {
          await Promise.resolve(req.call(docEl, { navigationUI: 'hide' })).catch(() => {});
        }
      }
    } catch {}
    try {
      if (screen?.orientation?.lock) {
        await screen.orientation.lock('landscape').catch(() => {});
      }
    } catch {}
  }

  const unlockAudioOnce = () => {
    audioEngine.unlock();
    if (!fullscreenTried) {
      ensureNativeFullscreenHorizontal();
    }
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('touchstart', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });

  // Lab Modal Controller
  const labController = new LabModalController($('lab-modal'), {
    onRewardWeapon: (isFinal) => sim.rewardChallengeSuccess(isFinal),
    onClose: () => {
      sim.closeActiveLab();
      syncAllDom();
    },
  });

  // Canvas & HiDPI resize
  const worldCanvas = $('world-canvas');
  const worldCtx = worldCanvas.getContext('2d');
  const minimapCanvas = $('minimap-canvas');
  const minimapCtx = minimapCanvas.getContext('2d');
  const fullmapCanvas = $('fullmap-canvas');
  const fullmapCtx = fullmapCanvas.getContext('2d');

  const appRoot = $('app-root');
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let isForceLandscape = false;

  function resizeCanvases() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rawW = window.innerWidth;
    const rawH = window.innerHeight;
    isForceLandscape = rawH > rawW;
    appRoot.classList.toggle('force-landscape', isForceLandscape);
    viewW = isForceLandscape ? rawH : rawW;
    viewH = isForceLandscape ? rawW : rawH;
    worldCanvas.width = Math.floor(viewW * dpr);
    worldCanvas.height = Math.floor(viewH * dpr);
    worldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvases);
  window.addEventListener('orientationchange', resizeCanvases);
  window.visualViewport?.addEventListener('resize', resizeCanvases);
  resizeCanvases();

  function getCanvasLocalCoords(e) {
    const rect = worldCanvas.getBoundingClientRect();
    if (!isForceLandscape) {
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    return { x: e.clientY - rect.top, y: rect.right - e.clientX };
  }

  // PC Mouse Aim & Click-to-fire
  let mouseScreen = null;
  let mousePointerDown = false;
  worldCanvas.addEventListener('mousemove', (e) => {
    mouseScreen = getCanvasLocalCoords(e);
  });
  worldCanvas.addEventListener('mouseleave', () => {
    mouseScreen = null;
    if (mousePointerDown) {
      mousePointerDown = false;
      sim.setFiring(false);
    }
  });
  worldCanvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (sim.settings.controlMode !== 'PC' || sim.isPaused()) return;
    unlockAudioOnce();
    mouseScreen = getCanvasLocalCoords(e);
    mousePointerDown = true;
    sim.setFiring(true);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && mousePointerDown) {
      mousePointerDown = false;
      sim.setFiring(false);
    }
  });

  // Multi-touch Joystick (tracks pointerId; supports forced-landscape 90deg CSS rotation)
  const joyZone = $('joystick-zone');
  const joyKnob = $('joystick-knob');
  let joyPointerId = null;

  function updateJoystickFromClient(clientX, clientY) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const baseSize = joyZone.offsetWidth || 128;
    const knobSize = joyKnob.offsetWidth || 52;
    const screenScale = Math.max(0.4, rect.width / baseSize);
    const maxR = Math.max(20, (baseSize - knobSize) / 2);
    const dx = isForceLandscape ? (clientY - cy) / screenScale : (clientX - cx) / screenScale;
    const dy = isForceLandscape ? (cx - clientX) / screenScale : (clientY - cy) / screenScale;
    const dist = Math.hypot(dx, dy);
    const clampedX = dist > maxR && dist > 0.001 ? (dx / dist) * maxR : dx;
    const clampedY = dist > maxR && dist > 0.001 ? (dy / dist) * maxR : dy;
    joyKnob.style.transform = `translate(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px)`;
    sim.setJoystickVector(clampedX / maxR, clampedY / maxR);
  }

  function resetJoystick() {
    joyPointerId = null;
    joyZone.classList.remove('active');
    joyKnob.style.transform = 'translate(0px, 0px)';
    sim.setJoystickVector(0, 0);
  }

  joyZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudioOnce();
    joyPointerId = e.pointerId;
    try { joyZone.setPointerCapture(e.pointerId); } catch {}
    joyZone.classList.add('active');
    updateJoystickFromClient(e.clientX, e.clientY);
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoystickFromClient(e.clientX, e.clientY);
  });
  joyZone.addEventListener('pointerup', (e) => {
    if (e.pointerId === joyPointerId) resetJoystick();
  });
  joyZone.addEventListener('pointercancel', (e) => {
    if (e.pointerId === joyPointerId) resetJoystick();
  });

  // Multi-touch Fire Button
  const fireBtn = $('fire-btn');
  let firePointerId = null;
  function resetFireButton() {
    firePointerId = null;
    fireBtn.classList.remove('pressed');
    sim.setFiring(false);
  }
  fireBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlockAudioOnce();
    firePointerId = e.pointerId;
    try { fireBtn.setPointerCapture(e.pointerId); } catch {}
    fireBtn.classList.add('pressed');
    sim.setFiring(true);
  });
  const releaseFire = (e) => {
    if (e.pointerId !== firePointerId) return;
    resetFireButton();
  };
  fireBtn.addEventListener('pointerup', releaseFire);
  fireBtn.addEventListener('pointercancel', releaseFire);

  // PC Keyboard controls
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const st = sim.state;

    if (e.code === 'Escape') {
      if (st.activeLab) sim.closeActiveLab();
      else if (st.showCoopModal) sim.toggleCoopModal(false);
      else if (st.showSettings) sim.toggleSettings(false);
      else if (st.showRegistry) sim.toggleRegistry(false);
      else if (st.showHeroSelect) sim.toggleHeroSelect(false);
      else if (st.showFullMap) sim.toggleFullMap();
      syncAllDom();
      return;
    }

    if (st.activeLab || st.showRegistry || st.showHeroSelect || st.showSettings || st.showCoopModal || st.pendingUpgradeChoices.length > 0) return;

    if (st.showFullMap) {
      if (e.code === 'KeyM') {
        sim.toggleFullMap();
        syncAllDom();
      }
      return;
    }

    if (e.code === 'KeyW' || e.code === 'ArrowUp') sim.setMoveKey('W', true);
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') sim.setMoveKey('S', true);
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') sim.setMoveKey('A', true);
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') sim.setMoveKey('D', true);
    else if (e.code === 'Space' || e.code === 'KeyJ') {
      e.preventDefault();
      sim.setFiring(true);
    } else if (e.code === 'KeyE') {
      if (!st.coopActive && sim.interactWithNearbyLab()) syncAllDom();
    } else if (e.code === 'KeyM') {
      sim.toggleFullMap();
      syncAllDom();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') sim.setMoveKey('W', false);
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') sim.setMoveKey('S', false);
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') sim.setMoveKey('A', false);
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') sim.setMoveKey('D', false);
    else if (e.code === 'Space' || e.code === 'KeyJ') sim.setFiring(false);
  });

  // UI Event Handlers
  const setControlMode = (mode) => {
    sim.clearMovementAndFire();
    sim.settings.controlMode = mode;
    if ($('settings-tab-controls')) $('settings-tab-controls').scrollTop = 0;
    persistSettings();
    syncAllDom();
  };

  $('btn-mode-celular').addEventListener('click', () => setControlMode('CELULAR'));
  $('btn-mode-pc').addEventListener('click', () => setControlMode('PC'));
  $('btn-set-celular').addEventListener('click', () => setControlMode('CELULAR'));
  $('btn-set-pc').addEventListener('click', () => setControlMode('PC'));

  $('btn-start-mission').addEventListener('click', () => {
    unlockAudioOnce();
    ensureNativeFullscreenHorizontal();
    sim.startMission();
    syncAllDom();
  });
  $('btn-new-mission').addEventListener('click', () => {
    unlockAudioOnce();
    ensureNativeFullscreenHorizontal();
    sim.startFreshWaveOne();
    syncAllDom();
  });
  $('btn-retry-mission').addEventListener('click', () => {
    if (coop.isGuest()) return;
    unlockAudioOnce();
    ensureNativeFullscreenHorizontal();
    if (coop.isHost()) {
      sim.startCoopMatch('HOST');
      coop.publishHostWorld(sim.state, true);
    } else {
      sim.restartMission();
    }
    syncAllDom();
  });

  $('btn-hud-settings').addEventListener('click', () => { sim.toggleSettings(true); syncAllDom(); requestAnimationFrame(updateSettingsScrollbar); });
  $('btn-briefing-settings').addEventListener('click', () => { sim.toggleSettings(true); syncAllDom(); requestAnimationFrame(updateSettingsScrollbar); });
  $('btn-close-settings').addEventListener('click', () => { sim.toggleSettings(false); audioEngine.resumeIfNeeded(); syncAllDom(); });

  $('btn-hud-ranking').addEventListener('click', () => { sim.toggleRegistry(true); syncAllDom(); });
  $('btn-briefing-ranking').addEventListener('click', () => { sim.toggleRegistry(true); syncAllDom(); });
  $('btn-gameover-ranking').addEventListener('click', () => { sim.toggleRegistry(true); syncAllDom(); });
  $('btn-close-ranking').addEventListener('click', () => { sim.toggleRegistry(false); syncAllDom(); });

  $('btn-hud-hero').addEventListener('click', () => { sim.toggleHeroSelect(true); syncAllDom(); });
  $('btn-briefing-heroes').addEventListener('click', () => { sim.toggleHeroSelect(true); syncAllDom(); });
  $('btn-close-heroes').addEventListener('click', () => { sim.toggleHeroSelect(false); syncAllDom(); });

  const openCoopModal = () => {
    const nameInput = $('coop-name-input');
    if (nameInput && !nameInput.value) {
      nameInput.value = getLocalPlayerName();
    }
    sim.toggleCoopModal(true);
    syncAllDom();
  };
  $('btn-hud-coop').addEventListener('click', openCoopModal);
  $('btn-briefing-coop').addEventListener('click', openCoopModal);
  $('btn-close-coop').addEventListener('click', () => { sim.toggleCoopModal(false); syncAllDom(); });
  $('btn-coop-play').addEventListener('click', () => {
    unlockAudioOnce();
    ensureNativeFullscreenHorizontal();
    if (coop.status === 'PLAYING') {
      sim.toggleCoopModal(false);
    }
    syncAllDom();
  });

  const setCoopFeedback = (text, toneClass = 'cyan-text') => {
    const el = $('coop-error-msg');
    if (!text) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    el.className = `small-label ${toneClass}`;
    el.textContent = text;
    el.classList.remove('hidden');
  };

  $('btn-coop-create').addEventListener('click', async () => {
    unlockAudioOnce();
    setCoopFeedback('Creando sala de espera cooperativa...', 'cyan-text');
    sim.captureSoloSnapshot();
    const res = await coop.createRoom(sim.state, getLocalPlayerName());
    if (res.ok) {
      sim.setCoopSession({ active: true, role: 'HOST', status: 'LOBBY' });
      setCoopFeedback(`Sala ${res.roomCode} en espera. Comparte el código y pulsa INICIAR cuando estén listos.`, 'emerald-text');
    } else {
      setCoopFeedback(res.error || 'No se pudo crear la sala.', 'crimson-text');
    }
    syncAllDom();
  });

  $('btn-coop-join').addEventListener('click', async () => {
    unlockAudioOnce();
    const rawCode = $('coop-code-input').value;
    const code = normalizeRoomCode(rawCode);
    $('coop-code-input').value = code;
    if (code.length < 4) {
      setCoopFeedback('Ingresa un código válido de sala (ej: CHEM42).', 'crimson-text');
      return;
    }
    setCoopFeedback(`Buscando sala ${code}...`, 'cyan-text');
    sim.captureSoloSnapshot();
    const res = await coop.joinRoom(code, sim.state, getLocalPlayerName());
    if (res.ok) {
      const roomStatus = res.status || coop.status || 'LOBBY';
      sim.setCoopSession({ active: true, role: 'GUEST', status: roomStatus });
      if (roomStatus === 'PLAYING') {
        sim.startCoopMatch('GUEST');
        setCoopFeedback(`Conectado a partida en curso (${res.roomCode}).`, 'emerald-text');
      } else {
        setCoopFeedback(`Conectado a la sala ${res.roomCode}. Esperando a que el anfitrión inicie la partida.`, 'emerald-text');
      }
    } else {
      sim.setCoopSession({ active: false, role: null });
      setCoopFeedback(res.error || 'No se pudo entrar a la sala.', 'crimson-text');
    }
    syncAllDom();
  });

  $('btn-coop-start-match').addEventListener('click', async () => {
    if (!coop.isHost()) return;
    unlockAudioOnce();
    ensureNativeFullscreenHorizontal();
    sim.startCoopMatch('HOST');
    await coop.startMatch(sim.state);
    sim.toggleCoopModal(false);
    setCoopFeedback('', 'cyan-text');
    syncAllDom();
  });

  $('btn-coop-ready').addEventListener('click', async () => {
    if (!coop.isGuest()) return;
    unlockAudioOnce();
    coop.setReady(!coop.ready);
    await coop.publishLocalPlayer(sim.state, getLocalPlayerName(), true);
    syncAllDom();
  });

  $('btn-coop-leave').addEventListener('click', async () => {
    await coop.leaveRoom();
    sim.setCoopSession({ active: false, role: null });
    setCoopFeedback('Saliste de la sala cooperativa. Tu mundo individual fue restaurado.', 'amber-text');
    syncAllDom();
  });

  $('btn-coop-copy-link').addEventListener('click', async () => {
    if (!coop.roomCode) return;
    const url = new URL(location.href);
    url.searchParams.set('sala', coop.roomCode);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCoopFeedback(`Enlace copiado al portapapeles (?sala=${coop.roomCode}).`, 'emerald-text');
    } catch {
      setCoopFeedback(`Comparte este código: ${coop.roomCode} (?sala=${coop.roomCode})`, 'amber-text');
    }
  });

  $('btn-minimap').addEventListener('click', () => { sim.toggleFullMap(); syncAllDom(); });
  $('btn-close-fullmap').addEventListener('click', () => { sim.toggleFullMap(); syncAllDom(); });
  $('btn-close-fullmap-cta').addEventListener('click', () => { sim.toggleFullMap(); syncAllDom(); });
  $('btn-interact-lab').addEventListener('click', () => {
    if (!sim.state.coopActive && sim.interactWithNearbyLab()) syncAllDom();
  });

  // Settings Tabs, Custom Interactive Scrollbar & Controls
  let settingsTab = 'CONTROLS';
  const getActiveSettingsScrollEl = () => (settingsTab === 'SKILLS' ? $('settings-tab-skills') : $('settings-tab-controls'));

  function updateSettingsScrollbar() {
    const rail = $('settings-scrollbar-rail');
    const track = $('settings-scrollbar-track');
    const thumb = $('settings-scrollbar-thumb');
    const el = getActiveSettingsScrollEl();
    if (!rail || !track || !thumb || !el || !sim.state.showSettings) return;

    const clientH = el.clientHeight;
    const scrollH = el.scrollHeight;
    const maxScroll = Math.max(0, scrollH - clientH);
    if (maxScroll <= 1 || clientH <= 0) {
      rail.classList.add('is-disabled');
      thumb.style.height = '100%';
      thumb.style.transform = 'translateY(0px)';
      return;
    }

    rail.classList.remove('is-disabled');
    const trackH = Math.max(1, track.clientHeight);
    const thumbH = Math.max(36, Math.min(trackH, Math.round((clientH / scrollH) * trackH)));
    const travel = Math.max(1, trackH - thumbH);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    thumb.style.height = `${thumbH}px`;
    thumb.style.transform = `translateY(${(ratio * travel).toFixed(1)}px)`;
  }

  function scrollSettingsBy(deltaPx) {
    const el = getActiveSettingsScrollEl();
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = Math.max(0, Math.min(maxScroll, el.scrollTop + deltaPx));
    updateSettingsScrollbar();
  }

  function setupSettingsScrollbar() {
    const controlsEl = $('settings-tab-controls');
    const skillsEl = $('settings-tab-skills');
    const track = $('settings-scrollbar-track');
    const thumb = $('settings-scrollbar-thumb');
    const upBtn = $('btn-settings-scroll-up');
    const downBtn = $('btn-settings-scroll-down');
    const bodyWrap = document.querySelector('.settings-body-wrap');
    if (!controlsEl || !skillsEl || !track || !thumb || !upBtn || !downBtn) return;

    controlsEl.addEventListener('scroll', updateSettingsScrollbar, { passive: true });
    skillsEl.addEventListener('scroll', updateSettingsScrollbar, { passive: true });
    window.addEventListener('resize', updateSettingsScrollbar);
    if (typeof ResizeObserver !== 'undefined' && bodyWrap) {
      const ro = new ResizeObserver(() => requestAnimationFrame(updateSettingsScrollbar));
      ro.observe(bodyWrap);
      ro.observe(controlsEl);
      ro.observe(skillsEl);
    }

    // Thumb drag (supports normal & rotated force-landscape axes)
    let thumbDrag = null;
    thumb.addEventListener('pointerdown', (e) => {
      const el = getActiveSettingsScrollEl();
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll <= 0) return;
      e.preventDefault();
      e.stopPropagation();
      try { thumb.setPointerCapture(e.pointerId); } catch {}
      thumb.classList.add('dragging');
      thumbDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startScrollTop: el.scrollTop,
        maxScroll,
      };
    });
    thumb.addEventListener('pointermove', (e) => {
      if (!thumbDrag || e.pointerId !== thumbDrag.pointerId) return;
      const el = getActiveSettingsScrollEl();
      if (!el) return;
      e.preventDefault();
      const travel = Math.max(1, track.clientHeight - thumb.offsetHeight);
      const visualDelta = isForceLandscape
        ? (thumbDrag.startX - e.clientX)
        : (e.clientY - thumbDrag.startY);
      const nextScroll = thumbDrag.startScrollTop + (visualDelta / travel) * thumbDrag.maxScroll;
      el.scrollTop = Math.max(0, Math.min(thumbDrag.maxScroll, nextScroll));
      updateSettingsScrollbar();
    });
    const endThumbDrag = (e) => {
      if (!thumbDrag || e.pointerId !== thumbDrag.pointerId) return;
      thumbDrag = null;
      thumb.classList.remove('dragging');
    };
    thumb.addEventListener('pointerup', endThumbDrag);
    thumb.addEventListener('pointercancel', endThumbDrag);

    // Track tap/click jumps scroll position directly
    track.addEventListener('pointerdown', (e) => {
      if (e.target === thumb) return;
      const el = getActiveSettingsScrollEl();
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll <= 0) return;
      e.preventDefault();
      const rect = track.getBoundingClientRect();
      const ratio = isForceLandscape
        ? (rect.right - e.clientX) / Math.max(1, rect.width)
        : (e.clientY - rect.top) / Math.max(1, rect.height);
      el.scrollTop = Math.max(0, Math.min(maxScroll, ratio * maxScroll));
      updateSettingsScrollbar();
    });

    // Step buttons (tap + press-and-hold)
    const bindHoldScrollBtn = (btn, dir) => {
      let holdTimer = null;
      const step = () => {
        const el = getActiveSettingsScrollEl();
        const delta = Math.max(96, (el?.clientHeight || 200) * 0.45) * dir;
        scrollSettingsBy(delta);
      };
      const stopHold = () => {
        if (holdTimer) {
          clearInterval(holdTimer);
          holdTimer = null;
        }
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { btn.setPointerCapture(e.pointerId); } catch {}
        step();
        stopHold();
        holdTimer = setInterval(step, 140);
      });
      btn.addEventListener('pointerup', stopHold);
      btn.addEventListener('pointercancel', stopHold);
      btn.addEventListener('lostpointercapture', stopHold);
    };
    bindHoldScrollBtn(upBtn, -1);
    bindHoldScrollBtn(downBtn, 1);

    // Touch / rotated-axis swipe-to-scroll & wheel support inside Settings panes
    for (const scrollEl of [controlsEl, skillsEl]) {
      let swipe = null;
      scrollEl.addEventListener('pointerdown', (e) => {
        if (!isForceLandscape && e.pointerType === 'mouse') return;
        if (e.target && typeof e.target.closest === 'function' && e.target.closest('input, textarea, select, option')) return;
        swipe = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startScrollTop: scrollEl.scrollTop,
          dragging: false,
        };
      });
      scrollEl.addEventListener('pointermove', (e) => {
        if (!swipe || e.pointerId !== swipe.pointerId) return;
        const deltaScroll = isForceLandscape
          ? (e.clientX - swipe.startX)
          : (swipe.startY - e.clientY);
        if (!swipe.dragging) {
          if (Math.abs(deltaScroll) < 8) return;
          swipe.dragging = true;
          try { scrollEl.setPointerCapture(e.pointerId); } catch {}
        }
        e.preventDefault();
        const maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
        scrollEl.scrollTop = Math.max(0, Math.min(maxScroll, swipe.startScrollTop + deltaScroll));
        updateSettingsScrollbar();
      });
      const endSwipe = (e) => {
        if (swipe && e.pointerId === swipe.pointerId) swipe = null;
      };
      scrollEl.addEventListener('pointerup', endSwipe);
      scrollEl.addEventListener('pointercancel', endSwipe);

      scrollEl.addEventListener('wheel', (e) => {
        if (!isForceLandscape) return;
        e.preventDefault();
        scrollSettingsBy(e.deltaY);
      }, { passive: false });
    }
  }
  setupSettingsScrollbar();

  $('tab-settings-controls').addEventListener('click', () => {
    settingsTab = 'CONTROLS';
    $('settings-tab-controls').scrollTop = 0;
    syncSettingsPanel();
    requestAnimationFrame(updateSettingsScrollbar);
  });
  $('tab-settings-skills').addEventListener('click', () => {
    settingsTab = 'SKILLS';
    $('settings-tab-skills').scrollTop = 0;
    syncSettingsPanel();
    requestAnimationFrame(updateSettingsScrollbar);
  });

  $('rng-btn-scale').addEventListener('input', (e) => {
    sim.settings.buttonScale = Number(e.target.value);
    persistSettings();
    syncAllDom();
  });
  $('rng-mobile-cam-zoom').addEventListener('input', (e) => {
    sim.settings.mobileCameraZoom = Number(e.target.value);
    persistSettings();
    syncAllDom();
  });
  $('rng-mobile-hud-scale').addEventListener('input', (e) => {
    sim.settings.mobileHudScale = Number(e.target.value);
    persistSettings();
    syncAllDom();
  });
  $('chk-mobile-manual-fire').addEventListener('change', (e) => {
    sim.settings.mobileManualFire = e.target.checked;
    persistSettings();
    syncAllDom();
  });
  $('rng-pc-cam-zoom').addEventListener('input', (e) => {
    sim.settings.pcCameraZoom = Number(e.target.value);
    persistSettings();
    syncAllDom();
  });
  $('rng-pc-hud-scale').addEventListener('input', (e) => {
    sim.settings.pcHudScale = Number(e.target.value);
    persistSettings();
    syncAllDom();
  });
  $('btn-pc-aim-auto').addEventListener('click', () => {
    sim.settings.pcAimMode = 'AUTO';
    sim.setManualAimAngle(null);
    persistSettings();
    syncAllDom();
  });
  $('btn-pc-aim-mouse').addEventListener('click', () => {
    sim.settings.pcAimMode = 'MOUSE';
    persistSettings();
    syncAllDom();
  });
  $('chk-pc-manual-fire').addEventListener('change', (e) => {
    sim.settings.pcManualFire = e.target.checked;
    persistSettings();
    syncAllDom();
  });
  $('chk-pc-hints').addEventListener('change', (e) => {
    sim.settings.pcShowHints = e.target.checked;
    persistSettings();
    syncAllDom();
  });

  document.querySelectorAll('[data-target][data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-target');
      const val = Number(btn.getAttribute('data-zoom'));
      if (target === 'pc') sim.settings.pcCameraZoom = val;
      else sim.settings.mobileCameraZoom = val;
      persistSettings();
      syncAllDom();
    });
  });

  document.querySelectorAll('[data-briefing-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.getAttribute('data-briefing-cam'));
      if (sim.settings.controlMode === 'PC') sim.settings.pcCameraZoom = val;
      else sim.settings.mobileCameraZoom = val;
      persistSettings();
      syncAllDom();
    });
  });
  $('chk-music-enabled').addEventListener('change', (e) => {
    sim.settings.musicEnabled = e.target.checked;
    audioEngine.musicEnabled = e.target.checked;
    persistSettings();
  });
  $('rng-music-vol').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    sim.settings.musicVolume = v;
    audioEngine.musicVolume = v;
    $('lbl-music-vol').textContent = `${Math.round(v * 100)}%`;
    persistSettings();
  });
  $('chk-sfx-enabled').addEventListener('change', (e) => {
    sim.settings.sfxEnabled = e.target.checked;
    audioEngine.sfxEnabled = e.target.checked;
    persistSettings();
  });
  $('rng-sfx-vol').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    sim.settings.sfxVolume = v;
    audioEngine.sfxVolume = v;
    $('lbl-sfx-vol').textContent = `${Math.round(v * 100)}%`;
    persistSettings();
  });

  // Google Sign-In / Out (Web Popup/Redirect + Android CredentialManager WebView Bridge)
  let hydratedUid = null;
  async function hydrateAuthenticatedUser(uid) {
    if (!uid || hydratedUid === uid) return;
    hydratedUid = uid;
    const saved = await cloud.loadPlayerProgress();
    if (saved) {
      if (!sim.state.coopActive) {
        if (sim.state.phase === 'BRIEFING') {
          sim.applySavedProgress(saved);
        } else if (
          sim.state.phase === 'PLAYING' &&
          sim.state.enemiesDefeated === 0 &&
          sim.state.score === 0 &&
          sim.state.waveNumber === 1 &&
          sim.state.collectedElements.size === 0
        ) {
          sim.resetUnauthenticatedProgress();
          sim.applySavedProgress(saved);
        }
        if ((sim.state.score > 0 || sim.state.enemiesDefeated > 0)) {
          scheduleSyncRanking(sim.state, true);
        }
      }
    } else if (
      !sim.state.coopActive &&
      (sim.state.enemiesDefeated > 0 || sim.state.score > 0 || sim.state.waveNumber > 1 || sim.state.collectedElements.size > 0)
    ) {
      scheduleSaveProgress(sim.state, true);
      scheduleSyncRanking(sim.state, true);
    }
    lastRankingKey = '';
    lastSettingsControlsKey = '';
    syncAllDom();
  }

  let authFlowActive = false;
  const triggerGoogleSignIn = async () => {
    const gateErr = $('ranking-auth-error');
    if (gateErr) {
      gateErr.classList.add('hidden');
      gateErr.textContent = '';
    }
    authFlowActive = true;
    try {
      const res = await cloud.signInWithGoogle();
      if (res.ok && !res.redirected) {
        await hydrateAuthenticatedUser(res.user?.uid || cloud.getActiveUserId());
      } else if (res.error) {
        if (gateErr && sim.state.showRegistry) {
          gateErr.textContent = res.error;
          gateErr.classList.remove('hidden');
        } else {
          alert(res.error);
        }
      }
    } finally {
      authFlowActive = false;
    }
    syncAllDom();
  };
  $('btn-google-signin').addEventListener('click', triggerGoogleSignIn);
  $('btn-settings-google-signin').addEventListener('click', triggerGoogleSignIn);
  $('btn-ranking-google-signin').addEventListener('click', triggerGoogleSignIn);
  $('btn-settings-signout').addEventListener('click', async () => {
    hydratedUid = null;
    if (saveTimer) clearTimeout(saveTimer);
    if (rankTimer) clearTimeout(rankTimer);
    await cloud.signOut();
    if ($('ranking-name-input')) $('ranking-name-input').value = '';
    if (!sim.state.coopActive) {
      sim.resetUnauthenticatedProgress();
    }
    lastRankingKey = '';
    lastSettingsControlsKey = '';
    syncAllDom();
  });

  // Global Ranking Rename
  $('btn-ranking-rename').addEventListener('click', async () => {
    const input = $('ranking-name-input');
    const st = sim.state;
    const msgEl = $('ranking-status-msg');
    msgEl.textContent = 'Actualizando...';
    msgEl.className = 'small-label cyan-text';
    const res = await cloud.renameGlobalRankPlayer({
      newName: input.value,
      zombiesKilled: st.enemiesDefeated,
      waveReached: st.waveNumber,
      score: st.score,
      elementsUnlocked: st.collectedElements.size,
    });
    if (res.ok) {
      msgEl.textContent = `Nombre actualizado: ${input.value.trim()}`;
      msgEl.className = 'small-label emerald-text';
    } else {
      msgEl.textContent = res.error || 'Error al actualizar nombre';
      msgEl.className = 'small-label crimson-text';
    }
  });

  function describeCamZoom(val) {
    const pct = Math.round(val * 100);
    if (val <= 0.85) return `${pct}% (Amplia)`;
    if (val >= 1.15) return `${pct}% (Cercana)`;
    return `${pct}% (Óptima)`;
  }

  let lastSettingsControlsKey = '';
  let lastSkillsKey = '';
  let lastRankingKey = '';
  let lastHeroesKey = '';
  let lastUpgradeDraftKey = '';
  let lastFullMapLabsKey = '';
  let lastCoopPlayersKey = '';

  function syncSettingsPanel() {
    $('tab-settings-controls').classList.toggle('active', settingsTab === 'CONTROLS');
    $('tab-settings-skills').classList.toggle('active', settingsTab === 'SKILLS');
    $('settings-tab-controls').classList.toggle('hidden', settingsTab !== 'CONTROLS');
    $('settings-tab-skills').classList.toggle('hidden', settingsTab !== 'SKILLS');

    if (settingsTab === 'CONTROLS') {
      const s = sim.settings;
      const controlsKey = [
        s.controlMode,
        s.mobileCameraZoom,
        s.buttonScale,
        s.mobileHudScale,
        s.mobileManualFire ? 1 : 0,
        s.pcCameraZoom,
        s.pcHudScale,
        s.pcAimMode,
        s.pcManualFire ? 1 : 0,
        s.pcShowHints ? 1 : 0,
        s.musicEnabled ? 1 : 0,
        s.musicVolume,
        s.sfxEnabled ? 1 : 0,
        s.sfxVolume,
        viewW,
        viewH,
        Math.round(sim.state.player.x / 10),
        Math.round(sim.state.player.y / 10),
        cloud.mode,
        cloud.currentUser?.uid || '',
        cloud.getActiveUserLabel(),
      ].join('|');

      if (controlsKey === lastSettingsControlsKey) return;
      lastSettingsControlsKey = controlsKey;

      const isPc = s.controlMode === 'PC';
      $('btn-set-celular').classList.toggle('active', !isPc);
      $('btn-set-pc').classList.toggle('active', isPc);
      $('card-profile-celular').classList.toggle('hidden', isPc);
      $('card-profile-pc').classList.toggle('hidden', !isPc);
      $('card-profile-celular').classList.toggle('active-profile', !isPc);
      $('card-profile-pc').classList.toggle('active-profile', isPc);
      $('badge-profile-celular').textContent = !isPc ? 'ACTIVO' : 'EN ESPERA';
      $('badge-profile-pc').textContent = isPc ? 'ACTIVO' : 'EN ESPERA';
      requestAnimationFrame(updateSettingsScrollbar);

      const liveCam = computeCameraView({
        viewW,
        viewH,
        worldWidth: sim.state.worldWidth,
        worldHeight: sim.state.worldHeight,
        playerX: sim.state.player.x,
        playerY: sim.state.player.y,
        settings: s,
      });
      $('lbl-live-camera-info').textContent = `Vista: ${Math.round(liveCam.viewWorldW)}×${Math.round(liveCam.viewWorldH)}u (${liveCam.cameraZoom.toFixed(2)}x)`;

      const activeEl = document.activeElement;
      if (activeEl !== $('rng-mobile-cam-zoom')) $('rng-mobile-cam-zoom').value = String(s.mobileCameraZoom);
      $('lbl-mobile-cam-zoom').textContent = describeCamZoom(s.mobileCameraZoom);
      if (activeEl !== $('rng-btn-scale')) $('rng-btn-scale').value = String(s.buttonScale);
      $('lbl-btn-scale').textContent = `${Math.round(s.buttonScale * 100)}%`;
      if (activeEl !== $('rng-mobile-hud-scale')) $('rng-mobile-hud-scale').value = String(s.mobileHudScale);
      $('lbl-mobile-hud-scale').textContent = `${Math.round(s.mobileHudScale * 100)}%`;
      $('chk-mobile-manual-fire').checked = s.mobileManualFire;

      if (activeEl !== $('rng-pc-cam-zoom')) $('rng-pc-cam-zoom').value = String(s.pcCameraZoom);
      $('lbl-pc-cam-zoom').textContent = describeCamZoom(s.pcCameraZoom);
      if (activeEl !== $('rng-pc-hud-scale')) $('rng-pc-hud-scale').value = String(s.pcHudScale);
      $('lbl-pc-hud-scale').textContent = `${Math.round(s.pcHudScale * 100)}%`;
      $('btn-pc-aim-auto').classList.toggle('active', s.pcAimMode === 'AUTO');
      $('btn-pc-aim-mouse').classList.toggle('active', s.pcAimMode === 'MOUSE');
      $('chk-pc-manual-fire').checked = s.pcManualFire;
      $('chk-pc-hints').checked = s.pcShowHints;

      document.querySelectorAll('[data-target][data-zoom]').forEach((btn) => {
        const target = btn.getAttribute('data-target');
        const val = Number(btn.getAttribute('data-zoom'));
        const current = target === 'pc' ? s.pcCameraZoom : s.mobileCameraZoom;
        btn.classList.toggle('active', Math.abs(current - val) < 0.04);
      });

      $('chk-music-enabled').checked = s.musicEnabled;
      if (activeEl !== $('rng-music-vol')) $('rng-music-vol').value = String(s.musicVolume);
      $('lbl-music-vol').textContent = `${Math.round(s.musicVolume * 100)}%`;
      $('chk-sfx-enabled').checked = s.sfxEnabled;
      if (activeEl !== $('rng-sfx-vol')) $('rng-sfx-vol').value = String(s.sfxVolume);
      $('lbl-sfx-vol').textContent = `${Math.round(s.sfxVolume * 100)}%`;

      $('settings-account-label').textContent = cloud.getActiveUserLabel();
      $('btn-settings-google-signin').classList.toggle('hidden', Boolean(cloud.currentUser));
      $('btn-settings-signout').classList.toggle('hidden', !Boolean(cloud.currentUser));
      return;
    }

    if (settingsTab === 'SKILLS') {
      const p = sim.state.player;
      const st = sim.state;
      const skillsKey = [
        p.hero, p.maxHp, p.speedMultiplier.toFixed(2), p.damageMultiplier.toFixed(2),
        p.fireRateMultiplier.toFixed(2), p.luckBonus.toFixed(2), p.multiShotCount,
        p.pierceChance.toFixed(2), p.bulletSizeMultiplier.toFixed(2),
        p.daltonShotCount, p.daltonShieldCooldownReductionMs, p.schroCatCount,
        p.schroBlastScale.toFixed(2), p.bohrElectronCount, p.bohrBoltCount,
        p.ferHeartCount, p.ferHeartPower.toFixed(2), p.nobelVolleyCount,
        p.nobelBlastScale.toFixed(2), st.enemiesDefeated,
        st.nextUpgradeKillsTarget, st.pendingUpgradeCount, st.acquiredUpgrades.length,
      ].join('|');

      if (skillsKey === lastSkillsKey) return;
      lastSkillsKey = skillsKey;

      const cardsHtml = st.acquiredUpgrades.length
        ? st.acquiredUpgrades.map((c) => `
          <div class="rank-item" style="border-color:${c.rarity.color}">
            <div>
              <strong style="color:${c.rarity.color}">${c.title}</strong>
              <div class="muted-copy">${c.description}</div>
            </div>
            <span class="rarity-badge" style="background:${c.rarity.color}">${c.badgeText}</span>
          </div>
        `).join('')
        : '<div class="muted-copy">Aún no has elegido cartas de mejora. Vence enemigos en combate y las mejoras se abrirán automáticamente tras la alarma previa.</div>';

      const heroSpecificPill = p.hero === 'COMMANDO'
        ? `<div class="stat-pill"><span>Disparo Comando</span><strong>×${p.multiShotCount} • Perf ${Math.round(p.pierceChance * 100)}% • Bal ${Math.round(p.bulletSizeMultiplier * 100)}%</strong></div>`
        : p.hero === 'DALTON'
          ? `<div class="stat-pill"><span>Dalton</span><strong>${p.daltonShotCount} esf. • Rec ${Math.round((DALTON_SHIELD_COOLDOWN_MS - p.daltonShieldCooldownReductionMs) / 1000)}s</strong></div>`
          : p.hero === 'SCHRODINGER'
            ? `<div class="stat-pill"><span>Schrödinger</span><strong>${p.schroCatCount} gato(s) • Área ${Math.round(p.schroBlastScale * 100)}%</strong></div>`
            : p.hero === 'BOHR'
              ? `<div class="stat-pill"><span>Bohr</span><strong>${p.bohrElectronCount} e⁻ • Ráfaga ${p.bohrBoltCount}</strong></div>`
              : p.hero === 'ALFRED_NOBEL'
                ? `<div class="stat-pill"><span>Alfred Nobel</span><strong>${p.nobelVolleyCount} 💣 • Área ${Math.round(p.nobelBlastScale * 100)}%</strong></div>`
                : `<div class="stat-pill"><span>Profe Fer</span><strong>${p.ferHeartCount} ♥ • Pot ${Math.round(p.ferHeartPower * 100)}%</strong></div>`;

      $('settings-tab-skills').innerHTML = `
        <div class="lab-card" style="border-color:#00E5FF">
          <div class="cyan-text small-label">ESTADÍSTICAS ACTUALES (${PLAYABLE_HEROES[p.hero].displayName})</div>
          <div class="stat-grid">
            <div class="stat-pill"><span>Salud Máx</span><strong>${p.maxHp} HP</strong></div>
            <div class="stat-pill"><span>Velocidad</span><strong>${Math.round(p.speedMultiplier * 100)}%</strong></div>
            <div class="stat-pill"><span>Daño</span><strong>${Math.round(p.damageMultiplier * 100)}%</strong></div>
            <div class="stat-pill"><span>Cadencia</span><strong>${Math.round(p.fireRateMultiplier * 100)}%</strong></div>
            <div class="stat-pill"><span>Suerte Botín</span><strong>+${Math.round(p.luckBonus * 100)}%</strong></div>
            ${heroSpecificPill}
            <div class="stat-pill"><span>Próxima mejora</span><strong>${st.enemiesDefeated}/${st.nextUpgradeKillsTarget} ☠</strong></div>
          </div>
        </div>
        <div class="lab-card">
          <div class="amber-text small-label">CARTAS ADQUIRIDAS (${st.acquiredUpgrades.length}) • EN COLA: ${st.pendingUpgradeCount}</div>
          ${cardsHtml}
        </div>
      `;
      requestAnimationFrame(updateSettingsScrollbar);
    }
  }

  function syncRankingModal() {
    const st = sim.state;
    const signedIn = Boolean(cloud.currentUser);
    $('ranking-auth-gate').classList.toggle('hidden', signedIn);
    $('ranking-columns').classList.toggle('hidden', !signedIn);
    $('ranking-coop-notice').classList.toggle('hidden', !signedIn || !st.coopActive);

    if (!signedIn) {
      const errEl = $('ranking-auth-error');
      if (errEl) {
        if (cloud.authError) {
          errEl.textContent = cloud.authError;
          errEl.classList.remove('hidden');
        } else {
          errEl.classList.add('hidden');
          errEl.textContent = '';
        }
      }
      return;
    }

    const uid = cloud.getActiveUserId();
    const myEntry = cloud.records.find((r) => r.uid === uid);
    const input = $('ranking-name-input');
    const suggestedName = myEntry?.displayName || cloud.currentUser?.displayName || '';
    if (document.activeElement !== input && suggestedName && !input.value) {
      input.value = suggestedName;
    }
    if (st.coopActive) {
      $('ranking-my-kills').textContent = `${(myEntry?.score ?? 0).toLocaleString()} pts (Solo)`;
      $('ranking-my-meta').textContent = `Co-op pausado para ranking • Bajas en sala: ${st.enemiesDefeated}`;
    } else {
      $('ranking-my-kills').textContent = `${st.score.toLocaleString()} pts`;
      $('ranking-my-meta').textContent = `${st.enemiesDefeated} zombies • Oleada ${st.waveNumber} • ${st.collectedElements.size}/118 elem`;
    }
    $('ranking-list-title').textContent = `TOP GLOBAL POR PUNTAJE (${cloud.records.length})`;

    const rankingKey = [
      uid || '',
      cloud.recordsLoading ? 1 : 0,
      cloud.recordsError || '',
      cloud.records.map((r) => `${r.uid}:${r.displayName}:${r.photoURL || ''}:${r.score}:${r.zombiesKilled}:${r.waveReached}:${r.elementsUnlocked}`).join(';'),
    ].join('|');
    if (rankingKey === lastRankingKey) return;
    lastRankingKey = rankingKey;

    const listEl = $('ranking-list-scroll');
    if (cloud.recordsLoading) {
      listEl.innerHTML = '<div class="muted-copy center-text">Cargando ranking global en tiempo real...</div>';
    } else if (cloud.recordsError) {
      listEl.innerHTML = `<div class="crimson-text center-text">${escapeHtml(cloud.recordsError)}</div>`;
    } else if (cloud.records.length === 0) {
      listEl.innerHTML = '<div class="muted-copy center-text">Aún no hay jugadores en el ranking.<br>Juega en solitario para registrar tu puntaje automáticamente.</div>';
    } else {
      listEl.innerHTML = cloud.records.map((rec, idx) => {
        const isMe = rec.uid === uid;
        const safeName = escapeHtml(rec.displayName);
        const initial = escapeHtml((rec.displayName || 'S').trim().charAt(0).toUpperCase() || 'S');
        const avatarHtml = rec.photoURL
          ? `<img class="rank-avatar" src="${escapeHtml(rec.photoURL)}" alt="${safeName}" referrerpolicy="no-referrer" />`
          : `<span class="rank-avatar">${initial}</span>`;
        return `
          <div class="rank-item ${isMe ? 'me' : ''}">
            <div class="rank-user-row">
              ${avatarHtml}
              <div>
                <div>
                  <strong class="${idx === 0 ? 'amber-text' : isMe ? 'emerald-text' : ''}">#${idx + 1}</strong>
                  &nbsp;<strong>${safeName}</strong>
                  ${isMe ? '<span class="rarity-badge" style="background:#00E676">TÚ</span>' : ''}
                </div>
                <div class="small-label muted-label">${rec.zombiesKilled} ☠ • Oleada ${rec.waveReached} • ${rec.elementsUnlocked}/118 elem</div>
              </div>
            </div>
            <strong class="${idx === 0 ? 'amber-text' : 'emerald-text'}">${rec.score.toLocaleString()} pts</strong>
          </div>
        `;
      }).join('');
    }
  }

  function syncHeroesModal() {
    const st = sim.state;
    const heroesKey = `${st.player.hero}|${st.newlyUnlockedBoss || ''}|${[...st.unlockedBossHeroes].sort().join(',')}`;
    if (heroesKey === lastHeroesKey) return;
    lastHeroesKey = heroesKey;

    const banner = $('heroes-unlock-banner');
    if (st.newlyUnlockedBoss && BOSS_KINDS[st.newlyUnlockedBoss]) {
      const b = BOSS_KINDS[st.newlyUnlockedBoss];
      banner.classList.remove('hidden');
      banner.style.borderColor = b.accentColor;
      banner.innerHTML = `<strong style="color:${b.accentColor}">¡JEFE DERROTADO! Ya puedes jugar como ${b.displayName} con sus habilidades especiales.</strong>`;
    } else {
      banner.classList.add('hidden');
    }

    const grid = $('heroes-grid');
    grid.innerHTML = '';
    for (const hero of Object.values(PLAYABLE_HEROES)) {
      const unlocked = !hero.unlockBoss || st.unlockedBossHeroes.has(hero.unlockBoss);
      const active = st.player.hero === hero.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `hero-card ${unlocked ? '' : 'disabled'}`;
      card.disabled = !unlocked;
      card.style.borderColor = unlocked ? hero.accentColor : '';
      if (active) card.style.background = 'rgba(0, 229, 255, 0.14)';

      const ctaText = active
        ? 'EN USO ACTUALMENTE'
        : unlocked
          ? 'SELECCIONAR PERSONAJE'
          : `DERROTA A ${BOSS_KINDS[hero.unlockBoss]?.displayName || 'JEFE'}`;
      const ctaBg = active ? hero.accentColor : unlocked ? 'rgba(255,255,255,0.12)' : '#0E1310';
      const ctaColor = active ? '#0E1310' : unlocked ? hero.accentColor : '#72897B';

      card.innerHTML = `
        <div class="row-between" style="gap:8px;align-items:center">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            <canvas class="hero-preview-canvas" width="42" height="46" style="width:42px;height:46px;image-rendering:pixelated;border-radius:8px;background:rgba(14,19,16,0.7);border:1px solid ${unlocked ? hero.accentColor : 'rgba(114,137,123,0.35)'};flex:none;opacity:${unlocked ? 1 : 0.45}"></canvas>
            <div style="min-width:0">
              <strong style="color:${unlocked ? hero.accentColor : '#72897B'}">${hero.displayName}</strong>
              <div class="small-label muted-label">${hero.subtitle}</div>
            </div>
          </div>
          <span>${!unlocked ? '🔒' : active ? '✓' : ''}</span>
        </div>
        <p class="muted-copy">${hero.abilityDescription}</p>
        <div class="hero-cta" style="background:${ctaBg};color:${ctaColor}">${ctaText}</div>
      `;
      const previewCanvas = card.querySelector('.hero-preview-canvas');
      if (previewCanvas) {
        const pCtx = previewCanvas.getContext('2d');
        const sprite = hero.id === 'COMMANDO'
          ? getHeroSurvivorSprite(0)
          : getBossPixelSprite(hero.id, 0, false);
        if (pCtx && sprite) {
          pCtx.imageSmoothingEnabled = false;
          const aspect = sprite.width / Math.max(1, sprite.height);
          const drawH = 40;
          const drawW = Math.round(drawH * aspect);
          pCtx.drawImage(sprite, Math.round((42 - drawW) / 2), 3, drawW, drawH);
        }
      }
      card.addEventListener('click', () => {
        if (sim.selectPlayableHero(hero.id)) syncAllDom();
      });
      grid.appendChild(card);
    }
  }

  function syncUpgradeModal() {
    const st = sim.state;
    const modal = $('upgrade-modal');
    const visible =
      st.phase === 'PLAYING' &&
      st.pendingUpgradeChoices.length > 0 &&
      !st.activeLab &&
      !st.showRegistry &&
      !st.showSettings &&
      !st.showHeroSelect &&
      !st.showCoopModal;
    modal.classList.toggle('hidden', !visible);
    if (!visible) {
      if (lastUpgradeDraftKey) {
        lastUpgradeDraftKey = '';
        $('upgrade-cards-grid').innerHTML = '';
      }
      return;
    }

    const nextTier = st.upgradeTier + 1;
    const nextKills = 14 + nextTier * 10;
    const heroName = PLAYABLE_HEROES[st.player.hero]?.displayName || 'COMANDO';
    const remainingText = st.pendingUpgradeCount > 1 ? ` (${st.pendingUpgradeCount} acumuladas)` : '';
    $('upgrade-modal-title').textContent = `✨ MEJORA DE ${heroName.toUpperCase()} — NIVEL ${nextTier}${remainingText}`;
    $('upgrade-modal-sub').textContent = st.coopActive && st.coopRoomStatus === 'PLAYING'
      ? `Elige 1 carta exclusiva/táctica para ${heroName}. Partida en pausa hasta que todos elijan su mejora.`
      : `Elige 1 carta exclusiva/táctica para ${heroName}. Próxima carga tras vencer +${nextKills} enemigos.`;

    const draftKey = `${st.upgradeTier}|${st.pendingUpgradeCount}|${st.player.hero}|${st.pendingUpgradeChoices.map((c) => `${c.id}:${c.rarity.id}:${c.statKind}`).join(',')}`;
    if (draftKey === lastUpgradeDraftKey) return;
    lastUpgradeDraftKey = draftKey;

    const grid = $('upgrade-cards-grid');
    grid.innerHTML = '';
    for (const card of st.pendingUpgradeChoices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-card-btn';
      btn.style.borderColor = card.rarity.color;
      btn.innerHTML = `
        <span class="rarity-badge" style="background:${card.rarity.color}">${card.rarity.label}</span>
        <div>
          <strong style="font-size:1rem">${card.title}</strong>
          <p class="muted-copy">${card.description}</p>
        </div>
        <strong style="color:${card.rarity.color}">${card.badgeText}</strong>
      `;
      btn.addEventListener('click', () => {
        if (!sim.state.pendingUpgradeChoices.some((c) => c.id === card.id)) return;
        sim.selectUpgradeCard(card);
        if (coop.active) {
          coop.publishLocalPlayer(sim.state, getLocalPlayerName(), true);
          if (coop.isHost()) {
            coop.publishHostWorld(sim.state, true);
          }
        }
        syncAllDom();
      });
      grid.appendChild(btn);
    }
  }

  function syncFullMapModal() {
    const st = sim.state;
    const visible = st.showFullMap && st.phase === 'PLAYING' && !st.showSettings && !st.showHeroSelect && !st.showCoopModal;
    $('fullmap-modal').classList.toggle('hidden', !visible);
    if (!visible) {
      lastFullMapLabsKey = '';
      return;
    }

    renderRadarMap(fullmapCtx, fullmapCanvas.width, fullmapCanvas.height, st, true);
    const labsKey = `${st.coopActive ? 1 : 0}|` + st.labs.map((lab) => {
      const distM = Math.floor(Math.hypot(lab.x - st.player.x, lab.y - st.player.y) / 10);
      return `${lab.code}:${distM}:${lab.visited ? 1 : 0}`;
    }).join('|');
    if (labsKey === lastFullMapLabsKey) return;
    lastFullMapLabsKey = labsKey;

    if (st.coopActive) {
      $('fullmap-labs-list').innerHTML = `
        <div class="lab-card warn-card" style="padding:8px 10px;gap:4px">
          <strong class="amber-text small-label">🚫 LABORATORIOS INHABILITADOS EN CO-OP</strong>
          <div class="muted-copy" style="font-size:0.74rem;margin:0">
            Los laboratorios solo están habilitados en el modo individual. En Co-op concéntrate en combatir en equipo.
          </div>
        </div>
        ${st.labs.map((lab) => `
          <div class="row-gap" style="opacity:0.45">
            <span class="dot" style="width:10px;height:10px;border-radius:50%;background:#72897B;display:inline-block"></span>
            <span class="muted-label" style="font-size:0.78rem;font-weight:700">
              ${lab.code}: ${lab.title} (Solo individual)
            </span>
          </div>
        `).join('')}
      `;
    } else {
      $('fullmap-labs-list').innerHTML = st.labs.map((lab) => {
        const distM = Math.floor(Math.hypot(lab.x - st.player.x, lab.y - st.player.y) / 10);
        return `
          <div class="row-gap">
            <span class="dot" style="width:10px;height:10px;border-radius:50%;background:${lab.accentColor};display:inline-block"></span>
            <span class="${lab.visited ? 'emerald-text' : ''}" style="font-size:0.82rem;font-weight:700">
              ${lab.code}: ${lab.title} (${distM}m)${lab.visited ? ' ✓' : ''}
            </span>
          </div>
        `;
      }).join('');
    }
  }

  let lastRenderedLab = null;
  function syncAllDom() {
    const st = sim.state;
    const p = st.player;

    // HUD visibility
    const showHud = st.phase === 'PLAYING';
    $('hud-overlay').classList.toggle('hidden', !showHud);

    if (showHud) {
      const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      const hpEl = $('hud-hp-label');
      hpEl.textContent = `SALUD ${p.hp}/${p.maxHp}`;
      hpEl.className = p.hp < 35 ? 'crimson-text' : 'emerald-text';
      const hpBar = $('hud-hp-bar');
      hpBar.style.width = `${hpPct}%`;
      hpBar.className = `progress-fill ${p.hp < 35 ? 'crimson' : ''}`;

      $('hud-wave-label').textContent = `OLEADA ${st.waveNumber}`;
      const factionLabel = ENEMY_FACTIONS[factionForBossCount(st.bossesDefeatedCount)]?.label || 'Horda';
      if (p.hero === 'DALTON') {
        $('hud-shield-upgrade').textContent = p.heroShieldActive
          ? `🛡 ATÓMICO ${p.heroShieldHp}/${p.heroShieldMaxHp}`
          : `🛡 REC ${(p.heroShieldRechargeMs / 1000).toFixed(0)}s`;
        $('hud-shield-upgrade').className = p.heroShieldActive ? 'cyan-text' : 'amber-text';
      } else {
        $('hud-shield-upgrade').textContent = p.shield > 0 ? `🛡 ESCUDO +${p.shield}` : `MEJORA ${st.enemiesDefeated}/${st.nextUpgradeKillsTarget}`;
        $('hud-shield-upgrade').className = p.shield > 0 ? 'cyan-text' : 'amber-text';
      }
      $('hud-slow-or-upgrade').textContent = st.coopDownedMs > 0
        ? `💀 CAÍDO • ${Math.ceil(st.coopDownedMs / 1000)}s`
        : p.slowMs > 0
          ? 'CONGELADO'
          : (p.shield > 0 || p.hero === 'DALTON')
            ? `MEJ ${st.enemiesDefeated}/${st.nextUpgradeKillsTarget}`
            : '';

      const wDef = WEAPON_TYPES[p.weapon];
      const wEl = $('hud-weapon-label');
      if (p.hero === 'COMMANDO') {
        wEl.textContent = `BALAS ×${p.multiShotCount} • PERF ${Math.round(p.pierceChance * 100)}%`;
        wEl.style.color = wDef.color;
      } else {
        const hColor = PLAYABLE_HEROES[p.hero]?.accentColor || '#00E5FF';
        wEl.textContent = PLAYABLE_HEROES[p.hero]?.subtitle.toUpperCase() || wDef.label;
        wEl.style.color = hColor;
      }

      $('hud-horde-label').textContent = `${factionLabel.split(' ')[0].toUpperCase()} ${st.enemies.length + st.waveRemainingToSpawn}`;
      $('hud-kills-label').textContent = `BAJAS ${st.enemiesDefeated}`;
      $('hud-elems-label').textContent = `ELEM ${st.collectedElements.size}/118`;
      $('hud-rank-count').textContent = String(cloud.records.length);

      const hDef = PLAYABLE_HEROES[p.hero];
      const heroBtn = $('btn-hud-hero');
      heroBtn.style.borderColor = hDef.accentColor;
      heroBtn.style.color = hDef.accentColor;
      $('hud-hero-label').textContent = `${hDef.displayName} (${1 + st.unlockedBossHeroes.size}/6)`;

      const squadCount = coop.active ? coop.getAllPlayers().length : 0;
      $('hud-coop-label').textContent = coop.active ? `${coop.roomCode} (${squadCount})` : 'CO-OP';

      const alertActive = st.upgradeAlertTimerMs > 0 && st.pendingUpgradeCount > 0 && st.pendingUpgradeChoices.length === 0;
      $('upgrade-alert-frame').classList.toggle('hidden', !alertActive);
      const upgBanner = $('upgrade-incoming-banner');
      upgBanner.classList.toggle('hidden', !alertActive);
      if (alertActive) {
        const pct = Math.max(0, Math.min(100, (st.upgradeAlertTimerMs / UPGRADE_ALERT_DURATION_MS) * 100));
        $('upgrade-incoming-count').textContent = `×${st.pendingUpgradeCount}`;
        $('upgrade-incoming-bar').style.width = `${pct.toFixed(1)}%`;
      }

      // Boss Banner
      const bossEntity = st.enemies.find((e) => e.kind === 'BOSS');
      const bossBanner = $('boss-banner');
      bossBanner.classList.toggle('hidden', !bossEntity);
      if (bossEntity && bossEntity.bossKind) {
        const b = BOSS_KINDS[bossEntity.bossKind];
        bossBanner.style.borderColor = b.accentColor;
        $('boss-name-label').textContent = b.displayName;
        $('boss-name-label').style.color = b.accentColor;
        $('boss-hp-text').textContent = `${bossEntity.hp}/${bossEntity.maxHp}`;
        $('boss-hp-bar').style.width = `${Math.max(0, Math.min(100, (bossEntity.hp / bossEntity.maxHp) * 100))}%`;
        $('boss-hp-bar').style.background = b.accentColor;

        const shieldWrap = $('boss-shield-wrap');
        if (bossEntity.bossKind === 'DALTON') {
          shieldWrap.classList.remove('hidden');
          const sPct = bossEntity.forceFieldActive && bossEntity.forceFieldMaxHp > 0
            ? (bossEntity.forceFieldHp / bossEntity.forceFieldMaxHp) * 100
            : (1 - bossEntity.shieldRechargeMs / DALTON_SHIELD_COOLDOWN_MS) * 100;
          const sBar = $('boss-shield-bar');
          sBar.style.width = `${Math.max(0, Math.min(100, sPct))}%`;
          sBar.style.background = bossEntity.forceFieldActive ? '#00E5FF' : '#FFB300';
          $('boss-ability-label').textContent = bossEntity.forceFieldActive
            ? `ESCUDO ATÓMICO ${bossEntity.forceFieldHp}/${bossEntity.forceFieldMaxHp} — ¡RÓMPELO!`
            : `ESCUDO ROTO — REACTIVACIÓN EN ${(bossEntity.shieldRechargeMs / 1000).toFixed(1)}s`;
          $('boss-ability-label').style.color = bossEntity.forceFieldActive ? '#00E5FF' : '#00E676';
        } else {
          shieldWrap.classList.add('hidden');
          $('boss-ability-label').textContent = bossEntity.bossKind === 'SCHRODINGER'
            ? 'LANZANDO GATOS CUÁNTICOS'
            : bossEntity.bossKind === 'ALFRED_NOBEL'
              ? '💣 LANZANDO DINAMITA — ¡SAL DEL RADIO MARCADO!'
              : bossEntity.bossKind === 'PROFE_FER'
                ? '♥ CORAZONES LETALES — 1 TOQUE MORTAL SIN ESCUDO'
                : 'ÓRBITAS PLANETARIAS GIRATORIAS';
          $('boss-ability-label').style.color = bossEntity.bossKind === 'PROFE_FER'
            ? '#FF4F9A'
            : bossEntity.bossKind === 'ALFRED_NOBEL'
              ? '#FF7043'
              : '#FFB300';
        }
      }

      const toast = $('toast-banner');
      toast.classList.toggle('hidden', !st.bannerAnnouncement);
      if (st.bannerAnnouncement) toast.textContent = st.bannerAnnouncement;

      // Control mode scaling & visibility
      const isCel = sim.settings.controlMode === 'CELULAR';
      const hudScale = isCel ? sim.settings.mobileHudScale : sim.settings.pcHudScale;
      $('hud-overlay').style.setProperty('--hud-scale', String(hudScale));
      const scale = sim.settings.buttonScale;
      joyZone.classList.toggle('hidden', !isCel);
      fireBtn.classList.toggle('hidden', !isCel || !sim.settings.mobileManualFire);
      const hintsEl = $('pc-controls-hint');
      hintsEl.classList.toggle('hidden', isCel || !sim.settings.pcShowHints);
      if (!isCel) {
        const aimPart = sim.settings.pcAimMode === 'MOUSE' ? '[Ratón] Apuntar' : 'Auto-apuntado';
        const firePart = sim.settings.pcManualFire ? '[Clic/Espacio] Disparar' : 'Auto-disparo ON';
        const labPart = st.coopActive ? '' : ' • [E] Lab';
        hintsEl.textContent = `PC: [AWSD] Mover • ${aimPart} • ${firePart}${labPart} • [M] Mapa`;
      }
      joyZone.style.transform = `scale(${scale})`;
      fireBtn.style.transform = `scale(${scale})`;
      $('fire-btn-label').textContent = 'FUEGO';

      // Nearby lab CTA (disabled in Co-op, active in Solo)
      const interactBtn = $('btn-interact-lab');
      const nearestPill = $('nearest-lab-pill');
      if (st.coopActive) {
        interactBtn.classList.add('hidden');
        nearestPill.classList.add('hidden');
      } else if (st.nearbyLab) {
        interactBtn.classList.remove('hidden');
        nearestPill.classList.add('hidden');
        interactBtn.style.background = st.nearbyLab.accentColor;
        $('interact-lab-code').textContent = `[E] ENTRAR A ${st.nearbyLab.code}`;
        $('interact-lab-title').textContent = st.nearbyLab.title;
      } else {
        interactBtn.classList.add('hidden');
        let nearest = st.labs[0];
        let minD = Infinity;
        for (const l of st.labs) {
          const d = Math.hypot(l.x - p.x, l.y - p.y);
          if (d < minD) { minD = d; nearest = l; }
        }
        nearestPill.classList.toggle('hidden', !nearest);
        if (nearest) {
          nearestPill.textContent = `${nearest.code}: ${Math.floor(minD / 10)}m`;
          nearestPill.style.color = nearest.accentColor;
          nearestPill.style.borderColor = nearest.accentColor;
        }
      }
    }

    // Briefing Modal
    const showBriefing = st.phase === 'BRIEFING' && !st.showRegistry && !st.showSettings && !st.showHeroSelect && !st.showCoopModal;
    $('briefing-modal').classList.toggle('hidden', !showBriefing);
    if (showBriefing) {
      $('briefing-tier-label').textContent = bossTierDescription(st.bossesDefeatedCount);
      const signedIn = Boolean(cloud.currentUser);
      const avatarEl = $('cloud-user-avatar');
      const photoUrl = signedIn ? cloud.getActiveUserPhotoUrl() : null;
      if (avatarEl) {
        if (photoUrl) {
          avatarEl.src = photoUrl;
          avatarEl.classList.remove('hidden');
        } else {
          avatarEl.classList.add('hidden');
          avatarEl.removeAttribute('src');
        }
      }
      const badgeEl = $('cloud-status-badge');
      badgeEl.textContent = signedIn ? `☁ Google: ${cloud.getActiveUserLabel()}` : 'Sin sesión de Google';
      badgeEl.className = `small-label ${signedIn ? 'emerald-text' : 'amber-text'}`;
      $('btn-google-signin').classList.toggle('hidden', signedIn);
      $('briefing-auth-warning').classList.toggle('hidden', signedIn);
      const isPc = sim.settings.controlMode === 'PC';
      $('btn-mode-celular').classList.toggle('active', !isPc);
      $('btn-mode-pc').classList.toggle('active', isPc);
      const activeCam = isPc ? sim.settings.pcCameraZoom : sim.settings.mobileCameraZoom;
      $('lbl-briefing-cam-mode').textContent = isPc ? 'PC' : 'CELULAR';
      $('lbl-briefing-cam-val').textContent = describeCamZoom(activeCam);
      document.querySelectorAll('[data-briefing-cam]').forEach((btn) => {
        const val = Number(btn.getAttribute('data-briefing-cam'));
        btn.classList.toggle('active', Math.abs(activeCam - val) < 0.04);
      });

      const showSaved = st.hasSavedProgress && signedIn;
      $('briefing-saved-box').classList.toggle('hidden', !showSaved);
      $('briefing-desc').classList.toggle('hidden', showSaved);
      if (showSaved) {
        $('briefing-saved-box').textContent = `☁ Progreso en la nube: Oleada ${st.waveNumber} • ${st.score} pts • ${st.collectedElements.size}/118 elem • ${st.enemiesDefeated} bajas`;
      }
      $('btn-start-mission').textContent = showSaved ? '▶ CONTINUAR' : '▶ ¡INICIAR!';
      $('btn-new-mission').classList.toggle('hidden', !showSaved);
      $('btn-briefing-coop').textContent = coop.active ? `👥 SALA ${coop.roomCode}` : '👥 CO-OP';
      const apkBtn = $('btn-download-apk');
      if (apkBtn) {
        const isInsideAndroidApk =
          cloud.hasAndroidAuthBridge() ||
          window.location.hostname === 'appassets.androidplatform.net';
        apkBtn.classList.toggle('hidden', isInsideAndroidApk);
      }
    }

    // Game Over Modal
    const showGameOver = st.phase === 'GAME_OVER' && !st.showRegistry && !st.showSettings && !st.showHeroSelect && !st.showCoopModal;
    $('gameover-modal').classList.toggle('hidden', !showGameOver);
    if (showGameOver) {
      $('gameover-stats').innerHTML = `Oleada ${st.waveNumber} • Zombies vencidos: ${st.enemiesDefeated}<br>Puntuación: ${st.score} • Elementos: ${st.collectedElements.size}/118`;
      const retryBtn = $('btn-retry-mission');
      if (coop.isGuest()) {
        retryBtn.disabled = true;
        retryBtn.textContent = '⏳ ESPERANDO AL ANFITRIÓN...';
      } else {
        retryBtn.disabled = false;
        retryBtn.textContent = `↻ REINTENTAR (OLEADA ${sim.getCheckpointWave()})`;
      }
    }

    // Settings Modal
    $('settings-modal').classList.toggle('hidden', !st.showSettings);
    if (st.showSettings) syncSettingsPanel();

    // Ranking Modal
    $('ranking-modal').classList.toggle('hidden', !st.showRegistry);
    if (st.showRegistry) syncRankingModal();

    // Heroes Modal
    $('heroes-modal').classList.toggle('hidden', !st.showHeroSelect);
    if (st.showHeroSelect) syncHeroesModal();

    // Co-op Modal
    $('coop-modal').classList.toggle('hidden', !st.showCoopModal);
    if (st.showCoopModal) syncCoopModal();

    // Upgrade Draft Modal & Co-op Teammate Wait Banner
    syncUpgradeModal();
    const showWaitBanner =
      st.phase === 'PLAYING' &&
      st.coopActive &&
      st.coopRoomStatus === 'PLAYING' &&
      st.coopUpgradePaused &&
      st.pendingUpgradeChoices.length === 0;
    const waitBanner = $('coop-upgrade-wait-banner');
    waitBanner.classList.toggle('hidden', !showWaitBanner);
    if (showWaitBanner) {
      const names = (st.coopWaitingNames || []).filter(Boolean);
      $('coop-upgrade-wait-names').textContent = names.length
        ? `Esperando mejora de: ${names.join(', ')}`
        : 'Esperando a que todo el escuadrón elija su mejora...';
    }

    // Full Tactical Map Modal
    syncFullMapModal();

    // Laboratory Modal
    const labModal = $('lab-modal');
    labModal.classList.toggle('hidden', !st.activeLab);
    if (st.activeLab && st.activeLab !== lastRenderedLab) {
      labController.render(st.activeLab, st);
    }
    lastRenderedLab = st.activeLab;
  }

  function syncCoopModal() {
    $('coop-transport-badge').textContent = coop.getActiveTransportLabel();
    const phaseBadge = $('coop-room-phase-badge');
    const inLobby = coop.active && coop.status === 'LOBBY';
    const inCombat = coop.active && coop.status === 'PLAYING';
    phaseBadge.textContent = !coop.active
      ? 'DESCONECTADO'
      : inLobby
        ? 'SALA DE ESPERA'
        : coop.status === 'GAME_OVER'
          ? 'DERROTA'
          : 'EN COMBATE';
    phaseBadge.style.background = inCombat ? '#00E676' : inLobby ? '#FFB300' : '';
    phaseBadge.style.color = coop.active ? '#0E1310' : '';

    $('coop-lobby-controls').classList.toggle('hidden', coop.active);
    $('coop-active-room-card').classList.toggle('hidden', !coop.active);

    if (coop.active) {
      $('coop-room-status-box').textContent = inLobby
        ? (coop.isHost()
            ? 'Sala de espera: nadie muere ni recibe daño aún. Pulsa INICIAR PARTIDA cuando tus compañeros hayan entrado.'
            : 'Sala de espera: el mundo comenzará desde cero (Oleada 1) en cuanto el anfitrión pulse Iniciar.')
        : 'Partida Co-op activa (mundo independiente): las bajas cuentan para todo el equipo y el ranking global está pausado.';
      $('coop-room-code-display').textContent = coop.roomCode || '------';
      const roleBadge = $('coop-role-badge');
      roleBadge.textContent = coop.isHost() ? 'ANFITRIÓN' : 'INVITADO';
      roleBadge.style.background = coop.isHost() ? '#FFB300' : '#00E5FF';

      const waitingHint = $('coop-waiting-hint');
      waitingHint.classList.toggle('hidden', !inLobby);
      if (inLobby) {
        waitingHint.textContent = coop.isHost()
          ? '⏳ En espera: cuando veas a tus compañeros abajo, pulsa "⚡ INICIAR PARTIDA CO-OP".'
          : '⏳ En sala de espera: no recibirás daño hasta que el anfitrión inicie la partida.';
      }

      const startBtn = $('btn-coop-start-match');
      const readyBtn = $('btn-coop-ready');
      const playBtn = $('btn-coop-play');
      startBtn.classList.toggle('hidden', !(coop.isHost() && inLobby));
      readyBtn.classList.toggle('hidden', !(coop.isGuest() && inLobby));
      playBtn.classList.toggle('hidden', !inCombat);
      if (coop.isGuest() && inLobby) {
        readyBtn.textContent = coop.ready ? '✓ LISTO (TOCA PARA CAMBIAR)' : '⏳ MARCARME LISTO';
        readyBtn.className = coop.ready ? 'btn-emerald grow' : 'btn-outline cyan grow';
      }

      const myId = coop.getMyId();
      const players = coop.getAllPlayers();
      const playersKey = players.map((pl) => `${pl.userId}:${pl.playerName}:${pl.hero}:${pl.ready ? 1 : 0}:${pl.alive ? 1 : 0}:${pl.awaitingUpgrade ? 1 : 0}:${pl.hp}/${pl.maxHp}:${pl.kills || 0}:${inLobby ? 1 : 0}`).join('|');
      if (playersKey !== lastCoopPlayersKey) {
        lastCoopPlayersKey = playersKey;
        $('coop-players-list').innerHTML = players.map((pl) => {
          const isMe = pl.userId === myId;
          const isHostPl = pl.userId === coop.hostId;
          const heroDef = PLAYABLE_HEROES[pl.hero] || PLAYABLE_HEROES.COMMANDO;
          const statusStr = inLobby
            ? (isHostPl || pl.ready ? '✓ LISTO' : '⏳ ESPERANDO')
            : pl.awaitingUpgrade
              ? '⏳ ELIGIENDO MEJORA'
              : (pl.alive ? `${pl.hp}/${pl.maxHp} HP` : '💀 CAÍDO');
          const statusCls = inLobby
            ? (isHostPl || pl.ready ? 'emerald-text' : 'amber-text')
            : pl.awaitingUpgrade
              ? 'amber-text'
              : (pl.alive ? 'cyan-text' : 'crimson-text');
          return `
            <div class="rank-item ${isMe ? 'me' : ''}">
              <div>
                <strong>${String(pl.playerName || 'Soldado').replaceAll('<', '&lt;')}</strong>
                ${isHostPl ? '<span class="rarity-badge" style="background:#FFB300">HOST</span>' : ''}
                ${isMe ? '<span class="rarity-badge" style="background:#00E676">TÚ</span>' : ''}
                <div class="small-label muted-label">${heroDef.displayName} • ${pl.kills || 0} bajas equipo</div>
              </div>
              <strong class="${statusCls} small-label">${statusStr}</strong>
            </div>
          `;
        }).join('');
      }
    } else {
      lastCoopPlayersKey = '';
      $('coop-room-status-box').textContent =
        'Crea una sala en modo espera y comparte el código con amigos en otro celular o PC para empezar juntos desde Oleada 1 (sin cuenta obligatoria).';
    }
    if (coop.error) {
      const errEl = $('coop-error-msg');
      errEl.textContent = coop.error;
      errEl.className = 'small-label crimson-text';
      errEl.classList.remove('hidden');
    }
  }

  cloud.subscribe(() => {
    const uid = cloud.getActiveUserId();
    if (uid && uid !== hydratedUid) {
      hydrateAuthenticatedUser(uid);
      return;
    }
    if (sim.state.phase === 'PLAYING' || sim.state.phase === 'BRIEFING' || sim.state.showRegistry || sim.state.showSettings || sim.state.showCoopModal) {
      syncAllDom();
    }
  });

  // Initialize Firebase Auth (Google Sign-In required) & load cloud progress from users/{uid}
  await cloud.init();
  if (cloud.currentUser?.uid) {
    await hydrateAuthenticatedUser(cloud.currentUser.uid);
  }

  const inviteCode = normalizeRoomCode(new URLSearchParams(location.search).get('sala'));
  if (inviteCode.length >= 4) {
    $('coop-code-input').value = inviteCode;
    if (!$('coop-name-input').value) $('coop-name-input').value = getLocalPlayerName();
    sim.toggleCoopModal(true);
  }

  const LONG_IDLE_RESET_MS = 5 * 60 * 1000;
  let hiddenSinceMs = 0;

  function handleAppEnterBackground() {
    if (joyPointerId !== null) resetJoystick();
    if (firePointerId !== null) resetFireButton();
    if (mousePointerDown) {
      mousePointerDown = false;
      sim.setFiring(false);
    }
    sim.clearMovementAndFire();
    audioEngine.suspend();

    if (!sim.state.coopActive && cloud.currentUser) {
      scheduleSaveProgress(sim.state, true);
    }
    if (!hiddenSinceMs) {
      hiddenSinceMs = Date.now();
    }

    if (authFlowActive) return;
    const st = sim.state;
    const alreadyPausedInMenu =
      st.showSettings ||
      Boolean(st.activeLab) ||
      st.showRegistry ||
      st.showHeroSelect ||
      st.showCoopModal ||
      st.pendingUpgradeChoices.length > 0;
    if (st.phase === 'PLAYING' && !alreadyPausedInMenu) {
      sim.toggleSettings(true);
      syncAllDom();
      requestAnimationFrame(updateSettingsScrollbar);
    }
  }

  async function handleAppReturnForeground() {
    const elapsedHidden = hiddenSinceMs > 0 ? Date.now() - hiddenSinceMs : 0;
    hiddenSinceMs = 0;
    if (elapsedHidden >= LONG_IDLE_RESET_MS && sim.state.phase !== 'BRIEFING' && !authFlowActive) {
      if (coop.active) {
        await coop.leaveRoom();
        sim.setCoopSession({ active: false, role: null });
      }
      sim.resetToStartScreen();
      if (cloud.currentUser?.uid) {
        const saved = await cloud.loadPlayerProgress();
        if (saved) sim.applySavedProgress(saved);
      }
      syncAllDom();
      return;
    }
    audioEngine.resumeIfNeeded();
    syncAllDom();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') handleAppEnterBackground();
    else handleAppReturnForeground();
  });
  window.addEventListener('blur', () => {
    if (!authFlowActive && sim.state.phase === 'PLAYING') handleAppEnterBackground();
  });
  window.addEventListener('focus', () => {
    if (document.visibilityState === 'visible') handleAppReturnForeground();
  });
  window.addEventListener('pagehide', () => {
    handleAppEnterBackground();
    if (coop.active) coop.leaveRoom();
  });
  window.addEventListener('beforeunload', () => {
    if (!sim.state.coopActive && cloud.currentUser) {
      scheduleSaveProgress(sim.state, true);
    }
    if (coop.active) coop.leaveRoom();
  });

  window.__onAppBackgroundPause = () => handleAppEnterBackground();
  window.__onAppForegroundResume = () => { handleAppReturnForeground(); };
  window.__handleAndroidBack = () => {
    const st = sim.state;
    if (st.activeLab) sim.closeActiveLab();
    else if (st.showCoopModal) sim.toggleCoopModal(false);
    else if (st.showSettings) {
      sim.toggleSettings(false);
      audioEngine.resumeIfNeeded();
    } else if (st.showRegistry) sim.toggleRegistry(false);
    else if (st.showHeroSelect) sim.toggleHeroSelect(false);
    else if (st.showFullMap) sim.toggleFullMap();
    else return 'exit';
    syncAllDom();
    return 'handled';
  };

  syncAllDom();

  // Main 60fps animation & simulation loop
  let lastTs = performance.now();
  let hudTickAcc = 0;

  function frame(ts) {
    const dtMs = ts - lastTs;
    lastTs = ts;
    const nowWall = Date.now();

    const prevPhase = sim.state.phase;
    const prevKills = sim.state.enemiesDefeated;
    const prevWave = sim.state.waveNumber;
    const prevElems = sim.state.collectedElements.size;
    const prevUpgradesLen = sim.state.pendingUpgradeChoices.length;
    const prevPendingUpgCount = sim.state.pendingUpgradeCount;
    const prevNearby = sim.state.nearbyLab?.type || null;
    const prevHeroOpen = sim.state.showHeroSelect;
    const prevBanner = sim.state.bannerAnnouncement;
    const prevAlertActive = sim.state.upgradeAlertTimerMs > 0;
    const prevCoopUpgPaused = sim.state.coopUpgradePaused;

    if (sim.settings.controlMode === 'PC' && sim.settings.pcAimMode === 'MOUSE' && mouseScreen) {
      const cam = computeCameraView({
        viewW,
        viewH,
        worldWidth: sim.state.worldWidth,
        worldHeight: sim.state.worldHeight,
        playerX: sim.state.player.x,
        playerY: sim.state.player.y,
        settings: sim.settings,
      });
      const worldMouseX = cam.camX + mouseScreen.x / cam.cameraZoom;
      const worldMouseY = cam.camY + mouseScreen.y / cam.cameraZoom;
      sim.setManualAimAngle(Math.atan2(worldMouseY - sim.state.player.y, worldMouseX - sim.state.player.x));
    } else {
      sim.setManualAimAngle(null);
    }

    if (coop.active) {
      coop.interpolateRemotePlayers(dtMs);
      sim.setCoopRemotePlayers(coop.getRemotePlayers(nowWall));
    }

    sim.step(dtMs, nowWall);

    if (sim.isLocalInputBlocked()) {
      if (joyPointerId !== null) resetJoystick();
      if (firePointerId !== null) resetFireButton();
      if (mousePointerDown) {
        mousePointerDown = false;
        sim.setFiring(false);
      }
    }

    if (sim.state.upgradeAlertTimerMs > 0 && sim.state.pendingUpgradeChoices.length === 0) {
      const pct = Math.max(0, Math.min(100, (sim.state.upgradeAlertTimerMs / UPGRADE_ALERT_DURATION_MS) * 100));
      $('upgrade-incoming-bar').style.width = `${pct.toFixed(1)}%`;
    }

    if (coop.active) {
      const forceUpgradeSync =
        prevUpgradesLen !== sim.state.pendingUpgradeChoices.length ||
        prevCoopUpgPaused !== sim.state.coopUpgradePaused;
      coop.publishLocalPlayer(sim.state, getLocalPlayerName(), forceUpgradeSync);
      if (coop.isHost() && coop.status !== 'LOBBY') {
        coop.publishHostWorld(sim.state, forceUpgradeSync);
      }
    }

    renderWorld(worldCtx, viewW, viewH, sim.state, ts, sim.settings, { mouseScreen });
    if (sim.state.phase === 'PLAYING') {
      renderRadarMap(minimapCtx, minimapCanvas.width, minimapCanvas.height, sim.state, false);
    }

    hudTickAcc += dtMs;
    const importantChange =
      prevPhase !== sim.state.phase ||
      prevKills !== sim.state.enemiesDefeated ||
      prevWave !== sim.state.waveNumber ||
      prevElems !== sim.state.collectedElements.size ||
      prevUpgradesLen !== sim.state.pendingUpgradeChoices.length ||
      prevPendingUpgCount !== sim.state.pendingUpgradeCount ||
      prevAlertActive !== (sim.state.upgradeAlertTimerMs > 0) ||
      prevCoopUpgPaused !== sim.state.coopUpgradePaused ||
      prevNearby !== (sim.state.nearbyLab?.type || null) ||
      prevHeroOpen !== sim.state.showHeroSelect ||
      prevBanner !== sim.state.bannerAnnouncement;

    if (importantChange || hudTickAcc >= 110) {
      hudTickAcc = 0;
      syncAllDom();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

bootstrap();
