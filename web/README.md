# MetalChem Web / PWA (iPhone Safari + PC)

Versión web progresiva (PWA) independiente de Android/Gradle construida con HTML5, CSS3, ES Modules y Canvas 2D.

## Ejecutar en local

Desde la raíz del repositorio:

```bash
npx serve web
# o con Python:
python3 -m http.server 8080 --directory web
```

Abre la URL en Safari en tu iPhone (en red local o publicada en HTTPS en Vercel / Netlify / Firebase Hosting / GitHub Pages) y pulsa **Compartir → Agregar a pantalla de inicio**.

## Conectar al mismo Ranking y Progreso en la Nube (Firebase)

La PWA incluye modo local (`localStorage`) listo por defecto. Para compartir el ranking en tiempo real (`/ranking`) y el progreso (`/users/{uid}/progress/current`) con tu app Android:

1. Entra a **Firebase Console** del proyecto `gen-lang-client-0328622902` → **Configuración del proyecto** → **Agregar app Web (`</>`)**.
2. Habilita **Google** en **Authentication → Sign-in method** y agrega tu dominio web en **Authorized domains**.
3. Completa `web/firebase-config.js` (o define `window.METALCHEM_FIREBASE_CONFIG`) con:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`
   - `databaseId` (`ai-studio-android-metalche-7e77b559-1b3d-4c4e-ac14-9cd5aee897fd`)
