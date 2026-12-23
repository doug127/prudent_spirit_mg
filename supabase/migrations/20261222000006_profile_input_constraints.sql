-- ============================================================================
-- Prudent Spirit MG — Migración 006: Validaciones de Integridad en PostgreSQL
-- Respalda en base de datos los límites de nombre (70), apodo (20) y teléfono VE
-- ============================================================================

alter table public.profiles
  drop constraint if exists chk_profiles_full_name_length,
  drop constraint if exists chk_profiles_nickname_length,
  drop constraint if exists chk_profiles_phone_ve_format;

alter table public.profiles
  add constraint chk_profiles_full_name_length
    check (char_length(full_name) <= 70),
  add constraint chk_profiles_nickname_length
    check (biker_nickname is null or char_length(biker_nickname) <= 20),
  add constraint chk_profiles_phone_ve_format
    check (
      phone is null
      or phone ~ '^\+58 (412|414|416|422|424|426)-[0-9]{7}$'
    );
