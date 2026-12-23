-- ============================================================================
-- Prudent Spirit MG — Migración 007: Login por Apodo Único y Biometría WebAuthn
-- ============================================================================

-- 1. Apodo de carretera único (case-insensitive) cuando no es nulo
create unique index if not exists idx_profiles_unique_biker_nickname_ci
  on public.profiles (lower(biker_nickname))
  where biker_nickname is not null;

-- 2. RPC segura para resolver apodo -> email sin exponer la tabla profiles a anon
create or replace function public.resolve_login_email(p_identifier text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  clean_input text;
  found_email text;
begin
  clean_input := trim(coalesce(p_identifier, ''));
  if clean_input = '' then
    return null;
  end if;

  if position('@' in clean_input) > 0 then
    return lower(clean_input);
  end if;

  select p.email
  into found_email
  from public.profiles p
  where lower(p.biker_nickname) = lower(clean_input)
  limit 1;

  return found_email;
end;
$$;

revoke all on function public.resolve_login_email(text) from public;
grant execute on function public.resolve_login_email(text) to anon, authenticated;

-- 3. Registro de dispositivos biométricos (auditoría y revocación por usuario)
create table if not exists public.biometric_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  credential_id text not null unique,
  device_label text not null default 'Dispositivo Móvil',
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

create index if not exists idx_biometric_credentials_user
  on public.biometric_credentials (user_id);

alter table public.biometric_credentials enable row level security;

grant select, insert, update, delete on table public.biometric_credentials to authenticated;

drop policy if exists "biometric_credentials_select_own_or_superadmin" on public.biometric_credentials;
create policy "biometric_credentials_select_own_or_superadmin" on public.biometric_credentials
  for select to authenticated
  using ((select auth.uid()) = user_id or private.is_superadmin());

drop policy if exists "biometric_credentials_insert_own" on public.biometric_credentials;
create policy "biometric_credentials_insert_own" on public.biometric_credentials
  for insert to authenticated
  with check ((select auth.uid()) = user_id and private.is_active_member());

drop policy if exists "biometric_credentials_update_own" on public.biometric_credentials;
create policy "biometric_credentials_update_own" on public.biometric_credentials
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "biometric_credentials_delete_own_or_superadmin" on public.biometric_credentials;
create policy "biometric_credentials_delete_own_or_superadmin" on public.biometric_credentials
  for delete to authenticated
  using ((select auth.uid()) = user_id or private.is_superadmin());
