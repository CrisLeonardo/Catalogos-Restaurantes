-- ============================================================
--  RINCÓN 502 · SIMULACIÓN DE OPERACIÓN · PARTE 4 de 5
--  Caja por turnos, gastos, reservas, lista de espera, llamadas,
--  analítica de la carta digital y encargos
--  ------------------------------------------------------------
--  · CAJA: un corte cerrado por cada día de negocio con ventas desde el
--    último pedido real, y el turno de HOY abierto con su fondo. El turno
--    de prueba que había quedado abierto desde el 29 de noviembre se anula
--    (queda como ANULADO con su motivo; no se borra).
--  · Gastos de caja del día, propinas del corte.
--  · Reservas (de estos días y próximas), lista de espera y llamadas al mesero.
--  · Visitas y embudo de la carta digital.
--  · ENCARGOS: ajustes del módulo y 5 encargos de platillos que ya existen.
--
--  IDEMPOTENTE. Correr DESPUÉS de la Parte 3. Deshacer: sim_deshacer.sql
-- ============================================================

do $$
declare
  v_rid     uuid;
  v_tz      text;
  v_cut     int;
  v_hoy     date;           -- día de negocio de hoy
  v_hoy_loc date;           -- fecha calendario local de hoy
  v_desde   date;           -- primer día de negocio con ventas simuladas
  v_owner   uuid;
  v_cashier uuid;
  v_cname   text;
  v_ini_hoy timestamptz;
  v_n       int;
  v_nombres text[] := array['Mario','Elena','Hugo','Sara','Pablo','Rosa','Iván','Nora','Saúl','Mayra','Gustavo','Irma','Tomás','Lidia','Rubén','Marisol','Néstor','Flor','Ángel','Carmen','Efraín','Dina','Ulises','Aracely','Bryan','Wendy','Josué','Ana Cecilia'];
  v_apell   text[] := array['Gómez','López','Pérez','Ramírez','Morales','Castillo','Cruz','Hernández','García','Méndez','Ruiz','Vásquez','Chávez','Orellana','Sandoval','Barrios','Aguilar','Estrada','Mejía','Solís'];
