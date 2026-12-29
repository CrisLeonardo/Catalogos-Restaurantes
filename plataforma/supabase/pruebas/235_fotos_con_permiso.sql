-- Prueba de la 235: las fotos del local las sube, cambia y borra quien tiene
-- Catálogo, Personalizar o Lealtad; el resto del equipo y otros locales, no.
-- Revierte sus datos.
begin;

do $$
declare
  local_id uuid := gen_random_uuid();
  otro uuid := gen_random_uuid();
  gente jsonb := '[
    {"q":"dueña","rol":"RESTAURANT_OWNER","m":"OWNER","p":null,"si":true},
    {"q":"mesero","rol":"RESTAURANT_WAITER","m":"WAITER","p":null,"si":false},
    {"q":"cocina","rol":"RESTAURANT_STAFF","m":"STAFF","p":["cocina","pedidos"],"si":false},
    {"q":"caja","rol":"RESTAURANT_STAFF","m":"STAFF","p":["caja.cobrar","pedidos"],"si":false},
    {"q":"catálogo","rol":"RESTAURANT_STAFF","m":"STAFF","p":["catalogo"],"si":true},
    {"q":"diseño","rol":"RESTAURANT_STAFF","m":"STAFF","p":["personalizar"],"si":true},
    {"q":"lealtad","rol":"RESTAURANT_STAFF","m":"STAFF","p":["loyalty"],"si":true}]';
  g jsonb;
  quien uuid;
  puede boolean;
begin
  insert into restaurants (id, slug, name, status) values
    (local_id, 'prueba-235-' || left(local_id::text, 8), 'Prueba 235', 'active'),
    (otro, 'prueba-235-' || left(otro::text, 8), 'Prueba 235 otro', 'active');

  for g in select * from jsonb_array_elements(gente) loop
    quien := gen_random_uuid();
    insert into auth.users (id, email) values (quien, quien::text || '@test.local');
    insert into profiles (id, role, restaurant_id, permissions) values (quien, g->>'rol', local_id, nullif(g->'p', 'null'::jsonb))
      on conflict (id) do update set role = excluded.role, restaurant_id = excluded.restaurant_id, permissions = excluded.permissions;
    insert into restaurant_members (user_id, restaurant_id, role, permissions, status)
      values (quien, local_id, g->>'m', nullif(g->'p', 'null'::jsonb), 'active') on conflict do nothing;

    perform set_config('request.jwt.claims', json_build_object('sub', quien, 'role', 'authenticated')::text, true);
    set local role authenticated;
    puede := public.leogin_puede_subir_foto(local_id::text || '/products/x.webp');
    if puede is distinct from (g->>'si')::boolean then
      raise exception '«%» en su local: % (se esperaba %)', g->>'q', puede, g->>'si';
    end if;
    if public.leogin_puede_subir_foto(otro::text || '/products/x.webp') then
      raise exception '«%» puede tocar las fotos de otro local', g->>'q';
    end if;
    if public.leogin_puede_subir_foto('plataforma/logo.webp') then
      raise exception '«%» puede tocar los archivos de la plataforma', g->>'q';
    end if;
    reset role;
  end loop;

  raise notice 'La 235 pasa: solo toca las fotos quien edita la carta.';
end $$;

rollback;
