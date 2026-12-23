-- ============================================================================
-- Prudent Spirit MG — Migración 008:
-- 1) Permitir que Superadmin, Presidente o usuarios con permiso 'members.manage'
--    aprueben o suspendan cuentas de miembros (protegiendo cuentas superadmin).
-- 2) Bucket Storage 'announcements' con RLS para flyers de anuncios (Sprint 2).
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
begin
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

  -- Evitar que alguien sin ser superadmin se auto-desactive o suspenda al Presidente
  if new.is_active is distinct from old.is_active
     and old.system_role = 'president'
     and actor_role <> 'superadmin' then
    raise exception 'Solo un superadmin puede suspender la cuenta del Presidente';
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

-- Ajustar SELECT de profiles: miembros normales solo ven perfiles aprobados;
-- administradores (members.manage / president / superadmin) ven también pendientes
drop policy if exists "profiles_select_active_members" on public.profiles;
create policy "profiles_select_active_members" on public.profiles
  for select to authenticated
  using (
    (select auth.uid()) = id
    or (private.is_active_member() and is_active = true)
    or private.has_permission('members.manage')
  );

-- Bucket público para flyers/imágenes comprimidas de anuncios (máx 1 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'announcements',
  'announcements',
  true,
  1048576,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "announcements_media_select" on storage.objects;
create policy "announcements_media_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'announcements' and private.is_active_member());

drop policy if exists "announcements_media_insert" on storage.objects;
create policy "announcements_media_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'announcements'
    and private.has_permission('announcements.manage')
  );

drop policy if exists "announcements_media_update" on storage.objects;
create policy "announcements_media_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'announcements'
    and private.has_permission('announcements.manage')
  )
  with check (
    bucket_id = 'announcements'
    and private.has_permission('announcements.manage')
  );

drop policy if exists "announcements_media_delete" on storage.objects;
create policy "announcements_media_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'announcements'
    and private.has_permission('announcements.manage')
  );
