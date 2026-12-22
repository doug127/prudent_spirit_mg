-- ============================================================================
-- Prudent Spirit MG — Migración Inicial (Sprint 0 / HU-02)
-- PostgreSQL 15+ en Supabase con RLS estricto, esquema private y Triggers
-- ============================================================================

create extension if not exists pgcrypto;

-- Esquema privado no expuesto al Data API para funciones SECURITY DEFINER
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ============================================================================
-- 1. TABLAS DE DOMINIO
-- ============================================================================

create table if not exists public.ranks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  hierarchy_order integer not null check (hierarchy_order > 0),
  badge_color text not null default '#f59e0b',
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  biker_nickname text,
  phone text,
  avatar_url text,
  system_role text not null default 'member'
    check (system_role in ('superadmin', 'president', 'member')),
  rank_id uuid references public.ranks(id) on delete set null,
  total_approved_km numeric(10,2) not null default 0 check (total_approved_km >= 0),
  is_active boolean not null default true,
  is_visible_in_ranking boolean not null default true,
  joined_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.motorcycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  brand text not null,
  model text not null,
  displacement_cc integer check (displacement_cc is null or displacement_cc > 0),
  plate_number text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.permissions (
  code text primary key,
  name text not null,
  description text not null default ''
);

create table if not exists public.user_permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  permission_code text not null references public.permissions(code) on delete cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default now(),
  unique (user_id, permission_code)
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null default 'official'
    check (category in ('meeting', 'trip', 'official', 'urgent')),
  event_date timestamptz,
  location_name text,
  location_lat numeric(9,6),
  location_lng numeric(9,6),
  image_url text,
  is_pinned boolean not null default false,
  author_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcement_acks (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  meetup_at timestamptz not null,
  departure_at timestamptz not null,
  origin_name text not null,
  origin_lat numeric(9,6) not null,
  origin_lng numeric(9,6) not null,
  destination_name text not null,
  destination_lat numeric(9,6) not null,
  destination_lng numeric(9,6) not null,
  estimated_distance_km numeric(8,2) not null default 0 check (estimated_distance_km >= 0),
  estimated_duration_min integer check (estimated_duration_min is null or estimated_duration_min >= 0),
  is_round_trip boolean not null default false,
  route_polyline text,
  formation_type text not null default 'staggered_zigzag'
    check (formation_type in ('staggered_zigzag', 'single_file')),
  formation_published boolean not null default false,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ride_waypoints (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  step_order integer not null check (step_order > 0),
  name text not null,
  stop_type text not null default 'checkpoint'
    check (stop_type in ('fuel', 'regroup', 'food', 'checkpoint')),
  lat numeric(9,6) not null,
  lng numeric(9,6) not null,
  unique (ride_id, step_order)
);

create table if not exists public.ride_attendees (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  motorcycle_id uuid references public.motorcycles(id) on delete set null,
  rsvp_status text not null default 'going'
    check (rsvp_status in ('going', 'maybe', 'not_going')),
  has_pillion boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (ride_id, user_id)
);

create table if not exists public.ride_formations (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  motorcycle_id uuid references public.motorcycles(id) on delete set null,
  position_number integer not null check (position_number > 0),
  lane_side text not null default 'left'
    check (lane_side in ('left', 'right', 'center')),
  tactical_role text not null default 'rider'
    check (tactical_role in ('leader', 'road_captain', 'blocker', 'rider', 'support', 'sweeper')),
  notes text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (ride_id, position_number),
  unique (ride_id, user_id)
);

create table if not exists public.mileage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  motorcycle_id uuid references public.motorcycles(id) on delete set null,
  ride_id uuid references public.rides(id) on delete set null,
  ride_date date not null default current_date,
  origin_name text not null,
  origin_lat numeric(9,6) not null,
  origin_lng numeric(9,6) not null,
  destination_name text not null,
  destination_lat numeric(9,6) not null,
  destination_lng numeric(9,6) not null,
  waypoints_json jsonb not null default '[]'::jsonb,
  is_round_trip boolean not null default false,
  calculated_km numeric(8,2) not null check (calculated_km > 0),
  approved_km numeric(8,2) check (approved_km is null or approved_km > 0),
  route_polyline text,
  member_notes text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh_key text not null,
  auth_key text not null,
  device_platform text not null default 'other'
    check (device_platform in ('android', 'ios', 'other')),
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. ÍNDICES DE RENDIMIENTO (Claves foráneas y consultas móviles frecuentes)
-- ============================================================================

create index if not exists idx_profiles_rank_id on public.profiles (rank_id);
create index if not exists idx_profiles_ranking on public.profiles (total_approved_km desc)
  where is_active = true and is_visible_in_ranking = true;
create index if not exists idx_motorcycles_user_id on public.motorcycles (user_id);
create index if not exists idx_user_permissions_user_id on public.user_permissions (user_id);
create index if not exists idx_user_permissions_code on public.user_permissions (permission_code);
create index if not exists idx_announcements_feed on public.announcements (is_pinned desc, created_at desc);
create index if not exists idx_rides_schedule on public.rides (status, meetup_at desc);
create index if not exists idx_ride_waypoints_ride on public.ride_waypoints (ride_id, step_order);
create index if not exists idx_ride_attendees_ride on public.ride_attendees (ride_id, rsvp_status);
create index if not exists idx_ride_attendees_user on public.ride_attendees (user_id);
create index if not exists idx_ride_formations_order on public.ride_formations (ride_id, position_number);
create index if not exists idx_mileage_logs_user_status on public.mileage_logs (user_id, status, ride_date desc);
create index if not exists idx_mileage_logs_pending on public.mileage_logs (created_at desc)
  where status = 'pending';
create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

-- ============================================================================
-- 3. FUNCIONES AUXILIARES DE SEGURIDAD (Esquema private)
-- ============================================================================

create or replace function private.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
  );
