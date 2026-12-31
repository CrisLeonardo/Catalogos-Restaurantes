-- ============================================================
--  RINCÓN 502 · SIMULACIÓN DE OPERACIÓN · PARTE 1 de 5
--  Cocina: insumos, proveedores, recetas y reparto
--  ------------------------------------------------------------
--  Para el restaurante real slug = 'rincon502'. NO agrega platillos ni
--  categorías: las recetas se cuelgan de los 38 platillos que ya existen.
--  Siembra: estaciones de cocina (Cocina caliente / Barra), proveedores,
--  insumos con costo y existencia, recetas (el costo y el margen salen
--  solos), existencias de la Gaseosa, el Cheesecake y el Tres Leches,
--  zonas de reparto y repartidores.
--  Las compras y el kárdex se arman en la Parte 5, ya con las ventas.
--
--  IDEMPOTENTE. Deshacer: sim_deshacer.sql
-- ============================================================

do $$
declare
  v_rid        uuid;
  v_est_cocina uuid;
  v_est_barra  uuid;
begin
  select id into v_rid from restaurants where slug = 'rincon502';
  if v_rid is null then
    raise exception 'No existe el restaurante con slug = ''rincon502''.';
  end if;

  perform setseed(0.502);

  -- ══════════════════════════════════════════════════════════
  -- 4. Estaciones de cocina y ruteo (la pantalla de cocina separa
  --    lo de la barra de lo de la cocina caliente)
  -- ══════════════════════════════════════════════════════════
  insert into print_stations (restaurant_id, name, sort_order, is_default)
  select v_rid, e.name, e.ord, e.def
  from (values ('Cocina caliente', 0, true), ('Barra', 1, false)) as e(name, ord, def)
  where not exists (select 1 from print_stations x where x.restaurant_id = v_rid and x.name = e.name);

  select id into v_est_cocina from print_stations where restaurant_id = v_rid and name = 'Cocina caliente';
  select id into v_est_barra  from print_stations where restaurant_id = v_rid and name = 'Barra';

  update categories set station_id = v_est_barra
  where restaurant_id = v_rid and station_id is null
    and name in ('Bebidas', 'Cafetería', 'Cervezas y Cocteles');
  update categories set station_id = v_est_cocina
  where restaurant_id = v_rid and station_id is null
    and name not in ('Bebidas', 'Cafetería', 'Cervezas y Cocteles');
  -- ══════════════════════════════════════════════════════════
  -- 5. Proveedores
  -- ══════════════════════════════════════════════════════════
  create temp table _sup (
    k text primary key, name text, contacto text, tel text, email text, notas text,
    cad int,   -- cada cuántas semanas se le compra
    off int,   -- día de la semana de la compra (0 = hoy, 6 = hace seis días)
    id uuid
  ) on commit drop;

  insert into _sup (k, name, contacto, tel, email, notas, cad, off) values
    ('CARN', 'Carnes y Embutidos El Progreso',     'Mario Estrada',   '+502 4455 1020', 'ventas@carneselprogreso.example',  'Entrega martes y viernes. Pago contra entrega.', 1, 2),
    ('LACT', 'Lácteos del Oriente',                'Rosa Hernández',  '+502 4455 2031', 'pedidos@lacteosoriente.example',   'Crédito a 8 días. Pedido mínimo Q300.',           1, 3),
    ('ABAR', 'Distribuidora La Económica',         'Julio Cordón',    '+502 7844 3345', 'ventas@laeconomica.example',       'Abarrotes por mayor. Entrega los lunes.',         2, 5),
    ('VERD', 'Verduras y Frutas Don Chepe',        'José Morales',    '+502 5512 7788', 'donchepe@correo.example',          'Mercado municipal. Llamar antes de las 6 am.',    1, 1),
    ('PAN',  'Panadería La Espiga',                'Marta Sandoval',  '+502 4455 3099', 'laespiga@correo.example',          'Pan del día. Se pide la víspera.',                1, 0),
    ('BEB',  'Distribuidora de Bebidas del Oriente','Héctor Aguilar', '+502 7844 9012', 'preventa@bebidasoriente.example',  'Cajas retornables. Cambio de envase en cada entrega.', 2, 4),
    ('LIC',  'Licores y Más Jutiapa',              'Rodolfo Monzón',  '+502 7844 5567', 'rmonzon@licoresymas.example',      'Factura FEL. Entrega en 48 horas.',               3, 6),
    ('EMPA', 'Empaques y Desechables GT',          'Silvia Castañeda','+502 2330 4411', 'ventas@empaquesgt.example',        'Cajas, vasos y bolsas. Despacho desde la capital.', 3, 5);
  -- ══════════════════════════════════════════════════════════
  -- 6. Insumos
  --    est: o = en orden · b = bajo (hay que comprar) · c = agotado
  --    nivel = «tener siempre» · pnom/pcant = presentación de compra
  -- ══════════════════════════════════════════════════════════
  --    Se compra y se cuenta como en Guatemala: carnes, quesos, verduras, harina
  --    y pastas por LIBRA; leche, crema, aceite y salsas por LITRO (o galón de
  --    3.785 L); hierbas por ONZA; huevo, pan, masa y empaques por UNIDAD.
  --    Precios de referencia de mercado y distribuidora en quetzales (2026).
  --    f = cuánto vale una unidad del insumo en gramos / mililitros (las recetas
  --    de abajo vienen en g / ml / unidades y se convierten al insertarlas).
  create temp table _ing (
    k text primary key, name text, unit text, costo numeric, nivel numeric,
    sup text, pnom text, pcant numeric, est text, f numeric, id uuid
  ) on commit drop;

  insert into _ing (k, name, unit, costo, nivel, sup, pnom, pcant, est, f) values
    -- Carnes y embutidos (lbs)
    ('res',    'Carne molida de res',   'lbs', 30.00, 40, 'CARN', 'Bolsa 10 lb',   10,   'o', 453.592),
    ('pollo',  'Pechuga de pollo',      'lbs', 16.50, 40, 'CARN', 'Caja 20 lb',    20,   'o', 453.592),
    ('tocino', 'Tocino',                'lbs', 38.00, 10, 'CARN', 'Paquete 5 lb',   5,   'b', 453.592),
    ('jamon',  'Jamón de pavo',         'lbs', 30.00,  8, 'CARN', 'Paquete 4 lb',   4,   'o', 453.592),
    ('pepper', 'Pepperoni',             'lbs', 55.00,  8, 'CARN', 'Paquete 2 lb',   2,   'o', 453.592),
    ('chori',  'Chorizo',               'lbs', 28.00,  6, 'CARN', 'Paquete 3 lb',   3,   'o', 453.592),
    ('salch',  'Salchicha',             'lbs', 18.00,  5, 'CARN', 'Paquete 5 lb',   5,   'o', 453.592),
    ('camar',  'Camarón',               'lbs', 65.00,  5, 'CARN', 'Bolsa 5 lb',     5,   'c', 453.592),
    ('cerdo',  'Lomo de cerdo',         'lbs', 24.00,  8, 'CARN', 'Caja 8 lb',      8,   'o', 453.592),
    ('calam',  'Calamar',               'lbs', 45.00,  4, 'CARN', 'Bolsa 4 lb',     4,   'o', 453.592),
    -- Lácteos
    ('mozz',   'Queso mozzarella',      'lbs', 38.00, 30, 'LACT', 'Bloque 10 lb',  10,   'o', 453.592),
    ('chedd',  'Queso cheddar',         'lbs', 40.00, 10, 'LACT', 'Bloque 5 lb',    5,   'b', 453.592),
    ('suizo',  'Queso suizo',           'lbs', 55.00,  4, 'LACT', 'Pieza 2 lb',     2,   'o', 453.592),
    ('feta',   'Queso feta',            'lbs', 60.00,  3, 'LACT', 'Bolsa 1 lb',     1,   'o', 453.592),
    ('parm',   'Queso parmesano',       'lbs', 75.00,  3, 'LACT', 'Bolsa 1 lb',     1,   'o', 453.592),
    ('qcrema', 'Queso crema',           'lbs', 32.00,  8, 'LACT', 'Caja 8 lb',      8,   'o', 453.592),
    ('ricot',  'Ricotta',               'lbs', 40.00,  4, 'LACT', 'Bolsa 2 lb',     2,   'c', 453.592),
    ('crema',  'Crema para cocinar',    'L',   28.00,  8, 'LACT', 'Cubeta 4 L',     4,   'o', 1000),
    ('mante',  'Mantequilla',           'lbs', 28.00,  5, 'LACT', 'Caja 5 lb',      5,   'o', 453.592),
    ('leche',  'Leche entera',          'L',    9.50, 48, 'LACT', 'Caja 12 L',     12,   'o', 1000),
    ('huevo',  'Huevo',                 'unidad', 1.40, 360, 'LACT', 'Cartón 30',  30,   'o', 1),
    ('helado', 'Helado artesanal',      'L',   32.00, 15, 'LACT', 'Galón (3.785 L)', 3.785, 'b', 1000),
    -- Abarrotes
    ('harina', 'Harina de trigo',       'lbs',  3.00, 50, 'ABAR', 'Saco 50 lb',    50,   'o', 453.592),
    ('masa',   'Masa de pizza (bola)',  'unidad', 4.50, 120, 'ABAR', 'Caja 20',    20,   'o', 1),
    ('espag',  'Espagueti',             'lbs',  7.50, 20, 'ABAR', 'Caja 20 lb',    20,   'o', 453.592),
    ('fettu',  'Fettuccine',            'lbs',  9.00, 15, 'ABAR', 'Caja 15 lb',    15,   'o', 453.592),
    ('penne',  'Penne',                 'lbs',  9.00, 15, 'ABAR', 'Caja 15 lb',    15,   'o', 453.592),
    ('maca',   'Macarrón codo',         'lbs',  8.00, 10, 'ABAR', 'Caja 10 lb',    10,   'o', 453.592),
    ('lasan',  'Láminas de lasaña',     'lbs', 11.00,  8, 'ABAR', 'Caja 8 lb',      8,   'o', 453.592),
    ('ravio',  'Ravioles de ricotta',   'lbs', 28.00,  5, 'ABAR', 'Paquete 5 lb',   5,   'c', 453.592),
    ('stom',   'Salsa de tomate',       'L',   14.50, 22, 'ABAR', 'Galón (3.785 L)', 3.785, 'o', 1000),
    ('bbq',    'Salsa BBQ',             'L',   25.00,  7.5, 'ABAR', 'Galón (3.785 L)', 3.785, 'o', 1000),
    ('ranch',  'Aderezo ranch',         'L',   32.00,  7.5, 'ABAR', 'Galón (3.785 L)', 3.785, 'b', 1000),
    ('buffa',  'Salsa buffalo',         'L',   26.00,  3.8, 'ABAR', 'Galón (3.785 L)', 3.785, 'o', 1000),
    ('aceite', 'Aceite vegetal',        'L',   25.00, 19, 'ABAR', 'Galón (3.785 L)', 3.785, 'o', 1000),
    ('oliva',  'Aceite de oliva',       'L',   75.00,  3, 'ABAR', 'Botella 1 L',    1,   'o', 1000),
    ('azuc',   'Azúcar',                'lbs',  3.80, 50, 'ABAR', 'Saco 50 lb',    50,   'o', 453.592),
    ('choco',  'Chocolate para repostería','lbs',32.00, 10, 'ABAR', 'Bolsa 5 lb',   5,   'o', 453.592),
    ('cafe',   'Café molido',           'lbs', 35.00, 10, 'ABAR', 'Bolsa 5 lb',     5,   'b', 453.592),
    ('cacao',  'Cacao en polvo',        'lbs', 40.00,  4, 'ABAR', 'Bolsa 2 lb',     2,   'o', 453.592),
    ('panrall','Pan molido',            'lbs',  9.00, 10, 'ABAR', 'Bolsa 5 lb',     5,   'o', 453.592),
    ('totop',  'Totopos',               'lbs', 14.00, 10, 'ABAR', 'Bolsa 5 lb',     5,   'o', 453.592),
    ('frijol', 'Frijol volteado',       'lbs', 10.00, 15, 'ABAR', 'Bolsa 10 lb',   10,   'o', 453.592),
    ('pepini', 'Pepinillos',            'lbs', 16.00,  5, 'ABAR', 'Frasco 2 lb',    2,   'o', 453.592),
    ('aceit',  'Aceitunas',             'lbs', 30.00,  4, 'ABAR', 'Frasco 2 lb',    2,   'o', 453.592),
    ('pesto',  'Pesto de albahaca',     'lbs', 55.00,  4, 'ABAR', 'Frasco 2 lb',    2,   'o', 453.592),
    ('balsa',  'Vinagre balsámico',     'L',   55.00,  1, 'ABAR', 'Botella 1 L',    1,   'o', 1000),
    ('galle',  'Galleta molida',        'lbs', 12.00,  8, 'ABAR', 'Caja 8 lb',      8,   'o', 453.592),
    ('mosta',  'Mostaza',               'lbs', 12.00,  4, 'ABAR', 'Frasco 2 lb',    2,   'o', 453.592),
    -- Verduras y frutas
    ('lechu',  'Lechuga',               'lbs',  5.00, 15, 'VERD', 'Bolsa 5 lb',     5,   'o', 453.592),
    ('tomat',  'Tomate',                'lbs',  4.00, 20, 'VERD', 'Caja 20 lb',    20,   'o', 453.592),
    ('ceboll', 'Cebolla blanca',        'lbs',  3.00, 20, 'VERD', 'Red 20 lb',     20,   'o', 453.592),
    ('cebmor', 'Cebolla morada',        'lbs',  5.00, 10, 'VERD', 'Red 10 lb',     10,   'o', 453.592),
    ('champ',  'Champiñones',           'lbs', 22.00,  8, 'VERD', 'Caja 8 lb',      8,   'b', 453.592),
    ('aguac',  'Aguacate',              'unidad', 3.50, 60, 'VERD', 'Caja 25',     25,   'o', 1),
    ('pimie',  'Pimiento',              'lbs',  8.00,  5, 'VERD', 'Bolsa 5 lb',     5,   'o', 453.592),
    ('elote',  'Elote desgranado',      'lbs',  6.00,  5, 'VERD', 'Bolsa 5 lb',     5,   'o', 453.592),
    ('papa',   'Papa',                  'lbs',  3.50, 100, 'VERD', 'Quintal 100 lb', 100, 'o', 453.592),
    ('pina',   'Piña',                  'lbs',  3.00, 15, 'VERD', 'Caja 15 lb',    15,   'o', 453.592),
    ('limon',  'Limón',                 'unidad', 0.40, 400, 'VERD', 'Red 100',   100,   'o', 1),
    ('menta',  'Hierbabuena',           'oz',   1.50,  8, 'VERD', 'Manojo 8 oz',    8,   'o', 28.3495),
    ('albah',  'Albahaca fresca',       'oz',   3.50,  8, 'VERD', 'Manojo 8 oz',    8,   'o', 28.3495),
    ('ajo',    'Ajo',                   'lbs', 18.00,  2, 'VERD', 'Bolsa 2 lb',     2,   'o', 453.592),
    ('espin',  'Espinaca',              'lbs', 12.00,  5, 'VERD', 'Bolsa 5 lb',     5,   'o', 453.592),
    ('pepin',  'Pepino',                'lbs',  3.50,  8, 'VERD', 'Caja 8 lb',      8,   'o', 453.592),
    ('fresa',  'Fresa',                 'lbs', 14.00, 10, 'VERD', 'Caja 5 lb',      5,   'b', 453.592),
    ('naran',  'Naranja',               'unidad', 0.80, 200, 'VERD', 'Red 100',   100,   'o', 1),
    ('jamai',  'Flor de jamaica',       'lbs', 28.00,  5, 'VERD', 'Bolsa 1 lb',     1,   'o', 453.592),
    -- Panes
    ('pburg',  'Pan de hamburguesa',    'unidad', 2.25, 240, 'PAN', 'Bolsa 12',    12,   'o', 1),
    ('ppani',  'Pan para panini',       'unidad', 3.00, 120, 'PAN', 'Bolsa 10',    10,   'o', 1),
    ('pmold',  'Rebanada de pan de molde','unidad', 0.75, 360, 'PAN', 'Paquete 20', 20,   'o', 1),
    ('pmini',  'Pan mini hamburguesa',  'unidad', 1.50, 180, 'PAN', 'Bolsa 12',    12,   'o', 1),
    ('pbagu',  'Baguette',              'unidad', 4.00,  40, 'PAN', 'Unidad',       1,   'o', 1),
    -- Empaques y desechables
    ('cpizza', 'Caja para pizza',       'unidad', 4.00, 150, 'EMPA', 'Paquete 50', 50,   'o', 1),
    ('cburg',  'Caja para hamburguesa', 'unidad', 1.75, 300, 'EMPA', 'Paquete 100', 100, 'o', 1),
    ('cpasta', 'Contenedor para pasta', 'unidad', 2.25, 200, 'EMPA', 'Paquete 50', 50,   'o', 1),
    ('vaso',   'Vaso desechable con tapa','unidad', 0.90, 600, 'EMPA', 'Paquete 100', 100, 'o', 1),
    ('bolsa',  'Bolsa para llevar',     'unidad', 0.50, 800, 'EMPA', 'Paquete 100', 100, 'b', 1),
    ('servi',  'Servilletas',           'unidad', 0.06, 5000, 'EMPA', 'Paquete 500', 500, 'o', 1);

  -- ══════════════════════════════════════════════════════════
  -- 7. Recetas (insumo:cantidad en la unidad del insumo)
  --    Al insertar, el trigger de la 037 calcula products.cost.
  -- ══════════════════════════════════════════════════════════
  create temp table _rec (pname text, spec text) on commit drop;
  insert into _rec values
    ('Papas a la Francesa con Queso', 'papa:280,chedd:40,tocino:25,aceite:30'),
    ('Alitas BBQ 8 unidades',         'pollo:420,bbq:60,ranch:40,aceite:40,pepin:30'),
    ('Nachos Supremos',               'totop:150,frijol:60,chedd:50,aguac:0.5,tomat:40,ceboll:20,crema:30'),
    ('Dedos de Mozzarella',           'mozz:140,panrall:50,harina:20,huevo:1,aceite:40,stom:50'),
    ('Aros de Cebolla',               'ceboll:150,harina:40,panrall:30,aceite:40'),
    ('Bruschetta Trío',               'pbagu:0.5,tomat:60,albah:4,pesto:25,champ:40,oliva:12,ajo:4'),
    ('Sopa de Tomate Asado',          'tomat:250,ceboll:40,crema:50,oliva:10,pmold:1,ajo:4'),
    ('Calamares Fritos',              'calam:180,panrall:60,harina:30,aceite:60,limon:0.5'),
    ('Alitas Buffalo 12 unidades',    'pollo:630,buffa:80,ranch:50,aceite:60,pepin:40'),
    ('Rincón Clásica',                'res:150,pburg:1,chedd:25,lechu:20,tomat:30,cebmor:15,papa:150,aceite:20'),
    ('Doble Bacon',                   'res:300,pburg:1,chedd:50,tocino:40,lechu:20,tomat:30,papa:150,aceite:20'),
    ('BBQ Crispy',                    'pollo:160,pburg:1,panrall:30,ceboll:40,bbq:30,chedd:25,papa:150,aceite:50'),
    ('Hongo Suizo',                   'res:150,pburg:1,champ:60,suizo:30,lechu:15,papa:150,aceite:20'),
    ('Veggie Garden',                 'pburg:1,champ:90,aguac:0.5,lechu:20,tomat:30,pimie:30,papa:150,aceite:20'),
    ('Mini Burgers Trío',             'res:180,pmini:3,chedd:30,lechu:15,tomat:30,papa:100,aceite:20'),
    ('Combo Rincón',                  'res:150,pburg:1,chedd:25,lechu:20,tomat:30,papa:200,aceite:30'),
    ('Smash Doble',                   'res:200,pburg:1,chedd:40,pepini:15,cebmor:15,papa:150,aceite:20'),
    ('Chicken Ranch',                 'pollo:160,pburg:1,panrall:30,tocino:25,lechu:20,ranch:25,papa:150,aceite:50'),
    ('Hamburguesa Chapina',           'res:150,chori:50,pburg:1,aguac:0.5,frijol:40,mozz:30,papa:150,aceite:20'),
    ('Margarita (mediana)', 'masa:1,stom:60,mozz:140,albah:4,oliva:6'),
    ('Pepperoni (mediana)', 'masa:1,stom:60,mozz:150,pepper:60'),
    ('Hawaiana (mediana)', 'masa:1,stom:60,mozz:150,jamon:50,pina:60'),
    ('Cuatro Quesos (mediana)', 'masa:1,stom:30,mozz:100,chedd:40,suizo:30,parm:20'),
    ('Vegetariana (mediana)', 'masa:1,stom:60,mozz:130,pimie:30,champ:40,cebmor:20,aceit:20,elote:30'),
    ('La Rincón Especial (familiar)', 'masa:2,stom:120,mozz:280,pepper:60,jamon:50,salch:50,tocino:30,champ:50'),
    ('Pollo BBQ',                     'masa:1,bbq:50,mozz:140,pollo:80,cebmor:25'),
    ('Mexicana',                      'masa:1,stom:60,mozz:130,res:70,frijol:40,elote:30'),
    ('Chapina',                       'masa:1,stom:60,mozz:140,chori:70,pimie:25,ceboll:25'),
    ('Pesto y Tomate',                'masa:1,pesto:50,mozz:140,tomat:60,albah:4'),
    ('Fettuccine Alfredo',            'fettu:200,crema:120,mante:20,parm:30,ajo:4'),
    ('Espagueti a la Boloñesa',       'espag:200,res:100,stom:120,ceboll:30,ajo:4,parm:15'),
    ('Penne Arrabiata',               'penne:200,stom:150,ajo:6,oliva:10,parm:15'),
    ('Lasaña de la Casa',             'lasan:120,res:120,stom:100,mozz:100,crema:40,parm:15'),
    ('Ravioles de Ricotta y Espinaca','ravio:220,crema:80,parm:20,espin:30'),
    ('Carbonara',                     'espag:200,tocino:60,huevo:1,parm:30,crema:40'),
    ('Penne al Pesto con Pollo',      'penne:200,pesto:50,crema:60,pollo:120,parm:15'),
    ('Mac & Cheese Rincón',           'maca:200,chedd:70,mozz:40,crema:60,panrall:15,mante:10'),
    ('Pasta Frutos del Mar',          'fettu:200,camar:120,crema:100,ajo:6,vino:40,parm:15'),
    ('Panini de Pollo y Pesto',       'ppani:1,pollo:120,pesto:25,mozz:50,tomat:30'),
    ('Panini Caprese',                'ppani:1,mozz:80,tomat:60,albah:3,balsa:8'),
    ('Club Sandwich',                 'pmold:3,pollo:80,tocino:30,huevo:1,lechu:20,tomat:30,papa:120,aceite:20'),
    ('Cubano',                        'ppani:1,cerdo:90,jamon:40,suizo:30,pepini:15,mosta:10'),
    ('Panini de Jamón y Queso',       'ppani:1,jamon:70,suizo:40,mosta:8'),
    ('Pollo Crispy Sandwich',         'pmold:2,pollo:140,panrall:30,lechu:20,aceite:50,papa:100'),
    ('César con Pollo',               'lechu:150,pollo:120,parm:15,pmold:1,oliva:10,ranch:30'),
    ('Ensalada Griega',               'tomat:80,pepin:60,aceit:20,cebmor:20,feta:50,oliva:10'),
    ('Ensalada de la Huerta',         'lechu:120,espin:40,tomat:40,fresa:30,balsa:15'),
    ('Ensalada Caprese',              'tomat:120,mozz:90,albah:4,balsa:10'),
    ('Volcán de Chocolate',           'choco:70,huevo:1,mante:25,harina:20,azuc:20'),
    ('Cheesecake de Fresa',           'qcrema:90,galle:40,fresa:50,azuc:25'),
    ('Tres Leches',                   'harina:60,azuc:40,huevo:1,leche:120,crema:60'),
    ('Helado Artesanal 2 bolas',      'helado:120'),
    ('Brownie con Helado',            'choco:50,harina:30,huevo:1,mante:30,helado:60'),
    ('Flan de Caramelo',              'leche:150,huevo:1,azuc:40'),
    ('Pie de Limón',                  'galle:50,limon:1.5,crema:60,azuc:30,huevo:1'),
    ('Churros con Chocolate',         'harina:80,aceite:50,azuc:15,choco:30,leche:40'),
    ('Limonada con Menta',            'limon:2,azuc:25,menta:2'),
    ('Refresco de Jamaica',           'jamai:15,azuc:25'),
    ('Malteada varios sabores',       'helado:150,leche:120,azuc:10'),
    ('Café Americano',                'cafe:14'),
    ('Licuado de Fresa',              'fresa:120,leche:180,azuc:15'),
    ('Té Helado',                     'azuc:20,limon:0.5'),
    ('Jugo de Naranja',               'naran:3'),
    ('Limonada de Fresa',             'limon:2,fresa:50,azuc:25'),
    ('Jarra de Limonada con Menta',   'limon:8,azuc:100,menta:6'),
    ('Espresso',                      'cafe:18'),
    ('Capuchino',                     'cafe:18,leche:150'),
    ('Latte',                         'cafe:18,leche:220'),
    ('Chocolate Caliente',            'cacao:25,leche:220,azuc:15'),
    ('Frappé de Moka',                'cafe:18,cacao:15,leche:150,helado:60'),
    ('Michelada',                     'limon:1.5,soda:60'),
    ('Mojito',                        'ron:60,menta:5,limon:1,azuc:15,soda:80'),
    ('Piña Colada',                   'ron:50,ccoco:60,jpina:120'),
    ('Margarita',                     'tequi:60,trisec:30,limon:1.5'),
    ('Sangría (copa)',                'vino:150,naran:0.5,azuc:10,soda:40'),
    ('Combo Pareja',                  'res:300,pburg:2,chedd:50,lechu:40,tomat:60,papa:300,aceite:40'),
    ('Combo Familiar de Pizza',       'masa:2,stom:120,mozz:300,pepper:100,pollo:420,buffa:60,limon:8,azuc:100'),
    ('Charola de Alitas (24)',        'pollo:1260,bbq:80,buffa:80,ranch:80,aceite:120,pepin:60'),
    ('Pizza Familiar + Jarra',        'masa:2,stom:120,mozz:300,pepper:60,limon:8,azuc:100'),
    ('Mini Pizza',                    'masa:0.5,stom:30,mozz:60'),
    ('Nuggets con Papas',             'pollo:150,panrall:40,aceite:60,papa:150'),
    ('Mini Hamburguesa',              'res:80,pmini:1,chedd:15,papa:100,aceite:20'),
    ('Espagueti Kids',                'espag:120,stom:80,mozz:30');

  -- Solo se siembra lo que la carta real usa (más los empaques de domicilio).
  delete from _ing i
  where i.sup <> 'EMPA'
    and not exists (
      select 1 from _rec r
      join products p on p.restaurant_id = v_rid and p.name = r.pname
      cross join lateral unnest(string_to_array(r.spec, ',')) kv
      where split_part(kv, ':', 1) = i.k);
  delete from _sup s
  where not exists (select 1 from _ing i where i.sup = s.k) and s.k <> 'BEB';

  insert into suppliers (restaurant_id, name, contact_name, phone, email, notes, active)
  select v_rid, t.name, t.contacto, t.tel, t.email, t.notas, true
  from _sup t
  where not exists (select 1 from suppliers x where x.restaurant_id = v_rid and x.name = t.name);

  update _sup t set id = (select x.id from suppliers x where x.restaurant_id = v_rid and x.name = t.name);
  insert into ingredients (restaurant_id, name, unit, cost_per_unit, stock, nivel_surtido,
                           supplier_id, presentacion_nombre, presentacion_cantidad, contado_at, agotado_at)
  select v_rid, i.name, i.unit, i.costo,
         case i.est when 'c' then 0
                    when 'b' then round((i.nivel * (0.12 + random() * 0.18))::numeric, case when i.unit = 'unidad' then 0 else 1 end)
                    else          round((i.nivel * (0.62 + random() * 0.36))::numeric, case when i.unit = 'unidad' then 0 else 1 end) end,
         i.nivel, s.id, i.pnom, i.pcant,
         now() - ((random() * 5)::int || ' days')::interval - interval '3 hours',
         case when i.est = 'c' then now() - interval '2 days' else null end
  from _ing i
  join _sup s on s.k = i.sup
  where not exists (select 1 from ingredients x where x.restaurant_id = v_rid and x.name = i.name);

  update _ing t set id = (select x.id from ingredients x where x.restaurant_id = v_rid and x.name = t.name);
  insert into recipe_items (product_id, ingredient_id, quantity)
  select p.id, i.id, round(split_part(kv, ':', 2)::numeric / t.f, 4)
  from _rec r
  cross join lateral unnest(string_to_array(r.spec, ',')) as kv
  join products p on p.restaurant_id = v_rid and p.name = r.pname
  join _ing t on t.k = split_part(kv, ':', 1)
  join ingredients i on i.id = t.id
  where round(split_part(kv, ':', 2)::numeric / t.f, 4) > 0
  on conflict (product_id, ingredient_id) do nothing;
  -- ══════════════════════════════════════════════════════════
  -- 8. Platillos que se venden por unidad con existencias
  --    (bebidas embotelladas y postres de vitrina)
  -- ══════════════════════════════════════════════════════════
  update products p set
    track_stock = true, stock = x.stock, low_stock_threshold = x.umbral, cost = x.costo,
    nivel_surtido = x.nivel, supplier_id = s.id,
    presentacion_nombre = x.pnom, presentacion_cantidad = x.pcant,
    contado_at = now() - interval '1 day'
  from (values
    ('Gaseosa',           96, 24, 5.50, 144, 'BEB',  'Caja 24', 24)
  ) as x(nombre, stock, umbral, costo, nivel, sup, pnom, pcant)
  join _sup s on s.k = x.sup
  where p.restaurant_id = v_rid and p.name = x.nombre and p.track_stock = false;

  update products p set
    track_stock = true, stock = x.stock, low_stock_threshold = x.umbral,
    contado_at = now() - interval '1 day'
  from (values
    ('Cheesecake de Fresa', 7, 3),
    ('Tres Leches',         9, 3)
  ) as x(nombre, stock, umbral)
  where p.restaurant_id = v_rid and p.name = x.nombre and p.track_stock = false;

  -- ══════════════════════════════════════════════════════════
  -- 10. Zonas de reparto y repartidores
  -- ══════════════════════════════════════════════════════════
  insert into delivery_zones (restaurant_id, nombre, tarifa, minutos_estimados, radio_km, activo, sort_order)
  select v_rid, z.nombre, z.tarifa, z.min, z.radio, true, z.ord
  from (values
    ('Casco urbano de El Progreso',   10.00, 20, 1.5, 0),
    ('Colonias cercanas',             15.00, 25, 3.0, 1),
    ('Aldeas del municipio',          25.00, 40, 6.0, 2),
    ('Carretera CA-1 (km 120 al 126)',30.00, 35, 8.0, 3),
    ('Jutiapa centro',                35.00, 45, 14.0, 4)
  ) as z(nombre, tarifa, min, radio, ord)
  where not exists (select 1 from delivery_zones x where x.restaurant_id = v_rid and x.nombre = z.nombre);

  insert into drivers (restaurant_id, nombre, telefono, vehiculo, activo)
  select v_rid, d.nombre, d.tel, d.veh, d.activo
  from (values
    ('Walter Chinchilla', '+502 4433 1001', 'Moto Honda 150',    true),
    ('Edgar Monterroso',  '+502 4433 1002', 'Moto Yamaha 125',   true),
    ('Josué Paiz',        '+502 4433 1003', 'Moto Suzuki 150',   true),
    ('Byron Oliva',       '+502 4433 1004', 'Pick-up para pedidos grandes', false)
  ) as d(nombre, tel, veh, activo)
  where not exists (select 1 from drivers x where x.restaurant_id = v_rid and x.nombre = d.nombre);

  raise notice 'Parte 1 lista: % insumos, % recetas, % proveedores.',
    (select count(*) from ingredients where restaurant_id = v_rid),
    (select count(*) from recipe_items ri join products p on p.id = ri.product_id where p.restaurant_id = v_rid),
    (select count(*) from suppliers where restaurant_id = v_rid);
end $$;
