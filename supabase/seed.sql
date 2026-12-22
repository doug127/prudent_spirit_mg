-- ============================================================================
-- Prudent Spirit MG — Datos Iniciales (Permisos y Rangos Moteros)
-- Idempotente: puede ejecutarse de forma segura múltiples veces
-- ============================================================================

insert into public.permissions (code, name, description) values
  ('announcements.manage', 'Gestionar Anuncios', 'Crear, editar, fijar y eliminar anuncios oficiales, reuniones y viajes próximos.'),
  ('rides.plan', 'Planificar Rutas y Rodadas', 'Crear rodadas, trazar rutas en OpenStreetMap, definir paradas y gestionar horarios.'),
  ('rides.formation', 'Ordenar Formación de Rodada', 'Organizar la posición exacta y rol táctico de cada moto en una rodada.'),
  ('mileage.approve', 'Autorizar Kilometraje', 'Revisar solicitudes de kilometraje Partida -> Llegada y autorizar o rechazar.'),
  ('members.manage', 'Gestionar Miembros y Rangos', 'Asignar rangos moteros y activar o desactivar integrantes del club.'),
  ('permissions.manage', 'Administrar Panel de Permisos', 'Otorgar o revocar permisos operativos a otros miembros.')
on conflict (code) do update
set name = excluded.name,
    description = excluded.description;

insert into public.ranks (code, name, hierarchy_order, badge_color) values
  ('president', 'Presidente', 1, '#f59e0b'),
  ('vice_president', 'Vicepresidente', 2, '#f97316'),
  ('sergeant_at_arms', 'Sargento de Armas', 3, '#ef4444'),
  ('road_captain', 'Capitán de Ruta', 4, '#3b82f6'),
  ('secretary_treasurer', 'Secretario / Tesorero', 5, '#8b5cf6'),
  ('full_patch', 'Miembro Oficial', 6, '#10b981'),
  ('prospect', 'Prospecto', 7, '#a1a1aa'),
  ('hangaround', 'Aspirante / Invitado', 8, '#71717a')
on conflict (code) do update
set name = excluded.name,
    hierarchy_order = excluded.hierarchy_order,
    badge_color = excluded.badge_color;
