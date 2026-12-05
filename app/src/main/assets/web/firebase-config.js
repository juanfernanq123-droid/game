// Configuración Firebase Web y Android WebView para MetalChem
// Las credenciales públicas del proyecto Firebase apuntan a la base de datos dedicada del proyecto.

const runtimeConfig = typeof window !== 'undefined' && window.METALCHEM_FIREBASE_CONFIG
  ? window.METALCHEM_FIREBASE_CONFIG
  : {};

export const FIREBASE_WEB_CONFIG = {
  apiKey: runtimeConfig.apiKey || 'AIzaSyBXVrF796Rl0EwYdruKzCM4coHNjMFYJfc',
  authDomain: runtimeConfig.authDomain || 'gen-lang-client-0328622902.firebaseapp.com',
  projectId: runtimeConfig.projectId || 'gen-lang-client-0328622902',
  storageBucket: runtimeConfig.storageBucket || 'gen-lang-client-0328622902.firebasestorage.app',
  messagingSenderId: runtimeConfig.messagingSenderId || '809546799921',
  appId: runtimeConfig.appId || '',
};

export const FIRESTORE_DATABASE_ID =
  runtimeConfig.databaseId || 'ai-studio-android-metalche-7e77b559-1b3d-4c4e-ac14-9cd5aee897fd';

export function isFirebaseWebConfigured() {
  return Boolean(
    FIREBASE_WEB_CONFIG.apiKey &&
    FIREBASE_WEB_CONFIG.authDomain &&
    FIREBASE_WEB_CONFIG.projectId
  );
}
