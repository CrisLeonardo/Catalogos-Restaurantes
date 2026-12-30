-- Prueba de la 236: lo anulado no cuenta como vendido, los totales no se cortan
-- en 1,000 filas, y el pedido de prueba no entra. Revierte sus datos.
begin;

do $$
declare
  local_id uuid := gen_random_uuid();
  cat uuid := gen_random_uuid();
  plato uuid := gen_random_uuid();
  cliente uuid := gen_random_uuid();
  pedido uuid := gen_random_uuid();
  linea uuid := gen_random_uuid();
  firma uuid := gen_random_uuid();
  dia date := (now() at time zone 'America/Guatemala')::date;
  r jsonb;
  n int;
begin
  insert into restaurants (id, slug, name, status) values (local_id, 'prueba-236-' || left(local_id::text, 8), 'Prueba 236', 'active');
  insert into auth.users (id, email) values (firma, firma::text || '@test.local');
  insert into profiles (id, role, restaurant_id) values (firma, 'RESTAURANT_OWNER', local_id)
    on conflict (id) do update set role = excluded.role, restaurant_id = excluded.restaurant_id;
  insert into categories (id, restaurant_id, name) values (cat, local_id, 'Bebidas');
  insert into products (id, restaurant_id, category_id, name, price, cost) values (plato, local_id, cat, 'Limonada', 18, 4);
  insert into customers (id, restaurant_id, name, phone) values (cliente, local_id, 'Cliente', '50200000236');

  -- Cinco limonadas, dos anuladas: se cobran tres.
  insert into orders (id, restaurant_id, order_number, customer_name, customer_phone, order_type, status, payment_method, subtotal, total, customer_id, delivered_at)
    values (pedido, local_id, 'P236-1', 'Cliente', '50200000236', 'DINE_IN', 'DELIVERED', 'CASH', 54, 54, cliente, now());
  insert into order_items (id, order_id, product_id, name_snapshot, price_snapshot, cost_snapshot, quantity, subtotal)
    values (linea, pedido, plato, 'Limonada', 18, 4, 5, 90);
  insert into order_voids (restaurant_id, order_id, item_id, quantity, reason, requested_by, approved_by)
    values (local_id, pedido, linea, 2, 'prueba', firma, firma);

  r := leogin_sales_report(local_id, dia - 1, dia + 1, 'America/Guatemala', 0);
  if (r ->> 'cost')::numeric <> 12 or (r ->> 'costedRevenue')::numeric <> 54 then
    raise exception 'El reporte cuenta lo anulado: costo %, venta %', r ->> 'cost', r ->> 'costedRevenue'; end if;
  if (r -> 'topByRevenue' -> 0 ->> 'qty')::int <> 3 then raise exception 'El reporte dice % limonadas', r -> 'topByRevenue' -> 0 ->> 'qty'; end if;

  r := leogin_unidades_vendidas(local_id, now() - interval '1 day');
  if (r -> 0 ->> 'unidades')::int <> 3 then raise exception 'Unidades vendidas: %', r; end if;

  -- 1,200 pedidos más, uno de prueba y uno cancelado: el total llega entero.
  insert into orders (restaurant_id, order_number, customer_name, customer_phone, order_type, status, payment_method, subtotal, total, customer_id, delivered_at)
    select local_id, 'P236-C' || g, 'Cliente', '50200000236', 'PICKUP', 'DELIVERED', 'CASH', 10, 10, cliente, now() from generate_series(1, 1200) g;
  insert into orders (restaurant_id, order_number, customer_name, customer_phone, order_type, status, payment_method, subtotal, total, es_prueba, customer_id)
    values (local_id, 'P236-P', 'Prueba', '50200000236', 'PICKUP', 'NEW', 'CASH', 10, 10, true, cliente);
  insert into orders (restaurant_id, order_number, customer_name, customer_phone, order_type, status, payment_method, subtotal, total)
    values (local_id, 'P236-X', 'Cancelado', '50200000236', 'PICKUP', 'CANCEL', 'CASH', 10, 10);

  r := leogin_analitica(local_id, dia - 1, dia + 1, 'America/Guatemala', 0);
  if (r ->> 'pedidos')::int <> 1202 or (r ->> 'cancelados')::int <> 1 then
    raise exception 'La analítica cuenta % pedidos y % cancelados', r ->> 'pedidos', r ->> 'cancelados'; end if;
  if (r -> 'platillos' -> 0 ->> 'qty')::int <> 3 then raise exception 'La analítica dice % limonadas', r -> 'platillos' -> 0 ->> 'qty'; end if;
  select sum((c ->> 'count')::int) into n from jsonb_array_elements(r -> 'calor') c;
  if n <> 1202 then raise exception 'El mapa de horas suma %', n; end if;

  r := leogin_compras_de_clientes(local_id, array[cliente]);
  if (r -> 0 ->> 'pedidos')::int <> 1201 or (r -> 0 ->> 'gasto')::numeric <> 12054 then raise exception 'Compras del cliente: %', r; end if;

  -- Nada de esto se llama con la llave del navegador.
  if has_function_privilege('anon', 'public.leogin_analitica(uuid, date, date, text, integer)', 'execute')
     or has_function_privilege('authenticated', 'public.leogin_compras_de_clientes(uuid, uuid[])', 'execute')
     or has_function_privilege('anon', 'public.leogin_unidades_vendidas(uuid, timestamptz)', 'execute')
     or has_function_privilege('authenticated', 'public.leogin_sales_report(uuid, date, date, text, integer)', 'execute') then
    raise exception 'Los totales del local se pueden pedir desde el navegador'; end if;
end $$;

rollback;
