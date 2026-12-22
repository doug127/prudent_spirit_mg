# 01. Arquitectura, Tecnologías y Patrón MVC

## 1. Stack Tecnológico (100% Capa Gratuita)

La selección tecnológica responde a tres restricciones innegociables del proyecto: **compatibilidad en Android y iPhone**, **cero vistas de PC (100% Mobile-First)** y **despliegue/operación gratuita**.

| Capa | Tecnología Elegida | Rol en MG-Biker | Plan / Costo |
| :--- | :--- | :--- | :--- |
| **Frontend & PWA** | **React 19 + TypeScript + Vite** (`vite-plugin-pwa`, gestor **`pnpm`**) | SPA reactiva tipada instalable en pantalla de inicio en Android y iPhone, caché offline y Service Worker. | Open Source ($0) |
| **Estilos Mobile-First** | **Tailwind CSS** + **Lucide Icons** | Diseño táctil vertical exclusivo para smartphones, modo oscuro de alto contraste para exteriores. | Open Source ($0) |
| **BaaS y Base de Datos** | **Supabase** (PostgreSQL) | Base de datos relacional, API REST/Realtime automática, Autenticación, Storage y Seguridad RLS. | Free Tier ($0) |
| **Lógica Serverless** | **Supabase Edge Functions** (Deno/TS) | Envío de notificaciones Web Push firmadas (VAPID) y proxy seguro hacia API de rutas OSM. | Free Tier (500k/mes - $0) |
| **Mapas y Geocoding** | **OpenStreetMap + Leaflet** + **Nominatim / Photon** | Renderizado táctil del mapa y búsqueda de direcciones/puntos de partida y llegada. | Open Source / Gratis ($0) |
| **Motor de Ruteo (Km)** | **OpenRouteService API** (basado en OSM) / **OSRM** | Cálculo exacto de distancia en km por carretera, polilínea de la ruta y paradas intermedias. | Free Tier (2,000 rutas/día - $0) |
| **Notificaciones Push** | **Web Push API (VAPID)** + Service Worker | Alertas nativas al celular en Android (Chrome) e iPhone (Safari PWA iOS 16.4+). | Estándar Web ($0) |
| **Hosting / Despliegue** | **Vercel** o **Cloudflare Pages** | Despliegue continuo desde GitHub con HTTPS automático y CDN global. | Free Tier ($0) |
| **Keep-Alive Gratuito** | **GitHub Actions** (Cron semanal) | Ping ligero programado para evitar que el proyecto gratuito de Supabase entre en pausa tras 7 días sin uso. | Free Tier ($0) |

---

## 2. Estrategia Mobile-First Exclusiva (Android & iPhone, Sin PC)

1. **Bloqueo de Experiencia Móvil (`App Shell`):**
   - No se desarrollarán menús laterales de escritorio, tablas anchas ni grillas multicolumna para PC.
   - El contenedor raíz de la aplicación tendrá `max-width: 430px; margin: 0 auto; min-height: 100dvh;` sobre un fondo neutro oscuro. Si un soporte técnico o usuario llega a abrir el enlace en un monitor, verá exactamente la carcasa vertical del teléfono.
   - Uso de unidades `100dvh` (*Dynamic Viewport Height*) y variables CSS `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` para respetar el *notch*, la *Dynamic Island* y la barra inferior de gestos de iPhone y Android modernos.
2. **Ergonomía para Motociclistas:**
   - Navegación principal fija en la parte inferior (**Bottom Tab Bar**) alcanzable con el pulgar.
   - Áreas táctiles mínimas de `48px` de altura y contraste elevado legible bajo luz de día.
   - Formularios asistidos con selectores en hoja inferior (*Bottom Sheets*) en lugar de modales pequeños o desplegables complejos.
3. **Compatibilidad PWA y Push en iPhone vs. Android:**
   - **Android:** Permite instalar la PWA con un banner directo (*BeforeInstallPrompt*) y activar notificaciones push de inmediato.
   - **iPhone (iOS 16.4 o superior):** Apple exige que el usuario pulse el botón **Compartir -> "Agregar a pantalla de inicio"** en Safari antes de poder recibir notificaciones Web Push. La app detectará automáticamente si corre en Safari de iPhone sin instalar y mostrará una tarjeta guía visual paso a paso para instalarla y habilitar las notificaciones.

---

## 3. Arquitectura de Software: Patrón MVC en React + Supabase

Para mantener el código limpio, escalable y fácil de auditar entre sprints, toda la aplicación sigue estrictamente el patrón **Modelo - Vista - Controlador (MVC)**:

```mermaid
flowchart LR
    U["Motociclista (Android / iPhone)"] --> V["Vista (src/views)"]
    V -->|"Eventos táctiles"| C["Controlador (src/controllers)"]
    C -->|"Estado preparado para UI"| V
    C -->|"Consultas y mutaciones"| M["Modelo (src/models)"]
    C -->|"Servicios auxiliares"| S["Servicios (src/services)"]
    M <-->|"SQL / RLS / Auth"| DB[("Supabase BaaS")]
    S <-->|"Ruteo y Mapas"| OSM["OpenStreetMap / ORS"]
    DB -->|"Edge Function VAPID"| U
```

