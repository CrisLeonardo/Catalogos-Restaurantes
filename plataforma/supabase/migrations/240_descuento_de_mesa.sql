-- 240_descuento_de_mesa.sql
-- ============================================================
-- EL DESCUENTO DE UNA MESA, ENTERO O NADA
-- ------------------------------------------------------------
-- El código rebajaba pedido por pedido, sin candado y sin mirar lo ya
-- pagado: si alguien cobraba a la vez, o fallaba a la mitad, la mesa quedaba
-- con un total que nadie autorizó. Ninguna pantalla lo ofrecía; antes de
-- ofrecerlo se hace bien (prueba de fuego 2026-12-29).
--
--  · Toma el mismo candado que cobrar y dividir, y exige la misma «cuenta»
--    que la persona estaba viendo.
--  · Sustituye al descuento anterior, no se suma. 0 lo quita.
--  · Rebaja la comida: la propina no se toca.
--  · Un pedido con cupón, puntos o vale no entra en el reparto.
--  · Nunca baja de lo que ya pagaron.
--  · El motivo y quién firmó se guardan en la misma operación.
--
-- ORDEN: ANTES del despliegue. Solo agrega: el código anterior sigue igual.
-- Se puede correr más de una vez.
-- ============================================================

begin;

alter table public.orders add column if not exists descuento_motivo text;
comment on column public.orders.descuento_motivo is
  'Por qué se rebajó este pedido en la mesa. Null si no hay descuento o viene de un cupón. Es para el equipo: no se enseña al comensal.';

-- Lo más que se le puede quitar a un pedido: su comida, sin bajar de lo pagado.
create or replace function public.leogin_tope_descuento(p_pedido public.orders)
returns numeric language sql stable set search_path to '' as $$
  select greatest(0, least(p_pedido.subtotal,
    p_pedido.subtotal + p_pedido.delivery_fee + p_pedido.tip - coalesce(
      (select sum(amount) from public.order_payments where order_id = p_pedido.id), 0)));
$$;

create or replace function public.leogin_descontar_mesa(
  p_restaurant uuid, p_mesa integer, p_cuenta text, p_tipo text, p_valor numeric,
  p_motivo text, p_actor uuid, p_firmante uuid
) returns jsonb language plpgsql set search_path to '' as $$
declare
  v_motivo constant text := btrim(coalesce(p_motivo, ''));
  v_ctx jsonb; v_despues jsonb; v_pedidos uuid[];
  v_base numeric; v_tope numeric; v_previo numeric; v_monto numeric; v_aplicado numeric;
