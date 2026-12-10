-- ============================================================
--  RINCÓN 502 · SIMULACIÓN DE OPERACIÓN · PARTE 3 de 5
--  Pedidos: desde el último pedido real hasta hoy, con el salón en vivo
--  ------------------------------------------------------------
--  Solo platillos que YA existen en la carta (los 38 de siempre; los
--  agotados no se piden). Mesas (12), recoger y domicilio, canales,
--  propinas, cupones nuevos, pagos por método (algunos divididos y un
--  reembolso), sesiones de mesa, calificaciones, puntos de lealtad y
--  los pedidos «en vivo» de este momento.
--
--  Se reconocen por client_id de305020-0000-4000-8000-… (para deshacer).
--  IDEMPOTENTE. Correr DESPUÉS de las Partes 1 y 2.
-- ============================================================

do $$
declare
  v_rid      uuid;
  v_tz       constant text := 'America/Guatemala';
  v_today    date := (now() at time zone 'America/Guatemala')::date;
  v_start    date;
  v_last     timestamptz;
  v_year     int  := date_part('year', now() at time zone 'UTC')::int;
  v_base     int;
  v_owner    uuid;
  v_cashier  uuid;
  v_ncust    int;
  v_nwait    int;
  v_ndriv    int;
  v_total_n  int;
  v_nombres  text[] := array['Mario','Elena','Hugo','Sara','Pablo','Rosa','Iván','Nora','Saúl','Mayra','Gustavo','Irma','Tomás','Lidia','Rubén','Marisol','Néstor','Flor','Ángel','Carmen','Efraín','Dina','Ulises','Aracely','Bryan','Wendy','Josué','Ana Cecilia'];
  v_apellidos text[] := array['Gómez','López','Pérez','Ramírez','Morales','Castillo','Cruz','Hernández','García','Méndez','Ruiz','Vásquez','Chávez','Orellana','Sandoval','Barrios','Aguilar','Estrada','Mejía','Solís'];
  v_notas    text[] := array['Sin cebolla, por favor','Que la carne esté bien cocida','Extra salsa aparte','Sin picante','Cortar la pizza en 12 pedazos','Es cumpleaños, ¿le pueden poner una vela?','Alergia a los mariscos','Con servilletas extra','Sin hielo en la bebida','Tocar el timbre dos veces','Dejar en la puerta, está el perro','Llamar al llegar'];
  v_calles   text[] := array['1a calle','2a calle','3a calle','4a calle','5a calle','1a avenida','2a avenida','3a avenida','4a avenida','5a avenida'];