### Responsabilidades por Capa

#### A. Capa Modelo (`src/models/`)
- **Qué hace:** Representa las entidades del negocio (`User`, `Rank`, `Permission`, `Ride`, `FormationSlot`, `MileageLog`, `Announcement`), valida la estructura de los datos y ejecuta todas las operaciones contra **Supabase**.
- **Regla estricta:** Ningún componente visual en `views/` puede importar directamente el cliente de Supabase (`supabaseClient`). Todo acceso a base de datos pasa por su Modelo correspondiente.
- **Módulos principales:**
  - `supabaseClient.js`: Instancia única configurada con variables de entorno.
  - `authModel.js`: Sesión, registro, login, recuperación de contraseña.
  - `userModel.js`: Perfiles de motociclistas, datos de su motocicleta y rango actual.
  - `permissionModel.js`: Catálogo de permisos, asignación y revocación desde el Panel de Permisos.
  - `mileageModel.js`: Creación de registros de km (`pending`), listado de pendientes, aprobación/rechazo y sumatorias de odómetro oficial.
  - `rideModel.js`: CRUD de rodadas, puntos de ruta, confirmación de asistencia (RSVP).
  - `formationModel.js`: Posiciones y orden de salida de cada moto en una rodada específica.
  - `announcementModel.js`: Publicación y lectura de comunicados y eventos.
  - `pushSubscriptionModel.js`: Registro de tokens/endpoints Web Push por dispositivo del usuario.

#### B. Capa Controlador (`src/controllers/`)
- **Qué hace:** Contiene la lógica de aplicación y coordina el flujo entre Vistas, Modelos y Servicios externos. Se implementa mediante controladores modulares y *Custom Hooks* de control (`use*Controller`).
- **Regla estricta:** Aquí se valida si el usuario tiene el rol (**Superadmin** / **Presidente**) o el **permiso delegado** antes de invocar mutaciones, se solicita el cálculo de ruta a OpenStreetMap cuando el miembro ingresa partida/llegada, y se disparan las notificaciones push tras acciones clave.
- **Módulos principales:**
  - `useAuthController.js`: Control de sesión activa, carga de perfil + permisos efectivos.
  - `usePermissionController.js`: Lógica del Panel de Permisos y Panel de Superadmin.
  - `useMileageController.js`: Geocodificación de partida/llegada -> cálculo de km con OSM -> envío a aprobación -> bandeja de autorización para Presidente/Autorizados.
  - `useRideController.js`: Creación de rutas oficiales, paradas y cálculo de trazado.
  - `useFormationController.js`: Reordenamiento táctil de motos en la formación de la rodada (Líder, Filas/Zigzag, Escoba) y publicación del orden.
  - `useAnnouncementController.js`: Publicación de anuncios con disparo de alerta push al grupo.
  - `usePushController.js`: Solicitud de permiso de notificaciones del sistema operativo y registro del Service Worker.

#### C. Capa Vista (`src/views/`)
- **Qué hace:** Renderiza exclusivamente la interfaz móvil y captura las interacciones táctiles del usuario delegándolas al Controlador.
- **Regla estricta:** Componentes declarativos sin consultas SQL ni lógica de negocio compleja.
- **Subestructura:**
  - `src/views/layouts/`: `MobileShellLayout` (encabezado móvil + área de contenido con scroll + `BottomNav` respetando *safe-areas*) y `AuthMobileLayout`.
  - `src/views/pages/`: Pantallas completas por ruta móvil (`HomeAnnouncementsPage`, `RidesListPage`, `RidePlanPage`, `RideFormationPage`, `MyMileagePage`, `MileageApprovalPage`, `PermissionsPanelPage`, `SuperAdminPage`, `ProfilePage`).
  - `src/views/components/`: Bloques visuales reutilizables (tarjetas de anuncio, mapa Leaflet móvil, selector de punto A/B, tarjeta de posición de moto en rodada, insignias de rango, guía de instalación PWA en iOS).

#### D. Carpetas Complementarias
- `src/services/`: Integraciones puras sin estado visual (`osmRoutingService.js` para geocodificación y cálculo de distancia en carretera, `webPushService.js` para conversión de llave VAPID y suscripción del navegador, `imageCompressionService.js` para comprimir avatares/imágenes a WebP ligero antes de subir al GB gratuito de Supabase Storage).
- `src/routes/`: Enrutador móvil con guardias (`RequireAuth`, `RequirePermission`, `RequireSuperAdmin`).
- `supabase/`: Migraciones SQL reproducibles, políticas RLS y Edge Functions (`calculate-osm-route`, `send-push-notification`).
