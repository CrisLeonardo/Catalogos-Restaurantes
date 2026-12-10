-- ============================================================
--  RINCÓN 502 · SIMULACIÓN DE OPERACIÓN · PARTE 5 de 5
--  Compras e inventario (kárdex) con lo que de verdad se vendió
--  ------------------------------------------------------------
--  · «Inicio del control»: el conteo de apertura de cada insumo, hecho
--    justo después del último pedido real.
--  · Cada día descuenta de los insumos lo que pidieron las recetas de los
--    pedidos simulados (y de las bolsas y servilletas de los pedidos para
--    llevar), y de las existencias de los platillos que se venden por unidad.
--  · Órdenes de compra: recibidas (ayer y hoy), enviadas, un borrador y una
--    cancelada; las compras recibidas suman al kárdex.
--  · Algunas mermas. Lo que queda por debajo de «tener siempre» sale en la
--    lista de compras.
--
--  IDEMPOTENTE. Correr DESPUÉS de las Partes 1 a 4. Deshacer: sim_deshacer.sql
-- ============================================================

do $$
declare
  v_rid    uuid;
  v_tz     text;
  v_t0     timestamptz;
  v_hoy    date;
  v_po     uuid;
  v_folio  int;
  v_total  numeric;
  v_n      int;
  sp       record;
  v_cuando timestamptz;
