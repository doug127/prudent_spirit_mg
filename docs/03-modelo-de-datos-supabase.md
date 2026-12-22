# 03. Modelo de Datos y Backend en Supabase

Toda la persistencia, autenticación, seguridad por roles y lógica serverless corre dentro del **Plan Gratuito de Supabase** (PostgreSQL 15+ + Auth + Storage + Edge Functions).

---

## 1. Diagrama Entidad-Relación (PostgreSQL)

```mermaid
erDiagram
    RANKS ||--o{ PROFILES : "tiene"
    PROFILES ||--o{ MOTORCYCLES : "posee"
    PROFILES ||--o{ USER_PERMISSIONS : "recibe"
    PERMISSIONS ||--o{ USER_PERMISSIONS : "define"
    PROFILES ||--o{ ANNOUNCEMENTS : "publica"
    ANNOUNCEMENTS ||--o{ ANNOUNCEMENT_ACKS : "confirma lectura"
    PROFILES ||--o{ RIDES : "planifica"
    RIDES ||--o{ RIDE_WAYPOINTS : "contiene paradas"
    RIDES ||--o{ RIDE_ATTENDEES : "asisten"
    RIDES ||--o{ RIDE_FORMATIONS : "ordena motos"
    PROFILES ||--o{ MILEAGE_LOGS : "registra km"
    RIDES ||--o{ MILEAGE_LOGS : "vincula opcional"
    PROFILES ||--o{ PUSH_SUBSCRIPTIONS : "dispositivos"
    PROFILES ||--o{ AUDIT_LOGS : "ejecuta accion"
```

---

## 2. Especificación de Tablas

### 2.1 `ranks` (Rangos de la Organización Motera)
- `id` (`uuid`, PK)
- `name` (`text`, único) — Ej: *Presidente*, *Capitán de Ruta*, *Sargento de Armas*, *Full Patch*, *Prospecto*.
- `code` (`text`, único) — Ej: `president_rank`, `road_captain`, `prospect`.
- `hierarchy_order` (`int`, not null) — `1` es el rango más alto; sirve para ordenar listas de miembros.
- `badge_color` (`text`) — Color hexadecimal o token visual de la insignia.
- `created_at` (`timestamptz`)

### 2.2 `profiles` (Perfil de cada Motociclista, vinculado 1:1 a `auth.users`)
- `id` (`uuid`, PK, FK -> `auth.users.id` ON DELETE CASCADE)
- `email` (`text`, not null)
- `full_name` (`text`, not null)
- `biker_nickname` (`text`) — Apodo o nombre de carretera (ej. *"Lobo"*).
- `phone` (`text`)
- `avatar_url` (`text`)
- `system_role` (`text`, check in `('superadmin', 'president', 'member')`, default `'member'`)
- `rank_id` (`uuid`, FK -> `ranks.id`)
- `total_approved_km` (`numeric(10,2)`, default `0`) — Cache mantenido por Trigger SQL al aprobar/revocar `mileage_logs`.
- `is_active` (`boolean`, default `true`)
- `is_visible_in_ranking` (`boolean`, default `true`) — Permite que una cuenta `superadmin` puramente técnica no aparezca en el ranking motero si así lo desea.
- `joined_at` (`date`, default `CURRENT_DATE`)
- `created_at` / `updated_at` (`timestamptz`)

### 2.3 `motorcycles` (Motos de cada Miembro)
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `profiles.id` ON DELETE CASCADE)
- `brand` (`text`, not null) — Ej: *Yamaha*, *Harley-Davidson*, *Honda*.
- `model` (`text`, not null) — Ej: *MT-07*, *Sportster 883*.
- `displacement_cc` (`int`) — Cilindrada en cc (muy útil en el Panel de Orden de Rodada).
- `plate_number` (`text`)
- `is_primary` (`boolean`, default `true`)
- `created_at` (`timestamptz`)

