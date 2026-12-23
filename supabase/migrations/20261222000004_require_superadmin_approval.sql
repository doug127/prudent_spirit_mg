-- ============================================================================
-- Prudent Spirit MG — Migración 004: Aprobación Obligatoria por Superadmin
-- Toda cuenta nueva nace con is_active = false y SOLO un superadmin puede aprobarla
-- ============================================================================

alter table public.profiles
  alter column is_active set default false;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  default_rank_id uuid;
begin
  select id into default_rank_id
  from public.ranks
  where code = 'prospect'
  limit 1;

  insert into public.profiles (id, email, full_name, biker_nickname, rank_id, is_active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'biker_nickname',
    default_rank_id,
    false
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function private.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  can_manage_members boolean;
begin
  -- Permitir actualizaciones internas de triggers del sistema (cuando no hay auth.uid())
  if (select auth.uid()) is null then
    return new;
  end if;

  select system_role into actor_role
  from public.profiles
  where id = (select auth.uid());

  can_manage_members := private.has_permission('members.manage');

  -- Nadie salvo superadmin puede modificar una cuenta superadmin ni asignar system_role
  if old.system_role = 'superadmin' and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede modificar una cuenta superadmin';
  end if;

  if new.system_role is distinct from old.system_role and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede cambiar el rol del sistema';
  end if;

  -- SOLO el superadmin puede aprobar (activar) o suspender cuentas
  if new.is_active is distinct from old.is_active and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede aprobar o suspender cuentas de usuario';
  end if;

  -- total_approved_km solo puede cambiarlo el trigger de mileage_logs
  if new.total_approved_km is distinct from old.total_approved_km then
    raise exception 'El kilometraje acumulado se calcula automáticamente';
  end if;

  -- rank_id requiere permiso members.manage
  if new.rank_id is distinct from old.rank_id and not can_manage_members then
    raise exception 'No tienes permiso para cambiar rangos de miembros';
  end if;

  return new;
end;
$$;
