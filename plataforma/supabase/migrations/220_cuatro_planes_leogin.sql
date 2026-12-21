-- 220 · Emprendedor, cupos de salón y alcance de los cuatro planes.
-- Aplicar antes de desplegar la web. El código EN_LINEA y los importes
-- pactados en restaurant_billing se conservan.

insert into public.platform_settings (key, value) values
  ('plan_price_BASICO', '0'),
  ('plan_price_EN_LINEA', '99'),
  ('plan_price_ESTANDAR', '149'),
  ('plan_price_PREMIUM', '299'),
  ('prueba_voluntaria_activa', '1')
on conflict (key) do update set value = excluded.value
where platform_settings.value is distinct from excluded.value;

create or replace function public.leogin_catalog_plan_fee(p_plan text)
returns numeric
language sql stable set search_path = public
as $$
  select case p_plan
    when 'BASICO'   then leogin_setting_num('plan_price_BASICO',   0)
    when 'EN_LINEA' then leogin_setting_num('plan_price_EN_LINEA', 99)
    when 'ESTANDAR' then leogin_setting_num('plan_price_ESTANDAR', 149)
    when 'PREMIUM'  then leogin_setting_num('plan_price_PREMIUM',  299)
    when 'PRO'      then leogin_setting_num('plan_price_PRO',      599)
    else 0
  end;
$$;

create or replace function public.leogin_module_included_in_plan(p_plan text, p_key text)
returns boolean
language sql immutable
as $$
  select case p_plan
    when 'PRO' then true
    when 'PREMIUM' then p_key in ('llamada_mesero','encuestas','cupones','loyalty','recetas','reservaciones','lista_espera')
    when 'ESTANDAR' then p_key in ('cupones','llamada_mesero')
    when 'EN_LINEA' then p_key = 'cupones'
    else false
  end;
$$;

create or replace function public.leogin_plan_module_floor(p_plan text)
returns jsonb
language sql immutable set search_path = public
as $$
  select jsonb_build_object('catalog', true)
      || case p_plan
           when 'BASICO'   then '{}'::jsonb
           when 'EN_LINEA' then '{"orders":true,"whatsapp_notify":true,"finanzas":true,"inventario":true}'::jsonb
           when 'ESTANDAR' then '{"orders":true,"whatsapp_notify":true,"finanzas":true,"inventario":true,"personal":true}'::jsonb
           else '{"orders":true,"whatsapp_notify":true,"finanzas":true,"analitica":true,"inventario":true,"personal":true}'::jsonb
         end
      || coalesce((
           select jsonb_object_agg(k, true)
             from unnest(leogin_addon_module_keys()) k
            where leogin_module_included_in_plan(p_plan, k)
         ), '{}'::jsonb);
$$;

update public.restaurants
   set modules = coalesce(modules, '{}'::jsonb) || leogin_plan_module_floor(plan_actual)
 where plan_actual in ('EN_LINEA','ESTANDAR')
   and not coalesce(modules, '{}'::jsonb) @> leogin_plan_module_floor(plan_actual);

create or replace function public.leogin_validar_cupo_del_catalogo()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  plan text;
begin
  if new.is_active is not true then return new; end if;
  if tg_op = 'UPDATE' and old.is_active is true and old.restaurant_id = new.restaurant_id then
    return new;
  end if;
  select plan_actual into plan from restaurants where id = new.restaurant_id for no key update;
  if plan = 'BASICO' and (
    select count(*) from products where restaurant_id = new.restaurant_id and is_active is true
  ) >= 150 then
    raise exception 'Llegaste al límite de 150 platillos activos. Oculta un platillo o cambia de plan para publicar más.'
      using errcode = 'LGD02';
  end if;
  return new;
end;
$$;

-- NULL representa ausencia de cupo comercial. El número técnico de mesa
-- sigue usando el rango de turnos y cobros existente (1 a 999).
create or replace function public.leogin_cupo_mesas(p_plan text)
returns integer
language sql immutable set search_path = public
as $$
  select case p_plan when 'EN_LINEA' then 5 when 'ESTANDAR' then 10
    when 'PREMIUM' then null when 'PRO' then null else 0 end;
$$;

create or replace function public.leogin_validar_mesa_del_plan()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  mesa integer;
  mesa_anterior integer;
  cupo integer;