### 2.4 `permissions` y `user_permissions` (Panel de Permisos)
- **`permissions`** (Catálogo maestro):
  - `code` (`text`, PK) — `announcements.manage`, `rides.plan`, `rides.formation`, `mileage.approve`, `members.manage`, `permissions.manage`.
  - `name` (`text`, not null)
  - `description` (`text`)
- **`user_permissions`** (Asignaciones activas):
  - `id` (`uuid`, PK)
  - `user_id` (`uuid`, FK -> `profiles.id` ON DELETE CASCADE)
  - `permission_code` (`text`, FK -> `permissions.code` ON DELETE CASCADE)
  - `granted_by` (`uuid`, FK -> `profiles.id`)
  - `granted_at` (`timestamptz`, default `now()`)
  - `UNIQUE(user_id, permission_code)`

### 2.5 `announcements` y `announcement_acks` (Anuncios y Reuniones)
- **`announcements`**:
  - `id` (`uuid`, PK)
  - `title` (`text`, not null)
  - `body` (`text`, not null)
  - `category` (`text`, check in `('meeting', 'trip', 'official', 'urgent')`)
  - `event_date` (`timestamptz`, nullable) — Fecha de la reunión o evento anunciado.
  - `location_name` (`text`, nullable)
  - `location_lat` / `location_lng` (`numeric`, nullable)
  - `image_url` (`text`, nullable)
  - `is_pinned` (`boolean`, default `false`)
  - `author_id` (`uuid`, FK -> `profiles.id`)
  - `created_at` / `updated_at` (`timestamptz`)
- **`announcement_acks`** (Confirmación de lectura "Enterado"):
  - `announcement_id` (`uuid`, FK)
  - `user_id` (`uuid`, FK)
  - `acknowledged_at` (`timestamptz`, default `now()`)
  - `PRIMARY KEY (announcement_id, user_id)`

### 2.6 `rides`, `ride_waypoints` y `ride_attendees` (Planificación de Rutas)
- **`rides`**:
  - `id` (`uuid`, PK)
  - `title` (`text`, not null)
  - `description` (`text`)
  - `meetup_at` (`timestamptz`, not null) — Fecha y hora de concentración.
  - `departure_at` (`timestamptz`, not null) — Hora de salida (KSU).
  - `origin_name` (`text`, not null), `origin_lat` (`numeric`), `origin_lng` (`numeric`)
  - `destination_name` (`text`, not null), `destination_lat` (`numeric`), `destination_lng` (`numeric`)
  - `estimated_distance_km` (`numeric(8,2)`, not null)
  - `estimated_duration_min` (`int`)
  - `is_round_trip` (`boolean`, default `false`)
  - `route_polyline` (`text`) — Geometría codificada de OpenStreetMap para pintarla al instante en Leaflet.
  - `formation_type` (`text`, check in `('staggered_zigzag', 'single_file')`, default `'staggered_zigzag'`)
  - `formation_published` (`boolean`, default `false`)
  - `status` (`text`, check in `('scheduled', 'in_progress', 'completed', 'cancelled')`, default `'scheduled'`)
  - `created_by` (`uuid`, FK -> `profiles.id`)
  - `created_at` / `updated_at` (`timestamptz`)
- **`ride_waypoints`** (Paradas intermedias):
  - `id` (`uuid`, PK)
  - `ride_id` (`uuid`, FK -> `rides.id` ON DELETE CASCADE)
  - `step_order` (`int`, not null)
  - `name` (`text`, not null)
  - `stop_type` (`text`, check in `('fuel', 'regroup', 'food', 'checkpoint')`)
  - `lat` (`numeric`), `lng` (`numeric`)
