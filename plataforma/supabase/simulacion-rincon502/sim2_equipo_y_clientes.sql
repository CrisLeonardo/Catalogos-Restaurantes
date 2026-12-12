-- ============================================================
--  RINCÓN 502 · SIMULACIÓN DE OPERACIÓN · PARTE 2 de 5
--  Equipo, clientes, lealtad, cupones y tarjetas de regalo
--  ------------------------------------------------------------
--  7 personas del equipo (PIN: se les da el PIN desde Personal), 25 clientes
--  guardados, la «sorpresa» de lealtad, 3 cupones nuevos y 3 tarjetas de
--  regalo. IDEMPOTENTE. Correr DESPUÉS de la Parte 1.
-- ============================================================

do $$
declare
  v_rid    uuid;
  v_owner  uuid;
  r        record;
  v_uid    uuid;
  v_email  text;
  v_n      int := 0;
begin
  select id into v_rid from restaurants where slug = 'rincon502';
  if v_rid is null then
    raise exception 'No existe el restaurante con slug = ''rincon502''.';
  end if;

  perform setseed(0.5022);

  select id into v_owner from profiles
    where restaurant_id = v_rid and role = 'RESTAURANT_OWNER' order by id limit 1;

  -- ══════════════════════════════════════════════════════════
  -- 1. Equipo (PIN). Se crea como lo hace la app: usuario de Auth con
  --    correo interno + perfil + membresía. El correo interno nunca se
  --    escribe a mano: es el que la app inventa para quien entra por PIN.
  -- ══════════════════════════════════════════════════════════
  for r in
    select * from (values
      ('Marta Estrada',      'encargado', array['mesero','mesas','lista_espera','pedidos','cocina','caja.cobrar','caja.abrir','caja.salida','caja.cerrar','catalogo','categorias','inventario','clientes','personal']),
      ('Carlos Méndez',      'mesero',    array['mesero','caja.cobrar']),
      ('Lucía Pérez',        'mesero',    array['mesero','caja.cobrar']),
      ('Rafael Morales',     'cocina',    array['cocina']),
      ('Brenda López',       'caja',      array['caja.cobrar','caja.abrir','caja.salida','caja.cerrar','pedidos','mesas']),
      ('Sofía Barrios',      'recepcion', array['mesas','lista_espera','pedidos']),
      ('Walter Chinchilla',  'reparto',   array['reparto'])
    ) as t(nombre, puesto, permisos)
  loop
    if exists (select 1 from profiles where restaurant_id = v_rid and full_name = r.nombre) then
      continue;
    end if;

    v_uid   := gen_random_uuid();
    v_email := 'staff-' || replace(v_uid::text, '-', '') || '@staff.leogin.internal';

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', v_email,
      extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', r.nombre, 'email_verified', true),
      now() - ((2 + floor(random() * 6))::int || ' days')::interval, now(),
      '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text,
            jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
            'email', null, now(), now());

    insert into profiles (id, restaurant_id, role, full_name, permissions)
    values (v_uid, v_rid, 'RESTAURANT_STAFF', r.nombre, to_jsonb(r.permisos))
    on conflict (id) do update set restaurant_id = excluded.restaurant_id, full_name = excluded.full_name,
                                   permissions = excluded.permissions;

    insert into restaurant_members (user_id, restaurant_id, role, permissions, puesto, status, invited_by)
    values (v_uid, v_rid,
            case when r.permisos @> array['personal'] then 'MANAGER' else 'STAFF' end,
            to_jsonb(r.permisos), r.puesto, 'active', v_owner)
    on conflict (user_id, restaurant_id) do nothing;

    v_n := v_n + 1;
  end loop;

  -- El repartidor «Walter Chinchilla» de la tabla de repartidores queda ligado a su cuenta.
  update drivers d set profile_id = p.id
  from profiles p
  where d.restaurant_id = v_rid and d.nombre = 'Walter Chinchilla' and d.profile_id is null
    and p.restaurant_id = v_rid and p.full_name = 'Walter Chinchilla';

  -- ══════════════════════════════════════════════════════════
  -- 2. Clientes guardados (~70). Teléfono de 8 dígitos como en la app.
  -- ══════════════════════════════════════════════════════════
  insert into customers (restaurant_id, name, phone, email, default_address, default_zone,
                         default_lat, default_lng, total_orders, total_spent, first_order_at, last_order_at, created_at)
  select v_rid, c.nombre, c.tel, c.email, c.dir, c.zona,
         14.3578237 + (random() - 0.5) * 0.03, -89.848959 + (random() - 0.5) * 0.03,
         0, 0, null, null, now() - interval '2 days'
  from (values
    ('María José López',        '55112233', 'mj.lopez@correo.example',       '4a calle 3-15, Barrio El Centro',          'Casco urbano de El Progreso'),
    ('Carlos Alberto Ramírez',  '55223344', null,                              '2a avenida 5-22, Colonia Nueva Jutiapa',   'Colonias cercanas'),
    ('Ana Lucía García',        '55334455', 'analucia.g@correo.example',      '6a calle A 1-40, Barrio San Sebastián',    'Casco urbano de El Progreso'),
    ('Juan Pablo Hernández',    '55445566', null,                              'Km 121 Carretera a Jutiapa',               'Carretera CA-1 (km 120 al 126)'),
    ('Gabriela Morales',        '55556677', 'gaby.morales@correo.example',    '3a calle 4-05, Colonia Las Brisas',        'Colonias cercanas'),
    ('Luis Fernando Pérez',     '55667788', null,                              '1a avenida 2-10, Aldea El Rosario',        'Aldeas del municipio'),
    ('Daniela Castillo',        '55778899', 'dani.castillo@correo.example',   '5a avenida 6-12, Barrio El Calvario',      'Casco urbano de El Progreso'),
    ('Miguel Ángel Rodríguez',  '55889900', null,                              'Colonia Los Pinos, casa 14',               'Colonias cercanas'),
    ('Andrea Solórzano',        '55990011', 'andrea.solorzano@correo.example','2a calle 1-30, Barrio Santa Rosa',         'Casco urbano de El Progreso'),
    ('José Manuel Gómez',       '56001122', null,                              'Aldea La Joya, entrada principal',         'Aldeas del municipio'),
    ('Karla Patricia Ruiz',     '56112233', 'karla.ruiz@correo.example',      '4a avenida 3-18, Barrio El Centro',        'Casco urbano de El Progreso'),
    ('Diego Alejandro Vásquez', '56223344', null,                              'Residenciales Las Palmas, casa 22',        'Colonias cercanas'),
    ('Fernanda Chacón',         '56334455', 'fer.chacon@correo.example',      '7a calle 2-09, Colonia El Mirador',        'Colonias cercanas'),
    ('Roberto Carlos Aguilar',  '56445566', null,                              'Km 123 Carretera CA-1, frente a gasolinera','Carretera CA-1 (km 120 al 126)'),
    ('Paola Beatriz Reyes',     '56556677', 'paola.reyes@correo.example',     '3a avenida 8-44, Barrio San Sebastián',    'Casco urbano de El Progreso'),
    ('Emilio Alexander Cordón', '56667788', null,                              'Aldea El Chaperno, casa esquinera',        'Aldeas del municipio'),
    ('Silvia Elizabeth Monzón', '56778899', 'silvia.monzon@correo.example',   '1a calle 5-03, Barrio El Centro',          'Casco urbano de El Progreso'),
    ('Marco Tulio Barrios',     '56889900', null,                              'Colonia Villas del Sol, lote 9',           'Colonias cercanas'),
    ('Cristina Alvarado',       '56990011', 'cris.alvarado@correo.example',   '6a avenida 4-21, Barrio El Calvario',      'Casco urbano de El Progreso'),
    ('Óscar Danilo Sandoval',   '57001122', null,                              'Jutiapa, 2a calle 3-10 zona 1',            'Jutiapa centro'),
    ('Mónica Esther Castañeda', '57112233', 'monica.c@correo.example',        '5a calle 1-55, Barrio Santa Rosa',         'Casco urbano de El Progreso'),
    ('Héctor Wilfredo Estrada', '57223344', null,                              'Colonia El Prado, casa 31',                'Colonias cercanas'),
    ('Rebeca Jiménez',          '57334455', 'rebeca.j@correo.example',        '2a avenida 7-08, Barrio El Centro',        'Casco urbano de El Progreso'),
    ('Pedro Pablo Oliva',       '57445566', null,                              'Aldea San Miguel, tienda La Esperanza',    'Aldeas del municipio'),
    ('Lourdes Marisol Paiz',    '57556677', 'lourdes.paiz@correo.example',    '4a calle 6-14, Colonia Las Brisas',        'Colonias cercanas')
  ) as c(nombre, tel, email, dir, zona)
  on conflict (restaurant_id, phone) do nothing;

  -- ══════════════════════════════════════════════════════════
  -- 3. Lealtad: la sorpresa de la casa (las recompensas que ya había no se tocan)
  -- ══════════════════════════════════════════════════════════
  insert into loyalty_settings (restaurant_id, earn_rate, earn_amount, redeem_value, min_redeem, signup_bonus, rewards_enabled)
  values (v_rid, 1, 10, 0.10, 100, 20, true)
  on conflict (restaurant_id) do nothing;

  update loyalty_settings set sorpresa_texto = 'Un postre de cortesía de la casa', sorpresa_cada = 10
  where restaurant_id = v_rid and sorpresa_texto is null;

  -- ══════════════════════════════════════════════════════════
  -- 4. Cupones nuevos (arrancan en uses = 0; la Parte 3 los «gasta»)
  -- ══════════════════════════════════════════════════════════
  insert into coupons (restaurant_id, code, description, discount_type, discount_value, min_order, max_uses, uses, valid_from, valid_until, is_active)
  values
    (v_rid, 'FAMILIA15',  '15 % en pedidos de Q150 o más',                      'PERCENT', 15.00, 150.00, null, 0, now() - interval '9 days', null, true),
    (v_rid, 'PIZZA20',    'Q20 de descuento en pedidos de pizza (mínimo Q100)', 'FIXED',   20.00, 100.00, 150,  0, now() - interval '9 days', now() + interval '30 days', true),
    (v_rid, 'NAVIDAD25',  'Navidad en Rincón: 25 % en tu pedido (mínimo Q200)', 'PERCENT', 25.00, 200.00, 120,  0, date_trunc('day', now()) - interval '9 days', date_trunc('day', now()) + interval '21 days', true)
  on conflict (restaurant_id, code) do nothing;

  -- ══════════════════════════════════════════════════════════
  -- 5. Tarjetas de regalo (vendidas en el mostrador estos días)
  -- ══════════════════════════════════════════════════════════
  if not exists (select 1 from gift_cards where restaurant_id = v_rid) then
    insert into gift_cards (restaurant_id, code, initial_balance, balance, recipient_name, note, status, expires_at, created_by, created_at)
    values
      (v_rid, 'RC-4M7K2Q', 200.00, 200.00, 'Ana Lucía García',       'De parte de su esposo, aniversario', 'ACTIVE', now() + interval '360 days', v_owner, now() - interval '1 day 20 hours'),
      (v_rid, 'RC-2H8NVD', 500.00, 500.00, 'Empresa Inversiones Oriente', 'Regalo para empleados',        'ACTIVE', now() + interval '360 days', v_owner, now() - interval '26 hours'),
      (v_rid, 'RC-8B4YJA',  75.00,  75.00, null,                     'Tarjeta de mostrador',               'ACTIVE', now() + interval '365 days', v_owner, now() - interval '3 hours');
    insert into gift_card_transactions (gift_card_id, amount, kind, created_by, created_at)
    select g.id, g.initial_balance, 'ISSUE', v_owner, g.created_at from gift_cards g where g.restaurant_id = v_rid;
  end if;

  raise notice 'Parte 2 lista: % personas nuevas, % clientes, % cupones, % tarjetas de regalo.',
    v_n,
    (select count(*) from customers where restaurant_id = v_rid),
    (select count(*) from coupons where restaurant_id = v_rid),
    (select count(*) from gift_cards where restaurant_id = v_rid);
end $$;
