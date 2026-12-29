-- ============================================================
-- LO ANULADO NO SE VENDIÓ, Y LOS TOTALES NO SE CORTAN EN 1,000
-- ------------------------------------------------------------
-- Dos fallos que daban cifras equivocadas sin avisar (auditoría 2026-12-29):
--
-- 1. Anular un platillo baja el total del pedido, pero no toca su línea:
--    la resta vive en `order_voids`. El reporte de ventas, los puntos de
--    lealtad y las ediciones de Vitrina leían la línea entera. Cinco
--    limonadas con dos anuladas contaban como cinco: más ganancia de la
--    real, y puntos por lo que el cliente no pagó.
--
-- 2. PostgREST no entrega más de 1,000 filas por consulta. La analítica, lo
--    más pedido y el gasto por cliente sumaban en el servidor web lo que
--    alcanzaba a llegar: con 4,078 pedidos, la analítica decía 978. Ahora
--    suma la base y viaja solo el resultado.
--
-- ORDEN: ANTES de desplegar el código que la usa. Es segura con el código
-- anterior: las tres primeras conservan su forma y las otras son nuevas.
-- Se puede correr más de una vez.
-- ============================================================

-- ── 1. Lo anulado fuera de lo vendido ─────────────────────────

create or replace function public.leogin_sales_report(p_restaurant_id uuid, p_from date, p_to date, p_timezone text DEFAULT 'America/Guatemala'::text, p_cutoff_minutes integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_cut    interval := make_interval(mins => greatest(0, least(coalesce(p_cutoff_minutes, 0), 720)));
  v_since  timestamptz := ((p_from::timestamp) + v_cut) at time zone p_timezone;
  v_until  timestamptz := (((p_to + 1)::timestamp) + v_cut) at time zone p_timezone;
  v_result jsonb;
  v_refunds numeric;
  v_refund_count int;
begin
  with base as (
    select
      o.id, o.order_type, o.payment_method, o.delivery_zone,
      o.subtotal, o.delivery_fee, o.tip, o.total,
      ((o.created_at at time zone p_timezone) - v_cut)::date as local_day
    from orders o
    where o.restaurant_id = p_restaurant_id
      and o.status <> 'CANCEL'
      and not o.es_prueba
      and o.created_at >= v_since
      and o.created_at <  v_until
  ),
  -- Anular no toca la línea del pedido: resta aparte, en order_voids.
  anulado as (
    select v.item_id, sum(v.quantity)::int as unidades
    from order_voids v
    join base b on b.id = v.order_id
    where v.item_id is not null
    group by v.item_id
  ),
  items as (
    select oi.name_snapshot, oi.cost_snapshot,
      oi.quantity - coalesce(a.unidades, 0) as quantity,
      round(oi.subtotal * (oi.quantity - coalesce(a.unidades, 0)) / oi.quantity, 2) as subtotal
    from order_items oi
    join base b on b.id = oi.order_id
    left join anulado a on a.item_id = oi.id
    where oi.quantity > coalesce(a.unidades, 0)
  ),
  totals as (
    select
      count(*)::int as orders,
      coalesce(sum(total), 0)::numeric as revenue,
      coalesce(sum(subtotal), 0)::numeric as product_revenue,
      coalesce(sum(delivery_fee), 0)::numeric as delivery_revenue,
      coalesce(sum(tip), 0)::numeric as tips
    from base
  ),
  cost_totals as (
    select
      coalesce(sum(case when cost_snapshot is not null then cost_snapshot * quantity else 0 end), 0)::numeric as cost,
      coalesce(sum(case when cost_snapshot is not null then subtotal else 0 end), 0)::numeric as costed_revenue
    from items
  ),
  days as (
    select d::date as day from generate_series(p_from, p_to, interval '1 day') d
  ),
  by_day_raw as (
    select local_day, count(*)::int as orders, coalesce(sum(total), 0)::numeric as revenue
    from base
    group by local_day
  ),
  by_day as (
    select to_char(d.day, 'YYYY-MM-DD') as date, coalesce(r.orders, 0) as orders, coalesce(r.revenue, 0) as revenue
    from days d
    left join by_day_raw r on r.local_day = d.day
  ),
  by_channel as (
    select order_type as key, count(*)::int as orders, coalesce(sum(total), 0)::numeric as revenue
    from base
    group by order_type
  ),
  -- Lo cobrado de cada venta, por método y con sus correcciones. Las
  -- devoluciones van aparte, por la fecha en que salió el dinero.
  cobros as (
    select p.order_id, upper(coalesce(nullif(p.method, ''), 'CASH')) as key, sum(p.amount) as monto
    from order_payments p
    join base b on b.id = p.order_id
    where p.kind <> 'REFUND'
    group by 1, 2
  ),
  cobrado as (
    select order_id, sum(monto) as monto from cobros group by order_id
  ),
  pendiente as (
    select b.id as order_id, 'PENDING'::text as key, b.total - coalesce(c.monto, 0) as monto
    from base b
    left join cobrado c on c.order_id = b.id
    where b.total - coalesce(c.monto, 0) >= 0.005
  ),
  by_payment as (
    select key, count(distinct order_id)::int as orders, coalesce(sum(monto), 0)::numeric as revenue
    from (
      select order_id, key, monto from cobros where monto >= 0.005
      union all
      select order_id, key, monto from pendiente
    ) x
    group by key
  ),
  by_zone as (
    select delivery_zone as key, count(*)::int as orders, coalesce(sum(total), 0)::numeric as revenue
    from base
    where delivery_zone is not null
    group by delivery_zone
  ),
  by_product as (
    select
      name_snapshot as name,
      sum(quantity)::int as qty,
      coalesce(sum(subtotal), 0)::numeric as revenue,
      coalesce(sum(case when cost_snapshot is not null then cost_snapshot * quantity else 0 end), 0)::numeric as cost,
      bool_or(cost_snapshot is not null) as has_cost
    from items
    group by name_snapshot
  )
  select jsonb_build_object(
    'orders',          t.orders,
    'revenue',         t.revenue,
    'productRevenue',  t.product_revenue,
    'deliveryRevenue', t.delivery_revenue,
    'tips',            t.tips,
    'cost',            ct.cost,
    'costedRevenue',   ct.costed_revenue,
    'series',      coalesce((select jsonb_agg(jsonb_build_object('date', date, 'orders', orders, 'revenue', revenue) order by date) from by_day), '[]'::jsonb),
    'byChannel',   coalesce((select jsonb_agg(jsonb_build_object('key', key, 'orders', orders, 'revenue', revenue) order by revenue desc) from by_channel), '[]'::jsonb),
    'byPayment',   coalesce((select jsonb_agg(jsonb_build_object('key', key, 'orders', orders, 'revenue', revenue) order by revenue desc) from by_payment), '[]'::jsonb),
    'byZone',      coalesce((select jsonb_agg(jsonb_build_object('key', key, 'orders', orders, 'revenue', revenue) order by revenue desc) from by_zone), '[]'::jsonb),
    'topByRevenue', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'qty', qty, 'revenue', revenue, 'cost', cost, 'profit', revenue - cost, 'hasCost', has_cost) order by revenue desc)
      from (select * from by_product order by revenue desc limit 12) top_rev
    ), '[]'::jsonb),
    'topByQuantity', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'qty', qty) order by qty desc, name)
      from (select name, qty from by_product order by qty desc, name limit 5) top_qty
    ), '[]'::jsonb),
    'topByProfit', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'qty', qty, 'revenue', revenue, 'cost', cost, 'profit', revenue - cost, 'hasCost', has_cost) order by (revenue - cost) desc)
      from (select * from by_product where has_cost order by (revenue - cost) desc limit 12) top_prof
    ), '[]'::jsonb)
  )
  into v_result
  from totals t, cost_totals ct;

  select coalesce(-sum(p.amount), 0)::numeric, count(distinct p.order_id)::int
    into v_refunds, v_refund_count
    from order_payments p
    join orders o on o.id = p.order_id
   where p.restaurant_id = p_restaurant_id
     and p.kind = 'REFUND'
     and not o.es_prueba
     and p.created_at >= v_since
     and p.created_at <  v_until;

  return v_result || jsonb_build_object('refunds', v_refunds, 'refundOrders', v_refund_count);