- **`ride_attendees`** (Confirmación de asistencia):
  - `id` (`uuid`, PK)
  - `ride_id` (`uuid`, FK -> `rides.id` ON DELETE CASCADE)
  - `user_id` (`uuid`, FK -> `profiles.id` ON DELETE CASCADE)
  - `motorcycle_id` (`uuid`, FK -> `motorcycles.id`, nullable)
  - `rsvp_status` (`text`, check in `('going', 'maybe', 'not_going')`, default `'going'`)
  - `has_pillion` (`boolean`, default `false`) — Indica si lleva acompañante.
  - `UNIQUE(ride_id, user_id)`

### 2.7 `ride_formations` (Panel de Orden de Rodada)
- `id` (`uuid`, PK)
- `ride_id` (`uuid`, FK -> `rides.id` ON DELETE CASCADE)
- `user_id` (`uuid`, FK -> `profiles.id` ON DELETE CASCADE)
- `motorcycle_id` (`uuid`, FK -> `motorcycles.id`, nullable)
- `position_number` (`int`, not null) — Orden `1, 2, 3... N` de adelante hacia atrás.
- `lane_side` (`text`, check in `('left', 'right', 'center')`) — Calculado automáticamente en modo Zigzag (`impar = left`, `par = right`) o `'center'` en Fila India, con opción de ajuste manual.
- `tactical_role` (`text`, check in `('leader', 'road_captain', 'blocker', 'rider', 'support', 'sweeper')`, default `'rider'`)
- `notes` (`text`, nullable) — Ej: *"Lleva botiquín"* o *"Cierra grupo"*.
- `updated_by` (`uuid`, FK -> `profiles.id`)
- `updated_at` (`timestamptz`, default `now()`)
- `UNIQUE(ride_id, position_number)`
- `UNIQUE(ride_id, user_id)`

### 2.8 `mileage_logs` (Registro y Autorización de Kilometraje)
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `profiles.id` ON DELETE CASCADE)
- `motorcycle_id` (`uuid`, FK -> `motorcycles.id`, nullable)
- `ride_id` (`uuid`, FK -> `rides.id`, nullable) — Si estuvo vinculado a una rodada oficial.
- `ride_date` (`date`, not null)
- `origin_name` (`text`, not null), `origin_lat` (`numeric`, not null), `origin_lng` (`numeric`, not null)
- `destination_name` (`text`, not null), `destination_lat` (`numeric`, not null), `destination_lng` (`numeric`, not null)
- `waypoints_json` (`jsonb`, default `'[]'`) — Puntos de paso opcionales.
- `is_round_trip` (`boolean`, default `false`)
- `calculated_km` (`numeric(8,2)`, not null) — Distancia devuelta por OpenStreetMap/ORS.
- `approved_km` (`numeric(8,2)`, nullable) — Por defecto igual a `calculated_km` al aprobarse.
- `route_polyline` (`text`) — Geometría codificada de la ruta para auditoría visual del autorizador.
- `member_notes` (`text`, nullable)
- `status` (`text`, check in `('pending', 'approved', 'rejected')`, default `'pending'`)
- `reviewed_by` (`uuid`, FK -> `profiles.id`, nullable)
- `reviewed_at` (`timestamptz`, nullable)
- `review_notes` (`text`, nullable)
- `created_at` (`timestamptz`, default `now()`)

### 2.9 `push_subscriptions` (Dispositivos Android e iPhone suscritos a Push)
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `profiles.id` ON DELETE CASCADE)
- `endpoint` (`text`, único, not null)
- `p256dh_key` (`text`, not null)
- `auth_key` (`text`, not null)
- `device_platform` (`text`, check in `('android', 'ios', 'other')`)
- `user_agent` (`text`)
- `created_at` / `last_used_at` (`timestamptz`)

### 2.10 `audit_logs` (Bitácora para Superadmin y Presidencia)
- `id` (`uuid`, PK)
- `actor_id` (`uuid`, FK -> `profiles.id`)
- `action` (`text`, not null) — Ej: `permission.granted`, `mileage.approved`, `formation.published`, `role.changed`.
- `target_table` (`text`)
- `target_id` (`uuid`)
- `metadata` (`jsonb`)
- `created_at` (`timestamptz`, default `now()`)

