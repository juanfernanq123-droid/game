// Configuración Firebase Web para MetalChem PWA
// Copia tus credenciales Web desde Firebase Console -> Configuración del proyecto -> Tus apps -> App Web.
// Mientras projectId / apiKey estén vacíos, la PWA funcionará automáticamente en Modo Local (localStorage).

const runtimeConfig = typeof window !== 'undefined' && window.METALCHEM_FIREBASE_CONFIG
  ? window.METALCHEM_FIREBASE_CONFIG
  : {};

export const FIREBASE_WEB_CONFIG = {
  apiKey: runtimeConfig.apiKey || '',
  authDomain: runtimeConfig.authDomain || '',
  projectId: runtimeConfig.projectId || '',
  storageBucket: runtimeConfig.storageBucket || '',
  messagingSenderId: runtimeConfig.messagingSenderId || '',
  appId: runtimeConfig.appId || '',
};

export const FIRESTORE_DATABASE_ID =
  runtimeConfig.databaseId || 'ai-studio-android-metalche-7e77b559-1b3d-4c4e-ac14-9cd5aee897fd';

export function isFirebaseWebConfigured() {
  return Boolean(
    FIREBASE_WEB_CONFIG.apiKey &&
    FIREBASE_WEB_CONFIG.authDomain &&
    FIREBASE_WEB_CONFIG.projectId &&
    FIREBASE_WEB_CONFIG.appId
  );
}
