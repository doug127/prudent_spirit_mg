-- ============================================================================
-- Prudent Spirit MG — Migración 011: Recálculo Seguro de Kilometraje Oficial
-- Permite que el trigger interno recalculate_user_approved_km actualice
-- profiles.total_approved_km usando un flag transaccional local, manteniendo
-- bloqueada cualquier edición manual directa desde clientes.
-- ============================================================================

create or replace function private.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  can_manage_members boolean;
  is_internal_km_recalc boolean;
begin
  is_internal_km_recalc := current_setting('app.internal_km_recalc', true) = 'on';

  -- Permitir recálculo automático interno disparado por trg_recalculate_user_approved_km
  if is_internal_km_recalc then
    return new;
  end if;

  -- Permitir actualizaciones internas de triggers del sistema (cuando no hay auth.uid())
  if (select auth.uid()) is null then
    return new;
  end if;

  select system_role into actor_role
  from public.profiles
  where id = (select auth.uid());

  can_manage_members := private.has_permission('members.manage');

  -- Nadie salvo superadmin puede modificar una cuenta superadmin ni cambiar system_role
  if old.system_role = 'superadmin' and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede modificar una cuenta superadmin';
  end if;

  if new.system_role is distinct from old.system_role and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede cambiar el rol del sistema';
  end if;

  -- Aprobar (is_active = true) o suspender miembros: permitido a Superadmin, Presidente o permiso members.manage
  if new.is_active is distinct from old.is_active and not (actor_role = 'superadmin' or can_manage_members) then
    raise exception 'Solo un administrador autorizado o superadmin puede aprobar o suspender cuentas';
  end if;

  if new.is_active is distinct from old.is_active
     and old.system_role = 'president'
     and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede suspender la cuenta del Presidente';
  end if;

  -- total_approved_km solo puede cambiarlo el trigger interno de mileage_logs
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

create or replace function private.recalculate_user_approved_km()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user uuid;
  new_total numeric(10,2);
begin
  target_user := coalesce(new.user_id, old.user_id);

  select coalesce(sum(coalesce(approved_km, calculated_km)), 0)
  into new_total
  from public.mileage_logs
  where user_id = target_user
    and status = 'approved';

  perform set_config('app.internal_km_recalc', 'on', true);

  update public.profiles
  set total_approved_km = new_total
  where id = target_user;

  perform set_config('app.internal_km_recalc', 'off', true);

  return coalesce(new, old);
end;
$$;