end;
$function$;

create or replace function public.leogin_puntos_compra(p_restaurant_id uuid, p_order_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(sum(coalesce(
    case when p.loyalty_points is not null then greatest(p.loyalty_points, 0) * (i.quantity - coalesce(a.unidades, 0)) end,
    floor(round(i.subtotal * (i.quantity - coalesce(a.unidades, 0)) / i.quantity, 2) * s.earn_rate / coalesce(nullif(s.earn_amount, 0), 10))
  )), 0)::integer
  from public.orders o
  join public.loyalty_settings s on s.restaurant_id = o.restaurant_id
  join public.order_items i on i.order_id = o.id and not coalesce(i.is_reward, false)
  left join public.products p on p.id = i.product_id
  left join lateral (
    select sum(v.quantity)::int as unidades from public.order_voids v where v.order_id = o.id and v.item_id = i.id
  ) a on true
  where o.id = p_order_id and o.restaurant_id = p_restaurant_id and i.quantity > coalesce(a.unidades, 0);
$function$;

create or replace function public.vitrina_archivar_edicion(p_restaurant uuid, p_cierre timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_config  jsonb;
  v_content jsonb;
  v_title   text;
  v_kicker  text;
  v_abre    timestamptz;
  v_cierra  timestamptz;
  v_desde   timestamptz;
  v_id      uuid;
begin
  select coalesce(config, '{}'::jsonb), coalesce(content, '{}'::jsonb)
    into v_config, v_content
    from restaurant_themes where restaurant_id = p_restaurant;
  if not found or coalesce((v_config ->> 'launchMode')::boolean, false) is not true then
    return null;
  end if;

  v_title  := coalesce(nullif(trim(v_content -> 'vitrina' ->> 'launchTitle'), ''), 'Edición');
  v_kicker := coalesce(v_content -> 'vitrina' ->> 'launchKicker', '');
  begin
    v_abre := nullif(v_config ->> 'launchOpensAt', '')::timestamptz;
  exception when others then v_abre := null;
  end;
  begin
    v_cierra := coalesce(p_cierre, nullif(v_config ->> 'launchEndsAt', '')::timestamptz);
  exception when others then v_cierra := p_cierre;
  end;
  if v_cierra is null then
    return null;
  end if;

  select id into v_id from drop_editions
   where restaurant_id = p_restaurant and title = v_title and closes_at = v_cierra;
  if found then
    return v_id;
  end if;

  -- Ventana de la edición para contar lo vendido: desde que abrió; si no
  -- tenía apertura, desde el cierre de la anterior; y si es la primera, la
  -- semana previa al cierre.
  v_desde := coalesce(
    v_abre,
    (select max(closes_at) from drop_editions where restaurant_id = p_restaurant and closes_at < v_cierra),
    v_cierra - interval '7 days'
  );

  insert into drop_editions (restaurant_id, title, kicker, opens_at, closes_at)
  values (p_restaurant, v_title, v_kicker, v_abre, v_cierra)
  returning id into v_id;

  insert into drop_edition_items (edition_id, position, product_id, name, image_url, price, units_sold, sold_out, sold_out_at)
  select v_id,
         row_number() over (order by coalesce(c.sort_order, 999), p.sort_order, p.name),
         p.id, p.name, p.image_url, p.price,
         coalesce(v.unidades, 0),
         (p.is_available is false) or (p.track_stock and coalesce(p.stock, 0) <= 0),
         case when p.unavailable_at between v_desde and v_cierra then p.unavailable_at end
    from products p
    left join categories c on c.id = p.category_id
    left join lateral (
      select sum(oi.quantity - coalesce(a.unidades, 0))::int as unidades
        from order_items oi
        join orders o on o.id = oi.order_id
        left join lateral (
          select sum(ov.quantity)::int as unidades from order_voids ov where ov.order_id = o.id and ov.item_id = oi.id
        ) a on true
       where oi.product_id = p.id
         and o.restaurant_id = p_restaurant
         and o.status <> 'CANCEL'
         and o.created_at between v_desde and v_cierra
    ) v on true
   where p.restaurant_id = p_restaurant
     and p.is_active;

  -- «Agotado en …»: solo si TODAS las piezas se acabaron, con la hora de la
  -- última.
  update drop_editions e
     set sold_out_at = (select max(i.sold_out_at) from drop_edition_items i where i.edition_id = v_id)
   where e.id = v_id
     and exists (select 1 from drop_edition_items i where i.edition_id = v_id)
     and not exists (
       select 1 from drop_edition_items i
        where i.edition_id = v_id and (not i.sold_out or i.sold_out_at is null)
     );

  return v_id;
end;
$function$;

-- ── 2. Sumas completas ────────────────────────────────────────

-- Unidades vendidas por platillo desde un momento. `[{id, name, unidades}]`.
create or replace function public.leogin_unidades_vendidas(p_restaurant uuid, p_desde timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'unidades', unidades) order by unidades desc, name), '[]'::jsonb)
  from (
    select i.product_id as id, max(i.name_snapshot) as name, sum(i.quantity - coalesce(a.unidades, 0))::int as unidades
    from public.orders o
    join public.order_items i on i.order_id = o.id
    left join lateral (
      select sum(v.quantity)::int as unidades from public.order_voids v where v.order_id = o.id and v.item_id = i.id
    ) a on true
    where o.restaurant_id = p_restaurant
      and o.created_at >= p_desde
      and o.status <> 'CANCEL'
      and not o.es_prueba
      and i.product_id is not null
      and i.quantity > coalesce(a.unidades, 0)
    group by i.product_id
  ) t;
