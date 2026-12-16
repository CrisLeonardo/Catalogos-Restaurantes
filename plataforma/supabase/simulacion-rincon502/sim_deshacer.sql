-- ============================================================
--  RINCÓN 502 · SIMULACIÓN DE OPERACIÓN · DESHACER
--  ------------------------------------------------------------
--  Devuelve el restaurante rincon502 a como estaba antes de las Partes
--  1 a 5 de la simulación: borra SOLO lo que ellas sembraron (por sus
--  marcas) y restaura lo que tocaron (turno de prueba de caja, existencias
--  de la Gaseosa, del Cheesecake, del Tres Leches y de la ensalada César,
--  costos de platillos, estaciones, contador de pedidos y lealtad).
--  Los platillos y categorías NUNCA se tocan: la simulación no agregó ninguno.
-- ============================================================

do $$
declare
  v_rid  uuid;
  v_n    int;
  v_max  int;
begin
  select id into v_rid from restaurants where slug = 'rincon502';
  if v_rid is null then raise exception 'No existe rincon502.'; end if;

  -- ── Pedidos de la simulación ────────────────────────────────
  create temp table _sord on commit drop as
    select id from orders where restaurant_id = v_rid and client_id::text like 'de305020-0000-4000-8000-%';
  select count(*) into v_n from _sord;
  if v_n > 400 then raise exception 'Demasiados pedidos marcados (%): se detiene.', v_n; end if;

  delete from order_ratings where order_id in (select id from _sord);
  delete from loyalty_transactions where order_id in (select id from _sord);
  delete from table_sessions where origin_id in (select id from _sord);
  update gift_card_transactions set order_id = null where order_id in (select id from _sord);
  delete from orders where id in (select id from _sord);

  select coalesce(max((regexp_replace(order_number, '^ORD-\d{4}-', ''))::int), 0) into v_max
    from orders where restaurant_id = v_rid and order_number like 'ORD-' || date_part('year', now() at time zone 'UTC')::int || '-%';
  update order_counters set last_number = v_max
   where restaurant_id = v_rid and year = date_part('year', now() at time zone 'UTC')::int;

  -- ── Caja ────────────────────────────────────────────────────
  delete from cash_expenses
   where restaurant_id = v_rid
     and (cash_count_id in (select id from cash_counts where restaurant_id = v_rid and shift_label = 'Turno completo')
          or (business_date >= date '2026-12-08' and paid_by = 'Brenda López'));
  delete from cash_counts where restaurant_id = v_rid and shift_label = 'Turno completo';
  update cash_counts
     set status = 'OPEN', void_reason = null, voided_at = null, voided_by = null, void_approved_by = null
   where restaurant_id = v_rid and status = 'VOID' and void_reason = 'Turno de prueba que quedó abierto';

  -- ── Agenda, analítica y encargos ────────────────────────────
  delete from page_visits where restaurant_id = v_rid and visitor_id::text like 'de305020-0000-4000-9000-%';
  delete from menu_embudo where restaurant_id = v_rid and visitor_id::text like 'de305020-0000-4000-9000-%';
  delete from waiter_calls where restaurant_id = v_rid and created_at >= date '2026-12-01';
  delete from waitlist_entries where restaurant_id = v_rid and created_at >= date '2026-12-01';
  delete from reservations where restaurant_id = v_rid and date >= date '2026-12-01';
  delete from encargo_pedidos where restaurant_id = v_rid and cliente_telefono like '5000%';
  delete from encargo_ajustes where restaurant_id = v_rid;
  update restaurants set acepta_programados = false where id = v_rid;

  -- ── Lealtad, cupones y tarjetas de regalo ───────────────────
  delete from gift_card_transactions where gift_card_id in (select id from gift_cards where restaurant_id = v_rid);
  delete from gift_cards where restaurant_id = v_rid and code in ('RC-4M7K2Q', 'RC-2H8NVD', 'RC-8B4YJA');
  delete from coupons where restaurant_id = v_rid and code in ('FAMILIA15', 'PIZZA20', 'NAVIDAD25');
  update loyalty_settings set sorpresa_texto = null, sorpresa_cada = null
   where restaurant_id = v_rid and sorpresa_texto = 'Un postre de cortesía de la casa';

  -- ── Clientes (los 3 originales se conservan) ────────────────
  create temp table _scli on commit drop as
    select id from customers where restaurant_id = v_rid
      and name not in ('Leonardo', 'Auditor QA (prueba)', 'Prueba Leogin 1811 221951');
  if exists (select 1 from orders where restaurant_id = v_rid and customer_id in (select id from _scli)) then
    raise exception 'Hay pedidos reales de clientes sembrados: se detiene.';
  end if;
  delete from loyalty_transactions where customer_id in (select id from _scli);
  delete from loyalty_accounts where customer_id in (select id from _scli);
  delete from customers where id in (select id from _scli);

  -- ── Inventario: devolver las existencias de los platillos con stock ──
  update products p set stock = greatest(0, p.stock - x.cambio)
  from (select product_id, sum(delta) as cambio from stock_movements
         where restaurant_id = v_rid and product_id is not null and created_at >= date '2026-12-08'
         group by product_id) x
  where p.id = x.product_id;
  delete from stock_movements
   where restaurant_id = v_rid and (ingredient_id is not null or created_at >= date '2026-12-08');

  delete from purchase_orders where restaurant_id = v_rid;       -- los renglones caen en cascada
  delete from recipe_items where product_id in (select id from products where restaurant_id = v_rid);

  -- Platillos que la simulación puso a vender por unidad (César ya lo estaba).
  update products set track_stock = false, stock = null, low_stock_threshold = 0, nivel_surtido = null,
                      supplier_id = null, presentacion_nombre = null, presentacion_cantidad = null, contado_at = null
   where restaurant_id = v_rid and name in ('Gaseosa', 'Cheesecake de Fresa', 'Tres Leches');
  update products set cost = null where restaurant_id = v_rid and cost is not null;

  delete from ingredients where restaurant_id = v_rid;
  delete from suppliers where restaurant_id = v_rid;
  delete from delivery_zones where restaurant_id = v_rid;
  delete from drivers where restaurant_id = v_rid;
  update categories set station_id = null where restaurant_id = v_rid;
  delete from print_stations where restaurant_id = v_rid;

  -- ── Equipo ──────────────────────────────────────────────────
  create temp table _seq on commit drop as
    select id from profiles where restaurant_id = v_rid and role = 'RESTAURANT_STAFF'
      and full_name in ('Marta Estrada', 'Carlos Méndez', 'Lucía Pérez', 'Rafael Morales', 'Brenda López', 'Sofía Barrios', 'Walter Chinchilla');
  select count(*) into v_n from _seq;
  if v_n > 7 then raise exception 'Demasiado personal marcado (%): se detiene.', v_n; end if;
  delete from restaurant_members where user_id in (select id from _seq);
  delete from profiles where id in (select id from _seq);
  delete from auth.identities where user_id in (select id from _seq);
  delete from auth.users where id in (select id from _seq);

  raise notice 'Deshacer listo: pedidos % → contador en %.', (select count(*) from _sord), v_max;
end $$;
