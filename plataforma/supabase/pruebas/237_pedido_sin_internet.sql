-- Prueba de la 237: lo servido sin internet entra aunque el inventario no
-- alcance, con su corrección en el historial, y no se repite. Revierte todo.
begin;

do $$
declare
  local_id uuid := gen_random_uuid();
  cat uuid := gen_random_uuid();
  flan uuid := gen_random_uuid();
  agua uuid := gen_random_uuid();
  clave uuid := gen_random_uuid();
  lineas jsonb;
  pedido jsonb;
  r jsonb;
  hay int;
  n int;
begin
  insert into restaurants (id, slug, name, status) values (local_id, 'prueba-237-' || left(local_id::text, 8), 'Prueba 237', 'active');
  insert into categories (id, restaurant_id, name) values (cat, local_id, 'Postres');
  insert into products (id, restaurant_id, category_id, name, price, track_stock, stock) values
    (flan, local_id, cat, 'Flan', 20, true, 1), (agua, local_id, cat, 'Agua', 8, true, 10);

  -- Dos líneas del mismo flan (2 + 1) con uno solo anotado, y un agua que sí alcanza.
  lineas := jsonb_build_array(
    jsonb_build_object('product_id', flan, 'name_snapshot', 'Flan', 'price_snapshot', 20, 'quantity', 2, 'subtotal', 40),
    jsonb_build_object('product_id', flan, 'name_snapshot', 'Flan', 'price_snapshot', 20, 'quantity', 1, 'subtotal', 20),
    jsonb_build_object('product_id', agua, 'name_snapshot', 'Agua', 'price_snapshot', 8, 'quantity', 1, 'subtotal', 8));
  pedido := jsonb_build_object('customer_name', 'Mostrador', 'customer_phone', '00000000', 'order_type', 'PICKUP',
    'subtotal', 68, 'delivery_fee', 0, 'total', 68, 'client_id', clave);

  begin
    perform place_order(p_restaurant_id => local_id, p_customer_name => 'Mostrador', p_customer_phone => '00000000', p_order_type => 'PICKUP',
      p_address => null, p_delivery_zone => null, p_delivery_lat => null, p_delivery_lng => null, p_customer_id => null,
      p_subtotal => 68, p_delivery_fee => 0, p_total => 68, p_notes => null, p_items => lineas);
    raise exception 'place_order dejó vender lo que no hay';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Sin stock%' then raise; end if;
  end;

  r := leogin_pedido_sin_internet(local_id, lineas, pedido);
  if r ->> 'order_number' is null then raise exception 'No creó el pedido: %', r; end if;
  select stock into hay from products where id = flan;
  if hay <> 0 then raise exception 'Quedaron % flanes', hay; end if;
  select stock into hay from products where id = agua;
  if hay <> 9 then raise exception 'Quedaron % aguas', hay; end if;
  select count(*) into n from stock_movements where product_id = flan and reason = 'correccion' and delta = 2 and nota is not null;
  if n <> 1 then raise exception 'La corrección no quedó en el historial'; end if;
  select count(*) into n from stock_movements where product_id = agua and reason = 'correccion';
  if n <> 0 then raise exception 'Corrigió lo que sí alcanzaba'; end if;

  -- El mismo pedido otra vez choca, y no vuelve a mover el inventario.
  begin
    perform leogin_pedido_sin_internet(local_id, lineas, pedido);
    raise exception 'Entró dos veces';
  exception when unique_violation then null;
  end;
  select stock into hay from products where id = flan;
  if hay <> 0 then raise exception 'El repetido movió el inventario: %', hay; end if;

  if has_function_privilege('anon', 'public.leogin_pedido_sin_internet(uuid, jsonb, jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.leogin_pedido_sin_internet(uuid, jsonb, jsonb)', 'execute') then
    raise exception 'Se puede llamar desde el navegador'; end if;
end $$;

rollback;
