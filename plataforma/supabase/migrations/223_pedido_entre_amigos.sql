-- ============================================================
--  223 · Pedido entre amigos (plan «Atrae clientes: doce formatos», etapa 4)
--  ------------------------------------------------------------
--  Quien pide manda un enlace a su grupo y cada quien pone lo suyo desde su
--  teléfono, sin cuenta. Al restaurante le llega UN pedido, separado por
--  nombre: en Pedidos, en Cocina y en el papel. Paga quien lo abrió.
--
--  · order_items.persona: de quién es cada platillo. La escribe place_order
--    (mismo cuerpo y misma firma que la 123; solo suma esa columna), así que
--    el nombre entra en la misma transacción que el pedido.
--  · pedidos_grupo: el pedido abierto, con su código de enlace y la hora
--    hasta la que se puede agregar. `version` sube con cada cambio: al
--    enviar se compara, y nadie agrega algo que no va en el pedido.
--  · pedido_grupo_partes: lo que puso cada persona. Una fila por teléfono
--    (visitor_id anónimo), con la lista entera: guardar dos veces lo mismo
--    no duplica nada. `rev` y `quitadas` evitan que un teléfono atrasado
--    vuelva a poner lo que quien paga acaba de quitar.
--
--  El envío usa createOrder con el id del grupo como client_id: dos «Enviar»
--  a la vez dan un solo pedido.
--
--  RLS sin políticas permisivas: solo lo toca el servidor
--  (lib/actions/pedido-grupo.ts, con límite por IP). Los grupos se borran a
--  los 7 días; el pedido queda.
--
--  Aplicar ANTES del despliegue. Sin ella el carrito no ofrece «Pedir con
--  más gente» y todo sigue como hoy.
-- ============================================================

begin;

set local lock_timeout = '5s';

-- ── 1. De quién es cada platillo ────────────────────────────
alter table public.order_items add column if not exists persona text;
alter table public.order_items drop constraint if exists order_items_persona_corta;
alter table public.order_items add constraint order_items_persona_corta
  check (persona is null or char_length(persona) between 1 and 24) not valid;
alter table public.order_items validate constraint order_items_persona_corta;

comment on column public.order_items.persona is
  'Quién lo pidió, en un pedido entre amigos (223). Null en los demás.';

