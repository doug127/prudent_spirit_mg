# Infraestructura Supabase (`supabase/`)

Contiene la definición reproducible del backend gratuito en Supabase:

- `migrations/` — Scripts SQL ordenados (tablas, índices, funciones `has_permission`, triggers de suma de km y políticas `RLS`).
- `functions/calculate-osm-route/` — Edge Function que consulta de forma segura el motor de ruteo OpenStreetMap / OpenRouteService.
- `functions/send-push-notification/` — Edge Function que envía notificaciones Web Push firmadas con llaves VAPID a Android e iPhone.
- `seed.sql` — Catálogo inicial de permisos del sistema y rangos base del grupo motero.
