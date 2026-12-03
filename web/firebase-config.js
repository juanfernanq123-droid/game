// Configuración Firebase Web para MetalChem PWA
// Copia tus credenciales Web desde Firebase Console -> Configuración del proyecto -> Tus apps -> App Web.
// Mientras projectId / apiKey estén vacíos, la PWA funcionará automáticamente en Modo Local (localStorage).

const LOCAL_FB_CONFIG_KEY = 'metalchem_firebase_web_config_v1';

function loadSavedWebConfig() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_FB_CONFIG_KEY);
      if (raw) return JSON.parse(raw) || {};
    }
  } catch {
    // Ignore storage restriction
  }
  return {};
}

export function saveFirebaseWebConfig(cfg) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_FB_CONFIG_KEY, JSON.stringify(cfg || {}));
    }
  } catch {
    // Ignore storage restriction
  }
}

const savedConfig = loadSavedWebConfig();
const runtimeConfig = typeof window !== 'undefined' && window.METALCHEM_FIREBASE_CONFIG
  ? window.METALCHEM_FIREBASE_CONFIG
  : {};

export const FIREBASE_WEB_CONFIG = {
  apiKey: runtimeConfig.apiKey || savedConfig.apiKey || '',
  authDomain: runtimeConfig.authDomain || savedConfig.authDomain || 'gen-lang-client-0328622902.firebaseapp.com',
  projectId: runtimeConfig.projectId || savedConfig.projectId || 'gen-lang-client-0328622902',
  storageBucket: runtimeConfig.storageBucket || savedConfig.storageBucket || 'gen-lang-client-0328622902.firebasestorage.app',
  messagingSenderId: runtimeConfig.messagingSenderId || savedConfig.messagingSenderId || '809546799921',
  appId: runtimeConfig.appId || savedConfig.appId || '',
};

export const FIRESTORE_DATABASE_ID =
  runtimeConfig.databaseId || savedConfig.databaseId || 'ai-studio-android-metalche-7e77b559-1b3d-4c4e-ac14-9cd5aee897fd';

export function isFirebaseWebConfigured() {
  return Boolean(
    FIREBASE_WEB_CONFIG.apiKey &&
    FIREBASE_WEB_CONFIG.authDomain &&
    FIREBASE_WEB_CONFIG.projectId &&
    FIREBASE_WEB_CONFIG.appId
  );
}