begin
  if p_tipo is null or p_tipo not in ('percent', 'amount') or p_valor is null
      or p_valor not between 0 and 99999999.99 or p_valor <> round(p_valor, 2)
      or (p_tipo = 'percent' and p_valor > 100) then
    raise exception 'Escribe un descuento válido.' using errcode = '22023';
  end if;
  if char_length(v_motivo) not between 3 and 200 then
    raise exception 'Escribe el motivo del descuento.' using errcode = '22023';
  end if;
  if p_actor is null or p_firmante is null then
    raise exception 'Un descuento lo autoriza un encargado.' using errcode = '22023';
  end if;

  -- Bloquea la mesa y sus pedidos hasta el final, igual que un cobro.
  v_ctx := public.leogin_contexto_pago_mesa(p_restaurant, p_mesa);
  if p_cuenta is null or p_cuenta is distinct from v_ctx->>'cuenta' then
    raise exception 'La cuenta cambió. Revisa el total y vuelve a poner el descuento.' using errcode = 'LGD01';
  end if;
  if (v_ctx->>'saldada')::boolean and (v_ctx->>'total')::numeric > 0 then
    raise exception 'Esta cuenta ya está pagada.' using errcode = 'LGD01';
  end if;

  -- `coupon_code` además de `coupon_id`: si borran el cupón, el pedido pierde
  -- el enlace y conserva su rebaja, que no es nuestra.
  select array_agg(o.id), coalesce(sum(o.subtotal), 0), coalesce(sum(o.discount), 0),
      coalesce(sum(public.leogin_tope_descuento(o)), 0)
    into v_pedidos, v_base, v_previo, v_tope
    from public.orders o
    where o.restaurant_id = p_restaurant and o.table_number = p_mesa and o.order_type = 'DINE_IN'
      and o.status not in ('DELIVERED', 'CANCEL')
      and o.coupon_id is null and o.coupon_code is null and o.loyalty_discount = 0 and o.gift_card_id is null;
  if v_base <= 0 then
    raise exception 'Esta mesa no tiene consumo al que ponerle descuento.' using errcode = 'LGD01';
  end if;

  v_monto := case when p_tipo = 'percent' then round(v_base * p_valor / 100, 2) else p_valor end;
  if v_monto > v_base then
    raise exception 'El descuento no puede pasar de Q%.', v_base using errcode = 'LGD01';
  end if;
  if v_monto > v_tope then
    raise exception 'Ya pagaron parte de la cuenta: se pueden descontar hasta Q%.', v_tope using errcode = 'LGD01';
  end if;

  -- Resto mayor en centavos: la suma es exacta y ninguno pasa de su tope.
  with topes as (
    select o.id, public.leogin_tope_descuento(o) * 100 as tope
      from public.orders o where o.id = any(v_pedidos)
  ), crudas as (
    select id, case when v_tope > 0 then v_monto * tope / v_tope else 0 end as cuota from topes
  ), bases as (
    select id, floor(cuota) as entera,
      row_number() over (order by cuota - floor(cuota) desc, id) as posicion,
      round(v_monto * 100) - sum(floor(cuota)) over () as resto
    from crudas
  ), partes as (
    select id, (entera + case when posicion <= resto then 1 else 0 end) / 100 as parte from bases
  ), cambiados as (
    update public.orders o
      set discount = p.parte,
          total = o.subtotal + o.delivery_fee + o.tip - p.parte,
          descuento_motivo = case when p.parte > 0 then v_motivo end
      from partes p where p.id = o.id
      returning o.discount
  )
  select coalesce(sum(discount), 0) into v_aplicado from cambiados;
  if v_aplicado <> v_monto then
    raise exception 'No se pudo repartir el descuento. No se cambió nada.' using errcode = 'LGD01';
  end if;

  -- Si con lo ya pagado la cuenta deja de poder dividirse, no se aplica.
  v_despues := public.leogin_contexto_pago_mesa(p_restaurant, p_mesa);
  if v_despues->>'avisoCuotas' is not null and v_ctx->>'avisoCuotas' is null then
    raise exception 'Con lo que ya pagaron no cabe ese descuento. Quita menos o cobra lo que falta.' using errcode = 'LGD02';
  end if;

  insert into public.activity_log (restaurant_id, actor_id, action, entity, meta)
    values (p_restaurant, p_actor, 'descuento_mesa', p_mesa::text, jsonb_strip_nulls(jsonb_build_object(
      'tipo', p_tipo, 'valor', p_valor, 'monto', v_monto, 'anterior', v_previo, 'motivo', v_motivo,
      'pedidos', to_jsonb(v_pedidos), 'firmante', p_firmante, 'firmadoPorOtro', p_firmante <> p_actor,
      'autorizo', case when p_firmante <> p_actor then
        (select nullif(btrim(full_name), '') from public.profiles where id = p_firmante) end)));

  return jsonb_build_object('aplicado', v_monto, 'anterior', v_previo,
    'cuenta', v_despues->>'cuenta', 'saldo', (v_despues->>'saldo')::numeric);
end $$;

revoke all on function public.leogin_descontar_mesa(uuid, integer, text, text, numeric, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.leogin_descontar_mesa(uuid, integer, text, text, numeric, text, uuid, uuid) to service_role;
revoke all on function public.leogin_tope_descuento(public.orders) from public, anon, authenticated;
grant execute on function public.leogin_tope_descuento(public.orders) to service_role;

-- Anular un platillo después de una cortesía dejaba un descuento mayor que
-- la comida que queda: el recibo no sumaba.
create or replace function public.leogin_descuento_no_pasa_de_la_comida()
returns trigger language plpgsql set search_path to '' as $$
begin
  new.discount := greatest(0, new.subtotal);
  new.total := new.subtotal + new.delivery_fee + new.tip - new.discount;
  if new.discount = 0 then new.descuento_motivo := null; end if;
  return new;
end $$;
revoke all on function public.leogin_descuento_no_pasa_de_la_comida() from public, anon, authenticated;

drop trigger if exists leogin_descuento_no_pasa_de_la_comida on public.orders;
create trigger leogin_descuento_no_pasa_de_la_comida
  before update of subtotal on public.orders for each row
  when (new.descuento_motivo is not null and new.discount > new.subtotal)
  execute function public.leogin_descuento_no_pasa_de_la_comida();

-- El motivo, como el dinero, solo se cambia desde el servidor.
create or replace function public.leogin_candado_pedido()
returns trigger language plpgsql set search_path to '' as $$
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
    'subtotal', 'total', 'discount', 'descuento_motivo', 'tip', 'delivery_fee', 'loyalty_discount',
    'loyalty_points_redeemed', 'gift_card_id', 'gift_card_amount', 'coupon_id', 'coupon_code',
    'es_prueba', 'origen', 'cartel_id'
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