begin
  if tg_table_name = 'mesa_cuentas' then
    if new.estado <> 'abierta' then return new; end if;
    mesa := new.mesa;
    if tg_op = 'UPDATE' and old.estado = 'abierta' then mesa_anterior := old.mesa; end if;
  elsif tg_table_name = 'orders' then
    if new.order_type <> 'DINE_IN' then return new; end if;
    mesa := new.table_number;
    if tg_op = 'UPDATE' and old.order_type = 'DINE_IN' then mesa_anterior := old.table_number; end if;
  else
    if new.closed_at is not null then return new; end if;
    mesa := new.table_number;
    if tg_op = 'UPDATE' and old.closed_at is null then mesa_anterior := old.table_number; end if;
  end if;
  if mesa is null then return new; end if;
  -- Permite terminar o editar una cuenta de una mesa que ya existía.
  if tg_op = 'UPDATE' and mesa = mesa_anterior and new.restaurant_id = old.restaurant_id then return new; end if;

  -- El mismo restaurante queda bloqueado al cambiar el plan. Así la baja
  -- y el primer pedido de una mesa fuera de cupo no se pisan entre sí.
  select leogin_cupo_mesas(plan_actual) into cupo
    from restaurants where id = new.restaurant_id for no key update;
  if mesa < 1 or mesa > 999 or (cupo is not null and mesa > cupo) then
    raise exception 'La mesa % no está habilitada en el plan de este local.', mesa using errcode = 'LGP03';
  end if;
  return new;
end;
$$;

revoke execute on function public.leogin_validar_mesa_del_plan() from public, anon, authenticated;

-- En orders corre después de orders_set_table_number_trg, que interpreta
-- los pedidos históricos que aún pasan la mesa en address.
drop trigger if exists orders_validar_mesa_del_plan on public.orders;
create trigger orders_validar_mesa_del_plan
before insert or update of table_number, address, order_type, restaurant_id on public.orders
for each row execute function public.leogin_validar_mesa_del_plan();

drop trigger if exists table_sessions_validar_mesa_del_plan on public.table_sessions;
create trigger table_sessions_validar_mesa_del_plan
before insert or update of table_number, restaurant_id, closed_at on public.table_sessions
for each row execute function public.leogin_validar_mesa_del_plan();

drop trigger if exists mesa_cuentas_validar_mesa_del_plan on public.mesa_cuentas;
create trigger mesa_cuentas_validar_mesa_del_plan
before insert or update of mesa, restaurant_id, estado on public.mesa_cuentas
for each row execute function public.leogin_validar_mesa_del_plan();

create or replace function public.leogin_validar_baja_con_mesas(p_restaurante uuid, p_anterior text, p_nuevo text)
returns void
language plpgsql set search_path = public
as $$
declare
  cupo integer := leogin_cupo_mesas(p_nuevo);
  viejo integer := leogin_cupo_mesas(p_anterior);
begin
  if cupo is null or (viejo is not null and viejo <= cupo) then return; end if;
  if exists (
    select 1 from orders where restaurant_id = p_restaurante
      and status not in ('DELIVERED','CANCEL')
      and (cupo = 0 or (order_type = 'DINE_IN' and table_number > cupo))
  ) or exists (
    select 1 from table_sessions where restaurant_id = p_restaurante
      and closed_at is null and table_number > cupo
  ) or exists (
    select 1 from mesa_cuentas where restaurant_id = p_restaurante
      and estado = 'abierta' and mesa > cupo
  ) then
    raise exception 'Completa los pedidos y cierra las mesas que quedarían fuera de tu nuevo plan.' using errcode = 'LGP01';
  end if;
end;
$$;

revoke execute on function public.leogin_validar_baja_con_mesas(uuid,text,text) from public, anon, authenticated;

-- El trabajo queda en la cola solo si el local conserva impresión al
-- encolarlo. Deja el historial previo intacto y sincroniza con la baja.
create or replace function public.leogin_validar_plan_de_impresion()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  plan text;
begin
  select plan_actual into plan from restaurants where id = new.restaurant_id for share;
  if plan not in ('ESTANDAR','PREMIUM','PRO') then
    raise exception 'La impresión automática está incluida desde Estándar.' using errcode = 'LGP04';
  end if;
  return new;
end;
$$;

