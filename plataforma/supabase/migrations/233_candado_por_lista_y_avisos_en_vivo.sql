-- ============================================================
-- 233 · Candado por lista en restaurants y avisos en vivo
-- ------------------------------------------------------------
-- Auditoría de lanzamiento 2026-12-29. Se puede aplicar antes o después del
-- despliegue: el código de hoy ya escribe solo las columnas permitidas.
--
-- 1. La 136 protegía una lista de columnas PROHIBIDAS. Las que llegaron
--    después quedaron abiertas: un dueño podía marcarse `es_muestra` (226) y
--    dejar de recibir cobros, y Caja o Recepción podían cambiar el horario,
--    el WhatsApp de los pedidos o el arqueo ciego hablando directo con la
--    base. Ahora es al revés: solo se cambia lo que está en la lista, con el
--    permiso de su pantalla. Una columna nueva nace cerrada.
-- 2. `waiter_calls` faltaba en la publicación de Realtime de producción (la
--    048 no quedó aplicada ahí). Con una sola tabla ausente, el canal entero
--    del salón decía «conectado» y no recibía nada.
-- 3. La vista de ventas del mes queda cerrada como ya está en producción.
-- 4. Las funciones que usan las políticas fijan su search_path.
-- ============================================================

-- ── 1. RESTAURANTS: qué se cambia con la sesión de una persona ────────
create or replace function public.leogin_candado_restaurante()
returns trigger
language plpgsql
set search_path to ''
as $$
declare
  k       text;
  antes   jsonb;
  despues jsonb;
  -- Perfil del negocio (updateRestaurantInfo).
  de_perfil constant text[] := array[
    'name', 'tagline', 'address', 'contact_email',
    'whatsapp_number', 'orders_whatsapp', 'orders_whatsapp_enabled'
  ];
  -- Horario, pausa, entrega e idiomas (lib/actions/restaurant.ts).
  de_ajustes constant text[] := array[
    'hours', 'hour_exceptions', 'timezone', 'day_cutoff_minutes',
    'orders_paused', 'orders_paused_until', 'pause_message', 'menu_languages',
    'location_lat', 'location_lng', 'delivery_radius_km', 'reparto_confirmado_en'
  ];
begin
  -- El servidor (service_role) y las funciones security definer no pasan por
  -- aquí: ya comprobaron quién es y qué puede.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    raise exception 'Los restaurantes solo se crean desde el servidor.'
      using errcode = '42501';
  end if;

  antes := to_jsonb(old);
  despues := to_jsonb(new);

  for k in
    select c.key from jsonb_each(despues) c
     where c.value is distinct from (antes -> c.key)
  loop
    if k = any (de_perfil) then
      if not public.leogin_puede(old.id, 'perfil') then
        raise exception 'No tienes permiso para cambiar el perfil del negocio.'
          using errcode = '42501';
      end if;
    elsif k = any (de_ajustes) then
      if not public.leogin_puede(old.id, 'ajustes') then
        raise exception 'No tienes permiso para cambiar los ajustes del local.'
          using errcode = '42501';
      end if;
    else
      raise exception 'El campo % solo se cambia desde el servidor.', k
        using errcode = '42501';
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists candado_columnas_restaurante on public.restaurants;
create trigger candado_columnas_restaurante
  before insert or update on public.restaurants
  for each row execute function public.leogin_candado_restaurante();

-- La fila ya solo se abre a quien tiene alguna de esas dos llaves.
drop policy if exists seccion_update on public.restaurants;
create policy seccion_update on public.restaurants
  as restrictive for update to authenticated
  using (public.leogin_puede(id, 'perfil', 'ajustes'))
  with check (public.leogin_puede(id, 'perfil', 'ajustes'));

-- ── 2. Realtime: todas las tablas que escuchan las pantallas ──────────
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array[
    'orders', 'waiter_calls', 'table_sessions', 'order_payments', 'waitlist_entries'
  ] loop
    if to_regclass('public.' || t) is not null and not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ── 3. Ventas del mes de todos los locales: solo el servidor ──────────
do $$
begin
  if to_regclass('public.restaurant_gmv_current_month') is not null then
    alter view public.restaurant_gmv_current_month set (security_invoker = true);
    revoke all on public.restaurant_gmv_current_month from public, anon, authenticated;
    grant select on public.restaurant_gmv_current_month to service_role;
  end if;
end;
$$;

-- ── 4. Funciones de las políticas: search_path fijo ───────────────────
alter function public.get_my_role()              set search_path to public, pg_temp;
alter function public.get_my_restaurant_id()     set search_path to public, pg_temp;
alter function public.get_my_org_id()            set search_path to public, pg_temp;
alter function public.is_member_of(uuid)         set search_path to public, pg_temp;
alter function public.is_my_group_branch(uuid)   set search_path to public, pg_temp;
do $$
begin
  if to_regprocedure('public.my_role_in(uuid)') is not null then
    alter function public.my_role_in(uuid) set search_path to public, pg_temp;
  end if;
end;
$$;
