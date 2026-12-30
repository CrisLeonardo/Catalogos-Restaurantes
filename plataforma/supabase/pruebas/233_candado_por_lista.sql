-- Prueba de la 233: por la llave del navegador un dueño solo cambia el perfil y
-- los ajustes de su local; quien no tiene esa tarea, nada. Y las tablas del
-- salón están en la publicación de tiempo real. Revierte sus datos.
begin;

do $$
declare
  local_id uuid := gen_random_uuid();
  duena uuid := gen_random_uuid();
  cajero uuid := gen_random_uuid();
  col text;
  valor text;
  paso boolean;
  n int;
begin
  insert into auth.users (id, email) values
    (duena, duena::text || '@test.local'), (cajero, cajero::text || '@test.local');
  insert into restaurants (id, slug, name, status) values (local_id, 'prueba-233-' || left(local_id::text, 8), 'Prueba 233', 'active');
  insert into profiles (id, role, restaurant_id) values (duena, 'RESTAURANT_OWNER', local_id)
    on conflict (id) do update set role = excluded.role, restaurant_id = excluded.restaurant_id;
  insert into profiles (id, role, restaurant_id, permissions) values (cajero, 'RESTAURANT_STAFF', local_id, '["caja.cobrar","pedidos"]')
    on conflict (id) do update set role = excluded.role, restaurant_id = excluded.restaurant_id, permissions = excluded.permissions;
  insert into restaurant_members (user_id, restaurant_id, role, permissions, status) values
    (duena, local_id, 'OWNER', null, 'active'), (cajero, local_id, 'STAFF', '["caja.cobrar","pedidos"]', 'active')
    on conflict do nothing;

  -- La dueña: su perfil sí.
  perform set_config('request.jwt.claims', json_build_object('sub', duena, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update restaurants set tagline = 'Lema nuevo' where id = local_id;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'La dueña no pudo cambiar su lema'; end if;

  -- Lo que decide lo que paga, no.
  foreach col in array array['es_muestra', 'plan_actual', 'status', 'modules', 'slug', 'organization_id'] loop
    valor := case col when 'es_muestra' then 'true' when 'plan_actual' then '''PREMIUM''' when 'status' then '''suspended'''
      when 'modules' then '''{"fel":true}''::jsonb' when 'slug' then '''otro-slug-233''' else 'gen_random_uuid()' end;
    paso := false;
    begin
      execute format('update restaurants set %I = %s where id = %L', col, valor, local_id);
      get diagnostics n = row_count;
      paso := n > 0;
    exception when others then paso := false;
    end;
    if paso then raise exception 'La dueña cambió «%» desde el navegador', col; end if;
  end loop;

  -- El cajero, nada.
  perform set_config('request.jwt.claims', json_build_object('sub', cajero, 'role', 'authenticated')::text, true);
  paso := false;
  begin
    update restaurants set tagline = 'Lo cambió Caja' where id = local_id;
    get diagnostics n = row_count;
    paso := n > 0;
  exception when others then paso := false;
  end;
  if paso then raise exception 'Caja cambió el perfil del local desde el navegador'; end if;
  reset role;

  foreach col in array array['orders', 'waiter_calls', 'table_sessions', 'order_payments', 'waitlist_entries'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = col) then
      raise exception 'La tabla % no está en la publicación de tiempo real', col;
    end if;
  end loop;

  if has_table_privilege('anon', 'public.restaurant_gmv_current_month', 'select')
     or has_table_privilege('authenticated', 'public.restaurant_gmv_current_month', 'select') then
    raise exception 'Las ventas por restaurante se pueden leer desde fuera';
  end if;
end $$;

rollback;
