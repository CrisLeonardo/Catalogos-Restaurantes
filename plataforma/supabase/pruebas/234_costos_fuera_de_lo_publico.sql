-- Prueba de la 234: la llave pública lee la carta pero no costos, existencias
-- ni el PIN de entrada, y una cuenta no lee los platillos de un local ajeno.
-- Revierte sus datos.
begin;

do $$
declare
  local_id uuid := gen_random_uuid();
  ajeno uuid := gen_random_uuid();
  duena uuid := gen_random_uuid();
  extranio uuid := gen_random_uuid();
  col text;
  n int;
begin
  foreach col in array array['cost', 'stock', 'track_stock', 'low_stock_threshold', 'supplier_id'] loop
    if has_column_privilege('anon', 'public.products', col, 'select') then
      raise exception 'La llave pública lee products.%', col;
    end if;
  end loop;
  foreach col in array array['entry_pin_hash', 'entry_pin_salt', 'plan_actual', 'modules', 'contact_email', 'arqueo_ciego'] loop
    if has_column_privilege('anon', 'public.restaurants', col, 'select') then
      raise exception 'La llave pública lee restaurants.%', col;
    end if;
  end loop;

  insert into auth.users (id, email) values
    (duena, duena::text || '@test.local'), (extranio, extranio::text || '@test.local');
  insert into restaurants (id, slug, name, status) values
    (local_id, 'prueba-234-' || left(local_id::text, 8), 'Prueba 234', 'active'),
    (ajeno, 'ajeno-234-' || left(ajeno::text, 8), 'Ajeno 234', 'active');
  insert into profiles (id, role, restaurant_id) values (duena, 'RESTAURANT_OWNER', local_id), (extranio, 'RESTAURANT_OWNER', ajeno)
    on conflict (id) do update set role = excluded.role, restaurant_id = excluded.restaurant_id;
  insert into restaurant_members (user_id, restaurant_id, role, status) values
    (duena, local_id, 'OWNER', 'active'), (extranio, ajeno, 'OWNER', 'active') on conflict do nothing;
  insert into products (restaurant_id, name, price, cost) values (local_id, 'Pan con costo', 20, 7);

  -- El QR impreso resuelve el local con la llave pública (src/proxy.ts).
  set local role anon;
  select count(*) into n from (select slug, status from restaurants where id = local_id) t;
  if n <> 1 then raise exception 'La llave pública ya no resuelve el enlace de la mesa'; end if;
  select count(*) into n from (select id, name, price from products where restaurant_id = local_id) t;
  if n <> 1 then raise exception 'La llave pública ya no lee la carta'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', duena, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from products where restaurant_id = local_id and cost = 7;
  if n <> 1 then raise exception 'La dueña ya no lee el costo de su platillo'; end if;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', extranio, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from products where restaurant_id = local_id;
  if n <> 0 then raise exception 'El dueño de otro local lee los platillos (y costos) de este'; end if;
  select count(*) into n from restaurants where id = local_id;
  if n <> 0 then raise exception 'El dueño de otro local lee la ficha de este'; end if;
  reset role;
end $$;

rollback;
