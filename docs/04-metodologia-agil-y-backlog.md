# 04. Metodología Ágil, Product Backlog y Plan de Sprints

Este documento es el **tablero maestro de control ágil** del proyecto **MG-Biker**. Cada funcionalidad está desglosada en Épicas, Sprints e Historias de Usuario (`HU`) con criterios de aceptación verificables para construir la aplicación paso a paso sin perder el foco ni las reglas de negocio.

---

## 1. Marco de Trabajo Ágil

- **Metodología:** Scrum incremental apoyado en checklist Kanban vivo dentro del repositorio (`[ ]` Pendiente / `[~]` En Progreso / `[x]` Completado).
- **Ciclos (Sprints):** 7 Sprints cortos (`Sprint 0` a `Sprint 6`), donde cada Sprint entrega un incremento funcional navegable desde el teléfono.
- **Definition of Done (DoD — Definición de Terminado):**
  Una Historia de Usuario solo se marca como `[x]` cuando cumple **todos** estos puntos:
  1. **Patrón MVC respetado:** Datos y consultas Supabase en `src/models/`, lógica y validaciones en `src/controllers/`, interfaz pura en `src/views/`.
  2. **100% Mobile-First:** Probado en dimensiones de Android (`360x800`) e iPhone (`390x844` / `430x932`), controles táctiles cómodos (`>= 44px`), sin vistas de escritorio y con contenedor móvil centrado.
  3. **Seguridad RLS activa:** Ningún permiso depende únicamente de ocultar un botón; la política RLS en Supabase valida el rol (`superadmin` / `president`) o el permiso del Panel de Permisos.
  4. **Compilación limpia:** `pnpm run typecheck` y `pnpm run build` de TypeScript + Vite + PWA pasan sin errores.

---

## 2. Mapa de Épicas

| ID | Épica | Prioridad | Sprint Asignado |
| :--- | :--- | :---: | :---: |
| **EP-01** | Cimientos PWA Mobile-First, Estructura MVC y Base de Datos Supabase | Crítica | Sprint 0 |
| **EP-02** | Autenticación, Perfiles, Rangos, Panel de Permisos y Superadmin | Crítica | Sprint 1 |
| **EP-03** | Anuncios Oficiales, Reuniones y Comunicados del Club | Alta | Sprint 2 |
| **EP-04** | Planificación de Rutas con OpenStreetMap y Confirmación (RSVP) | Alta | Sprint 3 |
| **EP-05** | Panel de Orden de Rodada (Formación de Motos en Carretera) | Alta | Sprint 4 |
| **EP-06** | Contabilización y Autorización de Kilometraje + Ranking Motero | Crítica | Sprint 5 |
| **EP-07** | Notificaciones Web Push (Android & iPhone) y Despliegue Gratuito | Alta | Sprint 6 |

---

## 3. Plan Detallado de Sprints e Historias de Usuario

### Sprint 0 — Cimientos PWA Mobile-First, MVC y Supabase (`EP-01`)
**Objetivo:** Dejar lista la base técnica instalable en celular, la carcasa móvil (*Mobile App Shell*) y las migraciones iniciales en Supabase.

- [x] **HU-01: Inicialización de React + TypeScript + Vite + Tailwind + PWA (pnpm)**
  - *Como* usuario de Android o iPhone, *quiero* abrir la app a pantalla completa e instalarla en mi pantalla de inicio con el ícono del club.
  - **Criterios de aceptación:**
    - Proyecto Vite configurado con `vite-plugin-pwa`, `manifest.webmanifest`, `apple-touch-icon` y meta tags de iOS (`apple-mobile-web-app-capable`).
    - Layout `MobileShellLayout` bloqueado a formato smartphone (`max-w-[430px]`, `100dvh`, `safe-area-inset` superior e inferior) con barra de navegación inferior (`BottomNav`).
- [~] **HU-02: Despliegue del Esquema Base y Seguridad RLS en Supabase** *(SQL y `seed.sql` creados; pendiente aplicarlos en tu proyecto Supabase)*
  - *Como* arquitecto del sistema, *quiero* crear todas las tablas, funciones de permisos (`has_permission`), triggers y semillas iniciales en Supabase.
  - **Criterios de aceptación:**
    - Migraciones SQL ejecutadas (`ranks`, `profiles`, `motorcycles`, `permissions`, `user_permissions`, `announcements`, `rides`, `ride_waypoints`, `ride_attendees`, `ride_formations`, `mileage_logs`, `push_subscriptions`, `audit_logs`).
    - Catálogo inicial de permisos y rangos moteros cargados mediante `seed.sql`.

---

### Sprint 1 — Identidad, Rangos, Panel de Permisos y Superadmin (`EP-02`)
**Objetivo:** Controlar quién entra a la app, qué motos tiene, qué rango ostenta y qué permisos operativos posee.

