import {
  FIREBASE_WEB_CONFIG,
  FIRESTORE_DATABASE_ID,
  isFirebaseWebConfigured,
} from '../firebase-config.js';

const LOCAL_SETTINGS_KEY = 'metalchem_settings_v1';
const LOCAL_PROGRESS_KEY = 'metalchem_progress_v1';
const LOCAL_RANKING_KEY = 'metalchem_ranking_v1';
const LOCAL_UID_KEY = 'metalchem_local_uid_v1';
const COOP_TAB_UID_KEY = 'metalchem_coop_tab_uid_v1';

function sanitizeName(raw, fallback = 'Soldado Anónimo') {
  const cleaned = String(raw ?? '').trim().slice(0, 40);
  return cleaned || fallback;
}

function getOrCreateLocalUid() {
  try {
    let uid = localStorage.getItem(LOCAL_UID_KEY);
    if (!uid) {
      uid = 'local_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(LOCAL_UID_KEY, uid);
    }
    return uid;
  } catch {
    return 'local_player';
  }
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
    this.mode = isFirebaseWebConfigured() ? 'firebase' : 'local';
    this.currentUser = null;
    this.localUid = getOrCreateLocalUid();
    this.tabUid = getOrCreateTabCoopUid();
    this.records = [];
    this.recordsError = null;
    this.recordsLoading = true;
    this._listeners = new Set();

    // Firebase SDK handles (loaded lazily only when configured)
    this._fb = null;
    this._auth = null;
    this._db = null;
    this._unsubRanking = null;
    this._unsubAuth = null;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit() {
    for (const fn of this._listeners) fn();
  }

  getActiveUserId() {
    return this.currentUser?.uid || this.localUid;
  }

  getCoopPlayerId() {
    return this.currentUser?.uid || this.tabUid;
  }

  getActiveUserLabel() {
    if (this.currentUser) {
      return this.currentUser.email || this.currentUser.displayName || `Cuenta (${this.currentUser.uid.slice(0, 6)})`;
    }
    return this.mode === 'firebase' ? 'Modo Local (sin sesión Google)' : 'Modo Local (navegador)';
  }

  async init() {
    if (this.mode === 'firebase') {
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

        try {
          await authMod.getRedirectResult(this._auth);
        } catch {
          // Ignore redirect error if user canceled
        }

        await new Promise((resolve) => {
          let resolved = false;
          this._unsubAuth = authMod.onAuthStateChanged(this._auth, (user) => {
            this.currentUser = user || null;
            this._startRankingListener();
            this._emit();
            if (!resolved) {
              resolved = true;
              resolve();
            }
          });
        });
        return;
      } catch (err) {
        console.warn('No se pudo iniciar Firebase Web, usando Modo Local:', err);
        this.mode = 'local';
      }
    }

    this._loadLocalRanking();
    this.recordsLoading = false;
    this._emit();
  }

  async signInWithGoogle() {
    if (this.mode !== 'firebase' || !this._fb || !this._auth) {
      return { ok: false, error: 'Firebase Web no configurado. Revisa web/firebase-config.js.' };
    }
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = this._fb.authMod;
    const provider = new GoogleAuthProvider();
    try {
      const res = await signInWithPopup(this._auth, provider);
      this.currentUser = res.user;
      this._startRankingListener();
      this._emit();
      return { ok: true, user: res.user };
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(this._auth, provider);
        return { ok: true, redirected: true };
      }
      return { ok: false, error: err?.message || 'Error al iniciar sesión con Google' };
    }
  }

  async signOut() {
    if (this.mode === 'firebase' && this._auth && this._fb) {
      await this._fb.authMod.signOut(this._auth);
      this.currentUser = null;
      this._startRankingListener();
      this._emit();
    }
  }

  _startRankingListener() {
    if (this._unsubRanking) {
      this._unsubRanking();
      this._unsubRanking = null;
    }
    if (this.mode !== 'firebase' || !this._db || !this._fb || !this.currentUser) {
      this._loadLocalRanking();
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
      collection(this._db, 'ranking'),
      where('zombiesKilled', '>=', 0),
      orderBy('zombiesKilled', 'desc'),
      limit(100)
    );

    this._unsubRanking = onSnapshot(
      q,
      (snap) => {
        this.recordsLoading = false;
        this.recordsError = null;
        this.records = snap.docs.map((doc) => {
          const d = doc.data() || {};
          return {
            id: doc.id,
            userId: d.userId || doc.id,
            playerName: sanitizeName(d.playerName, 'Soldado'),
            zombiesKilled: Number(d.zombiesKilled || 0),
            waveReached: Math.max(1, Number(d.waveReached || 1)),
            score: Number(d.score || 0),
            elementsUnlocked: Number(d.elementsUnlocked || 0),
          };
        });
        this._emit();
      },
      (err) => {
        this.recordsLoading = false;
        this.recordsError = err?.message || 'Error al cargar el ranking en la nube';
        this._emit();
      }
    );
  }

  _loadLocalRanking() {
    try {
      const raw = localStorage.getItem(LOCAL_RANKING_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        this.records = parsed.sort((a, b) => b.zombiesKilled - a.zombiesKilled);
        return;
      }
    } catch {
      // Ignore parse errors
    }
    this.records = [];
  }

  _saveLocalRanking(list) {
    this.records = [...list].sort((a, b) => b.zombiesKilled - a.zombiesKilled).slice(0, 100);
    try {
      localStorage.setItem(LOCAL_RANKING_KEY, JSON.stringify(this.records));
    } catch {
      // Ignore storage errors
    }
    this._emit();
  }

  async loadPlayerProgress() {
    const uid = this.getActiveUserId();
    if (this.mode === 'firebase' && this._db && this._fb && this.currentUser) {
      try {
        const { doc, getDoc } = this._fb.fsMod;
        const ref = doc(this._db, 'users', uid, 'progress', 'current');
        const snap = await getDoc(ref);
        if (snap.exists()) return snap.data();
      } catch (err) {
        console.warn('Error cargando progreso en Firestore:', err);
      }
    }

    try {
      const raw = localStorage.getItem(`${LOCAL_PROGRESS_KEY}_${uid}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async savePlayerProgress(payload) {
    const uid = this.getActiveUserId();
    const record = { ...payload, userId: uid, updatedAt: Date.now() };
    try {
      localStorage.setItem(`${LOCAL_PROGRESS_KEY}_${uid}`, JSON.stringify(record));
    } catch {
      // Ignore storage error
    }

    if (this.mode === 'firebase' && this._db && this._fb && this.currentUser) {
      try {
        const { doc, setDoc, serverTimestamp } = this._fb.fsMod;
        const ref = doc(this._db, 'users', uid, 'progress', 'current');
        await setDoc(ref, { ...record, updatedAt: serverTimestamp() }, { merge: true });
      } catch (err) {
        console.warn('Error guardando progreso en Firestore:', err);
      }
    }
  }

  async syncRealtimeGlobalRank({ fallbackPlayerName, zombiesKilled, waveReached, score, elementsUnlocked }) {
    const uid = this.getActiveUserId();
    const cleanFallback = sanitizeName(fallbackPlayerName, `Soldado ${uid.slice(0, 5)}`);

    if (this.mode === 'firebase' && this._db && this._fb && this.currentUser) {
      try {
        const { doc, runTransaction, serverTimestamp } = this._fb.fsMod;
        const ref = doc(this._db, 'ranking', uid);
        await runTransaction(this._db, async (tx) => {
          const snap = await tx.get(ref);
          const prevName = snap.exists() ? snap.data()?.playerName : null;
          const prevKills = snap.exists() ? Number(snap.data()?.zombiesKilled || 0) : 0;
          const prevWave = snap.exists() ? Number(snap.data()?.waveReached || 1) : 1;
          const prevScore = snap.exists() ? Number(snap.data()?.score || 0) : 0;
          const prevElems = snap.exists() ? Number(snap.data()?.elementsUnlocked || 0) : 0;

          const effectiveName = prevName && String(prevName).trim() ? String(prevName).trim() : cleanFallback;
          const data = {
            userId: uid,
            playerName: effectiveName,
            zombiesKilled: Math.max(prevKills, zombiesKilled),
            waveReached: Math.max(prevWave, waveReached),
            score: Math.max(prevScore, score),
            elementsUnlocked: Math.max(prevElems, elementsUnlocked),
            updatedAt: serverTimestamp(),
          };
          if (!snap.exists()) data.createdAt = serverTimestamp();
          tx.set(ref, data, { merge: true });
        });
        return;
      } catch (err) {
        console.warn('Error sincronizando ranking Firestore:', err);
      }
    }

    // LocalStorage fallback ranking
    const list = [...this.records];
    const idx = list.findIndex((r) => r.userId === uid);
    const prev = idx >= 0 ? list[idx] : null;
    const entry = {
      id: uid,
      userId: uid,
      playerName: prev?.playerName?.trim() ? prev.playerName : cleanFallback,
      zombiesKilled: Math.max(prev?.zombiesKilled || 0, zombiesKilled),
      waveReached: Math.max(prev?.waveReached || 1, waveReached),
      score: Math.max(prev?.score || 0, score),
      elementsUnlocked: Math.max(prev?.elementsUnlocked || 0, elementsUnlocked),
    };
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    this._saveLocalRanking(list);
  }

  async renameGlobalRankPlayer({ newName, zombiesKilled, waveReached, score, elementsUnlocked }) {
    const cleanName = sanitizeName(newName, '');
    if (!cleanName) {
      return { ok: false, error: 'Ingresa un nombre válido para el ranking.' };
    }
    const uid = this.getActiveUserId();

    if (this.mode === 'firebase' && this._db && this._fb && this.currentUser) {
      try {
        const { doc, runTransaction, serverTimestamp } = this._fb.fsMod;
        const ref = doc(this._db, 'ranking', uid);
        await runTransaction(this._db, async (tx) => {
          const snap = await tx.get(ref);
          const prevKills = snap.exists() ? Number(snap.data()?.zombiesKilled || 0) : 0;
          const prevWave = snap.exists() ? Number(snap.data()?.waveReached || 1) : 1;
          const prevScore = snap.exists() ? Number(snap.data()?.score || 0) : 0;
          const prevElems = snap.exists() ? Number(snap.data()?.elementsUnlocked || 0) : 0;

          const data = {
            userId: uid,
            playerName: cleanName,
            zombiesKilled: Math.max(prevKills, zombiesKilled),
            waveReached: Math.max(prevWave, waveReached),
            score: Math.max(prevScore, score),
            elementsUnlocked: Math.max(prevElems, elementsUnlocked),
            updatedAt: serverTimestamp(),
          };
          if (!snap.exists()) data.createdAt = serverTimestamp();
          tx.set(ref, data, { merge: true });
        });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err?.message || 'Error al actualizar nombre en Firestore' };
      }
    }

    const list = [...this.records];
    const idx = list.findIndex((r) => r.userId === uid);
    const prev = idx >= 0 ? list[idx] : null;
    const entry = {
      id: uid,
      userId: uid,
      playerName: cleanName,
      zombiesKilled: Math.max(prev?.zombiesKilled || 0, zombiesKilled),
      waveReached: Math.max(prev?.waveReached || 1, waveReached),
      score: Math.max(prev?.score || 0, score),
      elementsUnlocked: Math.max(prev?.elementsUnlocked || 0, elementsUnlocked),
    };
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    this._saveLocalRanking(list);
    return { ok: true };
  }
}
