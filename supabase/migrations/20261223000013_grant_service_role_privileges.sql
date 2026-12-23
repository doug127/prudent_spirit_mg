-- ============================================================================
-- Prudent Spirit MG — Migración 013: Privilegios de Data API para service_role
-- En proyectos nuevos de Supabase las tablas creadas vía migración SQL no
-- otorgan privilegios automáticos a service_role, causando que las Edge
-- Functions (send-push-notification, send-welcome-email) reciban 42501.
-- ============================================================================

grant usage on schema public to service_role;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;

alter default privileges in schema public
  grant usage, select on sequences to service_role;