create or replace function public.place_order(
  p_restaurant_id  uuid,
  p_customer_name  text,
  p_customer_phone text,
  p_order_type     text,
  p_address        text,
  p_delivery_zone  text,
  p_delivery_lat   float8,
  p_delivery_lng   float8,
  p_customer_id    uuid,
  p_subtotal       numeric,
  p_delivery_fee   numeric,
  p_total          numeric,
  p_notes          text,
  p_items          jsonb,
  p_payment_method text    default 'CASH',
  p_cash_amount    numeric default null,
  p_tip            numeric default 0,
  p_waiter_id      uuid    default null,
  p_client_id      uuid    default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year_int     int;
  v_num          int;
  v_order_number text;
  v_order_id     uuid;
  v_token        uuid;
  v_item         jsonb;
  v_pid          uuid;
  v_qty          int;
  v_track        boolean;
  v_stock        int;
  v_pname        text;
  v_new          int;
begin
  v_year_int := date_part('year', now() at time zone 'UTC')::int;

  insert into order_counters (restaurant_id, year, last_number)
  values (p_restaurant_id, v_year_int, 1)
  on conflict (restaurant_id, year)
  do update set last_number = order_counters.last_number + 1
  returning last_number into v_num;

  v_order_number := 'ORD-' || v_year_int::text || '-' || lpad(v_num::text, 5, '0');

  insert into orders (
    restaurant_id, order_number, customer_name, customer_phone, order_type,
    address, delivery_zone, delivery_lat, delivery_lng, customer_id,
    payment_method, cash_amount, tip, status, subtotal, delivery_fee, total, notes,
    waiter_id, client_id
  ) values (
    p_restaurant_id, v_order_number, p_customer_name, p_customer_phone, p_order_type,
    p_address, p_delivery_zone, p_delivery_lat, p_delivery_lng, p_customer_id,
    coalesce(p_payment_method, 'CASH'), p_cash_amount, coalesce(p_tip, 0),
    'NEW', p_subtotal, p_delivery_fee, p_total, p_notes,
    p_waiter_id, p_client_id
  )
  returning id, public_token into v_order_id, v_token;

  insert into order_items (
    order_id, product_id, name_snapshot, price_snapshot, cost_snapshot,
    quantity, subtotal, options_snapshot, note, is_reward, reward_id, seat_no, persona
  )
  select
    v_order_id,
    (it->>'product_id')::uuid,
    it->>'name_snapshot',
    (it->>'price_snapshot')::numeric,
    case when it ? 'cost_snapshot' and it->>'cost_snapshot' is not null
         then (it->>'cost_snapshot')::numeric else null end,
    (it->>'quantity')::int,
    (it->>'subtotal')::numeric,
    case
      when it->'options_snapshot' is null or it->'options_snapshot' = 'null'::jsonb
      then null
      else it->'options_snapshot'
    end,
    nullif(trim(it->>'note'), ''),
    case when it ? 'is_reward' then (it->>'is_reward')::boolean else false end,
    case when it ? 'reward_id' and it->>'reward_id' is not null
         then (it->>'reward_id')::uuid else null end,
    case when it ? 'seat_no' and it->>'seat_no' is not null
         then (it->>'seat_no')::int else null end,
    nullif(left(trim(it->>'persona'), 24), '')
  from jsonb_array_elements(p_items) as it;

  -- Descuento de stock para productos con control de inventario.
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pid := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::int;

    if v_pid is null then continue; end if;

    select track_stock, stock, name into v_track, v_stock, v_pname
      from products where id = v_pid and restaurant_id = p_restaurant_id
      for update;

    if coalesce(v_track, false) then
      if coalesce(v_stock, 0) < v_qty then
        raise exception 'Sin stock suficiente de %', coalesce(v_pname, 'un producto')
          using errcode = 'P0001';
      end if;
      update products set
        stock          = stock - v_qty,
        is_available   = case when stock - v_qty <= 0 then false else is_available end,
        unavailable_at = case when stock - v_qty <= 0 then now() else unavailable_at end
      where id = v_pid
      returning stock into v_new;

      insert into stock_movements (restaurant_id, product_id, delta, reason, balance_after)
      values (p_restaurant_id, v_pid, -v_qty, 'sale', v_new);
    end if;
  end loop;

  return jsonb_build_object(
    'id',           v_order_id,
    'order_number', v_order_number,
    'public_token', v_token
  );
end;
$$;

-- Al borrar los datos de quien pidió (purga de 24 meses, 195, o «olvidar»,
-- 192) también se van los nombres de su grupo.
create or replace function public.leogin_olvidar_personas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.order_items set persona = null
   where order_id = new.id and persona is not null;
  return null;
end;
$$;
revoke all on function public.leogin_olvidar_personas() from public, anon, authenticated;

drop trigger if exists leogin_olvidar_personas on public.orders;
create trigger leogin_olvidar_personas
  after update of customer_name on public.orders
  for each row
  when (new.customer_name = 'Cliente eliminado' and old.customer_name is distinct from new.customer_name)
  execute function public.leogin_olvidar_personas();

-- ── 2. El pedido abierto y lo de cada quien ─────────────────
create table if not exists public.pedidos_grupo (
  id              uuid        primary key default gen_random_uuid(),
  restaurant_id   uuid        not null references public.restaurants(id) on delete cascade,
  codigo          text        not null unique check (codigo ~ '^[2-9a-hjkmnp-z]{8}$'),
  -- Nombre corto de quien lo abre y el id anónimo de su teléfono.
  anfitrion       text        not null check (char_length(anfitrion) between 1 and 24),
  anfitrion_id    uuid        not null,
  cierra_at       timestamptz not null,
  estado          text        not null default 'abierto'
                              check (estado in ('abierto', 'enviando', 'enviado', 'cancelado')),
  enviando_desde  timestamptz,
  version         int         not null default 1,
  order_id        uuid        references public.orders(id) on delete set null,
  created_at      timestamptz not null default now(),
  enviado_at      timestamptz
);
create index if not exists pedidos_grupo_por_fecha on public.pedidos_grupo (created_at);
create index if not exists pedidos_grupo_por_local on public.pedidos_grupo (restaurant_id);
create index if not exists pedidos_grupo_por_pedido on public.pedidos_grupo (order_id) where order_id is not null;

create table if not exists public.pedido_grupo_partes (
  id          uuid        primary key default gen_random_uuid(),
  grupo_id    uuid        not null references public.pedidos_grupo(id) on delete cascade,
  visitor_id  uuid        not null,
  persona     text        not null check (char_length(persona) between 1 and 24),
  -- [{ lineId, productId, name, price, quantity, options, note, image_url }]
  items       jsonb       not null default '[]'::jsonb
                          check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30),
  rev         int         not null default 1,
  quitadas    text[]      not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (grupo_id, visitor_id)
);

