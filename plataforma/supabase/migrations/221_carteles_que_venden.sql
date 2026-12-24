-- ============================================================
--  221 · Qué cartel vende (plan Atrae clientes que vende, etapas 2 y 3)
--  ------------------------------------------------------------
--  Hasta ahora se sabía que un pedido llegó «por tus estados» (215), pero
--  no con cuál cartel. Cada cartel que se comparte lleva su código en el
--  enlace (`?c=k7m2xp`) y con él se cuentan sus visitas y sus pedidos.
--
--    1. `atrae_carteles`: una fila por cartel compartido, con cuántos
--       aparatos lo abrieron. Sin datos de quien lo abre.
--    2. La oferta de «La hora del antojo» puede cobrarse sola: precio y
--       horas en la misma fila. Solo vale para ese platillo, en esas horas
--       y para quien entra por ese cartel; el precio lo pone el servidor.
--    3. `orders.cartel_id`: el cartel que trajo el pedido. La escribe solo
--       el servidor, así que entra al candado de columnas (139 → 215).
--    4. `leogin_visita_cartel`: suma una visita sin leer antes la fila.
--    5. `leogin_atrae_senales`: a qué hora y qué día se vende cada
--       platillo, para que la sugerencia de Hoy diga su motivo.
--
--  Aplicar ANTES de desplegar el código. Si el código llega primero nada
--  se rompe: los carteles se comparten y los pedidos entran igual, pero
--  no se cuenta cuál fue y la oferta no se puede activar.
--  Va después de la 220; no depende de ella.
-- ============================================================

begin;

create table if not exists public.atrae_carteles (
  id             uuid        primary key default gen_random_uuid(),
  restaurant_id  uuid        not null references public.restaurants(id) on delete cascade,
  codigo         text        not null check (codigo ~ '^[2-9a-hjkmnp-z]{6}$'),
  tipo           text        not null check (tipo in ('platillo', 'premio', 'bienvenida', 'sin-llamar', 'horario')),
  formato        text        not null default 'clasico' check (char_length(formato) between 1 and 20),
  product_id     uuid        references public.products(id) on delete set null,
  nombre         text        not null check (char_length(nombre) between 1 and 120),
  visitas        integer     not null default 0 check (visitas >= 0),
  oferta_precio  numeric(10,2),
  oferta_desde   timestamptz,
  oferta_hasta   timestamptz,
  created_by     uuid,
  created_at     timestamptz not null default now(),
  constraint atrae_carteles_codigo_unico unique (restaurant_id, codigo),
  -- La oferta va completa o no va, y siempre es de un platillo.
  constraint atrae_carteles_oferta_completa check (
    (oferta_precio is null and oferta_desde is null and oferta_hasta is null)
    or (oferta_precio is not null and oferta_precio > 0 and oferta_desde is not null and oferta_hasta is not null
        and oferta_hasta >= oferta_desde and oferta_hasta <= oferta_desde + interval '24 hours')
  )
);

comment on table public.atrae_carteles is
  'Carteles de Atrae clientes ya compartidos: visitas, pedidos (orders.cartel_id) y su oferta por horas.';

create index if not exists atrae_carteles_recientes_idx
  on public.atrae_carteles (restaurant_id, created_at desc);

alter table public.atrae_carteles enable row level security;
drop policy if exists super_admin_segundo_factor on public.atrae_carteles;
create policy super_admin_segundo_factor on public.atrae_carteles
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.atrae_carteles from public, anon, authenticated, service_role;
grant select, insert, update on public.atrae_carteles to service_role;

-- ── El cartel que trajo el pedido ───────────────────────────
alter table public.orders
  add column if not exists cartel_id uuid references public.atrae_carteles(id) on delete set null;

comment on column public.orders.cartel_id is
  'Cartel de Atrae clientes que trajo el pedido (221). NULL = otro camino.';

create index if not exists orders_cartel_idx
  on public.orders (cartel_id) where cartel_id is not null;