begin
  select id, coalesce(timezone, 'America/Guatemala'), coalesce(day_cutoff_minutes, 0)
    into v_rid, v_tz, v_cut
    from restaurants where slug = 'rincon502';
  if v_rid is null then raise exception 'No existe el restaurante con slug = ''rincon502''.'; end if;

  perform setseed(0.5044);
  v_hoy_loc := (now() at time zone v_tz)::date;
  v_hoy     := ((now() at time zone v_tz) - make_interval(mins => v_cut))::date;
  v_ini_hoy := (v_hoy::timestamp + make_interval(mins => v_cut)) at time zone v_tz;

  select min(((created_at at time zone v_tz) - make_interval(mins => v_cut))::date) into v_desde
    from orders where restaurant_id = v_rid and client_id::text like 'de305020-0000-4000-8000-%';
  v_desde := coalesce(v_desde, v_hoy - 2);

  select id into v_owner from profiles where restaurant_id = v_rid and role = 'RESTAURANT_OWNER' order by id limit 1;
  select p.id, p.full_name into v_cashier, v_cname
    from profiles p join restaurant_members m on m.user_id = p.id and m.restaurant_id = v_rid
   where p.restaurant_id = v_rid and m.puesto = 'caja' order by p.id limit 1;
  v_cashier := coalesce(v_cashier, v_owner);
  v_cname   := coalesce(v_cname, 'Brenda López');

  -- ══════════════════════════════════════════════════════════
  -- 1. CAJA · un corte cerrado por día + turno abierto hoy
  -- ══════════════════════════════════════════════════════════
  if exists (select 1 from cash_counts where restaurant_id = v_rid and shift_label = 'Turno completo') then
    raise notice 'Parte 4 · caja: ya está sembrada.';
  else
    -- El turno de prueba que quedó abierto se anula (no se borra).
    update cash_counts
       set status = 'VOID', void_reason = 'Turno de prueba que quedó abierto',
           voided_at = now(), void_approved_by = v_owner, voided_by = v_owner
     where restaurant_id = v_rid and status in ('OPEN', 'DRAFT');

    create temp table _dia on commit drop as
      select g::date as dia,
             ((g::date::timestamp + make_interval(mins => v_cut)) at time zone v_tz) as ini
      from generate_series(v_desde, v_hoy - 1, interval '1 day') g;

    create temp table _cierre on commit drop as
      select d.dia, d.ini,
             jsonb_object_agg(p.method, round(p.monto, 2)) as by_method,
             coalesce(sum(p.monto) filter (where p.method = 'CASH'), 0) as efectivo,
             max(p.ultimo) + interval '35 minutes' + random() * interval '30 minutes' as cierra,
             0::numeric as gastos, 0::numeric as propinas, 0::numeric as diferencia,
             case when extract(isodow from d.dia) in (5, 6, 7) then 500 else 300 end::numeric as fondo
      from _dia d
      join (select d2.dia, pay.method, sum(pay.amount) as monto, max(pay.created_at) as ultimo
              from _dia d2
              join order_payments pay on pay.restaurant_id = v_rid
               and pay.created_at >= d2.ini and pay.created_at < d2.ini + interval '1 day'
             group by d2.dia, pay.method) p on p.dia = d.dia
      group by d.dia, d.ini;

    -- Gastos del día en efectivo (1 o 2 por día).
    create temp table _gas on commit drop as
      select c.dia, c.ini, k,
             (array['Hielo para las bebidas','Gas propano','Verdura fresca del mercado','Pan del día','Limpieza y desinfectante',
                    'Taxi para compras urgentes','Cilantro y hierbas','Servilletas y bolsas'])
               [1 + floor(random() * 8)::int] as concepto,
             round((20 + random() * 140)::numeric, 0) as monto
      from _cierre c cross join lateral generate_series(1, 1 + floor(random() * 2)::int) k;

    update _cierre c set
      gastos = coalesce((select sum(monto) from _gas g where g.dia = c.dia), 0),
      propinas = coalesce((select sum(o.tip) from orders o
                            where o.restaurant_id = v_rid and o.status = 'DELIVERED'
                              and o.delivered_at >= c.ini and o.delivered_at < c.ini + interval '1 day'), 0),
      diferencia = case when random() < 0.7 then 0
                        else (case when random() < 0.65 then -1 else 1 end) * round((3 + random() * 12)::numeric, 0) end;

    insert into cash_counts (restaurant_id, business_date, opening_float, expected_cash, counted_cash, difference,
                             by_method, notes, created_by, created_at, shift_label, cashier_name, status,
                             expenses_total, tips_total, opened_at, opened_by, opened_by_name, period_start, closed_at)
    select v_rid, c.dia, c.fondo, round(c.efectivo, 2),
           round(c.fondo + c.efectivo - c.gastos + c.diferencia, 2), c.diferencia,
           c.by_method,
           case when c.diferencia < 0 then (array['Faltante: se dio mal un cambio','Faltante pequeño, se revisará mañana','Faltante en billetes chicos'])[1 + floor(random() * 3)::int]
                when c.diferencia > 0 then (array['Sobrante: un cliente dejó el cambio','Sobrante pequeño sin explicación'])[1 + floor(random() * 2)::int]
                else null end,
           v_cashier, c.cierra, 'Turno completo', v_cname, 'CLOSED',
           c.gastos, round(c.propinas, 2), c.ini + interval '2 hours 30 minutes', v_cashier, v_cname, c.ini, c.cierra
    from _cierre c
    order by c.cierra;

    insert into cash_expenses (restaurant_id, business_date, concept, amount, paid_by, cash_count_id, created_by, created_at)
    select v_rid, g.dia, g.concepto, g.monto, v_cname, cc.id, v_cashier,
           g.ini + interval '4 hours' + random() * interval '10 hours'
    from _gas g
    join cash_counts cc on cc.restaurant_id = v_rid and cc.business_date = g.dia and cc.shift_label = 'Turno completo';

    -- Turno abierto de hoy: fondo de Q300 por la cajera.
    insert into cash_counts (restaurant_id, business_date, opening_float, status, shift_label, cashier_name,
                             opened_at, opened_by, opened_by_name, created_by, created_at)
    values (v_rid, v_hoy, 300, 'OPEN', 'Turno completo', v_cname,
            least(now() - interval '5 minutes', v_ini_hoy + interval '2 hours 30 minutes'),
            v_cashier, v_cname, v_cashier,
            least(now() - interval '5 minutes', v_ini_hoy + interval '2 hours 30 minutes'));

    -- Un gasto ya registrado en el turno de hoy (todavía sin corte).
    insert into cash_expenses (restaurant_id, business_date, concept, amount, paid_by, created_by, created_at)
    values (v_rid, v_hoy, 'Hielo para las bebidas', 45, v_cname, v_cashier,
            least(now() - interval '1 hour', v_ini_hoy + interval '4 hours'));

    raise notice 'Parte 4 · caja: % cortes cerrados + 1 turno abierto.', (select count(*) from _cierre);
    drop table _dia; drop table _cierre; drop table _gas;
  end if;

  -- ══════════════════════════════════════════════════════════
  -- 2. RESERVAS, LISTA DE ESPERA Y LLAMADAS AL MESERO
  -- ══════════════════════════════════════════════════════════
  if exists (select 1 from reservations where restaurant_id = v_rid and customer_name = 'Familia Orantes (cumpleaños)') then
    raise notice 'Parte 4 · reservas: ya están sembradas.';
  else
    insert into reservations (restaurant_id, customer_name, customer_phone, party_size, date, time, notes, status, table_number, created_at, updated_at)
    select v_rid, x.nombre, x.tel, x.pax, x.dia, x.hora, x.nota,
           case when x.dia < v_hoy_loc then (case when x.u < 0.78 then 'COMPLETED' when x.u < 0.9 then 'NO_SHOW' else 'CANCELLED' end)
                when x.dia = v_hoy_loc then (case when ((x.dia + x.hora) at time zone v_tz) < now() - interval '90 minutes' then 'COMPLETED'
                                                  when ((x.dia + x.hora) at time zone v_tz) < now() + interval '30 minutes' then 'SEATED'
                                                  when x.u < 0.8 then 'CONFIRMED' else 'PENDING' end)
                else (case when x.u < 0.72 then 'CONFIRMED' else 'PENDING' end) end,
           case when x.u < 0.85 then 1 + floor(x.u2 * 12)::int end,
           least(now() - interval '30 minutes', ((x.dia - 1 - floor(x.u2 * 3)::int) + time '10:00') at time zone v_tz),
           least(now() - interval '10 minutes', ((x.dia) + x.hora) at time zone v_tz)
    from (
      select d::date as dia,
             (array[time '12:00', time '12:30', time '13:00', time '13:30', time '19:00', time '19:30', time '20:00', time '20:30'])[1 + floor(random() * 8)::int] as hora,
             v_nombres[1 + floor(random() * array_length(v_nombres, 1))::int] || ' ' || v_apell[1 + floor(random() * array_length(v_apell, 1))::int] as nombre,
             '5' || lpad((floor(random() * 9000000) + 1000000)::int::text, 7, '0') as tel,
             (array[2, 2, 2, 3, 4, 4, 4, 5, 6, 8])[1 + floor(random() * 10)::int] as pax,
             (array['Quieren mesa en la terraza','Cumpleaños, llevan pastel','Silla para bebé','Sin gluten en una persona','Mesa tranquila, es una cita','Llegan 10 minutos tarde',null,null,null,null])[1 + floor(random() * 10)::int] as nota,
             random() as u, random() as u2
      from generate_series(v_hoy_loc - 2, v_hoy_loc + 8, interval '1 day') d
      cross join lateral generate_series(1, case when extract(isodow from d) in (5, 6, 7) then 3 else 1 end) k
      where random() < case when extract(isodow from d) in (5, 6, 7) then 0.95 else 0.75 end
    ) x;
    -- Reservas grandes y destacadas.
    insert into reservations (restaurant_id, customer_name, customer_phone, party_size, date, time, notes, status, table_number, created_at, updated_at)
    values
      (v_rid, 'Familia Orantes (cumpleaños)', '54218890', 12, v_hoy_loc + 3, '13:00', 'Cumpleaños de la abuela, llevan pastel y globos', 'CONFIRMED', 12, now() - interval '2 days', now() - interval '1 day'),
      (v_rid, 'Empresa Distribuidora Oriente', '55103377', 20, v_hoy_loc + 6, '12:30', 'Almuerzo de fin de año, piden menú cerrado', 'CONFIRMED', 11, now() - interval '1 day', now() - interval '20 hours');

    insert into waitlist_entries (restaurant_id, customer_name, party_size, phone, notes, status, created_at, notified_at, seated_at, cancelled_at, table_number, notified_via)
    select v_rid, x.nombre, x.pax, x.tel, x.nota, x.st, x.ts,
           case when x.st in ('SEATED', 'NOTIFIED', 'NO_SHOW') then x.ts + interval '12 minutes' end,
           case when x.st = 'SEATED' then x.ts + interval '22 minutes' end,
           case when x.st = 'CANCELLED' then x.ts + interval '15 minutes' end,
           case when x.st = 'SEATED' then 1 + floor(x.u2 * 12)::int end,
           case when x.st in ('SEATED', 'NOTIFIED', 'NO_SHOW') then (case when x.u2 < 0.6 then 'whatsapp' else 'en_persona' end) end
    from (
      select (array['SEATED','SEATED','SEATED','SEATED','CANCELLED','NO_SHOW'])[1 + floor(random() * 6)::int] as st,
             ((d::date + time '19:00') at time zone v_tz) + random() * interval '2 hours' as ts,
             v_nombres[1 + floor(random() * array_length(v_nombres, 1))::int] || ' ' || v_apell[1 + floor(random() * array_length(v_apell, 1))::int] as nombre,
             (array[2, 2, 3, 4, 4, 5, 6])[1 + floor(random() * 7)::int] as pax,
             '4' || lpad((floor(random() * 9000000) + 1000000)::int::text, 7, '0') as tel,
             (array['Prefieren adentro','Con niños',null,null,null])[1 + floor(random() * 5)::int] as nota,
             random() as u2
      from generate_series(v_hoy_loc - 2, v_hoy_loc - 1, interval '1 day') d
      cross join lateral generate_series(1, 3) k
    ) x
    where x.ts < now();
    -- En espera ahora (cola del almuerzo).
    insert into waitlist_entries (restaurant_id, customer_name, party_size, phone, notes, status, created_at, notified_at, notified_via)
    values
      (v_rid, 'Familia Solís', 5, '42217788', 'Prefieren terraza', 'WAITING', now() - interval '14 minutes', null, null),
      (v_rid, 'Marisol Chávez', 4, '47015520', 'Con un niño pequeño', 'NOTIFIED', now() - interval '27 minutes', now() - interval '5 minutes', 'whatsapp');

    insert into waiter_calls (restaurant_id, table_number, reason, created_at, resolved_at)
    select v_rid, 1 + floor(random() * 12)::int, case when random() < 0.45 then 'bill' else 'call' end, x.ts,
           x.ts + interval '40 seconds' + random() * interval '4 minutes'
    from (
      select ((d::date + time '12:00') at time zone v_tz) + random() * interval '10 hours' as ts
      from generate_series(v_hoy_loc - 2, v_hoy_loc, interval '1 day') d
      cross join lateral generate_series(1, 4 + floor(random() * 4)::int) k
    ) x
    where x.ts < now() - interval '10 minutes';
    insert into waiter_calls (restaurant_id, table_number, reason, created_at, resolved_at)
    values (v_rid, 7, 'bill', now() - interval '2 minutes', null);
    raise notice 'Parte 4 · reservas, espera y llamadas sembradas.';
  end if;

  -- ══════════════════════════════════════════════════════════
  -- 3. ANALÍTICA DE LA CARTA DIGITAL · visitas y embudo
  -- ══════════════════════════════════════════════════════════
  if exists (select 1 from menu_embudo where restaurant_id = v_rid and visitor_id::text like 'de305020-0000-4000-9000-%') then
    raise notice 'Parte 4 · analítica: ya está sembrada.';
  else
    create temp table _vis on commit drop as
      select row_number() over ()::int as n, x.dia, x.ts, x.u, x.u2
      from (
        select c.dia,
               ((c.dia::timestamp + interval '10 hours') at time zone v_tz) + random() * interval '12 hours' as ts,
               random() as u, random() as u2
        from (
          select g as dd, v_hoy_loc - g as dia,
                 greatest(8, round((30 + case when extract(isodow from v_hoy_loc - g) in (5, 6, 7) then 18 else 0 end)
                                   * (0.8 + random() * 0.4)))::int as cuantos
          from generate_series(0, 2) g
        ) c
        cross join lateral generate_series(1, c.cuantos)
      ) x
      where x.ts < now() - interval '3 minutes' and x.ts > (select coalesce(max(created_at), now() - interval '3 days') from orders
                                                           where restaurant_id = v_rid and client_id::text not like 'de305020-0000-4000-8000-%');

    insert into page_visits (restaurant_id, visitor_id, path, created_at)
    select v_rid, ('de305020-0000-4000-9000-' || lpad(to_hex(v.n), 12, '0'))::uuid,
           case when v.u2 < 0.35 then '/m/rincon502/' || (1 + floor(v.u * 12)::int) else '/m/rincon502' end,
           v.ts
    from _vis v;

    insert into menu_embudo (restaurant_id, visitor_id, canal, paso, dia, created_at)
    select v_rid, ('de305020-0000-4000-9000-' || lpad(to_hex(v.n), 12, '0'))::uuid,
           case when v.u2 < 0.35 then 'mesa' when v.u2 < 0.96 then 'general' else 'platillo' end,
           p.paso, v.dia, v.ts + p.salto
    from _vis v
    cross join lateral (values
      ('apertura', interval '0 seconds', 1.0), ('ficha', interval '40 seconds', 0.6),
      ('agregar', interval '2 minutes', 0.38), ('checkout', interval '4 minutes', 0.21),
      ('pedido', interval '6 minutes', 0.13)) p(paso, salto, umbral)
    where v.u < p.umbral
    on conflict do nothing;
    raise notice 'Parte 4 · analítica: % visitantes.', (select count(*) from _vis);
    drop table _vis;
  end if;

  -- ══════════════════════════════════════════════════════════
  -- 4. ENCARGOS · ajustes y pedidos de platillos que ya existen
  -- ══════════════════════════════════════════════════════════
  -- Esta columna no existe en todas las bases (depende de la migración): solo se toca si está.
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'restaurants' and column_name = 'encargos_activos') then
    execute 'update restaurants set encargos_activos = true where id = $1 and encargos_activos is distinct from true' using v_rid;
  end if;

  insert into encargo_ajustes (restaurant_id, activo, solo_encargo, anticipacion_horas, max_dias_adelante, cupo_diario, fechas_bloqueadas, condicion_habitual)
  values (v_rid, true, false, 48, 90, 4, array[(date_part('year', now())::int || '-12-24')::date, (date_part('year', now())::int || '-12-25')::date, ((date_part('year', now())::int + 1) || '-01-01')::date],
          'Se aparta la fecha con 50 % de anticipo. El resto se paga al recoger o al recibir en tu dirección.')
  on conflict (restaurant_id) do nothing;

  if exists (select 1 from encargo_pedidos where restaurant_id = v_rid and cliente_telefono like '5000%') then
    raise notice 'Parte 4 · encargos: ya están sembrados.';
  else
    select coalesce(max(folio), 0) into v_n from encargo_pedidos where restaurant_id = v_rid;
    insert into encargo_pedidos (restaurant_id, folio, origen, producto_id, titulo_referencia, imagen_referencia, cliente_nombre, cliente_telefono,
                                 tipo_entrega, direccion_entrega, fecha_entrega, hora_entrega, porciones, detalles_cliente, estado,
                                 precio_sugerido, precio_acordado, nota_restaurante, anticipo_recibido, cotizado_at, confirmado_at, created_at)
    select v_rid, v_n + e.k,
           case when p.id is not null then 'CATALOGO' else 'IDEA' end, p.id,
           coalesce(p.name || ' para ' || e.pers, e.titulo), p.image_url,
           e.cliente, '5000' || lpad((1000 + e.k * 137)::text, 4, '0'),
           e.entrega, case when e.entrega = 'DELIVERY' then e.dir end,
           v_hoy_loc + e.dias, e.hora, e.porciones, e.detalles, e.estado,
           e.sugerido,
           case when e.estado = 'CONFIRMADO' then e.sugerido end,
           case when e.estado in ('COTIZADO', 'CONFIRMADO') then e.nota end,
           e.estado = 'CONFIRMADO',
           case when e.estado in ('COTIZADO', 'CONFIRMADO') then now() - interval '9 hours' end,
           case when e.estado = 'CONFIRMADO' then now() - interval '5 hours' end,
           now() - e.hace
    from (values
      (1, 'Pizzas para la posada de la oficina', 'Rosa Estrada',   'PICKUP',   null,                              7, '18:00', '25 personas', 'Seis pizzas familiares, mitad pepperoni, mitad queso.',        'CONFIRMADO',  870::numeric, 'Anticipo del 50 % recibido.',                interval '1 day 20 hours', 'La Rincón Especial (familiar)', 'la posada'),
      (2, 'Alitas para el partido',        'Pablo Ruiz',       'DELIVERY', '4a avenida 6-20, zona 1, Jutiapa',     5, '16:30', '12 personas', 'Cuatro órdenes de alitas BBQ con aderezo aparte.',             'COTIZADO',    220::numeric, 'Cotizado: incluye aderezos extra.',          interval '1 day 4 hours',  'Alitas BBQ 8 unidades',         'el partido'),
      (3, 'Lasaña para almuerzo familiar', 'Sara Méndez',      'PICKUP',   null,                              9, '12:30', '10 personas', 'Tres lasañas grandes, sin cebolla.',                           'POR_COTIZAR', null::numeric, null,                                        interval '20 hours',       'Lasaña de la Casa',             'el almuerzo'),
      (4, 'Postres para despedida de año', 'Hugo Vásquez',     'PICKUP',   null,                             12, '15:00', '20 porciones','Tres leches y cheesecake, mitad y mitad.',                     'POR_COTIZAR', null::numeric, null,                                        interval '6 hours',        'Tres Leches',                   'la despedida'),
      (5, 'Menú para cena de fin de año',  'Carmen Orellana',  'DELIVERY', '2a calle 3-15, colonia Las Flores',   13, '17:00', '14 personas', 'Platos fuertes y postre de la casa, entrega caliente.',        'CONFIRMADO', 2100::numeric, 'Anticipo recibido. Se entrega en bandejas selladas.', interval '2 days 2 hours', null,                            'la cena')
    ) as e(k, titulo, cliente, entrega, dir, dias, hora, porciones, detalles, estado, sugerido, nota, hace, prod, pers)
    left join products p on p.restaurant_id = v_rid and p.name = e.prod;
    raise notice 'Parte 4 · encargos: 5 sembrados.';
  end if;
end $$;
