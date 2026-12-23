-- ============================================================================
-- Prudent Spirit MG — Migración 010: Guardado Atómico de Orden de Rodada (Sprint 4)
-- Permite a usuarios con permiso 'rides.formation' (Presidente, Superadmin o
-- Capitán/Sargento autorizado) reordenar motos y publicar la formación sin
-- colisiones de UNIQUE(ride_id, position_number).
-- ============================================================================

create or replace function public.save_ride_formation(
  p_ride_id uuid,
  p_formation_type text,
  p_publish boolean,
  p_slots jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_slot jsonb;
begin
  v_actor_id := (select auth.uid());
  if v_actor_id is null or not private.has_permission('rides.formation') then
    raise exception 'No tienes permiso para gestionar el orden de rodada';
  end if;

  if p_formation_type not in ('staggered_zigzag', 'single_file') then
    raise exception 'Tipo de formación inválido';
  end if;

  -- Actualizar configuración de formación en la rodada
  update public.rides
  set
    formation_type = p_formation_type,
    formation_published = coalesce(p_publish, false),
    updated_at = now()
  where id = p_ride_id;

  if not found then
    raise exception 'La rodada especificada no existe';
  end if;

  -- Reemplazar posiciones atómicamente dentro de la misma transacción
  delete from public.ride_formations
  where ride_id = p_ride_id;

  if jsonb_typeof(p_slots) = 'array' and jsonb_array_length(p_slots) > 0 then
    for v_slot in select * from jsonb_array_elements(p_slots)
    loop
      insert into public.ride_formations (
        ride_id,
        user_id,
        motorcycle_id,
        position_number,
        lane_side,
        tactical_role,
        notes,
        updated_by,
        updated_at
      )
      values (
        p_ride_id,
        (v_slot ->> 'user_id')::uuid,
        nullif(v_slot ->> 'motorcycle_id', '')::uuid,
        (v_slot ->> 'position_number')::integer,
        coalesce(v_slot ->> 'lane_side', 'left'),
        coalesce(v_slot ->> 'tactical_role', 'rider'),
        nullif(trim(coalesce(v_slot ->> 'notes', '')), ''),
        v_actor_id,
        now()
      );
    end loop;
  end if;

  insert into public.audit_logs (actor_id, action, target_table, target_id, metadata)
  values (
    v_actor_id,
    case when p_publish then 'ride.formation_published' else 'ride.formation_draft_saved' end,
    'rides',
    p_ride_id,
    jsonb_build_object(
      'formation_type', p_formation_type,
      'published', coalesce(p_publish, false),
      'bikes_count', case when jsonb_typeof(p_slots) = 'array' then jsonb_array_length(p_slots) else 0 end
    )
  );
end;
$$;

revoke all on function public.save_ride_formation(uuid, text, boolean, jsonb) from public, anon;
grant execute on function public.save_ride_formation(uuid, text, boolean, jsonb) to authenticated;
