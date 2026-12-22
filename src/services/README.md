# Servicios Auxiliares (`src/services/`)

Clientes e integraciones técnicas sin dependencia de React ni de la interfaz visual, consumidos por los Controladores:

- `osmRoutingService.js` — Geocodificación (Nominatim/Photon) e invocación del cálculo de ruta por carretera en OpenStreetMap / OpenRouteService.
- `webPushService.js` — Registro del Service Worker, detección de instalación PWA en iOS/Android y suscripción VAPID.
- `imageCompressionService.js` — Redimensionado y compresión a `WebP` en el navegador antes de subir imágenes a Supabase Storage gratuito.
