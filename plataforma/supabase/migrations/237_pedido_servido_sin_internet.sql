-- 237_pedido_servido_sin_internet.sql
-- ============================================================
-- LO QUE SE SIRVIÓ SIN INTERNET SE COBRA AUNQUE EL INVENTARIO NO ALCANCE
-- ------------------------------------------------------------
-- Durante un corte, la PC del local toma el pedido e imprime la comanda. Al
-- volver la señal lo manda a la nube y `place_order` lo rechazaba con «Sin
-- stock suficiente» si el inventario decía menos de lo vendido: esa comida ya
-- estaba servida y nunca llegaba a la caja (prueba de fuego 2026-12-29).
--
-- Si se sirvió, había. Se corrige la existencia a lo vendido, con su renglón
-- en el historial, y el pedido entra por el mismo `place_order` de siempre,
-- todo en la misma transacción.
--
-- ORDEN: en cualquier momento. Sin ella el código usa `place_order` directo.
-- Se puede correr más de una vez.
-- ============================================================

begin;

create or replace function public.leogin_pedido_sin_internet(p_restaurant_id uuid, p_items jsonb, p_pedido jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  linea record;
  hay int;
  controla boolean;
begin
  for linea in
    select (it ->> 'product_id')::uuid as producto, sum((it ->> 'quantity')::int)::int as vendido
      from jsonb_array_elements(p_items) it
     where it ->> 'product_id' is not null
     group by 1 order by 1
  loop
    select stock, track_stock into hay, controla
      from products where id = linea.producto and restaurant_id = p_restaurant_id
      for update;
    if coalesce(controla, false) and coalesce(hay, 0) < linea.vendido then
      update products set stock = linea.vendido where id = linea.producto;
      insert into stock_movements (restaurant_id, product_id, delta, reason, balance_after, nota)
      values (p_restaurant_id, linea.producto, linea.vendido - coalesce(hay, 0), 'correccion', linea.vendido,
              'Se sirvió sin internet: había más de lo anotado');
    end if;
  end loop;

  return place_order(
    p_restaurant_id  => p_restaurant_id,
    p_customer_name  => p_pedido ->> 'customer_name',
    p_customer_phone => p_pedido ->> 'customer_phone',
    p_order_type     => p_pedido ->> 'order_type',
    p_address        => p_pedido ->> 'address',
    p_delivery_zone  => p_pedido ->> 'delivery_zone',
    p_delivery_lat   => (p_pedido ->> 'delivery_lat')::double precision,
    p_delivery_lng   => (p_pedido ->> 'delivery_lng')::double precision,
    p_customer_id    => null,
    p_subtotal       => (p_pedido ->> 'subtotal')::numeric,
    p_delivery_fee   => (p_pedido ->> 'delivery_fee')::numeric,
    p_total          => (p_pedido ->> 'total')::numeric,
    p_notes          => p_pedido ->> 'notes',
    p_items          => p_items,
    p_payment_method => coalesce(p_pedido ->> 'payment_method', 'CASH'),
    p_cash_amount    => (p_pedido ->> 'cash_amount')::numeric,
    p_tip            => coalesce((p_pedido ->> 'tip')::numeric, 0),
    p_waiter_id      => (p_pedido ->> 'waiter_id')::uuid,
    p_client_id      => (p_pedido ->> 'client_id')::uuid
  );
end;
$$;

comment on function public.leogin_pedido_sin_internet(uuid, jsonb, jsonb) is
  'Pedido que la PC del local tomó e imprimió sin internet: ya se sirvió, así que el inventario se corrige en vez de rechazarlo.';

revoke all on function public.leogin_pedido_sin_internet(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.leogin_pedido_sin_internet(uuid, jsonb, jsonb) to service_role;

commit;