revoke execute on function public.leogin_validar_plan_de_impresion() from public, anon, authenticated;

drop trigger if exists print_jobs_validar_plan on public.print_jobs;
create trigger print_jobs_validar_plan
before insert on public.print_jobs
for each row execute function public.leogin_validar_plan_de_impresion();

-- Ambos RPC conservan la transacción y el precio confirmado existentes.
-- Ahora bloquean solo las operaciones que no caben en el plan nuevo.

create or replace function public.leogin_confirmar_cambio_de_plan(
  p_restaurante uuid, p_actor uuid, p_anterior text, p_nuevo text, p_nombre text,
  p_modulos_anteriores jsonb, p_modulos_nuevos jsonb,
  p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric, p_moneda text
)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  local restaurants%rowtype;
  cobro restaurant_billing%rowtype;
  modo_actual jsonb;
  importe numeric;
  moneda text;
begin
  if p_nuevo is null or p_nuevo not in ('BASICO','EN_LINEA','ESTANDAR','PREMIUM') then
    raise exception 'Ese plan no está disponible.' using errcode = 'LGP01';
  end if;

  select * into local from restaurants where id = p_restaurante for update;
  if not found then
    raise exception 'Restaurante no encontrado.' using errcode = 'LGP01';
  end if;
  select * into cobro from restaurant_billing where restaurant_id = p_restaurante for update;

  -- Reintento de una confirmación ya aplicada: conserva su auditoría y precio.
  if local.plan_actual = p_nuevo then
    if cobro.monthly_fee = p_importe and coalesce(cobro.currency, 'GTQ') = p_moneda then
      return false;
    end if;
    raise exception 'Ya tienes ese plan con otra mensualidad.' using errcode = 'LGP01';
  end if;
  if local.plan_actual is distinct from p_anterior or local.modules is distinct from p_modulos_anteriores then
    raise exception 'Tu plan o sus funciones cambiaron. Actualiza la página y vuelve a confirmar.' using errcode = 'LGP01';
  end if;
  if cobro.trial_ends_at is not null and cobro.active = false then
    raise exception 'Contacta a Leogin para cambiar de plan mientras tienes una prueba.' using errcode = 'LGP01';
  end if;

  importe := case
    when p_nuevo = 'BASICO' then 0
    when cobro.auto_price = false then cobro.monthly_fee
    else greatest(round(leogin_catalog_plan_fee(p_nuevo), 2), 0)
  end;
  moneda := case when p_nuevo = 'BASICO' or cobro.auto_price is distinct from false
                then 'GTQ' else cobro.currency end;
  if importe is distinct from p_importe or moneda is distinct from p_moneda then
    raise exception 'La mensualidad cambió. Actualiza la página y revisa el nuevo importe.' using errcode = 'LGP01';
  end if;

  perform leogin_validar_baja_con_mesas(p_restaurante, p_anterior, p_nuevo);

  select config->'orderTypes' into modo_actual from restaurant_themes
  where restaurant_id = p_restaurante for update;
  if modo_actual is distinct from p_modos_anteriores then
    raise exception 'Tus modalidades de pedido cambiaron. Actualiza la página y vuelve a confirmar.' using errcode = 'LGP01';
  end if;

  update restaurants set plan_actual = p_nuevo, modules = p_modulos_nuevos where id = p_restaurante;

  if p_modos_nuevos is distinct from modo_actual then
    insert into restaurant_themes (restaurant_id, config)
      values (p_restaurante, jsonb_build_object('orderTypes', p_modos_nuevos))
    on conflict (restaurant_id) do update
      set config = coalesce(restaurant_themes.config, '{}'::jsonb) || excluded.config;
  end if;

  insert into restaurant_billing (restaurant_id, monthly_fee, currency, billing_day, started_at,
                                  plan_del_precio, precio_fijado_en)
    values (p_restaurante, importe, moneda,
            least(28, extract(day from now() at time zone 'America/Guatemala')::int),
            (now() at time zone 'America/Guatemala')::date, p_nuevo, now())
  on conflict (restaurant_id) do update
    set monthly_fee = excluded.monthly_fee, currency = excluded.currency, plan_del_precio = excluded.plan_del_precio,
        precio_fijado_en = excluded.precio_fijado_en, updated_at = now(),
        auto_price = case when p_nuevo = 'BASICO' then true else restaurant_billing.auto_price end;

  insert into activity_log (restaurant_id, actor_id, action, entity, meta)
    values (p_restaurante, p_actor, 'plan_cambiado', p_nombre,
            jsonb_build_object('antes', p_anterior, 'despues', p_nuevo, 'mensualidad', importe, 'moneda', moneda));

  return true;
