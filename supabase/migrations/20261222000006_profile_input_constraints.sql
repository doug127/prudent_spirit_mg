-- ============================================================================
-- Prudent Spirit MG — Migración 006: Validaciones de Integridad en PostgreSQL
-- 1) Normaliza filas existentes antes de aplicar los CHECK constraints
-- 2) Respalda en base de datos los límites de nombre (70), apodo (20) y teléfono VE
-- ============================================================================

-- Normalizar longitudes existentes si superaran el límite
update public.profiles
set
  full_name = left(trim(full_name), 70),
  biker_nickname = case
    when biker_nickname is null or trim(biker_nickname) = '' then null
    else left(trim(biker_nickname), 20)
  end
where char_length(full_name) > 70
   or (biker_nickname is not null and (char_length(biker_nickname) > 20 or trim(biker_nickname) = ''));

-- Normalizar teléfonos venezolanos existentes a '+58 4XX-XXXXXXX' (o NULL si era dato de prueba inválido)
with cleaned as (
  select
    id,
    regexp_replace(
      regexp_replace(regexp_replace(phone, '[^0-9]', '', 'g'), '^58', ''),
      '^0',
      ''
    ) as digits
  from public.profiles
  where phone is not null
)
update public.profiles p
set phone = case
  when c.digits ~ '^(412|414|416|422|424|426)[0-9]{7}$'
    then '+58 ' || left(c.digits, 3) || '-' || right(c.digits, 7)
  else null
end
from cleaned c
where p.id = c.id
  and p.phone !~ '^\+58 (412|414|416|422|424|426)-[0-9]{7}$';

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
