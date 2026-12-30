-- Prueba de la 238: las listas dicen exactamente lo mismo que las funciones de
-- siempre, para cada persona y cada local, y nadie gana ni pierde una fila.
-- Revierte todo.
begin;

do $$
declare
  org uuid := gen_random_uuid();
  norte uuid := gen_random_uuid();   -- del grupo
  sur uuid := gen_random_uuid();     -- del grupo
  ajeno uuid := gen_random_uuid();
  jefa uuid := gen_random_uuid();    -- dueña del grupo
  mesero uuid := gen_random_uuid();  -- miembro activo de norte, de baja en ajeno
  casa uuid := gen_random_uuid();    -- perfil de casa en ajeno, sin membresía
  nadie uuid := gen_random_uuid();   -- cuenta sin ningún local
  p record;
  r record;
  distintos int := 0;
  revisados int := 0;
  n int;
begin
  insert into auth.users (id, email) select u, u || '@prueba-238.test' from unnest(array[jefa, mesero, casa, nadie]) u;
  insert into organizations (id, name, slug) values (org, 'Grupo 238', 'p238-' || left(org::text, 8));
  insert into restaurants (id, slug, name, status, organization_id) values
    (norte, 'p238n-' || left(norte::text, 8), 'Norte', 'active', org),
    (sur, 'p238s-' || left(sur::text, 8), 'Sur', 'active', org),
    (ajeno, 'p238a-' || left(ajeno::text, 8), 'Ajeno', 'active', null);
  insert into profiles (id, role, organization_id, restaurant_id) values
    (jefa, 'RESTAURANT_OWNER', org, null), (mesero, 'RESTAURANT_WAITER', null, null),
    (casa, 'RESTAURANT_OWNER', null, ajeno), (nadie, 'RESTAURANT_STAFF', null, null)
  on conflict (id) do update set role = excluded.role, organization_id = excluded.organization_id, restaurant_id = excluded.restaurant_id;
  insert into restaurant_members (user_id, restaurant_id, role, status) values
    (mesero, norte, 'WAITER', 'active'), (mesero, ajeno, 'WAITER', 'suspended');
  insert into orders (restaurant_id, order_number, customer_name, customer_phone, order_type, subtotal, total)
    select l, 'P238-' || left(l::text, 6), 'Prueba', '00000000', 'PICKUP', 10, 10 from unnest(array[norte, sur, ajeno]) l;
  insert into order_items (order_id, name_snapshot, price_snapshot, quantity, subtotal)
    select id, 'Prueba', 10, 1, 10 from orders where order_number like 'P238-%';
  insert into order_payments (restaurant_id, order_id, method, amount)
    select restaurant_id, id, 'CASH', 10 from orders where order_number like 'P238-%';

  -- 1) Todas las personas de esta base contra todos los locales.
  for p in select id from auth.users loop
    perform set_config('request.jwt.claims', json_build_object('sub', p.id, 'role', 'authenticated')::text, true);
    select count(*) as todas, count(*) filter (where
        is_member_of(l.id) is distinct from (l.id = any (leogin_locales_de_mi_equipo()))
        or is_my_group_branch(l.id) is distinct from (l.id = any (leogin_locales_de_mi_grupo()))) as otras
      into r from restaurants l;
    revisados := revisados + r.todas;
    distintos := distintos + r.otras;
  end loop;
  if distintos > 0 then raise exception '% de % combinaciones cambiaron', distintos, revisados; end if;
  if revisados < 12 then raise exception 'Solo se revisaron % combinaciones', revisados; end if;

  -- 2) Lo que cada quien ve de verdad, con su sesión y sin filtro.
  for p in select * from (values (jefa, 2, 'la jefa del grupo'), (mesero, 1, 'el mesero'), (casa, 1, 'el dueño de casa'), (nadie, 0, 'quien no tiene local')) v(id, espera, quien) loop
    perform set_config('request.jwt.claims', json_build_object('sub', p.id, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from orders;
    if n <> p.espera then reset role; raise exception '% ve % pedidos y debía ver %', p.quien, n, p.espera; end if;
    select count(*) into n from order_items;
    if n <> p.espera then reset role; raise exception '% ve % líneas y debía ver %', p.quien, n, p.espera; end if;
    if p.quien <> 'la jefa del grupo' then
      select count(*) into n from order_payments;
      if n <> p.espera then reset role; raise exception '% ve % cobros y debía ver %', p.quien, n, p.espera; end if;
    end if;
    reset role;
  end loop;

  if has_function_privilege('anon', 'public.leogin_locales_de_mi_equipo()', 'execute')
     or has_function_privilege('anon', 'public.leogin_locales_de_mi_grupo()', 'execute') then
    raise exception 'La llave pública puede preguntar por los locales'; end if;
end $$;

rollback;
