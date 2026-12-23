-- ============================================================================
-- Migración 012: RPC seguro para registrar/reasignar suscripciones Web Push
-- Evita conflictos RLS (USING expression) cuando un mismo teléfono/endpoint
-- cambia de cuenta o re-registra su suscripción Push.
-- ============================================================================

create or replace function public.register_push_subscription(
  p_endpoint text,
  p_p256dh_key text,
  p_auth_key text,
  p_device_platform text default 'other',
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_platform text := case
    when p_device_platform in ('android', 'ios', 'other') then p_device_platform
    else 'other'
  end;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para activar notificaciones push.'
      using errcode = '42501';
  end if;

  if not private.is_active_member() then
    raise exception 'Tu cuenta debe estar activa para registrar notificaciones push.'
      using errcode = '42501';
  end if;

  if coalesce(trim(p_endpoint), '') = ''
     or coalesce(trim(p_p256dh_key), '') = ''
     or coalesce(trim(p_auth_key), '') = '' then
    raise exception 'Datos de suscripción Push incompletos.'
      using errcode = '22023';
  end if;

  insert into public.push_subscriptions (
    user_id,
    endpoint,
    p256dh_key,
    auth_key,
    device_platform,
    user_agent,
    last_used_at
  )
  values (
    v_uid,
    trim(p_endpoint),
    trim(p_p256dh_key),
    trim(p_auth_key),
    v_platform,
    left(coalesce(p_user_agent, ''), 300),
    now()
  )
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh_key = excluded.p256dh_key,
        auth_key = excluded.auth_key,
        device_platform = excluded.device_platform,
        user_agent = excluded.user_agent,
        last_used_at = now();
end;
$$;

revoke all on function public.register_push_subscription(text, text, text, text, text) from public;
grant execute on function public.register_push_subscription(text, text, text, text, text) to authenticated;