-- Igual que en la 215, con `cartel_id` en la lista.
create or replace function public.leogin_candado_pedido()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    raise exception 'Los pedidos solo se crean desde el servidor.'
      using errcode = '42501';
  end if;

  foreach k in array array[
    'id', 'restaurant_id', 'order_number', 'public_token', 'customer_id', 'created_at', 'client_id',
    'subtotal', 'total', 'discount', 'tip', 'delivery_fee', 'loyalty_discount',
    'loyalty_points_redeemed', 'gift_card_id', 'gift_card_amount', 'coupon_id', 'coupon_code',
    'es_prueba', 'origen', 'cartel_id'
  ] loop
    if (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k) then
      raise exception 'El campo % del pedido solo se cambia desde el servidor.', k
        using errcode = '42501';
    end if;
  end loop;

  return new;
end;
$$;

-- ── Una visita más ──────────────────────────────────────────
create or replace function public.leogin_visita_cartel(p_restaurant_id uuid, p_codigo text)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.atrae_carteles
     set visitas = visitas + 1
   where restaurant_id = p_restaurant_id
     and codigo = p_codigo
     and created_at > now() - interval '60 days';
$$;

revoke all on function public.leogin_visita_cartel(uuid, text) from public, anon, authenticated;
grant execute on function public.leogin_visita_cartel(uuid, text) to service_role;

-- ── Las señales de las últimas cuatro semanas ───────────────
create or replace function public.leogin_atrae_senales(p_restaurant_id uuid, p_tz text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with pedidos as (
    select o.id, o.created_at, (o.created_at at time zone p_tz) as local
      from public.orders o
     where o.restaurant_id = p_restaurant_id
       and o.status <> 'CANCEL'
       and o.es_prueba is not true
       and o.created_at >= now() - interval '28 days'
  ),
  horas as (
    select extract(dow from local)::int as dia, extract(hour from local)::int as hora, count(*)::int as n
      from pedidos group by 1, 2
  ),
  lineas as (
    select i.product_id, p.created_at, extract(dow from p.local)::int as dia, sum(i.quantity)::int as n
      from pedidos p join public.order_items i on i.order_id = p.id
     where i.product_id is not null
     group by 1, 2, 3
  ),
  platillos as (
    select product_id, max(created_at) as ultimo, sum(n)::int as total,
           jsonb_build_array(
             coalesce(sum(n) filter (where dia = 0), 0), coalesce(sum(n) filter (where dia = 1), 0),
             coalesce(sum(n) filter (where dia = 2), 0), coalesce(sum(n) filter (where dia = 3), 0),
             coalesce(sum(n) filter (where dia = 4), 0), coalesce(sum(n) filter (where dia = 5), 0),
             coalesce(sum(n) filter (where dia = 6), 0)) as por_dia
      from lineas group by product_id
  ),
  -- Se vendió hasta la última porción ayer, y a qué hora.
  agotados as (
    select product_id, max(extract(hour from (created_at at time zone p_tz)))::int as hora
      from public.stock_movements
     where restaurant_id = p_restaurant_id
       and reason = 'sale' and balance_after = 0 and product_id is not null
       and created_at >= now() - interval '3 days'
       and (created_at at time zone p_tz)::date = ((now() at time zone p_tz)::date - 1)
     group by product_id
  )
  select jsonb_build_object(
    'dias', (select count(distinct local::date) from pedidos),
    'horas', coalesce((select jsonb_agg(jsonb_build_array(dia, hora, n)) from horas), '[]'::jsonb),
    'platillos', coalesce((select jsonb_agg(jsonb_build_object('id', product_id, 'ultimo', ultimo, 'total', total, 'porDia', por_dia)) from platillos), '[]'::jsonb),
    'agotados', coalesce((select jsonb_agg(jsonb_build_object('id', product_id, 'hora', hora)) from agotados), '[]'::jsonb)
  );
$$;

revoke all on function public.leogin_atrae_senales(uuid, text) from public, anon, authenticated;
grant execute on function public.leogin_atrae_senales(uuid, text) to service_role;

commit;