begin
  select id, coalesce(timezone, 'America/Guatemala') into v_rid, v_tz from restaurants where slug = 'rincon502';
  if v_rid is null then raise exception 'No existe el restaurante con slug = ''rincon502''.'; end if;

  if exists (select 1 from stock_movements where restaurant_id = v_rid and ingredient_id is not null) then
    raise notice 'Parte 5: el kárdex ya está sembrado. No se hizo nada.';
    return;
  end if;
  if not exists (select 1 from ingredients where restaurant_id = v_rid) then
    raise exception 'Faltan los insumos: corre primero la Parte 1.';
  end if;

  perform setseed(0.5055);
  v_hoy := (now() at time zone v_tz)::date;
  select min(created_at) - interval '5 minutes' into v_t0
    from orders where restaurant_id = v_rid and client_id::text like 'de305020-0000-4000-8000-%';
  v_t0 := coalesce(v_t0, now() - interval '2 days');

  -- ══════════════════════════════════════════════════════════
  -- 1. Consumo real: recetas × pedidos simulados, por día
  -- ══════════════════════════════════════════════════════════
  create temp table _cons (ing_id uuid, dia date, qty numeric) on commit drop;

  insert into _cons
  select ri.ingredient_id, (o.created_at at time zone v_tz)::date, sum(ri.quantity * oi.quantity)
  from orders o
  join order_items oi on oi.order_id = o.id
  join recipe_items ri on ri.product_id = oi.product_id
  where o.restaurant_id = v_rid and o.client_id::text like 'de305020-0000-4000-8000-%' and o.status <> 'CANCEL'
  group by ri.ingredient_id, (o.created_at at time zone v_tz)::date;

  -- Empaques: bolsa y servilletas en lo que sale del local; servilletas en mesa.
  insert into _cons
  select i.id, (o.created_at at time zone v_tz)::date,
         sum(case i.name when 'Bolsa para llevar' then (case when o.order_type = 'DINE_IN' then 0 else 1 end)
                         when 'Servilletas' then (case when o.order_type = 'DINE_IN' then 3 else 5 end) end)
  from orders o join ingredients i on i.restaurant_id = o.restaurant_id and i.name in ('Bolsa para llevar', 'Servilletas')
  where o.restaurant_id = v_rid and o.client_id::text like 'de305020-0000-4000-8000-%' and o.status <> 'CANCEL'
  group by i.id, (o.created_at at time zone v_tz)::date;

  -- Platillos que se venden por unidad con existencias.
  create temp table _pcons (prod_id uuid, dia date, qty numeric) on commit drop;
  insert into _pcons
  select oi.product_id, (o.created_at at time zone v_tz)::date, sum(oi.quantity)
  from orders o join order_items oi on oi.order_id = o.id
  join products p on p.id = oi.product_id and p.track_stock
  where o.restaurant_id = v_rid and o.client_id::text like 'de305020-0000-4000-8000-%' and o.status <> 'CANCEL'
  group by oi.product_id, (o.created_at at time zone v_tz)::date;

  -- ══════════════════════════════════════════════════════════
  -- 2. Órdenes de compra
  -- ══════════════════════════════════════════════════════════
  create temp table _mov (
    item_kind text, ing_id uuid, prod_id uuid, ts timestamptz,
    delta numeric, reason text, nota text, unit_cost numeric
  ) on commit drop;

  create temp table _plan (sup text, estado text, cuando timestamptz, nota text, recibe_bajos boolean) on commit drop;
  insert into _plan values
    ('Carnes y Embutidos El Progreso',        'RECIBIDA',  ((v_hoy - 1) + time '07:40') at time zone v_tz, 'Pedido de carnes de la semana', false),
    ('Lácteos del Oriente',                   'RECIBIDA',  ((v_hoy - 1) + time '08:10') at time zone v_tz, 'Quesos y lácteos de la semana', true),
    ('Verduras y Frutas Don Chepe',           'RECIBIDA',  ((v_hoy - 1) + time '06:30') at time zone v_tz, 'Verdura fresca del mercado', false),
    ('Panadería La Espiga',                   'RECIBIDA',  ((v_hoy - 1) + time '07:00') at time zone v_tz, 'Pan del día para la semana', true),
    ('Distribuidora La Económica',            'RECIBIDA',  (v_hoy + time '08:20') at time zone v_tz,       'Abarrotes del mes', false),
    ('Distribuidora de Bebidas del Oriente',  'RECIBIDA',  (v_hoy + time '09:10') at time zone v_tz,       'Reposición de bebidas (cambio de envases)', true),
    ('Verduras y Frutas Don Chepe',           'ENVIADA',   (v_hoy + time '10:30') at time zone v_tz,       'Verdura para mañana', true),
    ('Empaques y Desechables GT',             'ENVIADA',   (v_hoy + time '10:20') at time zone v_tz,       'Empaques para domicilio', true),
    ('Carnes y Embutidos El Progreso',        'BORRADOR',  (v_hoy + time '12:30') at time zone v_tz,       'Carnes para el fin de semana', true),
    ('Empaques y Desechables GT',             'CANCELADA', ((v_hoy - 1) + time '15:00') at time zone v_tz, 'Empaques (pedido duplicado)', true);

  for sp in
    select s.id as sup_id, s.name as sup_name, p.* from _plan p
    join suppliers s on s.restaurant_id = v_rid and s.name = p.sup
    order by p.cuando
  loop
    v_cuando := least(sp.cuando, now() - interval '10 minutes');
    select coalesce(max(folio), 0) + 1 into v_folio from purchase_orders where restaurant_id = v_rid;

    insert into purchase_orders (restaurant_id, supplier_id, folio, estado, total, notes, created_at)
    values (v_rid, sp.sup_id, v_folio, 'BORRADOR', 0, sp.nota, v_cuando)
    returning id into v_po;

    -- Insumos del proveedor. Las compras que se reciben dejan fuera lo que ya anda bajo
    -- (queda en la lista de compras) salvo que el proveedor no tenga otro pedido abierto.
    insert into purchase_order_items (purchase_order_id, descripcion, cantidad, unidad,
                                      costo_unitario, subtotal, ingredient_id)
    select v_po, i.name, q.cant, i.unit, q.costo, round(q.cant * q.costo, 2), i.id
    from ingredients i
    cross join lateral (
      select greatest(i.presentacion_cantidad, ceil(greatest(i.nivel_surtido - i.stock, 0) / i.presentacion_cantidad) * i.presentacion_cantidad) as cant,
             round((i.cost_per_unit * (0.95 + random() * 0.10))::numeric, 4) as costo
    ) q
    where i.restaurant_id = v_rid and i.supplier_id = sp.sup_id and i.presentacion_cantidad > 0
      and (sp.estado <> 'RECIBIDA' or i.stock > 0)
      and (i.nivel_surtido is null or i.nivel_surtido = 0 or i.stock <= i.nivel_surtido * 0.85);

    if sp.estado = 'RECIBIDA' and not sp.recibe_bajos then
      delete from purchase_order_items it
      using ingredients i
      where it.purchase_order_id = v_po and i.id = it.ingredient_id
        and i.nivel_surtido > 0 and i.stock <= i.nivel_surtido * 0.35;
    end if;
    -- Algunas ausencias para que no todas las compras sean idénticas.
    if sp.estado <> 'BORRADOR' then
      delete from purchase_order_items it where it.purchase_order_id = v_po and random() < 0.12;
    end if;

    -- Platillos con existencias que también se compran (a la distribuidora de bebidas).
    if sp.sup = 'Distribuidora de Bebidas del Oriente' then
      insert into purchase_order_items (purchase_order_id, descripcion, cantidad, unidad,
                                        costo_unitario, subtotal, product_id)
      select v_po, p.name, c.cant, 'unidad', c.costo, round(c.cant * c.costo, 2), p.id
      from products p
      cross join lateral (
        select greatest(p.presentacion_cantidad, ceil(greatest(p.nivel_surtido - p.stock, 0) / p.presentacion_cantidad) * p.presentacion_cantidad) as cant,
               round((p.cost * (0.97 + random() * 0.06))::numeric, 4) as costo
      ) c
      where p.restaurant_id = v_rid and p.supplier_id = sp.sup_id and p.track_stock and p.cost is not null
        and p.presentacion_cantidad > 0;
    end if;

    select coalesce(sum(subtotal), 0), count(*) into v_total, v_n
      from purchase_order_items where purchase_order_id = v_po;
    if v_n = 0 then
      delete from purchase_orders where id = v_po;
      continue;
    end if;

    update purchase_orders set
      estado      = sp.estado,
      total       = v_total,
      sent_at     = case when sp.estado in ('ENVIADA', 'RECIBIDA') then v_cuando + interval '40 minutes' end,
      received_at = case when sp.estado = 'RECIBIDA' then least(v_cuando + interval '3 hours', now() - interval '5 minutes') end
    where id = v_po;

    if sp.estado = 'RECIBIDA' then
      insert into _mov (item_kind, ing_id, prod_id, ts, delta, reason, nota, unit_cost)
      select case when it.ingredient_id is not null then 'ing' else 'prod' end,
             it.ingredient_id, it.product_id,
             least(v_cuando + interval '3 hours', now() - interval '5 minutes'),
             it.cantidad, 'purchase', 'Compra #' || v_folio, it.costo_unitario
      from purchase_order_items it where it.purchase_order_id = v_po;
    end if;
  end loop;

  -- ══════════════════════════════════════════════════════════
  -- 3. Consumo diario, mermas y ventas por unidad
  -- ══════════════════════════════════════════════════════════
  insert into _mov (item_kind, ing_id, ts, delta, reason, nota)
  select 'ing', c.ing_id,
         case when c.dia < v_hoy then ((c.dia + time '22:45') at time zone v_tz) else now() - interval '15 minutes' end,
         -round(c.qty, 3), 'sale', 'Consumo del día según recetas'
  from _cons c where c.qty > 0;

  insert into _mov (item_kind, prod_id, ts, delta, reason, nota)
  select 'prod', c.prod_id,
         case when c.dia < v_hoy then ((c.dia + time '22:45') at time zone v_tz) else now() - interval '15 minutes' end,
         -c.qty, 'sale', 'Ventas del día'
  from _pcons c;

  insert into _mov (item_kind, ing_id, ts, delta, reason, nota)
  select 'ing', i.id,
         case when random() < 0.5 then ((v_hoy - 1) + time '21:30') at time zone v_tz else (v_hoy + time '13:00') at time zone v_tz end,
         -round((i.nivel_surtido * (0.015 + random() * 0.015))::numeric, 3), 'merma',
         (array['Se venció', 'Se cayó al lavar', 'Producto en mal estado', 'Porción desperdiciada', 'Quemado en cocina'])[1 + floor(random() * 5)::int]
  from ingredients i
  where i.restaurant_id = v_rid and i.nivel_surtido > 0 and i.unit <> 'unidad' and i.stock > i.nivel_surtido * 0.5 and random() < 0.18;

  -- Mermas que caen antes de la hora de hoy no pueden estar en el futuro.
  update _mov set ts = least(ts, now() - interval '20 minutes');

  -- ══════════════════════════════════════════════════════════
  -- 4. Conteo de apertura («Inicio del control») y existencias finales
  -- ══════════════════════════════════════════════════════════
  create temp table _ap on commit drop as
  select i.id as ing_id, i.stock as stock_antes,
         greatest(i.stock,
                  case when i.stock > 0 or coalesce(s.salida, 0) > 0
                       then coalesce(s.salida, 0) + i.nivel_surtido * 0.05 else 0 end) as apertura
  from ingredients i
  left join (select ing_id, -sum(delta) filter (where delta < 0) as salida from _mov where item_kind = 'ing' group by ing_id) s on s.ing_id = i.id
  where i.restaurant_id = v_rid;

  insert into _mov (item_kind, ing_id, ts, delta, reason, nota)
  select 'ing', a.ing_id, v_t0, a.apertura, 'conteo', 'Inicio del control'
  from _ap a where a.apertura > 0;

  insert into stock_movements (restaurant_id, ingredient_id, product_id, delta, reason, nota,
                               unit_cost, avg_cost_after, balance_after, created_at)
  select v_rid, m.ing_id, m.prod_id, m.delta, m.reason, m.nota,
         coalesce(m.unit_cost, i.cost_per_unit), coalesce(m.unit_cost, i.cost_per_unit),
         coalesce(p.stock, 0)
           + sum(m.delta) over (partition by m.ing_id, m.prod_id order by m.ts, m.delta desc rows unbounded preceding),
         m.ts
  from _mov m
  left join ingredients i on i.id = m.ing_id
  left join products p on p.id = m.prod_id
  where m.delta <> 0;

  -- Existencias finales
  update ingredients i set
    stock = x.final,
    contado_at = v_t0,
    agotado_at = case when x.final <= 0 then now() - interval '1 day' else null end
  from (select m.ing_id, sum(m.delta) as final from _mov m where m.item_kind = 'ing' group by m.ing_id) x
  where i.id = x.ing_id;

  update products p set stock = greatest(0, p.stock + x.cambio), contado_at = coalesce(p.contado_at, v_t0)
  from (select prod_id, sum(delta) as cambio from _mov where item_kind = 'prod' group by prod_id) x
  where p.id = x.prod_id and p.track_stock;

  raise notice 'Parte 5 lista: % órdenes de compra, % movimientos de kárdex, % insumos por debajo de «tener siempre».',
    (select count(*) from purchase_orders where restaurant_id = v_rid),
    (select count(*) from stock_movements where restaurant_id = v_rid),
    (select count(*) from ingredients where restaurant_id = v_rid and nivel_surtido > 0 and stock < nivel_surtido);
end $$;
