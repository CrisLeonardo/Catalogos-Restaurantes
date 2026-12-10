-- ============================================================
--  215 · Origen del pedido (plan Atrae clientes, fase 4)
--  ------------------------------------------------------------
--  Las piezas de Atrae clientes llevan su origen en el enlace
--  (`?o=estado`, `?o=bolsa`, `?o=ticket`, `?o=mensaje`). La carta
--  lo recuerda unos días y el pedido en línea lo guarda aquí, para
--  que el dueño vea «Tus estados te trajeron 12 pedidos». Sin datos
--  personales: solo cuál pieza trajo el pedido.
--
--    1. `orders.origen`: una de las cuatro piezas o NULL (llegó por
--       otro camino). La escribe solo el servidor, justo después de
--       crear el pedido, como `es_prueba` (183).
--    2. El candado de columnas del pedido (139 → 183) suma `origen`:
--       la sesión del navegador no puede inventarse un origen.
--
--  Aplicar ANTES de desplegar el código: el servidor escribe y lee la
--  columna. Si el código llega primero, el pedido se crea igual y el
--  origen se pierde (la escritura es aparte y no rompe el pedido), y
--  la cifra no se enseña.
--  Va después de la 214 (lista de compras, PR #240); no depende de ella.
-- ============================================================

begin;

alter table public.orders
  add column if not exists origen text;

alter table public.orders
  drop constraint if exists orders_origen_valido;
alter table public.orders
  add constraint orders_origen_valido
  check (origen is null or origen in ('estado', 'bolsa', 'ticket', 'mensaje'));

comment on column public.orders.origen is
  'Pieza de Atrae clientes que trajo el pedido (estado, bolsa, ticket, mensaje). NULL = otro camino.';

create index if not exists orders_origen_idx
  on public.orders(restaurant_id, created_at) where origen is not null;

-- Igual que en la 183, con `origen` en la lista.
create or replace function public.leogin_candado_pedido()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    raise exception 'Los pedidos solo se crean desde el servidor.'
      using errcode = '42501';
  end if;

  foreach k in array array[
    'id', 'restaurant_id', 'order_number', 'public_token', 'customer_id', 'created_at', 'client_id',
    'subtotal', 'total', 'discount', 'tip', 'delivery_fee', 'loyalty_discount',
    'loyalty_points_redeemed', 'gift_card_id', 'gift_card_amount', 'coupon_id', 'coupon_code',
    'es_prueba', 'origen'
  ] loop
    if (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k) then
      raise exception 'El campo % del pedido solo se cambia desde el servidor.', k
        using errcode = '42501';
    end if;
  end loop;

  return new;
end;
$$;

commit;
