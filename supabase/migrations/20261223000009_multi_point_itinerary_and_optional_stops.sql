-- ============================================================================
-- Prudent Spirit MG — Migración 009:
-- Itinerario Multipunto Dinámico (Hotel, Punto Turístico, Retorno, etc.)
-- y Paradas/Tramos Opcionales que suman al kilometraje oficial rodado
-- ============================================================================

-- 1. Ampliar tipos de punto en ride_waypoints y agregar soporte opcional
alter table public.ride_waypoints
  drop constraint if exists ride_waypoints_stop_type_check;

alter table public.ride_waypoints
  add column if not exists is_optional boolean not null default false;

alter table public.ride_waypoints
  add constraint ride_waypoints_stop_type_check
    check (
      stop_type in (
        'destination_leg',
        'hotel',
        'tourism',
        'return_point',
        'fuel',
        'regroup',
        'food',
        'checkpoint'
      )
    );

-- 2. Guardar km adicionales de puntos opcionales y polilínea completa en rides
alter table public.rides
  add column if not exists optional_distance_km numeric(8,2) not null default 0
    check (optional_distance_km >= 0),
  add column if not exists full_route_polyline text;

-- 3. Permitir registrar en ride_attendees qué puntos opcionales realizó cada motero
alter table public.ride_attendees
  add column if not exists completed_optional_waypoint_ids uuid[] not null default '{}';
