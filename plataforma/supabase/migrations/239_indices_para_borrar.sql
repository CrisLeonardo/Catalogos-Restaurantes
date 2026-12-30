-- 239_indices_para_borrar.sql
-- ============================================================
-- ELIMINAR UN LOCAL CON HISTORIA CABE EN EL TIEMPO PERMITIDO
-- ------------------------------------------------------------
-- Al borrar un cobro o una línea, Postgres busca quién más los nombra. Sin
-- índice revisaba la tabla entera por cada fila: eliminar un local con
-- 20 000 pedidos tardaba 81 segundos y la base corta a los 8, así que el
-- botón del super admin fallaba siempre (prueba de fuego 2026-12-29).
--
-- Son parciales: casi ninguna fila tiene esos datos, así que no pesan al
-- cobrar.
--
-- ORDEN: en cualquier momento. Se puede correr más de una vez.
-- ============================================================

begin;

create index if not exists order_payments_reverses_idx
  on public.order_payments (reverses_id) where reverses_id is not null;
create index if not exists order_payments_order_item_idx
  on public.order_payments (order_item_id) where order_item_id is not null;
create index if not exists order_items_product_idx
  on public.order_items (product_id) where product_id is not null;
create index if not exists loyalty_transactions_order_idx
  on public.loyalty_transactions (order_id) where order_id is not null;
create index if not exists order_ratings_order_idx
  on public.order_ratings (order_id);

commit;