---

## 3. Funciones SQL, Triggers y Seguridad RLS en Supabase

### 3.1 Función Auxiliar de Permisos (`has_permission`)
Función SQL `SECURITY DEFINER` reutilizada en todas las políticas **Row Level Security (RLS)**:
- Devuelve `true` automáticamente si el usuario autenticado (`auth.uid()`) tiene `system_role IN ('superadmin', 'president')` (con restricción especial para acciones exclusivas de `superadmin`).
- Si es `member`, verifica en `user_permissions` si posee el `permission_code` solicitado y si su perfil está `is_active = true`.

### 3.2 Políticas RLS Principales
- **`profiles`:** Todos los miembros activos autenticados pueden leer perfiles básicos del club; cada miembro solo edita sus datos personales (apodo, avatar, teléfono), pero **no puede** editar su propio `system_role`, `rank_id` ni `total_approved_km` (protegido por Trigger/RLS). Solo `superadmin`, `president` o quien tenga `members.manage` puede cambiar `rank_id` o `is_active`. Solo `superadmin` puede asignar `system_role = 'president'` o `'superadmin'`.
- **`user_permissions`:** Lectura propia para cada usuario y lectura total para quienes gestionan el Panel de Permisos. Escritura exclusiva para `superadmin`, `president` o `has_permission('permissions.manage')`.
- **`announcements`:** Lectura para todo miembro activo; `INSERT / UPDATE / DELETE` solo si `has_permission('announcements.manage')`.
- **`rides` y `ride_waypoints`:** Lectura para todo miembro activo; escritura solo si `has_permission('rides.plan')`.
- **`ride_formations`:** Lectura para todo miembro activo; escritura/reordenamiento solo si `has_permission('rides.formation')`.
- **`mileage_logs`:**
  - `INSERT`: Cualquier miembro activo para su propio `user_id` forzando `status = 'pending'`.
  - `UPDATE` del propio miembro: Solo permitido mientras `status = 'pending'` (y sin poder cambiar `status` a `approved`).
  - `UPDATE` de autorización (`status -> 'approved' | 'rejected'`): Solo si `has_permission('mileage.approve')`.

### 3.3 Triggers Automáticos en PostgreSQL
1. **`on_auth_user_created`:** Crea automáticamente la fila en `profiles` con el rango inicial (*Prospecto* / *Aspirante*) cuando un usuario se registra.
2. **`recalculate_user_approved_km`:** Cada vez que un registro en `mileage_logs` cambia a `approved` (o se revierte), recalcula con precisión `SUM(approved_km)` del usuario y actualiza `profiles.total_approved_km`.
3. **`log_sensitive_changes`:** Inserta automáticamente registros en `audit_logs` cuando se otorgan/quitan permisos, cambian roles/rangos o se autorizan kilómetros.

---

## 4. Supabase Edge Functions (Serverless Gratuito)

1. **`calculate-osm-route`:**
   - Recibe coordenadas de partida, paradas opcionales y llegada + `is_round_trip`.
   - Consulta **OpenRouteService API** usando la llave privada guardada en `Supabase Secrets` (con *fallback* a OSRM si es necesario).
   - Devuelve `distance_km`, `duration_min` y `encoded_polyline` listos para guardar y dibujar en el mapa móvil.
2. **`send-push-notification`:**
   - Recibe el tipo de evento, título, cuerpo, URL móvil de destino (ej. `/rides/:id/formation`) y lista de `user_ids` destinatarios (o `"all_active"`).
   - Firma el payload con las llaves **VAPID** privadas alojadas en `Supabase Secrets` y despacha las notificaciones Web Push a los endpoints de Android y Safari iOS, limpiando automáticamente suscripciones expiradas (`HTTP 410 Gone`).