- [ ] **HU-03: Autenticación Móvil y Perfil del Motociclista + Sus Motos**
  - *Como* miembro del grupo, *quiero* iniciar sesión desde mi celular y gestionar mi apodo motero, foto y motocicleta(s) (marca, modelo, cilindrada).
  - **Criterios de aceptación:**
    - Pantallas móviles de Login, Registro y Recuperación de clave conectadas vía `authModel` y `useAuthController`.
    - Compresión automática de foto de perfil en el cliente (`WebP <= 150 KB`) para cuidar el 1 GB gratuito de Supabase Storage.
    - CRUD de motocicletas del usuario con cilindrada (`cc`) y moto principal.
- [ ] **HU-04: Gestión de Miembros y Rangos de la Organización**
  - *Como* Presidente o usuario con permiso `members.manage`, *quiero* asignar rangos moteros (Capitán de Ruta, Sargento, Full Patch, Prospecto, etc.) y activar o dar de baja integrantes.
  - **Criterios de aceptación:**
    - Directorio móvil del club ordenado por jerarquía de rango, con buscador rápido por nombre o apodo.
    - Selector en hoja inferior (*Bottom Sheet*) para cambiar el rango de un miembro y CRUD de rangos del club.
- [ ] **HU-05: Panel de Permisos Dinámico (RBAC)**
  - *Como* Presidente o Superadmin, *quiero* otorgar o quitar permisos específicos (anuncios, rutas, orden de rodada, aprobar km, gestionar miembros) a personas de confianza desde un panel táctil.
  - **Criterios de aceptación:**
    - Pantalla `PermissionsPanelPage` con interruptores por permiso para cada miembro seleccionado.
    - Los cambios surten efecto de inmediato en la sesión del usuario y quedan registrados en `audit_logs`.
- [ ] **HU-06: Panel de Superadmin (Soporte Técnico)**
  - *Como* Superadmin, *quiero* un panel maestro para gestionar cualquier cuenta, asignar el cargo de Presidente, auditar acciones críticas y revisar el estado técnico del sistema.
  - **Criterios de aceptación:**
    - Acceso exclusivo con guardia `RequireSuperAdmin` y validación RLS `system_role = 'superadmin'`.
    - Visor filtrable de `audit_logs` y selector de transferencia/asignación del rol `president`.

---

### Sprint 2 — Anuncios Oficiales y Reuniones (`EP-03`)
**Objetivo:** Centralizar la cartelera oficial del grupo motero (reuniones, viajes próximos y avisos urgentes).

- [ ] **HU-07: Publicación y Gestión de Anuncios**
  - *Como* Presidente o usuario con permiso `announcements.manage`, *quiero* publicar anuncios categorizados, fijarlos arriba y adjuntar fecha, ubicación o flyer.
  - **Criterios de aceptación:**
    - Formulario móvil con categorías (`Reunión`, `Viaje`, `Comunicado Oficial`, `Urgente`), opción *Fijar arriba* e imagen comprimida opcional.
- [ ] **HU-08: Feed Móvil de Anuncios y Confirmación "Enterado"**
  - *Como* motociclista, *quiero* ver al abrir la app los anuncios importantes fijados y marcar *"Enterado"* con un toque.
  - **Criterios de aceptación:**
    - Feed ordenado por fijados primero y luego más recientes.
    - Contador de miembros enterados con lista desplegable para los organizadores.

---

### Sprint 3 — Planificación de Rutas con OpenStreetMap y RSVP (`EP-04`)
**Objetivo:** Planificar rodadas oficiales trazando la ruta real en OpenStreetMap y recolectar asistencia.

- [ ] **HU-09: Planificador Móvil de Rutas con OpenStreetMap**
  - *Como* Presidente o usuario con permiso `rides.plan`, *quiero* crear una rodada seleccionando punto de encuentro, paradas intermedias y destino para que el sistema trace la carretera y calcule los kilómetros automáticamente.
  - **Criterios de aceptación:**
    - Integración de mapa táctil Leaflet + buscador de lugares OSM + Edge Function `calculate-osm-route` (OpenRouteService/OSRM).
    - Guarda polilínea, distancia estimada en km, tiempo, hora de encuentro y hora de salida (KSU).
- [ ] **HU-10: Detalle de Rodada y Confirmación de Asistencia (RSVP)**
  - *Como* miembro, *quiero* explorar el mapa de la próxima rodada desde mi celular y confirmar si asistiré, con qué moto iré y si llevo acompañante.
  - **Criterios de aceptación:**
    - Vista móvil con mapa interactivo, paradas detalladas y botones táctiles *Asistiré / Tal vez / No asistiré*.
    - Lista visible de motociclistas confirmados.

---

### Sprint 4 — Panel de Orden de Rodada / Formación (`EP-05`)
**Objetivo:** Organizar y comunicar con claridad meridiana la posición exacta de cada moto antes de salir a carretera.