end;
$$;

create or replace function public.leogin_cambiar_plan_en_prueba(
  p_restaurante uuid, p_actor uuid, p_anterior text, p_nuevo text, p_nombre text,
  p_modulos_anteriores jsonb, p_modulos_nuevos jsonb,
  p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric
)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  local restaurants%rowtype;
  cobro restaurant_billing%rowtype;
  modo_actual jsonb;
  importe numeric;
  hoy date := (now() at time zone 'America/Guatemala')::date;
begin
  if p_nuevo is null or p_nuevo not in ('BASICO','EN_LINEA','ESTANDAR','PREMIUM') then
    raise exception 'Ese plan no está disponible.' using errcode = 'LGP01';
  end if;

  select * into local from restaurants where id = p_restaurante for update;
  if not found then
    raise exception 'Restaurante no encontrado.' using errcode = 'LGP01';
  end if;
  select * into cobro from restaurant_billing where restaurant_id = p_restaurante for update;

  -- Reintento de un cambio ya aplicado.
  if local.plan_actual = p_nuevo then return false; end if;

  if cobro.trial_started_at is null or cobro.trial_finished_at is not null
     or cobro.active or cobro.trial_ends_at <= clock_timestamp() then
    raise exception 'Tu prueba ya terminó. Actualiza la página.' using errcode = 'LGP01';
  end if;
  if local.plan_actual is distinct from p_anterior or local.modules is distinct from p_modulos_anteriores then
    raise exception 'Tu plan o sus funciones cambiaron. Actualiza la página y vuelve a confirmar.' using errcode = 'LGP01';
  end if;

  importe := case when p_nuevo = 'BASICO' then 0
                  else greatest(round(leogin_catalog_plan_fee(p_nuevo), 2), 0) end;
  if importe is distinct from p_importe then
    raise exception 'La mensualidad cambió. Actualiza la página y revisa el nuevo importe.' using errcode = 'LGP01';
  end if;

  perform leogin_validar_baja_con_mesas(p_restaurante, p_anterior, p_nuevo);

  select config->'orderTypes' into modo_actual from restaurant_themes
  where restaurant_id = p_restaurante for update;
  if modo_actual is distinct from p_modos_anteriores then
    raise exception 'Tus modalidades de pedido cambiaron. Actualiza la página y vuelve a confirmar.' using errcode = 'LGP01';
  end if;

  update restaurants set plan_actual = p_nuevo, modules = p_modulos_nuevos where id = p_restaurante;

  if p_modos_nuevos is distinct from modo_actual then
    insert into restaurant_themes (restaurant_id, config)
      values (p_restaurante, jsonb_build_object('orderTypes', p_modos_nuevos))
    on conflict (restaurant_id) do update
      set config = coalesce(restaurant_themes.config, '{}'::jsonb) || excluded.config;
  end if;

  if p_nuevo = 'BASICO' then
    update restaurant_billing
       set active = true, monthly_fee = 0, auto_price = true, plan_del_precio = 'BASICO',
           precio_fijado_en = now(), started_at = hoy, billing_day = least(28, extract(day from hoy)::int),
           trial_confirmed_at = null, trial_confirmed_fee = null, trial_finished_at = now(), updated_at = now()
     where restaurant_id = p_restaurante;
  else
    update restaurant_billing
       set monthly_fee = importe, currency = 'GTQ', plan_del_precio = p_nuevo, precio_fijado_en = now(),
           trial_plan = p_nuevo, trial_confirmed_at = null, trial_confirmed_fee = null, updated_at = now()
     where restaurant_id = p_restaurante;
  end if;

  insert into activity_log (restaurant_id, actor_id, action, entity, meta)
    values (p_restaurante, p_actor, 'plan_cambiado_en_prueba', p_nombre,
            jsonb_build_object('antes', p_anterior, 'despues', p_nuevo, 'mensualidad', importe,
                               'prueba_terminada', p_nuevo = 'BASICO'));
  return true;
end;
$$;