$$;

-- Pedidos entregados y gasto de cada cliente. Sin lista, todos los que compraron.
create or replace function public.leogin_compras_de_clientes(p_restaurant uuid, p_clientes uuid[] default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', customer_id, 'pedidos', pedidos, 'gasto', gasto)), '[]'::jsonb)
  from (
    select o.customer_id, count(*)::int as pedidos, sum(o.total)::numeric as gasto
    from public.orders o
    where o.restaurant_id = p_restaurant
      and o.status = 'DELIVERED'
      and not o.es_prueba
      and o.customer_id is not null
      and (p_clientes is null or o.customer_id = any (p_clientes))
    group by o.customer_id
  ) t;
$$;

-- Operación del periodo, en días de negocio (mismo corte que la caja).
create or replace function public.leogin_analitica(
  p_restaurant uuid, p_from date, p_to date,
  p_timezone text default 'America/Guatemala', p_cutoff_minutes integer default 0
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with corte as (
    select pg_catalog.make_interval(mins => greatest(0, least(coalesce(p_cutoff_minutes, 0), 720))) as c
  ),
  base as (
    select o.id, o.order_type, o.payment_method, o.delivery_zone, o.status, o.ready_at, o.delivered_at,
      o.created_at at time zone p_timezone as local,
      -- Un pedido programado empieza a contar cuando toca prepararlo.
      greatest(o.created_at, coalesce(o.preparar_desde, o.created_at)) as empieza
    from public.orders o, corte
    where o.restaurant_id = p_restaurant
      and not o.es_prueba
      and o.created_at >= (p_from::timestamp + corte.c) at time zone p_timezone
      and o.created_at <  ((p_to + 1)::timestamp + corte.c) at time zone p_timezone
  ),
  validos as (select * from base where status <> 'CANCEL'),
  tiempos as (
    select extract(epoch from ready_at - empieza) / 60 as prep,
      case when order_type = 'DELIVERY' then extract(epoch from delivered_at - empieza) / 60 end as entrega
    from validos
  ),
  vendido as (
    select i.product_id as id, case when i.product_id is null then i.name_snapshot end as suelto,
      max(i.name_snapshot) as name, sum(i.quantity - coalesce(a.unidades, 0))::int as qty
    from validos b
    join public.order_items i on i.order_id = b.id
    left join lateral (
      select sum(v.quantity)::int as unidades from public.order_voids v where v.order_id = b.id and v.item_id = i.id
    ) a on true
    where i.quantity > coalesce(a.unidades, 0)
    group by 1, 2
  )
  select jsonb_build_object(
    'pedidos', (select count(*) from base),
    'cancelados', (select count(*) from base where status = 'CANCEL'),
    'calor', (select coalesce(jsonb_agg(jsonb_build_object('day', dia, 'hour', hora, 'count', n)), '[]'::jsonb)
      from (select extract(dow from local - c)::int as dia, extract(hour from local)::int as hora, count(*)::int as n
            from base, corte group by 1, 2) t),
    'canales', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb)
      from (select order_type as k, count(*)::int as n from validos group by 1) t),
    'pagos', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb)
      from (select coalesce(payment_method, '') as k, count(*)::int as n from validos group by 1) t),
    'zonas', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb)
      from (select delivery_zone as k, count(*)::int as n from validos where delivery_zone <> '' group by 1) t),
    'prep', (select jsonb_build_object('min', avg(prep), 'n', count(*)) from tiempos where prep >= 0 and prep < 1440),
    'entrega', (select jsonb_build_object('min', avg(entrega), 'n', count(*)) from tiempos where entrega >= 0 and entrega < 1440),
    'platillos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'qty', qty)), '[]'::jsonb) from vendido)
  );
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.leogin_sales_report(uuid, date, date, text, integer)',
    'public.leogin_puntos_compra(uuid, uuid)',
    'public.vitrina_archivar_edicion(uuid, timestamptz)',
    'public.leogin_unidades_vendidas(uuid, timestamptz)',
    'public.leogin_compras_de_clientes(uuid, uuid[])',
    'public.leogin_analitica(uuid, date, date, text, integer)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
