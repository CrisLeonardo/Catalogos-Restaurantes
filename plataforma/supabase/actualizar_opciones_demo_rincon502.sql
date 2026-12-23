-- ============================================================
--  Opciones de platillo en la demo Rincón 502 (D12-07, dic-2026)
--  ------------------------------------------------------------
--  Solo toca tres platillos del restaurante slug = 'rincon502':
--    · Malteada varios sabores → Sabor, obligatorio y sin uno puesto.
--    · Margarita → Tamaño; la mediana conserva el precio actual.
--    · Rincón Clásica → Término, Extras y «Sin cebolla».
--  Se puede correr más de una vez. No cambia precios ni pedidos.
-- ============================================================
do $$
declare
  v_rid uuid;
begin
  select id into v_rid from restaurants where slug = 'rincon502';
  if v_rid is null then raise exception 'No existe el restaurante rincon502'; end if;

  update products set options = '[{"id":"sab","name":"Sabor","type":"single","required":true,"choices":[
      {"id":"sab-c","name":"Chocolate","priceDelta":0},
      {"id":"sab-f","name":"Fresa","priceDelta":0},
      {"id":"sab-v","name":"Vainilla","priceDelta":0}]}]'::jsonb
  where restaurant_id = v_rid and name = 'Malteada varios sabores'
    and (options is null or options = '[]'::jsonb or options -> 0 ? 'defaultChoiceId');

  update products set name = 'Margarita', options = '[{"id":"tam","name":"Tamaño","type":"single","required":true,"defaultChoiceId":"tam-m","choices":[
      {"id":"tam-p","name":"Personal","priceDelta":-20},
      {"id":"tam-m","name":"Mediana","priceDelta":0},
      {"id":"tam-f","name":"Familiar","priceDelta":45}]}]'::jsonb
  where restaurant_id = v_rid and name = 'Margarita (mediana)';

  update products set options = '[{"id":"ter","name":"Término","type":"single","required":true,"choices":[
      {"id":"ter-m","name":"Medio","priceDelta":0},
      {"id":"ter-t","name":"Tres cuartos","priceDelta":0},
      {"id":"ter-b","name":"Bien cocido","priceDelta":0}]},
    {"id":"ext","name":"Extras","type":"multi","max":3,"choices":[
      {"id":"ext-q","name":"Queso extra","priceDelta":6},
      {"id":"ext-t","name":"Tocino","priceDelta":9},
      {"id":"ext-a","name":"Aguacate","priceDelta":8}]}]'::jsonb
  where restaurant_id = v_rid and name = 'Rincón Clásica' and (options is null or options = '[]'::jsonb);

  update products set options = options || '[{"id":"qui","name":"Quitar","type":"multi","choices":[
      {"id":"qui-c","name":"Sin cebolla","priceDelta":0}]}]'::jsonb
  where restaurant_id = v_rid and name = 'Rincón Clásica' and options::text not ilike '%sin cebolla%';
end $$;
