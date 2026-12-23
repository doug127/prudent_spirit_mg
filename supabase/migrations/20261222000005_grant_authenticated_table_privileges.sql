-- ============================================================================
-- Prudent Spirit MG — Migración 005: Permisos de Data API para rol authenticated
-- Nota: RLS ya está habilitado y activo en las 14 tablas; estos GRANT solo
-- habilitan el acceso al esquema public para usuarios autenticados (nunca anon).
-- ============================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.ranks,
  public.profiles,
  public.motorcycles,
  public.permissions,
  public.user_permissions,
  public.announcements,
  public.announcement_acks,
  public.rides,
  public.ride_waypoints,
  public.ride_attendees,
  public.ride_formations,
  public.mileage_logs,
  public.push_subscriptions,
  public.audit_logs
to authenticated;