$$;

create or replace function private.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.system_role = 'superadmin'
  );
$$;

create or replace function private.is_president_or_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.system_role in ('superadmin', 'president')
  );
$$;

create or replace function private.has_permission(perm_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and (
        p.system_role in ('superadmin', 'president')
        or exists (
          select 1
          from public.user_permissions up
          where up.user_id = p.id
            and up.permission_code = perm_code
        )
      )
  );
$$;

revoke all on function private.is_active_member() from public, anon;
revoke all on function private.is_superadmin() from public, anon;
revoke all on function private.is_president_or_superadmin() from public, anon;
revoke all on function private.has_permission(text) from public, anon;

grant execute on function private.is_active_member() to authenticated;
grant execute on function private.is_superadmin() to authenticated;
grant execute on function private.is_president_or_superadmin() to authenticated;
grant execute on function private.has_permission(text) to authenticated;

-- ============================================================================
-- 4. TRIGGERS AUTOMÁTICOS DE INTEGRIDAD Y NEGOCIO
-- ============================================================================

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger trg_announcements_updated_at
  before update on public.announcements
  for each row execute function private.set_updated_at();

create trigger trg_rides_updated_at
  before update on public.rides
  for each row execute function private.set_updated_at();

create trigger trg_ride_formations_updated_at
  before update on public.ride_formations
  for each row execute function private.set_updated_at();

-- Crear perfil automáticamente cuando un usuario se registra en Supabase Auth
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

  insert into public.profiles (id, email, full_name, biker_nickname, rank_id)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'biker_nickname',
    default_rank_id
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Evitar escalación de privilegios al editar profiles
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

  -- total_approved_km solo puede cambiarlo el trigger de mileage_logs
  if new.total_approved_km is distinct from old.total_approved_km then
    raise exception 'El kilometraje acumulado se calcula automáticamente';
  end if;

  -- rank_id e is_active requieren permiso members.manage
  if (new.rank_id is distinct from old.rank_id or new.is_active is distinct from old.is_active)
     and not can_manage_members then
    raise exception 'No tienes permiso para cambiar rangos o estado de miembros';
  end if;

  return new;