alter table public.pedidos_grupo enable row level security;
drop policy if exists super_admin_segundo_factor on public.pedidos_grupo;
create policy super_admin_segundo_factor on public.pedidos_grupo
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.pedidos_grupo from public, anon, authenticated, service_role;
grant select, insert, update on public.pedidos_grupo to service_role;

alter table public.pedido_grupo_partes enable row level security;
drop policy if exists super_admin_segundo_factor on public.pedido_grupo_partes;
create policy super_admin_segundo_factor on public.pedido_grupo_partes
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.pedido_grupo_partes from public, anon, authenticated, service_role;
grant select, insert, update on public.pedido_grupo_partes to service_role;

-- ── 3. Guardar lo de una persona ────────────────────────────
-- Con la fila del grupo bloqueada: o entra antes de que se envíe, o se le
-- dice que ya no entró. Devuelve { ok } o { motivo }: no | cancelado |
-- enviado | enviando | cerrado | lleno.
create or replace function public.leogin_grupo_guardar_parte(
  p_restaurant_id uuid,
  p_codigo        text,
  p_visitor_id    uuid,
  p_persona       text,
  p_items         jsonb,
  p_rev           int default 0
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  g         public.pedidos_grupo;
  parte     public.pedido_grupo_partes;
  v_items   jsonb := coalesce(p_items, '[]'::jsonb);
  v_base    text := left(trim(coalesce(p_persona, '')), 24);
  v_persona text;
  v_n       int := 1;
  v_anf     boolean;
begin
  select * into g from public.pedidos_grupo
   where restaurant_id = p_restaurant_id and codigo = p_codigo for update;
  if not found then return jsonb_build_object('motivo', 'no'); end if;
  if g.estado in ('cancelado', 'enviado') then return jsonb_build_object('motivo', g.estado); end if;
  if g.estado = 'enviando' then
    if exists (select 1 from public.orders o where o.restaurant_id = g.restaurant_id and o.client_id = g.id) then
      return jsonb_build_object('motivo', 'enviado');
    end if;
    if g.enviando_desde > now() - interval '60 seconds' then
      return jsonb_build_object('motivo', 'enviando');
    end if;
  end if;

  v_anf := g.anfitrion_id = p_visitor_id;
  if not v_anf and now() > g.cierra_at then return jsonb_build_object('motivo', 'cerrado'); end if;

  select * into parte from public.pedido_grupo_partes
   where grupo_id = g.id and visitor_id = p_visitor_id;

  if parte.id is null and not v_anf then
    if jsonb_array_length(v_items) = 0 then
      return jsonb_build_object('ok', true, 'rev', 0, 'items', v_items, 'version', g.version);
    end if;
    if (select count(*) from public.pedido_grupo_partes where grupo_id = g.id) >= 40 then
      return jsonb_build_object('motivo', 'lleno');
    end if;
  end if;

  -- Dos Anas en el mismo pedido: la segunda queda «Ana 2».
  if v_anf then
    v_persona := g.anfitrion;
  else
    if v_base = '' then return jsonb_build_object('motivo', 'nombre'); end if;
    v_persona := v_base;
    while lower(v_persona) = lower(g.anfitrion) or exists (
      select 1 from public.pedido_grupo_partes p
       where p.grupo_id = g.id and p.visitor_id <> p_visitor_id and lower(p.persona) = lower(v_persona)
    ) loop
      v_n := v_n + 1;
      v_persona := trim(left(v_base, 21)) || ' ' || v_n;
    end loop;
  end if;

  if parte.id is null then
    insert into public.pedido_grupo_partes (grupo_id, visitor_id, persona, items)
    values (g.id, p_visitor_id, v_persona, v_items)
    returning * into parte;
  else
    -- Un teléfono atrasado no repone lo que ya se quitó ni un precio viejo.
    if coalesce(p_rev, 0) <> parte.rev then
      select coalesce(jsonb_agg(
               case when v.price is null then n.el else jsonb_set(n.el, '{price}', v.price) end
               order by n.ord), '[]'::jsonb)
        into v_items
        from jsonb_array_elements(v_items) with ordinality as n(el, ord)
        left join lateral (
          select o.el -> 'price' as price from jsonb_array_elements(parte.items) as o(el)
           where o.el ->> 'lineId' = n.el ->> 'lineId' limit 1
        ) v on true
       where not (coalesce(n.el ->> 'lineId', '') = any (parte.quitadas));
    end if;
    -- Repetir lo mismo no es un cambio: quien paga no tiene que revisar otra vez.
    if parte.items = v_items and parte.persona = v_persona then
      return jsonb_build_object('ok', true, 'rev', parte.rev, 'items', parte.items,
                                'persona', parte.persona, 'version', g.version);
    end if;
    update public.pedido_grupo_partes
       set items = v_items, persona = v_persona, rev = parte.rev + 1, quitadas = '{}', updated_at = now()
     where id = parte.id
    returning * into parte;
  end if;

  update public.pedidos_grupo
     set version = version + 1, estado = 'abierto', enviando_desde = null
   where id = g.id
  returning * into g;

  return jsonb_build_object('ok', true, 'rev', parte.rev, 'items', parte.items,
                            'persona', parte.persona, 'version', g.version);
end;
$$;

-- ── 4. Quien paga quita un platillo de otra persona ─────────
create or replace function public.leogin_grupo_quitar_linea(
  p_restaurant_id uuid,
  p_codigo        text,
  p_visitor_id    uuid,
  p_parte_id      uuid,
  p_line_id       text
) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  g public.pedidos_grupo;
begin
  select * into g from public.pedidos_grupo
   where restaurant_id = p_restaurant_id and codigo = p_codigo and anfitrion_id = p_visitor_id for update;
  if not found or g.estado <> 'abierto' then return false; end if;

  update public.pedido_grupo_partes p
     set items = (select coalesce(jsonb_agg(e.el order by e.ord), '[]'::jsonb)
                    from jsonb_array_elements(p.items) with ordinality as e(el, ord)
                   where e.el ->> 'lineId' is distinct from p_line_id),
         quitadas = array_append(p.quitadas, p_line_id),
         rev = p.rev + 1,
         updated_at = now()
   where p.id = p_parte_id and p.grupo_id = g.id
     and exists (select 1 from jsonb_array_elements(p.items) as e(el) where e.el ->> 'lineId' = p_line_id);
  if not found then return false; end if;

  update public.pedidos_grupo set version = version + 1 where id = g.id;
  return true;
end;
$$;

revoke all on function public.leogin_grupo_guardar_parte(uuid, text, uuid, text, jsonb, int) from public, anon, authenticated;
grant execute on function public.leogin_grupo_guardar_parte(uuid, text, uuid, text, jsonb, int) to service_role;
revoke all on function public.leogin_grupo_quitar_linea(uuid, text, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.leogin_grupo_quitar_linea(uuid, text, uuid, uuid, text) to service_role;

-- ── 5. Los grupos no se guardan ─────────────────────────────
create or replace function public.leogin_purgar_pedidos_grupo()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare v_n int;
begin
  delete from public.pedidos_grupo where created_at < now() - interval '7 days';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.leogin_purgar_pedidos_grupo() from public, anon, authenticated;
grant execute on function public.leogin_purgar_pedidos_grupo() to service_role;

-- Todos los días a las 4:50 (UTC). Sin pg_cron la migración no falla.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'leogin_purga_pedidos_grupo') then
      perform cron.unschedule('leogin_purga_pedidos_grupo');
    end if;
    perform cron.schedule('leogin_purga_pedidos_grupo', '50 4 * * *',
      $cmd$select public.leogin_purgar_pedidos_grupo()$cmd$);
  end if;
exception when others then
  null;
end $$;

commit;
