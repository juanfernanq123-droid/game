import {
  FIREBASE_WEB_CONFIG,
  FIRESTORE_DATABASE_ID,
  isFirebaseWebConfigured,
} from '../firebase-config.js';

const LOCAL_SETTINGS_KEY = 'metalchem_settings_v1';
const COOP_TAB_UID_KEY = 'metalchem_coop_tab_uid_v1';

function sanitizeName(raw, fallback = 'Soldado Anónimo') {
  const cleaned = String(raw ?? '').trim().slice(0, 60);
  return cleaned || fallback;
}

function sanitizePhotoUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return null;
}

function clampInt(val, min, max, fallback = min) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampNum(val, min, max, fallback = min) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function getOrCreateTabCoopUid() {
  const randomSuffix = () => 'tab_' + Math.random().toString(36).slice(2, 10);
  try {
    if (typeof sessionStorage !== 'undefined') {
      let uid = sessionStorage.getItem(COOP_TAB_UID_KEY);
      if (!uid) {
        uid = randomSuffix();
        sessionStorage.setItem(COOP_TAB_UID_KEY, uid);
      }
      return uid;
    }
  } catch {
    // Ignore storage restriction
  }
  return randomSuffix();
}

export function loadLocalSettings() {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function saveLocalSettings(settings) {
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export class CloudSyncService {
  constructor() {
    this.mode = isFirebaseWebConfigured() ? 'firebase' : 'unconfigured';
    this.currentUser = null;
    this.tabUid = getOrCreateTabCoopUid();
    this.records = [];
    this.recordsError = null;
    this.recordsLoading = false;
    this.authError = null;
    this._listeners = new Set();

    // Firebase SDK handles
    this._fb = null;
    this._auth = null;
    this._db = null;
    this._unsubRanking = null;
    this._unsubAuth = null;
    this._pendingAndroidAuth = null;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit() {
    for (const fn of this._listeners) fn();
  }

  isSignedIn() {
    return Boolean(this.currentUser?.uid);
  }

  hasAndroidAuthBridge() {
    return Boolean(
      typeof window !== 'undefined' &&
      window.AndroidGoogleAuth &&
      typeof window.AndroidGoogleAuth.isAvailable === 'function' &&
      window.AndroidGoogleAuth.isAvailable()
    );
  }

  getActiveUserId() {
    return this.currentUser?.uid || null;
  }

  getCoopPlayerId() {
    return this.currentUser?.uid || this.tabUid;
  }

  getActiveUserLabel() {
    if (this.currentUser) {
      return (
        this.currentUser.displayName ||
        this.currentUser.email ||
        `Google (${this.currentUser.uid.slice(0, 6)})`
      );
    }
    return 'Sin sesión de Google';
  }

  getActiveUserPhotoUrl() {
    return sanitizePhotoUrl(this.currentUser?.photoURL);
  }

  _installAndroidBridgeCallback() {
    if (typeof window === 'undefined') return;
    window.__onAndroidGoogleAuthResult = (payload) => {
      let data = payload;
      if (typeof payload === 'string') {
        try {
          data = JSON.parse(payload);
        } catch {
          data = { ok: false, error: 'Respuesta inválida del puente de Google.' };
        }
      }
      const pending = this._pendingAndroidAuth;
      if (pending) {
        this._pendingAndroidAuth = null;
        clearTimeout(pending.timer);
        pending.resolve(data || { ok: false, error: 'Sin respuesta de Google.' });
      }
    };
  }

  _invokeAndroidBridge(methodName, timeoutMs = 60000) {
    if (!this.hasAndroidAuthBridge() || typeof window.AndroidGoogleAuth[methodName] !== 'function') {
      return Promise.resolve({ ok: false, error: 'Puente nativo de Google no disponible.' });
    }
    this._installAndroidBridgeCallback();
    if (this._pendingAndroidAuth) {
      clearTimeout(this._pendingAndroidAuth.timer);
      this._pendingAndroidAuth.resolve({ ok: false, cancelled: true });
      this._pendingAndroidAuth = null;
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this._pendingAndroidAuth?.resolve === resolve) {
          this._pendingAndroidAuth = null;
          resolve({ ok: false, error: 'Tiempo de espera agotado al conectar con Google.' });
        }
      }, timeoutMs);
      this._pendingAndroidAuth = { resolve, timer };
      try {
        window.AndroidGoogleAuth[methodName]();
      } catch (err) {
        clearTimeout(timer);
        this._pendingAndroidAuth = null;
        resolve({ ok: false, error: err?.message || 'Error al invocar Google Sign-In nativo.' });
      }
    });
  }

  async _signInWithAndroidBridge(silent = false) {
    if (!this._fb || !this._auth) {
      return { ok: false, error: 'Firebase Auth no inicializado.' };
    }
    const method = silent ? 'trySilentSignIn' : 'signIn';
    const timeoutMs = silent ? 2800 : 65000;
    const nativeRes = await this._invokeAndroidBridge(method, timeoutMs);
    if (!nativeRes?.ok || !nativeRes.idToken) {
      return {
        ok: false,
        cancelled: Boolean(nativeRes?.cancelled),
        error: nativeRes?.cancelled ? null : (nativeRes?.error || null),
      };
    }
    const { GoogleAuthProvider, signInWithCredential } = this._fb.authMod;
    const credential = GoogleAuthProvider.credential(nativeRes.idToken);
    const authResult = await signInWithCredential(this._auth, credential);
    this.currentUser = authResult.user;
    this.authError = null;
    this._startRankingListener();
    this._emit();
    return { ok: true, user: authResult.user };
  }

  async init() {
    if (this.mode !== 'firebase') {
      this.authError = 'Firebase no está configurado.';
      this.records = [];
      this.recordsLoading = false;
      this._emit();
      return;
    }

    try {
      const appMod = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
      const authMod = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
      const fsMod = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
      this._fb = { appMod, authMod, fsMod };

      const app = appMod.getApps().length
        ? appMod.getApps()[0]
        : appMod.initializeApp(FIREBASE_WEB_CONFIG);

      this._auth = authMod.getAuth(app);
      this._db = FIRESTORE_DATABASE_ID
        ? fsMod.getFirestore(app, FIRESTORE_DATABASE_ID)
        : fsMod.getFirestore(app);

      this._installAndroidBridgeCallback();

      try {
        await authMod.getRedirectResult(this._auth);
      } catch (err) {
        if (err?.code && err.code !== 'auth/no-auth-event') {
          this.authError = err.message || 'No se pudo completar el inicio con Google.';
        }
      }

      await new Promise((resolve) => {
        let resolved = false;
        this._unsubAuth = authMod.onAuthStateChanged(this._auth, (user) => {
          this.currentUser = user || null;
          if (user) this.authError = null;
          this._startRankingListener();
          this._emit();
          if (!resolved) {
            resolved = true;
            resolve();
          }
        });
      });

      if (!this.currentUser && this.hasAndroidAuthBridge()) {
        await this._signInWithAndroidBridge(true).catch(() => {});
      }
    } catch (err) {
      console.error('Error inicializando Firebase Auth / Firestore:', err);
      this.authError = err?.message || 'No se pudo conectar con Firebase.';
      this.records = [];
      this.recordsLoading = false;
      this._emit();
    }
  }

  async signInWithGoogle() {
    if (!this._fb || !this._auth) {
      return { ok: false, error: 'Servicio de autenticación con Google aún no disponible.' };
    }
    this.authError = null;

    if (this.hasAndroidAuthBridge()) {
      try {
        const res = await this._signInWithAndroidBridge(false);
        if (!res.ok && res.error) {
          this.authError = res.error;
          this._emit();
        }
        return res;
      } catch (err) {
        const msg = err?.message || 'Error al autenticar con Google en Android.';
        this.authError = msg;
        this._emit();
        return { ok: false, error: msg };
      }
    }

    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = this._fb.authMod;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await signInWithPopup(this._auth, provider);
      this.currentUser = res.user;
      this.authError = null;
      this._startRankingListener();
      this._emit();
      return { ok: true, user: res.user };
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/web-storage-unsupported'
      ) {
        await signInWithRedirect(this._auth, provider);
        return { ok: true, redirected: true };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, cancelled: true };
      }
      const msg = err?.message || 'Error al iniciar sesión con Google';
      this.authError = msg;
      this._emit();
      return { ok: false, error: msg };
    }
  }

  async signOut() {
    this._stopRankingListener();
    this.records = [];
    this.recordsError = null;
    this.recordsLoading = false;
    if (this._auth && this._fb) {
      await this._fb.authMod.signOut(this._auth);
    }
    if (this.hasAndroidAuthBridge() && typeof window.AndroidGoogleAuth.signOut === 'function') {
      try {
        window.AndroidGoogleAuth.signOut();
      } catch {
        // Ignore bridge sign-out error
      }
    }
    this.currentUser = null;
    this._emit();
  }

  _stopRankingListener() {
    if (this._unsubRanking) {
      this._unsubRanking();
      this._unsubRanking = null;
    }
  }

  _startRankingListener() {
    this._stopRankingListener();
    if (!this._db || !this._fb || !this.currentUser) {
      this.records = [];
      this.recordsLoading = false;
      this.recordsError = null;
      this._emit();
      return;
    }

    const { collection, query, where, orderBy, limit, onSnapshot } = this._fb.fsMod;
    this.recordsLoading = true;
    this.recordsError = null;
    this._emit();

    const q = query(
      collection(this._db, 'leaderboard'),
      where('score', '>=', 0),
      orderBy('score', 'desc'),
      limit(100)
    );

    this._unsubRanking = onSnapshot(
      q,
      (snap) => {
        this.recordsLoading = false;
        this.recordsError = null;
        this.records = snap.docs.map((dSnap) => {
          const d = dSnap.data() || {};
          const uid = d.uid || dSnap.id;
          const displayName = sanitizeName(d.displayName, 'Soldado');
          return {
            id: dSnap.id,
            uid,
            userId: uid,
            displayName,
            playerName: displayName,
            photoURL: sanitizePhotoUrl(d.photoURL),
            score: clampInt(d.score, 0, 100000000, 0),
            zombiesKilled: clampInt(d.zombiesKilled, 0, 1000000, 0),
            waveReached: clampInt(d.waveReached, 1, 10000, 1),
            elementsUnlocked: clampInt(d.elementsUnlocked, 0, 118, 0),
            updatedAt: d.updatedAt || null,
          };
        });
        this._emit();
      },
      (err) => {
        this.recordsLoading = false;
        this.recordsError = err?.message || 'Error al cargar el ranking global en tiempo real';
        this._emit();
      }
    );
  }

  async loadPlayerProgress() {
    const uid = this.getActiveUserId();
    if (!uid || !this._db || !this._fb) {
      return null;
    }
    try {
      const { doc, getDoc } = this._fb.fsMod;
      const ref = doc(this._db, 'users', uid);
      const snap = await getDoc(ref);
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      console.warn('Error cargando progreso en Firestore (users/{uid}):', err);
      return null;
    }
  }

  async savePlayerProgress(payload) {
    const uid = this.getActiveUserId();
    if (!uid || !this._db || !this._fb) {
      return { ok: false, requiresAuth: true, error: 'Inicia sesión con Google para guardar tu progreso.' };
    }
    try {
      const { doc, setDoc, serverTimestamp } = this._fb.fsMod;
      const ref = doc(this._db, 'users', uid);
      const cleanRecord = {
        uid,
        displayName: sanitizeName(this.currentUser?.displayName || this.currentUser?.email, 'Soldado'),
        photoURL: sanitizePhotoUrl(this.currentUser?.photoURL),
        collectedElements: Array.isArray(payload?.collectedElements)
          ? [...new Set(payload.collectedElements.map((s) => String(s)).filter(Boolean))].slice(0, 118)
          : [],
        currentWave: clampInt(payload?.currentWave, 1, 10000, 1),
        bossesDefeatedCount: clampInt(payload?.bossesDefeatedCount, 0, 1000, 0),
        lastClearedBossWave: clampInt(payload?.lastClearedBossWave, 0, 10000, 0),
        score: clampInt(payload?.score, 0, 100000000, 0),
        enemiesDefeated: clampInt(payload?.enemiesDefeated, 0, 1000000, 0),
        upgradeTier: clampInt(payload?.upgradeTier, 0, 500, 0),
        nextUpgradeKillsTarget: clampInt(payload?.nextUpgradeKillsTarget, 1, 1000000, 12),
        speedMultiplier: clampNum(payload?.speedMultiplier, 1.0, 2.5, 1.0),
        damageMultiplier: clampNum(payload?.damageMultiplier, 0.5, 3.0, 1.0),
        fireRateMultiplier: clampNum(payload?.fireRateMultiplier, 0.4, 2.5, 1.0),
        luckBonus: clampNum(payload?.luckBonus, 0.0, 0.65, 0.0),
        bonusMaxHp: clampInt(payload?.bonusMaxHp, 0, 500, 0),
        shield: clampInt(payload?.shield, 0, 120, 0),
        bulletSizeMultiplier: clampNum(payload?.bulletSizeMultiplier, 1.0, 3.0, 1.0),
        multiShotCount: clampInt(payload?.multiShotCount, 1, 5, 1),
        pierceChance: clampNum(payload?.pierceChance, 0.0, 0.95, 0.0),
        daltonShotCount: clampInt(payload?.daltonShotCount, 3, 5, 3),
        daltonShieldCooldownReductionMs: clampInt(payload?.daltonShieldCooldownReductionMs, 0, 25000, 0),
        schroCatCount: clampInt(payload?.schroCatCount, 1, 3, 1),
        schroBlastScale: clampNum(payload?.schroBlastScale, 1.0, 2.5, 1.0),
        schroTrackingBoost: clampNum(payload?.schroTrackingBoost, 1.0, 2.5, 1.0),
        bohrElectronCount: clampInt(payload?.bohrElectronCount, 4, 7, 4),
        bohrSpinBoost: clampNum(payload?.bohrSpinBoost, 1.0, 2.5, 1.0),
        bohrBoltCount: clampInt(payload?.bohrBoltCount, 2, 4, 2),
        nobelVolleyCount: clampInt(payload?.nobelVolleyCount, 1, 3, 1),
        nobelBlastScale: clampNum(payload?.nobelBlastScale, 1.0, 2.5, 1.0),
        ferHeartCount: clampInt(payload?.ferHeartCount, 3, 5, 3),
        ferHeartPower: clampNum(payload?.ferHeartPower, 1.0, 2.5, 1.0),
        pendingUpgradeCount: clampInt(payload?.pendingUpgradeCount, 0, 50, 0),
        acquiredUpgrades: Array.isArray(payload?.acquiredUpgrades)
          ? payload.acquiredUpgrades.map((u) => String(u)).slice(0, 200)
          : [],
        unlockedBossHeroes: Array.isArray(payload?.unlockedBossHeroes)
          ? [...new Set(payload.unlockedBossHeroes.map((h) => String(h)))].slice(0, 10)
          : [],
        activeHero: String(payload?.activeHero || 'COMMANDO').slice(0, 32) || 'COMMANDO',
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, cleanRecord, { merge: true });
      return { ok: true };
    } catch (err) {
      console.warn('Error guardando progreso en Firestore (users/{uid}):', err);
      return { ok: false, error: err?.message || 'Error guardando progreso en Firestore' };
    }
  }

  async syncRealtimeGlobalRank({ fallbackPlayerName, zombiesKilled, waveReached, score, elementsUnlocked }) {
    const uid = this.getActiveUserId();
    if (!uid || !this._db || !this._fb) {
      return { ok: false, requiresAuth: true };
    }

    const cleanFallback = sanitizeName(
      fallbackPlayerName || this.currentUser?.displayName || this.currentUser?.email,
      `Soldado ${uid.slice(0, 5)}`
    );
    const cleanPhoto = sanitizePhotoUrl(this.currentUser?.photoURL);
    const cleanScore = clampInt(score, 0, 100000000, 0);
    const cleanKills = clampInt(zombiesKilled, 0, 1000000, 0);
    const cleanWave = clampInt(waveReached, 1, 10000, 1);
    const cleanElems = clampInt(elementsUnlocked, 0, 118, 0);

    try {
      const { doc, runTransaction, serverTimestamp } = this._fb.fsMod;
      const ref = doc(this._db, 'leaderboard', uid);
      await runTransaction(this._db, async (tx) => {
        const snap = await tx.get(ref);
        const prev = snap.exists() ? snap.data() || {} : {};
        const prevName = prev.displayName;
        const prevScore = clampInt(prev.score, 0, 100000000, 0);
        const prevKills = clampInt(prev.zombiesKilled, 0, 1000000, 0);
        const prevWave = clampInt(prev.waveReached, 1, 10000, 1);
        const prevElems = clampInt(prev.elementsUnlocked, 0, 118, 0);

        const effectiveName = prevName && String(prevName).trim()
          ? sanitizeName(prevName, cleanFallback)
          : cleanFallback;

        const data = {
          uid,
          displayName: effectiveName,
          photoURL: cleanPhoto || sanitizePhotoUrl(prev.photoURL),
          score: Math.max(prevScore, cleanScore),
          zombiesKilled: Math.max(prevKills, cleanKills),
          waveReached: Math.max(prevWave, cleanWave),
          elementsUnlocked: Math.max(prevElems, cleanElems),
          updatedAt: serverTimestamp(),
        };
        if (!snap.exists()) {
          data.createdAt = serverTimestamp();
        }
        tx.set(ref, data, { merge: true });
      });
      return { ok: true };
    } catch (err) {
      console.warn('Error sincronizando leaderboard Firestore:', err);
      return { ok: false, error: err?.message || 'Error sincronizando ranking' };
    }
  }

  async renameGlobalRankPlayer({ newName, zombiesKilled, waveReached, score, elementsUnlocked }) {
    const uid = this.getActiveUserId();
    if (!uid || !this._db || !this._fb) {
      return {
        ok: false,
        requiresAuth: true,
        error: 'Inicia sesión con Google para aparecer y editar tu perfil en el ranking global.',
      };
    }

    const cleanName = sanitizeName(newName, '');
    if (!cleanName) {
      return { ok: false, error: 'Ingresa un nombre válido para el ranking.' };
    }

    const cleanPhoto = sanitizePhotoUrl(this.currentUser?.photoURL);
    const cleanScore = clampInt(score, 0, 100000000, 0);
    const cleanKills = clampInt(zombiesKilled, 0, 1000000, 0);
    const cleanWave = clampInt(waveReached, 1, 10000, 1);
    const cleanElems = clampInt(elementsUnlocked, 0, 118, 0);

    try {
      const { doc, runTransaction, serverTimestamp } = this._fb.fsMod;
      const ref = doc(this._db, 'leaderboard', uid);
      await runTransaction(this._db, async (tx) => {
        const snap = await tx.get(ref);
        const prev = snap.exists() ? snap.data() || {} : {};
        const prevScore = clampInt(prev.score, 0, 100000000, 0);
        const prevKills = clampInt(prev.zombiesKilled, 0, 1000000, 0);
        const prevWave = clampInt(prev.waveReached, 1, 10000, 1);
        const prevElems = clampInt(prev.elementsUnlocked, 0, 118, 0);

        const data = {
          uid,
          displayName: cleanName,
          photoURL: cleanPhoto || sanitizePhotoUrl(prev.photoURL),
          score: Math.max(prevScore, cleanScore),
          zombiesKilled: Math.max(prevKills, cleanKills),
          waveReached: Math.max(prevWave, cleanWave),
          elementsUnlocked: Math.max(prevElems, cleanElems),
          updatedAt: serverTimestamp(),
        };
        if (!snap.exists()) {
          data.createdAt = serverTimestamp();
        }
        tx.set(ref, data, { merge: true });
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'Error al actualizar nombre en Firestore' };
    }
  }
}