- [ ] **HU-11: Panel Organizador de Orden de Rodada**
  - *Como* Presidente o usuario con permiso `rides.formation`, *quiero* ordenar la posición de salida de cada moto confirmada, elegir formación en Zigzag o Fila India y asignar roles tácticos (Líder, Bloqueador, Rodador, Escoba).
  - **Criterios de aceptación:**
    - Carga automática de asistentes confirmados (mostrando apodo, rango, moto y cilindrada `cc`).
    - Reordenamiento táctil fluido (subir/bajar/arrastrar posición), asignación automática de carril Izquierdo/Derecho en modo Zigzag y buscador para agregar asistentes de último minuto.
    - Botón *"Publicar Orden de Rodada"* que habilita la vista oficial a los participantes.
- [ ] **HU-12: Vista Móvil "Mi Posición en la Rodada"**
  - *Como* motociclista participante, *quiero* ver gráficamente en mi teléfono mi posición exacta en la formación, mi lado del carril y qué motos van delante y detrás de mí.
  - **Criterios de aceptación:**
    - Diagrama vertical tipo carretera en dos columnas desfasadas (Zigzag) o una columna (Fila India).
    - Resaltado automático de la tarjeta del usuario logueado indicando claramente su predecesor y sucesor.

---

### Sprint 5 — Registro y Autorización de Kilometraje + Ranking (`EP-06`)
**Objetivo:** Contabilizar el kilometraje de cada miembro a partir de su punto de partida y llegada, sujeto a autorización oficial.

- [ ] **HU-13: Solicitud de Kilometraje por Punto de Partida y Llegada (OSM)**
  - *Como* miembro, *quiero* indicar mi punto de partida y mi punto de llegada (o vincular una rodada oficial) para que el sistema calcule mis kilómetros reales y los envíe a autorización.
  - **Criterios de aceptación:**
    - Selector móvil de Origen y Destino (búsqueda OSM, pin en mapa o precarga desde una Rodada Oficial) + selector *Solo Ida* / *Ida y Vuelta*.
    - Previsualización inmediata del mapa trazado y los kilómetros calculados antes de enviar.
    - Al guardar, queda en estado `pending` (editable/cancelable por el miembro únicamente mientras siga pendiente).
- [ ] **HU-14: Bandeja Móvil de Autorización de Kilometraje**
  - *Como* Presidente o usuario con permiso `mileage.approve`, *quiero* revisar las solicitudes pendientes viendo el mapa Partida -> Llegada y autorizarlas o rechazarlas con un toque.
  - **Criterios de aceptación:**
    - Tarjetas de revisión rápida con mapa de la ruta, fecha, moto, solicitante y botones **Autorizar** / **Rechazar** (con motivo obligatorio al rechazar).
    - Al autorizar, el Trigger SQL suma automáticamente los kilómetros a `profiles.total_approved_km` y registra la acción en `audit_logs`.
- [ ] **HU-15: Historial Personal y Ranking de Kilometraje del Club**
  - *Como* miembro, *quiero* consultar mi odómetro oficial acumulado, el estado de mis solicitudes y la tabla de posiciones (ranking) de kilometraje del grupo por temporada/año e histórico.
  - **Criterios de aceptación:**
    - Pestaña *Mi Kilometraje* con desglose de km aprobados vs. en revisión.
    - Ranking del club filtrable por año/temporada actual e histórico total.

---

### Sprint 6 — Notificaciones Web Push (Android & iPhone) y Despliegue Gratuito (`EP-07`)
**Objetivo:** Activar alertas push nativas en Android e iOS y publicar la aplicación en producción a costo $0.

- [ ] **HU-16: Suscripción Web Push Multiplataforma y Guía iOS**
  - *Como* usuario en Android o iPhone, *quiero* activar las notificaciones push en mi teléfono para enterarme al instante de anuncios, rutas, mi orden de formación y mis kilómetros aprobados.
  - **Criterios de aceptación:**
    - Service Worker configurado para eventos `push` y `notificationclick` (abre directamente la pantalla correspondiente de la app).
    - Detección inteligente en iPhone: si no está abierta como PWA desde la pantalla de inicio, muestra asistente visual *"Pulsa Compartir -> Agregar a inicio para activar notificaciones"*.
- [ ] **HU-17: Motor de Despacho Push en Supabase Edge Functions**
  - *Como* sistema, *quiero* enviar notificaciones Web Push firmadas con VAPID cuando se creen anuncios, rodadas, se publique el orden de formación o se revisen kilómetros.
  - **Criterios de aceptación:**
    - Edge Function `send-push-notification` operativa con limpieza automática de endpoints vencidos y botón de prueba desde el Panel de Superadmin.
- [ ] **HU-18: Despliegue Gratuito en Producción y Keep-Alive**
  - *Como* Superadmin, *quiero* desplegar la PWA en Vercel o Cloudflare Pages con HTTPS gratuito y asegurar que Supabase no se pause por inactividad.
  - **Criterios de aceptación:**
    - Pipeline de despliegue continuo conectado al repositorio.
    - Workflow gratuito en `.github/workflows/supabase-keepalive.yml` programado dos veces por semana.
    - Pruebas finales de instalación y Push en un dispositivo Android real y un iPhone real.
