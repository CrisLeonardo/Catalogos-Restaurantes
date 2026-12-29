-- Prueba de la 230 y la 231: los avisos se van con la cuenta, y cerrar las
-- sesiones de alguien no toca las de nadie más ni las del control total.
-- Revierte sus datos.
begin;

do $$
declare
  r uuid; ana uuid := gen_random_uuid(); beto uuid := gen_random_uuid(); sup uuid := gen_random_uuid();
begin
  insert into restaurants (name, slug, status, plan_actual) values ('QA 231', 'qa-231', 'active', 'PREMIUM') returning id into r;
  insert into auth.users (id, email) values (ana, ana::text || '@test.local'), (beto, beto::text || '@test.local'), (sup, sup::text || '@test.local');
  insert into profiles (id, role, full_name, restaurant_id) values
    (ana, 'RESTAURANT_STAFF', 'Ana', r), (beto, 'RESTAURANT_STAFF', 'Beto', r), (sup, 'SUPER_ADMIN', 'Leogin', null);
  insert into auth.sessions (id, user_id, created_at, updated_at) values
    (gen_random_uuid(), ana, now(), now()), (gen_random_uuid(), ana, now(), now()),
    (gen_random_uuid(), beto, now(), now()), (gen_random_uuid(), sup, now(), now());

  if leogin_cerrar_sesiones_de(ana) <> 2 then
    raise exception 'No cerró las dos sesiones de Ana';
  end if;
  if (select count(*) from auth.sessions where user_id = beto) <> 1 then
    raise exception 'Cerró la sesión de otra persona';
  end if;
  begin
    perform leogin_cerrar_sesiones_de(sup);
    raise exception 'Cerró las sesiones del control total';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('authenticated', 'public.leogin_cerrar_sesiones_de(uuid)', 'execute')
     or has_function_privilege('anon', 'public.leogin_cerrar_sesiones_de(uuid)', 'execute') then
    raise exception 'La puede llamar cualquiera';
  end if;

  insert into push_subscriptions (restaurant_id, endpoint, p256dh, auth, user_id) values
    (r, 'https://push.test/ana', 'p', 'a', ana), (r, 'https://push.test/beto', 'p', 'a', beto),
    (r, 'https://push.test/viejo', 'p', 'a', null);
  delete from auth.users where id = ana;
  if (select count(*) from push_subscriptions where restaurant_id = r) <> 2 then
    raise exception 'Borrar la cuenta no quitó sus avisos, o quitó de más';
  end if;
end;
$$;

rollback;
