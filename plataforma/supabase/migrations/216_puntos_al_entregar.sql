-- ============================================================
--  216 · Puntos de compra y bienvenida al entregar el pedido
--  ------------------------------------------------------------
--  Acredita en la misma transacción de entrega (`DELIVERED` o
--  `SERVED`) tanto los puntos por compra (`EARN`) como el bono
--  de bienvenida por primer pedido (`SIGNUP`), siempre que el
--  pedido se haya hecho con sesión de Google.
--
--  Aplicar ANTES de desplegar la aplicación. Idempotente.
--  Los bonos de bienvenida históricos ya acreditados se respetan.
-- ============================================================
begin;

-- La sesión que hizo el pedido, independiente del teléfono que se use después.
-- Una fila con auth_user_id nulo es un pedido de invitado. Los pedidos anteriores
-- a esta migración conservan la regla de acumulación por cliente enlazado.
create table if not exists public.lealtad_pedidos_menu (
  order_id uuid primary key references public.orders(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  auth_user_id uuid references auth.users(id) on delete set null,
  primera_entrega boolean not null default false
);
alter table public.lealtad_pedidos_menu enable row level security;
revoke all on public.lealtad_pedidos_menu from public, anon, authenticated;
grant select, insert, update, delete on public.lealtad_pedidos_menu to service_role;
drop policy if exists super_admin_segundo_factor on public.lealtad_pedidos_menu;
create policy super_admin_segundo_factor on public.lealtad_pedidos_menu
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
create unique index if not exists lealtad_primera_entrega_idx
  on public.lealtad_pedidos_menu(restaurant_id, auth_user_id) where primera_entrega;

-- La identidad y el pedido quedan confirmados en la misma transacción.
create or replace function public.leogin_crear_pedido_menu(
  p_auth_user_id uuid,
  p_restaurant_id       uuid,
  p_customer_name       text,
  p_customer_phone      text,
  p_order_type          text,
  p_address             text,
  p_delivery_zone       text,
  p_delivery_lat        double precision,
  p_delivery_lng        double precision,
  p_customer_id         uuid,
  p_subtotal            numeric,
  p_delivery_fee        numeric,
  p_total               numeric,
  p_notes               text,
  p_items               jsonb,
  p_payment_method      text    default 'CASH',
  p_cash_amount         numeric default null,
  p_tip                 numeric default 0,
  p_client_id           uuid    default null,
  -- Cupón: null si no hay. `p_discount` es el que se restó del total.
  p_coupon_id           uuid    default null,
  p_discount            numeric default 0,
  -- Recompensas canjeadas: cliente de lealtad (sesión de Google) y una
  -- entrada por recompensa en el carrito.
  p_reward_customer_id  uuid    default null,
  p_reward_ids          uuid[]  default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  pedido jsonb;
begin
  pedido := public.leogin_crear_pedido(
    p_restaurant_id, p_customer_name, p_customer_phone, p_order_type, p_address,
    p_delivery_zone, p_delivery_lat, p_delivery_lng, p_customer_id, p_subtotal,
    p_delivery_fee, p_total, p_notes, p_items, p_payment_method, p_cash_amount,
    p_tip, p_client_id, p_coupon_id, p_discount, p_reward_customer_id, p_reward_ids
  );
  insert into public.lealtad_pedidos_menu(order_id, restaurant_id, auth_user_id)
    values ((pedido->>'id')::uuid, p_restaurant_id, p_auth_user_id)
    on conflict (order_id) do nothing;
  return pedido;
end;
$$;

revoke execute on function public.leogin_crear_pedido_menu(
  uuid,
  uuid, text, text, text, text, text, double precision, double precision, uuid,
  numeric, numeric, numeric, text, jsonb, text, numeric, numeric, uuid,
  uuid, numeric, uuid, uuid[]
) from public, anon, authenticated;
grant execute on function public.leogin_crear_pedido_menu(
  uuid,
  uuid, text, text, text, text, text, double precision, double precision, uuid,
  numeric, numeric, numeric, text, jsonb, text, numeric, numeric, uuid,
  uuid, numeric, uuid, uuid[]
) to service_role;

-- Cálculo por línea compartido con la previsión de la pantalla «Pedido enviado».
create or replace function public.leogin_puntos_compra(p_restaurant_id uuid, p_order_id uuid)
returns integer language sql stable set search_path = '' as $$
  select coalesce(sum(coalesce(
    case when p.loyalty_points is not null then greatest(p.loyalty_points, 0) * i.quantity end,
    floor(i.subtotal * s.earn_rate / coalesce(nullif(s.earn_amount, 0), 10))
  )), 0)::integer
  from public.orders o
  join public.loyalty_settings s on s.restaurant_id = o.restaurant_id
  join public.order_items i on i.order_id = o.id and not coalesce(i.is_reward, false)
  left join public.products p on p.id = i.product_id
  where o.id = p_order_id and o.restaurant_id = p_restaurant_id;
$$;
revoke all on function public.leogin_puntos_compra(uuid, uuid) from public, anon, authenticated;
grant execute on function public.leogin_puntos_compra(uuid, uuid) to service_role;

create or replace function public.leogin_acreditar_entrega()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  cuenta uuid;
  sesion uuid;
  del_menu boolean;
  doble boolean;
  puntos integer;
  bienvenida integer;
begin
  select coalesce(s.signup_bonus, 0), coalesce(s.primer_pedido_doble, true)
    into bienvenida, doble
    from public.loyalty_settings s join public.restaurants r on r.id = s.restaurant_id
    where r.id = new.restaurant_id and r.modules->'loyalty' = 'true'::jsonb
      and (r.module_settings #> '{loyalty,enabled}') is distinct from 'false'::jsonb;
  if not found then return new; end if;

  select m.auth_user_id into sesion from public.lealtad_pedidos_menu m where m.order_id = new.id;
  del_menu := found;
  -- El bloqueo serializa dos entregas del mismo cliente, incluso desde reparto o caja.
  select c.auth_user_id into cuenta from public.customers c
    where c.id = new.customer_id and c.restaurant_id = new.restaurant_id for update;
  if cuenta is null or (del_menu and sesion is distinct from cuenta) then return new; end if;

  if exists (select 1 from public.loyalty_transactions where order_id = new.id and tipo in ('EARN','SIGNUP'))
    then return new; end if;

  puntos := public.leogin_puntos_compra(new.restaurant_id, new.id);
  doble := doble and new.waiter_id is null and not exists (
    select 1 from public.loyalty_transactions
     where restaurant_id = new.restaurant_id and customer_id = new.customer_id and tipo = 'EARN'
  );
  if del_menu and not exists (
    select 1 from public.lealtad_pedidos_menu
     where restaurant_id = new.restaurant_id and auth_user_id = cuenta and primera_entrega
  ) then
    update public.lealtad_pedidos_menu set primera_entrega = true where order_id = new.id;
    -- Incluye la bienvenida histórica, que se guardaba sin order_id.
    if bienvenida > 0 and not exists (
      select 1 from public.loyalty_transactions
       where restaurant_id = new.restaurant_id and customer_id = new.customer_id and tipo in ('SIGNUP','EARN')
    ) then
      perform public.leogin_loyalty_apply(new.restaurant_id, new.customer_id, new.id,
        'SIGNUP', bienvenida, 'Bienvenida por tu primer pedido entregado');
    end if;
  end if;
  if puntos > 0 then
    perform public.leogin_loyalty_apply(new.restaurant_id, new.customer_id, new.id,
      'EARN', case when doble then puntos * 2 else puntos end,
      case when doble then 'Puntos por pedido (doble: primer pedido)' else 'Puntos por pedido' end);
  end if;
  return new;
end;
$$;
revoke all on function public.leogin_acreditar_entrega() from public, anon, authenticated;

drop trigger if exists leogin_acreditar_entrega on public.orders;
create trigger leogin_acreditar_entrega after update of status on public.orders
for each row when (new.customer_id is not null and not new.es_prueba
  and new.status in ('SERVED','DELIVERED') and old.status not in ('SERVED','DELIVERED'))
execute function public.leogin_acreditar_entrega();
commit;