begin
  select id into v_rid from restaurants where slug = 'rincon502';
  if v_rid is null then raise exception 'No existe el restaurante con slug = ''rincon502''.'; end if;

  if exists (select 1 from orders where restaurant_id = v_rid and client_id::text like 'de305020-0000-4000-8000-%') then
    raise notice 'Parte 3: los pedidos de la demo ya están sembrados. No se hizo nada.';
    return;
  end if;

  perform setseed(0.5023);
  select max(created_at) into v_last from orders where restaurant_id = v_rid and client_id::text not like 'de305020-0000-4000-8000-%';
  v_last  := coalesce(v_last, now() - interval '3 days');
  v_start := (v_last at time zone v_tz)::date;

  select id into v_owner from profiles where restaurant_id = v_rid and role = 'RESTAURANT_OWNER' order by id limit 1;
  select p.id into v_cashier from profiles p join restaurant_members m on m.user_id = p.id and m.restaurant_id = v_rid
   where p.restaurant_id = v_rid and m.puesto = 'caja' order by p.id limit 1;
  v_cashier := coalesce(v_cashier, v_owner);

  select coalesce(max(last_number), 0) into v_base from order_counters where restaurant_id = v_rid and year = v_year;

  -- ══════════════════════════════════════════════════════════
  -- 0. Referencias
  -- ══════════════════════════════════════════════════════════
  create temp table _wait on commit drop as
    select row_number() over (order by p.full_name)::int as i, p.id
    from profiles p join restaurant_members m on m.user_id = p.id and m.restaurant_id = v_rid
    where p.restaurant_id = v_rid and m.puesto = 'mesero';
  select count(*) into v_nwait from _wait;
  if v_nwait = 0 then
    insert into _wait select 1, v_owner where v_owner is not null;
    v_nwait := (select count(*) from _wait);
  end if;

  create temp table _driv on commit drop as
    select row_number() over (order by nombre)::int as i, id from drivers where restaurant_id = v_rid and activo;
  select count(*) into v_ndriv from _driv;

  create temp table _zone on commit drop as
    select z.*, sum(w) over (order by i) as cum, sum(w) over () as tot
    from (select row_number() over (order by sort_order)::int as i, id, nombre, tarifa, coalesce(radio_km, 3) as radio,
                 case sort_order when 0 then 40 when 1 then 30 when 2 then 12 when 3 then 10 else 8 end as w
          from delivery_zones where restaurant_id = v_rid and activo) z;

  create temp table _cust on commit drop as
    select row_number() over (order by created_at, id)::int as i, id, name, phone, default_address as dir, default_zone as zona,
           (row_number() over (order by created_at, id)) % 3 <> 0 as con_puntos
    from customers
    where restaurant_id = v_rid and default_lat is not null and total_orders = 0 and default_zone is not null;
  select count(*) into v_ncust from _cust;

  create temp table _prod on commit drop as
    select p.id, p.name, p.price, p.cost, c.name as cat,
           case when c.name in ('Hamburguesas','Pizzas','Pastas','Paninis y Sandwiches','Ensaladas','Combos y Familiares','Menú Infantil') then 'main'
                when c.name = 'Entradas y Aperitivos' then 'starter'
                when c.name = 'Postres' then 'dessert'
                else 'drink' end as grp,
           coalesce(
             -- Bebidas: las de siempre se piden mucho más que las de autor.
             (select m.w from (values ('Gaseosa', 4.0), ('Limonada con Menta', 3.0), ('Refresco de Jamaica', 2.5),
                    ('Agua Pura', 2.5), ('Cerveza Gallo', 3.0), ('Cerveza Cabro', 2.0), ('Té Helado', 1.2),
                    ('Licuado de Fresa', 1.0), ('Jarra de Limonada con Menta', 1.0), ('Malteada varios sabores', 0.9),
                    ('Café Americano', 1.5), ('Capuchino', 1.0), ('Latte', 0.6), ('Espresso', 0.5),
                    ('Chocolate Caliente', 0.5), ('Frappé de Moka', 0.5), ('Michelada', 1.0), ('Mojito', 0.9),
                    ('Piña Colada', 0.5), ('Margarita', 0.5), ('Sangría (copa)', 0.4), ('Jugo de Naranja', 0.8),
                    ('Limonada de Fresa', 0.8)) as m(nm, w) where m.nm = p.name),
             (case when 'Favorito' = any(coalesce(p.tags, '{}')) then 3 else 1 end
              * case when 'Nuevo' = any(coalesce(p.tags, '{}')) then 1.5 else 1 end
              * case when p.price > 120 then 0.5 else 1 end
              * case when p.is_available then 1 else 0.25 end))::numeric as w,
           case p.options -> 0 ->> 'id' when 'tam' then 'tam' when 'ter' then 'ter' when 'sab' then 'sab' when 'lec' then 'lec' end as kind
    from products p join categories c on c.id = p.category_id
    where p.restaurant_id = v_rid and p.name not ilike '%prueba%' and coalesce(p.is_active, true) and p.is_available;

  -- ══════════════════════════════════════════════════════════
  -- 1. Calendario: cuántos pedidos tiene cada día
  -- ══════════════════════════════════════════════════════════
  create temp table _dias on commit drop as
    select d::date as d,
           greatest(8, round(
             21
             * (case extract(isodow from d) when 1 then 0.75 when 2 then 0.80 when 3 then 0.88 when 4 then 0.98
                                            when 5 then 1.38 when 6 then 1.58 else 1.28 end)
             * (0.88 + random() * 0.24)))::int as cnt
    from generate_series(v_start, v_today, interval '1 day') d;

  -- ══════════════════════════════════════════════════════════
  -- 2. Pedidos históricos: una fila por pedido con sus «dados»
  -- ══════════════════════════════════════════════════════════
  create temp table _p0 on commit drop as
    select d.d, extract(isodow from d.d) in (5, 6, 7) as finde,
           random() as r0, random() as r1, random() as r2, random() as r3, random() as r4,
           random() as r5, random() as r6, random() as r7, random() as r8, random() as r9,
           random() as r10, random() as r11, random() as r12, random() as r13
    from _dias d cross join lateral generate_series(1, d.cnt) g;

  create temp table _ped on commit drop as
  select row_number() over (order by t.ts)::int as n, false as live, t.*
  from (
    select p.*,
      case when p.r3 < 0.44 + (case when p.finde then 0.10 else 0 end) then 'DINE_IN'
           when p.r3 < 0.74 + (case when p.finde then 0.06 else 0 end) then 'DELIVERY'
           else 'PICKUP' end as tipo,
      (p.d::timestamp + make_interval(hours => h.hh, mins => floor(p.r2 * 60)::int)) at time zone v_tz as ts,
      h.hh
    from _p0 p
    cross join lateral (select case when p.r0 < 0.08 then 10 + floor(p.r1 * 2)::int
                                    when p.r0 < 0.43 then 12 + floor(p.r1 * 3)::int
                                    when p.r0 < 0.52 then 15 + floor(p.r1 * 3)::int
                                    else 18 + floor(p.r1 * 4.6)::int end as hh) h
  ) t
  where t.ts <= now() - interval '110 minutes' and t.ts > v_last + interval '20 minutes';

  alter table _ped
    add column status text, add column source text, add column party int, add column tbl int,
    add column waiter uuid, add column cust_id uuid, add column cname text, add column cphone text,
    add column zone_id uuid, add column zone_name text, add column fee numeric, add column addr text,
    add column lat float8, add column lng float8, add column driver uuid, add column pm text,
    add column notes text, add column origen text, add column prog timestamptz,
    add column subtotal numeric default 0, add column tip numeric default 0, add column discount numeric default 0,
    add column coupon_id uuid, add column coupon_code text, add column loy_pts int default 0, add column loy_disc numeric default 0,
    add column gc_id uuid, add column gc_amt numeric default 0, add column total numeric default 0,
    add column cash_amt numeric, add column con_puntos boolean default false, add column uid uuid default gen_random_uuid();

  update _ped set status = case when r4 < 0.025 then 'CANCEL' else 'DELIVERED' end;
  update _ped set
    source = case when tipo = 'DINE_IN' then 'LEOGIN'
                  when r5 < 0.55 then 'LEOGIN' when r5 < 0.85 then 'WHATSAPP'
                  when r5 < 0.93 then 'PEDIDOSYA' when r5 < 0.97 then 'UBEREATS' else 'OTRO' end,
    party  = case when r7 < 0.08 then 1 when r7 < 0.43 then 2 when r7 < 0.55 then 3 when r7 < 0.85 then 4
                  when r7 < 0.91 then 5 when r7 < 0.97 then 6 else 8 end,
    tbl    = 1 + floor(r6 * 12)::int,
    pm     = case when tipo = 'DINE_IN' then (case when r8 < 0.52 then 'CASH' when r8 < 0.92 then 'CARD' else 'TRANSFER' end)
                  else (case when r8 < 0.48 then 'CASH' when r8 < 0.84 then 'CARD' else 'TRANSFER' end) end,
    notes  = case when r9 < 0.14 then v_notas[1 + floor(r10 * array_length(v_notas, 1))::int] end;
  -- Los pedidos de plataformas externas llegan ya pagados con tarjeta.
  update _ped set pm = 'CARD' where source in ('PEDIDOSYA', 'UBEREATS');
  update _ped set waiter = (select id from _wait w where w.i = 1 + floor(r11 * v_nwait)::int) where tipo = 'DINE_IN';

  -- Cliente: los pedidos de domicilio y recoger casi siempre son de alguien guardado;
  -- en mesa, uno de cada tres. Los habituales (índices bajos) piden mucho más.
  update _ped p set cust_id = c.id, cname = c.name, cphone = c.phone, con_puntos = c.con_puntos
  from _cust c
  where c.i = 1 + floor(v_ncust * power(p.r12, 2.2))::int
    and ((p.tipo <> 'DINE_IN' and p.r13 < 0.80) or (p.tipo = 'DINE_IN' and p.r13 < 0.30));

  update _ped set
    cname  = case when tipo = 'DINE_IN' then 'Mesa ' || tbl
                  else v_nombres[1 + floor(r10 * array_length(v_nombres, 1))::int] || ' ' ||
                       v_apellidos[1 + floor(r11 * array_length(v_apellidos, 1))::int] end,
    cphone = case when tipo = 'DINE_IN' then '00000000'
                  else (array['4','5'])[1 + floor(r12 * 2)::int] || lpad(floor(r13 * r1 * 10000000)::int::text, 7, '0') end
  where cust_id is null;

  -- Domicilio: zona (con más peso la del casco urbano), tarifa, coordenadas y repartidor.
  update _ped p set
    zone_id = z.id, zone_name = z.nombre, fee = z.tarifa,
    lat = 14.3578237 + (p.r2 - 0.5) * 2 * z.radio / 111.0,
    lng = -89.848959 + (p.r1 - 0.5) * 2 * z.radio / 108.0
  from _zone z
  where p.tipo = 'DELIVERY'
    and z.i = (select min(z2.i) from _zone z2 where z2.cum >= p.r6 * z2.tot);
  -- Cuando el cliente es guardado, el domicilio es el de su ficha.
  update _ped p set zone_id = z.id, zone_name = z.nombre, fee = z.tarifa
  from _cust c join _zone z on z.nombre = c.zona
  where p.cust_id = c.id and p.tipo = 'DELIVERY';
  update _ped p set addr = c.dir
  from _cust c where p.cust_id = c.id and p.tipo = 'DELIVERY';
  update _ped set
    addr = v_calles[1 + floor(r5 * array_length(v_calles, 1))::int] || ' ' || (1 + floor(r6 * 9))::int || '-' || (1 + floor(r7 * 60))::int ||
           ', ' || coalesce(zone_name, 'El Progreso')
  where tipo = 'DELIVERY' and addr is null;
  update _ped set addr = 'Mesa ' || tbl where tipo = 'DINE_IN';
  update _ped set fee = 0 where fee is null;
  update _ped set driver = (select id from _driv d where d.i = 1 + floor(r9 * v_ndriv)::int)
  where tipo = 'DELIVERY' and status = 'DELIVERED' and v_ndriv > 0 and source in ('LEOGIN', 'WHATSAPP', 'OTRO');

  -- Origen de la visita (de dónde llegó el pedido en línea, últimos 45 días).
  update _ped set origen = case when r10 < 0.10 then 'estado' when r10 < 0.17 then 'bolsa'
                                when r10 < 0.24 then 'ticket' when r10 < 0.28 then 'mensaje' end
  where source = 'LEOGIN' and tipo <> 'DINE_IN' and d >= v_today - 45;

  -- ══════════════════════════════════════════════════════════
  -- 3. Renglones: cada pedido lleva 1+ platos fuertes y, según el caso,
  --    entrada, postre y bebidas (muestreo ponderado sin repetir).
  -- ══════════════════════════════════════════════════════════
  alter table _ped
    add column n_main int, add column n_start int, add column n_des int, add column n_drink int;
  update _ped set
    n_main  = case when tipo = 'DINE_IN' then greatest(1, least(8, round(party * (0.8 + r1 * 0.4))::int))
                   else 1 + (r2 < 0.40)::int + (r3 < 0.14)::int end,
    n_start = (r5 < (case when tipo = 'DINE_IN' then 0.32 else 0.20 end))::int
              + (party >= 4 and r6 < 0.4)::int,
    n_des   = (r7 < (case when tipo = 'DINE_IN' then 0.24 else 0.12 end))::int
              + (party >= 5 and r8 < 0.3)::int,
    n_drink = case when tipo = 'DINE_IN' then greatest(1, round(party * (0.85 + r9 * 0.5))::int)
                   else (r9 > 0.12)::int + (r10 < 0.35)::int + (r11 < 0.12)::int end;

  create temp table _it (
    n int, pid uuid, grp text, qty int default 1, r1 float8 default random(), r2 float8 default random()
  ) on commit drop;

  insert into _it (n, pid, grp)
  select o.n, x.id, 'main'
  from _ped o cross join lateral (
    select p.id from _prod p
    where p.grp = 'main' and (o.party >= 3 or p.cat <> 'Menú Infantil' or random() < 0.12)
    order by power(random(), 1.0 / (p.w * case when o.tipo = 'DELIVERY' and p.cat = 'Combos y Familiares' then 1.5
                                                when p.cat = 'Menú Infantil' then 0.5 else 1 end)) desc
    limit o.n_main) x;

  insert into _it (n, pid, grp)
  select o.n, x.id, 'starter'
  from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'starter'
    order by power(random(), 1.0 / p.w) desc limit o.n_start) x;

  insert into _it (n, pid, grp)
  select o.n, x.id, 'dessert'
  from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'dessert'
    order by power(random(), 1.0 / p.w) desc limit o.n_des) x;

  insert into _it (n, pid, grp)
  select o.n, x.id, 'drink'
  from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'drink'
    order by power(random(), 1.0 / (p.w * case
        when p.cat = 'Cervezas y Cocteles' then (case when o.tipo = 'DINE_IN' then 0.8 else 0.12 end)
        when p.cat = 'Cafetería' then (case when o.hh between 11 and 14 then 0.25 else 0.7 end)
        else 1 end)) desc
    limit o.n_drink) x;

  -- Cantidades: algunos platos y bebidas se piden dobles.
  update _it set qty = 2 where (grp = 'main' and r1 < 0.09) or (grp = 'drink' and r1 < 0.14) or (grp = 'starter' and r1 < 0.05);
  update _it set qty = 3 where grp = 'drink' and r1 > 0.985;

  create temp table _it2 on commit drop as
  select i.n, i.pid, i.qty, p.name, p.price, p.cost, p.kind,
         case p.kind
           when 'tam' then case when i.r2 < 0.15 then -20 when i.r2 < 0.77 then 0 else 45 end
           when 'ter' then case when i.r2 < 0.12 then 6 when i.r2 < 0.20 then 9 when i.r2 < 0.26 then 8 else 0 end
           when 'sab' then case when i.r2 > 0.75 then 5 else 0 end
           when 'lec' then case when i.r2 < 0.10 then 2 when i.r2 < 0.16 then 4 else 0 end
           else 0 end as delta,
         case p.kind
           when 'tam' then jsonb_build_array(jsonb_build_object('group', 'Tamaño',
                 'choice', case when i.r2 < 0.15 then 'Personal' when i.r2 < 0.77 then 'Mediana' else 'Familiar' end,
                 'priceDelta', case when i.r2 < 0.15 then -20 when i.r2 < 0.77 then 0 else 45 end))
           when 'ter' then (jsonb_build_array(jsonb_build_object('group', 'Término',
                 'choice', case when i.r1 < 0.40 then 'Medio' when i.r1 < 0.75 then 'Tres cuartos' else 'Bien cocido' end,
                 'priceDelta', 0))
                 || case when i.r2 < 0.26 then jsonb_build_array(jsonb_build_object('group', 'Extras',
                         'choice', case when i.r2 < 0.12 then 'Queso extra' when i.r2 < 0.20 then 'Tocino' else 'Aguacate' end,
                         'priceDelta', case when i.r2 < 0.12 then 6 when i.r2 < 0.20 then 9 else 8 end))
                    else '[]'::jsonb end)
           when 'sab' then jsonb_build_array(jsonb_build_object('group', 'Sabor',
                 'choice', case when i.r2 < 0.25 then 'Vainilla' when i.r2 < 0.50 then 'Chocolate' when i.r2 < 0.75 then 'Fresa' else 'Galleta con crema' end,
                 'priceDelta', case when i.r2 > 0.75 then 5 else 0 end))
           when 'lec' then case when i.r2 < 0.16 then jsonb_build_array(jsonb_build_object('group', 'Tipo de leche',
                 'choice', case when i.r2 < 0.10 then 'Deslactosada' else 'De avena' end,
                 'priceDelta', case when i.r2 < 0.10 then 2 else 4 end)) end
           else null end as snap
  from _it i join _prod p on p.id = i.pid;

  update _ped o set subtotal = s.sub
  from (select n, sum((price + delta) * qty) as sub from _it2 group by n) s
  where s.n = o.n;
  delete from _ped where subtotal = 0;

  -- ══════════════════════════════════════════════════════════
  -- 4. Propina, cupón, puntos canjeados, tarjeta de regalo y total
  -- ══════════════════════════════════════════════════════════
  update _ped set tip = case
      when tipo = 'DINE_IN'  and r5 < 0.62 then round(subtotal * 0.10, 2)
      when tipo <> 'DINE_IN' and r5 < 0.28 and source in ('LEOGIN', 'WHATSAPP') then least(30, 5 * round(subtotal * 0.07 / 5))
      else 0 end
  where status = 'DELIVERED';

  -- Cupón: se elige entre los que estaban vigentes ese día y cuyo mínimo alcanza.
  update _ped p set coupon_id = c.id, coupon_code = c.code,
    discount = least(p.subtotal, case c.discount_type when 'PERCENT' then round(p.subtotal * c.discount_value / 100, 2) else c.discount_value end)
  from (
    select o.n as on_n,
           (select c2.id from coupons c2
             where c2.restaurant_id = v_rid and c2.valid_from <= o.ts and (c2.valid_until is null or c2.valid_until >= o.ts)
               and coalesce(c2.min_order, 0) <= o.subtotal and c2.code in ('FAMILIA15', 'PIZZA20', 'NAVIDAD25')
               and (c2.code <> 'LUNES10' or extract(isodow from o.d) = 1)
               and (c2.code <> 'PIZZA20' or exists (select 1 from _it2 z join _prod pr on pr.id = z.pid where z.n = o.n and pr.cat = 'Pizzas'))
             order by random() limit 1) as cid
    from _ped o where o.status = 'DELIVERED' and o.r4 between 0.05 and 0.14
  ) pick
  join coupons c on c.id = pick.cid
  where p.n = pick.on_n;

  update _ped set total = greatest(0, subtotal + fee - discount - loy_disc + tip);
  update _ped set tip = 0, total = greatest(0, subtotal + fee - discount - loy_disc) where status = 'CANCEL';
  update _ped set cash_amt = case when pm = 'CASH' then least(total + 100, ceil((total - gc_amt) / 20) * 20 + case when r7 < 0.4 then 80 else 0 end) end;
  update _ped set cash_amt = null where cash_amt is not null and cash_amt < total - gc_amt;

  -- ══════════════════════════════════════════════════════════
  -- 5. Pedidos en vivo (hoy) y programados
  -- ══════════════════════════════════════════════════════════
  -- Se arman con los mismos dados; solo cambian la hora y el estado.
  create temp table _live (
    k serial, mins int, tipo text, status text, source text, drv boolean, prog_in interval
  ) on commit drop;
  insert into _live (mins, tipo, status, source, drv, prog_in) values
    (3,  'DINE_IN',  'NEW',     'LEOGIN',    false, null),
    (16, 'DINE_IN',  'PREP',    'LEOGIN',    false, null),
    (27, 'DINE_IN',  'READY',   'LEOGIN',    false, null),
    (44, 'DINE_IN',  'SERVED',  'LEOGIN',    false, null),
    (12, 'PICKUP',   'PREP',    'LEOGIN',    false, null),
    (31, 'DELIVERY', 'TRANSIT', 'LEOGIN',    true,  null),
    (4,  'DELIVERY', 'NEW',     'WHATSAPP',  false, null),
    (2,  'PICKUP',   'NEW',     'LEOGIN',    false, interval '1 day 4 hours');

  select coalesce(max(n), 0) into v_total_n from _ped;

  insert into _ped (n, live, d, finde, r0, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10, r11, r12, r13,
                    tipo, ts, hh, status, source, uid)
  select v_total_n + l.k, true, v_today, false,
         random(), random(), random(), random(), random(), random(), random(), random(), random(), random(),
         random(), random(), random(), random(),
         l.tipo, now() - (l.mins || ' minutes')::interval,
         extract(hour from now() at time zone v_tz)::int, l.status, l.source, gen_random_uuid()
  from _live l;

  update _ped set
    party = case when r7 < 0.15 then 1 when r7 < 0.55 then 2 when r7 < 0.70 then 3 when r7 < 0.92 then 4 else 6 end,
    tbl   = 1 + floor(r6 * 12)::int,
    pm    = case when tipo = 'DINE_IN' then 'CASH' when source = 'PEDIDOSYA' then 'CARD' when r8 < 0.5 then 'CASH' else 'CARD' end,
    notes = case when r9 < 0.25 then v_notas[1 + floor(r10 * array_length(v_notas, 1))::int] end
  where live;
  -- Mesas distintas en las que están sentados ahora.
  -- Mesas realmente libres ahora (sin grupo sentado ni pedido abierto).
  create temp table _free on commit drop as
    select row_number() over (order by t)::int as rn, t
    from generate_series(1, 12) t
    where t not in (select table_number from table_sessions where restaurant_id = v_rid and closed_at is null)
      and t not in (select table_number from orders where restaurant_id = v_rid and order_type = 'DINE_IN'
                      and table_number is not null and status not in ('DELIVERED', 'CANCEL'));
  update _ped p set tbl = f.t
  from (select n, row_number() over (order by n)::int as rn from _ped where live and tipo = 'DINE_IN') x
  join _free f on f.rn = x.rn
  where p.n = x.n;
  update _ped set waiter = (select id from _wait w where w.i = 1 + floor(r11 * v_nwait)::int) where live and tipo = 'DINE_IN';
  update _ped p set cust_id = c.id, cname = c.name, cphone = c.phone, con_puntos = c.con_puntos
  from _cust c
  where p.live and p.tipo <> 'DINE_IN' and c.i = 1 + floor(v_ncust * p.r12)::int;
  update _ped set
    cname  = case when tipo = 'DINE_IN' then 'Mesa ' || tbl else v_nombres[1 + floor(r10 * array_length(v_nombres, 1))::int] || ' ' ||
                                                                   v_apellidos[1 + floor(r11 * array_length(v_apellidos, 1))::int] end,
    cphone = case when tipo = 'DINE_IN' then '00000000' else '4' || lpad(floor(r13 * 10000000)::int::text, 7, '0') end
  where live and cust_id is null;
  update _ped p set zone_id = z.id, zone_name = z.nombre, fee = z.tarifa,
    lat = 14.3578237 + (p.r2 - 0.5) * 2 * z.radio / 111.0, lng = -89.848959 + (p.r1 - 0.5) * 2 * z.radio / 108.0
  from _zone z
  where p.live and p.tipo = 'DELIVERY' and z.i = (select min(z2.i) from _zone z2 where z2.cum >= p.r6 * z2.tot);
  update _ped set fee = coalesce(fee, 0), addr = case when tipo = 'DINE_IN' then 'Mesa ' || tbl
                                                       when tipo = 'DELIVERY' then v_calles[1 + floor(r5 * 10)::int] || ' ' || (1 + floor(r6 * 9))::int || '-' || (1 + floor(r7 * 60))::int || ', ' || coalesce(zone_name, 'El Progreso') end
  where live;
  update _ped p set driver = d.id from (select id from _driv order by i limit 1) d
  where p.live and p.tipo = 'DELIVERY' and p.status in ('READY', 'TRANSIT') and p.source <> 'PEDIDOSYA';
  update _ped p set driver = d.id from (select id from _driv order by i offset 1 limit 1) d
  where p.live and p.tipo = 'DELIVERY' and p.status = 'TRANSIT' and p.source = 'PEDIDOSYA' and false;
  -- Programados: hora de entrega futura; la cocina empieza 40 minutos antes.
  update _ped p set prog = now() + l.prog_in, ts = now() - interval '1 minute'
  from _live l
  where p.live and p.n = v_total_n + l.k and l.prog_in is not null;
  update _ped set pm = case when tipo = 'DELIVERY' then 'CASH' else pm end where live and prog is not null;

  update _ped set
    n_main  = case when tipo = 'DINE_IN' then greatest(1, least(6, round(party * (0.8 + r1 * 0.4))::int)) else 1 + (r2 < 0.45)::int end,
    n_start = (r5 < 0.3)::int, n_des = (r7 < 0.15)::int,
    n_drink = case when tipo = 'DINE_IN' then greatest(1, party) else 1 + (r9 < 0.3)::int end
  where live;

  insert into _it (n, pid, grp)
  select o.n, x.id, 'main' from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'main' and p.cat <> 'Menú Infantil' order by power(random(), 1.0 / p.w) desc limit o.n_main) x where o.live;
  insert into _it (n, pid, grp)
  select o.n, x.id, 'starter' from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'starter' order by power(random(), 1.0 / p.w) desc limit o.n_start) x where o.live;
  insert into _it (n, pid, grp)
  select o.n, x.id, 'dessert' from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'dessert' order by power(random(), 1.0 / p.w) desc limit o.n_des) x where o.live;
  insert into _it (n, pid, grp)
  select o.n, x.id, 'drink' from _ped o cross join lateral (
    select p.id from _prod p where p.grp = 'drink' and p.cat <> 'Cervezas y Cocteles' order by power(random(), 1.0 / p.w) desc limit o.n_drink) x where o.live;

  insert into _it2
  select i.n, i.pid, i.qty, p.name, p.price, p.cost, p.kind,
         case p.kind when 'tam' then case when i.r2 < 0.15 then -20 when i.r2 < 0.77 then 0 else 45 end else 0 end,
         case p.kind
           when 'tam' then jsonb_build_array(jsonb_build_object('group', 'Tamaño',
                 'choice', case when i.r2 < 0.15 then 'Personal' when i.r2 < 0.77 then 'Mediana' else 'Familiar' end,
                 'priceDelta', case when i.r2 < 0.15 then -20 when i.r2 < 0.77 then 0 else 45 end))
           when 'ter' then jsonb_build_array(jsonb_build_object('group', 'Término',
                 'choice', case when i.r1 < 0.40 then 'Medio' when i.r1 < 0.75 then 'Tres cuartos' else 'Bien cocido' end, 'priceDelta', 0))
           when 'sab' then jsonb_build_array(jsonb_build_object('group', 'Sabor', 'choice', 'Vainilla', 'priceDelta', 0))
           else null end
  from _it i join _prod p on p.id = i.pid
  where i.n in (select n from _ped where live);

  update _ped o set subtotal = s.sub
  from (select n, sum((price + delta) * qty) as sub from _it2 group by n) s
  where s.n = o.n and o.live;
  update _ped set total = subtotal + coalesce(fee, 0), cash_amt = case when pm = 'CASH' then ceil((subtotal + coalesce(fee, 0)) / 20) * 20 end
  where live;

  -- ══════════════════════════════════════════════════════════
  -- 6. Horas de cada etapa (cocina, entrega, cobro) y escritura de los pedidos
  -- ══════════════════════════════════════════════════════════
  alter table _ped
    add column t_acc timestamptz, add column t_ready timestamptz, add column t_served timestamptz,
    add column t_deliv timestamptz, add column t_cancel timestamptz, add column t_assign timestamptz,
    add column t_pick timestamptz, add column t_upd timestamptz;

  update _ped set
    t_acc    = case when status = 'NEW' or (status = 'CANCEL' and r8 < 0.5) then null
                    else ts + make_interval(mins => 1 + floor(r2 * 3)::int) end,
    t_ready  = case when status in ('READY', 'TRANSIT', 'SERVED', 'DELIVERED')
                    then ts + make_interval(mins => 4 + floor(r2 * 3)::int + 9 + floor(r3 * (case when finde then 18 else 12 end))::int) end,
    t_cancel = case when status = 'CANCEL' then ts + make_interval(mins => 3 + floor(r9 * 12)::int) end;
  update _ped set
    t_served = case when tipo = 'DINE_IN' and status in ('SERVED', 'DELIVERED')
                    then t_ready + make_interval(mins => 2 + floor(r4 * 3)::int) end,
    t_assign = case when driver is not null then ts + make_interval(mins => 5 + floor(r3 * 8)::int) end,
    t_pick   = case when driver is not null and status in ('TRANSIT', 'DELIVERED')
                    then t_ready + make_interval(mins => 3 + floor(r6 * 4)::int) end;
  update _ped set
    t_deliv = case when status = 'DELIVERED' then
                case tipo when 'DINE_IN' then t_served + make_interval(mins => 26 + floor(r5 * 30)::int)
                          when 'PICKUP'  then t_ready  + make_interval(mins => 3 + floor(r5 * 10)::int)
                          else                t_ready  + make_interval(mins => 20 + floor(r5 * 22)::int) end end;
  -- Nada de lo «en vivo» puede estar en el futuro.
  update _ped set
    t_acc = least(t_acc, now() - interval '30 seconds'), t_ready = least(t_ready, now() - interval '30 seconds'),
    t_served = least(t_served, now() - interval '30 seconds'), t_assign = least(t_assign, now() - interval '30 seconds'),
    t_pick = least(t_pick, now() - interval '30 seconds')
  where live;
  update _ped set t_upd = coalesce(t_deliv, t_cancel, t_pick, t_served, t_ready, t_acc, ts);

  insert into orders (
    id, restaurant_id, order_number, customer_name, customer_phone, order_type, address,
    payment_method, status, subtotal, total, notes, created_at, updated_at, delivery_fee,
    customer_id, delivery_zone, delivery_zone_id, delivery_lat, delivery_lng,
    accepted_at, ready_at, served_at, delivered_at, cancelled_at, assigned_at, picked_up_at,
    discount, cash_amount, tip, waiter_id, loyalty_points_redeemed, loyalty_discount,
    client_id, gift_card_id, gift_card_amount, coupon_id, coupon_code, source, driver_id,
    party_size, table_number, programado_para, preparar_desde, origen, es_prueba
  )
  select
    o.uid, v_rid, 'ORD-' || v_year || '-' || lpad((v_base + o.n)::text, 5, '0'),
    o.cname, o.cphone, o.tipo, o.addr, o.pm, o.status, o.subtotal, o.total, o.notes, o.ts, o.t_upd,
    case when o.tipo = 'DELIVERY' then o.fee else 0 end,
    o.cust_id, o.zone_name, o.zone_id, o.lat, o.lng,
    o.t_acc, o.t_ready, o.t_served, o.t_deliv, o.t_cancel, o.t_assign, o.t_pick,
    o.discount, o.cash_amt, o.tip, o.waiter, o.loy_pts, o.loy_disc,
    ('de305020-0000-4000-8000-' || lpad(to_hex(o.n), 12, '0'))::uuid,
    o.gc_id, o.gc_amt, o.coupon_id, o.coupon_code, o.source, o.driver,
    case when o.tipo = 'DINE_IN' then o.party end, case when o.tipo = 'DINE_IN' then o.tbl end,
    o.prog, case when o.prog is not null then o.prog - interval '40 minutes' end,
    o.origen, false
  from _ped o;

  insert into order_items (order_id, product_id, name_snapshot, price_snapshot, cost_snapshot, quantity, subtotal,
                           options_snapshot, served_at, cocina_preparada_at)
  select o.uid, i.pid, i.name, i.price + i.delta, i.cost, i.qty, (i.price + i.delta) * i.qty, i.snap,
         o.t_served, o.t_ready
  from _it2 i join _ped o on o.n = i.n;

  select count(*) into v_total_n from _ped;
  insert into order_counters (restaurant_id, year, last_number) values (v_rid, v_year, v_base + v_total_n)
  on conflict (restaurant_id, year) do update set last_number = excluded.last_number;

  -- Lo histórico no es dinero del turno actual.
  update orders set caja_registrado_en = null, caja_corte_previo = null
  where restaurant_id = v_rid and client_id::text like 'de305020-0000-4000-8000-%' and caja_registrado_en is not null;

  -- ══════════════════════════════════════════════════════════
  -- 7. Pagos (solo pedidos cobrados)
  -- ══════════════════════════════════════════════════════════
  insert into order_payments (restaurant_id, order_id, method, amount, cash_received, taken_by, created_at, kind)
  select v_rid, o.uid, o.pm, o.total - o.gc_amt,
         case when o.pm = 'CASH' then o.cash_amt end,
         case when o.tipo = 'DINE_IN' then o.waiter else v_cashier end,
         o.t_deliv, 'PAYMENT'
  from _ped o
  where o.status = 'DELIVERED' and o.total - o.gc_amt > 0
    and not (o.tipo = 'DINE_IN' and o.party >= 3 and o.r13 < 0.14);  -- esas cuentas se pagan divididas

  -- Cuentas divididas: la mitad en efectivo y el resto con tarjeta.
  insert into order_payments (restaurant_id, order_id, method, amount, cash_received, taken_by, created_at, kind)
  select v_rid, o.uid, m.method, m.monto,
         case when m.method = 'CASH' then ceil(m.monto / 10) * 10 end,
         o.waiter, o.t_deliv, 'PAYMENT'
  from _ped o
  cross join lateral (values ('CASH', round((o.total - o.gc_amt) * 0.5, 2)),
                             ('CARD', (o.total - o.gc_amt) - round((o.total - o.gc_amt) * 0.5, 2))) as m(method, monto)
  where o.status = 'DELIVERED' and o.tipo = 'DINE_IN' and o.party >= 3 and o.r13 < 0.14 and o.total - o.gc_amt > 0;

  -- Unos pocos reembolsos parciales (con motivo y aprobación del dueño).
  insert into order_payments (restaurant_id, order_id, method, amount, taken_by, created_at, kind, reverses_id, reason, approved_by)
  select v_rid, pay.order_id, pay.method,
         -least(pay.amount, round((15 + 35 * random())::numeric)), v_owner,
         pay.created_at + interval '12 minutes', 'REFUND', pay.id,
         (array['Platillo llegó frío','El pedido llegó incompleto','Cobro duplicado corregido','Cliente inconforme con el platillo'])[1 + floor(random() * 4)::int],
         v_owner
  from order_payments pay
  join orders o on o.id = pay.order_id
  where pay.restaurant_id = v_rid and pay.kind = 'PAYMENT' and o.client_id::text like 'de305020-0000-4000-8000-%'
    and pay.amount > 60 and random() < 0.004;

  -- ══════════════════════════════════════════════════════════
  -- 8. Sesiones de mesa (rotación y ocupación del salón)
  -- ══════════════════════════════════════════════════════════
  insert into table_sessions (restaurant_id, table_number, party_size, waiter_id, seated_at, closed_at, source, note, allergies, origin_id)
  select v_rid, o.tbl, o.party, o.waiter, o.ts - interval '2 minutes',
         case when o.status = 'DELIVERED' then o.t_deliv + make_interval(mins => 3 + floor(o.r6 * 6)::int) end,
         case when o.status <> 'DELIVERED' then 'order'  -- mesa abierta: acompaña al grupo que ya pidió
              when o.r9 < 0.62 then 'walk_in' when o.r9 < 0.76 then 'reservation' when o.r9 < 0.86 then 'waitlist' else 'order' end,
         case when o.r10 < 0.05 then 'Celebración de cumpleaños' end,
         case when o.r11 < 0.03 then 'Alergia a los mariscos' end,
         o.uid  -- marca para poder limpiar la demo
  from _ped o
  where o.tipo = 'DINE_IN' and o.status in ('DELIVERED', 'SERVED', 'NEW', 'PREP', 'READY');

  -- ══════════════════════════════════════════════════════════
  -- 9. Calificaciones (una de cada cinco pedidos entregados)
  -- ══════════════════════════════════════════════════════════
  insert into order_ratings (restaurant_id, order_id, rating, comment, customer_name, created_at, abrio_google_at)
  select v_rid, o.uid, q.rating,
         case q.rating
           when 5 then case when o.r12 < 0.55 then (array['¡Todo delicioso, como siempre!','Excelente atención y la comida llegó caliente.','La mejor pizza de El Progreso, volveremos.','Rápidos y muy amables. 10 de 10.','Las alitas BBQ son adictivas.','Súper recomendado, el ambiente es genial.','El volcán de chocolate es lo mejor.'])[1 + floor(o.r10 * 7)::int] end
           when 4 then case when o.r12 < 0.45 then (array['Muy rico, solo tardó un poquito.','Buen sabor y buen precio.','Todo bien, la bebida pudo venir más fría.','Me gustó mucho, pondría más queso en la pizza.'])[1 + floor(o.r10 * 4)::int] end
           when 3 then (array['Buena comida pero la espera fue larga.','Rico, pero llegó un poco frío.','Esperaba un poco más de cantidad.'])[1 + floor(o.r10 * 3)::int]
           when 2 then (array['Tardaron mucho y el pedido llegó tibio.','Faltó un platillo en el pedido.'])[1 + floor(o.r10 * 2)::int]
           else (array['Muy mala experiencia, llegó todo frío.','No volveré, el servicio fue pésimo.'])[1 + floor(o.r10 * 2)::int] end,
         case when o.cname like 'Mesa %' then null else o.cname end,
         o.t_deliv + interval '20 minutes' + make_interval(mins => floor(o.r11 * 2400)::int),
         case when q.rating = 5 and o.r13 < 0.30 then o.t_deliv + interval '1 hour' + make_interval(mins => floor(o.r9 * 1200)::int) end
  from _ped o
  cross join lateral (select case when o.r8 < 0.58 then 5 when o.r8 < 0.82 then 4 when o.r8 < 0.91 then 3 when o.r8 < 0.96 then 2 else 1 end as rating) q
  where o.status = 'DELIVERED' and not o.live and o.r7 < 0.24
    and o.t_deliv + interval '20 minutes' + make_interval(mins => floor(o.r11 * 2400)::int) < now();

  -- ══════════════════════════════════════════════════════════
  -- 10. Puntos de lealtad (solo clientes con cuenta de puntos)
  -- ══════════════════════════════════════════════════════════
  create temp table _loy on commit drop as
  select o.cust_id, o.uid as order_id, o.total, o.loy_pts,
         o.t_deliv + make_interval(mins => 5 + floor(o.r5 * 20)::int) as ts,
         row_number() over (partition by o.cust_id order by o.ts) as k
  from _ped o
  where o.status = 'DELIVERED' and o.con_puntos and o.cust_id is not null and not o.live;

  insert into loyalty_transactions (restaurant_id, customer_id, order_id, tipo, points, note, created_at)
  select v_rid, cust_id, order_id, 'SIGNUP', 20, 'Bienvenida por tu primer pedido entregado', ts from _loy where k = 1
  union all
  select v_rid, cust_id, order_id, 'EARN',
         floor(total / 10)::int * case when k = 1 then 2 else 1 end,
         case when k = 1 then 'Puntos por pedido (doble: primer pedido)' else 'Puntos por pedido' end, ts
  from _loy where floor(total / 10) > 0
  union all
  select v_rid, cust_id, order_id, 'REDEEM', -loy_pts, 'Canje de puntos en el pedido', ts from _loy where loy_pts > 0;

  insert into loyalty_accounts (restaurant_id, customer_id, points_balance, lifetime_points, updated_at)
  select v_rid, t.customer_id, greatest(0, sum(t.points)), sum(greatest(t.points, 0)), max(t.created_at)
  from loyalty_transactions t
  where t.restaurant_id = v_rid and t.customer_id in (select id from _cust)
  group by t.customer_id
  on conflict (restaurant_id, customer_id) do update
    set points_balance = excluded.points_balance, lifetime_points = excluded.lifetime_points, updated_at = excluded.updated_at;

  -- ══════════════════════════════════════════════════════════
  -- 11. Totales de cada cliente, cupones y tarjetas de regalo
  -- ══════════════════════════════════════════════════════════
  update customers c set
    total_orders = s.n, total_spent = s.t, first_order_at = s.f, last_order_at = s.l
  from (select customer_id, count(*) as n, sum(total) as t, min(created_at) as f, max(created_at) as l
        from orders where restaurant_id = v_rid and status <> 'CANCEL' and customer_id is not null group by customer_id) s
  where c.id = s.customer_id and c.id in (select id from _cust);

  update coupons c set uses = least(coalesce(c.max_uses, 1000000), s.n)
  from (select coupon_id, count(*) as n from orders
        where restaurant_id = v_rid and coupon_id is not null and status <> 'CANCEL'
          and client_id::text like 'de305020-0000-4000-8000-%' group by coupon_id) s
  where c.id = s.coupon_id and c.code in ('FAMILIA15', 'PIZZA20', 'NAVIDAD25');

  -- ══════════════════════════════════════════════════════════
  -- 12. Mesas con cuenta abierta en este momento (salón vivo)
  -- ══════════════════════════════════════════════════════════
  update restaurants set acepta_programados = true where id = v_rid and acepta_programados is not true;

  raise notice 'Parte 3 lista: % pedidos (% en vivo), % renglones, % pagos, % calificaciones, % transacciones de puntos.',
    (select count(*) from _ped), (select count(*) from _ped where live),
    (select count(*) from _it2), (select count(*) from order_payments p join orders o on o.id = p.order_id
                                   where o.restaurant_id = v_rid and o.client_id::text like 'de305020-0000-4000-8000-%'),
    (select count(*) from order_ratings r join orders o on o.id = r.order_id where o.client_id::text like 'de305020-0000-4000-8000-%'),
    (select count(*) from loyalty_transactions where restaurant_id = v_rid);
end $$;