end;
$$;

create trigger trg_guard_profile_sensitive_columns
  before update on public.profiles
  for each row execute function private.guard_profile_sensitive_columns();

-- Recalcular kilometraje oficial acumulado automáticamente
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

  update public.profiles
  set total_approved_km = new_total
  where id = target_user;

  return coalesce(new, old);
end;
$$;

create trigger trg_recalculate_user_approved_km
  after insert or update or delete on public.mileage_logs
  for each row execute function private.recalculate_user_approved_km();

-- ============================================================================
-- 5. HABILITAR RLS Y POLÍTICAS DE SEGURIDAD EN TODAS LAS TABLAS
-- ============================================================================

alter table public.ranks enable row level security;
alter table public.profiles enable row level security;
alter table public.motorcycles enable row level security;
alter table public.permissions enable row level security;
alter table public.user_permissions enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_acks enable row level security;
alter table public.rides enable row level security;
alter table public.ride_waypoints enable row level security;
alter table public.ride_attendees enable row level security;
alter table public.ride_formations enable row level security;
alter table public.mileage_logs enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.audit_logs enable row level security;

-- RANKS
create policy "ranks_select_active_members" on public.ranks
  for select to authenticated
  using (private.is_active_member());

create policy "ranks_manage_authorized" on public.ranks
  for all to authenticated
  using (private.has_permission('members.manage'))
  with check (private.has_permission('members.manage'));

-- PROFILES
create policy "profiles_select_active_members" on public.profiles
  for select to authenticated
  using (private.is_active_member() or (select auth.uid()) = id);

create policy "profiles_update_own_or_manager" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id or private.has_permission('members.manage') or private.is_superadmin())
  with check ((select auth.uid()) = id or private.has_permission('members.manage') or private.is_superadmin());

-- MOTORCYCLES
create policy "motorcycles_select_active_members" on public.motorcycles
  for select to authenticated
  using (private.is_active_member());

create policy "motorcycles_insert_own" on public.motorcycles
  for insert to authenticated
  with check ((select auth.uid()) = user_id and private.is_active_member());

create policy "motorcycles_update_own" on public.motorcycles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "motorcycles_delete_own_or_superadmin" on public.motorcycles
  for delete to authenticated
  using ((select auth.uid()) = user_id or private.is_superadmin());

-- PERMISSIONS (Catálogo)
create policy "permissions_select_active_members" on public.permissions
  for select to authenticated
  using (private.is_active_member());

create policy "permissions_manage_superadmin" on public.permissions
  for all to authenticated
  using (private.is_superadmin())
  with check (private.is_superadmin());

-- USER_PERMISSIONS (Panel de Permisos)
create policy "user_permissions_select_own_or_manager" on public.user_permissions
  for select to authenticated
  using ((select auth.uid()) = user_id or private.has_permission('permissions.manage'));

create policy "user_permissions_manage_authorized" on public.user_permissions
  for all to authenticated
  using (private.has_permission('permissions.manage'))
  with check (private.has_permission('permissions.manage'));

-- ANNOUNCEMENTS
create policy "announcements_select_active_members" on public.announcements
  for select to authenticated
  using (private.is_active_member());

create policy "announcements_manage_authorized" on public.announcements
  for all to authenticated
  using (private.has_permission('announcements.manage'))
  with check (private.has_permission('announcements.manage'));

-- ANNOUNCEMENT_ACKS
create policy "announcement_acks_select_active" on public.announcement_acks
  for select to authenticated
  using (private.is_active_member());

create policy "announcement_acks_insert_own" on public.announcement_acks
  for insert to authenticated
  with check ((select auth.uid()) = user_id and private.is_active_member());

create policy "announcement_acks_delete_own" on public.announcement_acks
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RIDES & WAYPOINTS
create policy "rides_select_active_members" on public.rides
  for select to authenticated
  using (private.is_active_member());

create policy "rides_manage_planners" on public.rides
  for all to authenticated
  using (private.has_permission('rides.plan'))
  with check (private.has_permission('rides.plan'));

create policy "ride_waypoints_select_active_members" on public.ride_waypoints
  for select to authenticated
  using (private.is_active_member());

create policy "ride_waypoints_manage_planners" on public.ride_waypoints
  for all to authenticated
  using (private.has_permission('rides.plan'))
  with check (private.has_permission('rides.plan'));

-- RIDE_ATTENDEES (RSVP)
create policy "ride_attendees_select_active_members" on public.ride_attendees
  for select to authenticated
  using (private.is_active_member());

create policy "ride_attendees_insert_own_or_formation" on public.ride_attendees
  for insert to authenticated
  with check (
    ((select auth.uid()) = user_id and private.is_active_member())
    or private.has_permission('rides.formation')
  );

create policy "ride_attendees_update_own_or_formation" on public.ride_attendees
  for update to authenticated
  using ((select auth.uid()) = user_id or private.has_permission('rides.formation'))
  with check ((select auth.uid()) = user_id or private.has_permission('rides.formation'));

create policy "ride_attendees_delete_own_or_formation" on public.ride_attendees
  for delete to authenticated
  using ((select auth.uid()) = user_id or private.has_permission('rides.formation'));

-- RIDE_FORMATIONS (Panel de Orden de Rodada)
create policy "ride_formations_select_active_members" on public.ride_formations
  for select to authenticated
  using (private.is_active_member());

create policy "ride_formations_manage_authorized" on public.ride_formations
  for all to authenticated
  using (private.has_permission('rides.formation'))
  with check (private.has_permission('rides.formation'));

-- MILEAGE_LOGS (Registro y Autorización de Kilometraje)
create policy "mileage_logs_select_active_members" on public.mileage_logs
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or status = 'approved'
    or private.has_permission('mileage.approve')
  );

create policy "mileage_logs_insert_own_pending" on public.mileage_logs
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and private.is_active_member()
    and status = 'pending'
    and reviewed_by is null
  );

create policy "mileage_logs_update_own_pending" on public.mileage_logs
  for update to authenticated
  using ((select auth.uid()) = user_id and status = 'pending')
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and reviewed_by is null
  );

create policy "mileage_logs_update_approvers" on public.mileage_logs
  for update to authenticated
  using (private.has_permission('mileage.approve'))
  with check (private.has_permission('mileage.approve'));

create policy "mileage_logs_delete_own_pending_or_superadmin" on public.mileage_logs
  for delete to authenticated
  using (((select auth.uid()) = user_id and status = 'pending') or private.is_superadmin());

-- PUSH_SUBSCRIPTIONS
create policy "push_subscriptions_select_own_or_superadmin" on public.push_subscriptions
  for select to authenticated
  using ((select auth.uid()) = user_id or private.is_superadmin());

create policy "push_subscriptions_insert_own" on public.push_subscriptions
  for insert to authenticated
  with check ((select auth.uid()) = user_id and private.is_active_member());

create policy "push_subscriptions_update_own" on public.push_subscriptions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "push_subscriptions_delete_own_or_superadmin" on public.push_subscriptions
  for delete to authenticated
  using ((select auth.uid()) = user_id or private.is_superadmin());

-- AUDIT_LOGS
create policy "audit_logs_select_leadership" on public.audit_logs
  for select to authenticated
  using (private.is_president_or_superadmin());

create policy "audit_logs_insert_authenticated_actor" on public.audit_logs
  for insert to authenticated
  with check ((select auth.uid()) = actor_id and private.is_active_member());
