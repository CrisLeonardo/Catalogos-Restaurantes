-- ============================================================
--  222 · El cobro de Leogin: primer cobro, suspensión y avisos
--  ------------------------------------------------------------
--  Revisión del 23 dic 2026. Cuatro cosas que confundían a quien paga:
--
--    1. PRIMER COBRO. Contratar un plan no abría ningún cobro: lo creaba el
--       corte de la mañana siguiente, ya con el vencimiento de ayer. Y quien
--       venía de Gratis conservaba el día en que se registró: contrataba el
--       23 y al día siguiente debía «desde el 5». Ahora contratar abre la
--       primera mensualidad en ese momento, vence ese día y fija el día de
--       cobro. Arrepentirse el mismo día sin pagar no deja deuda.
--    2. Ninguna mensualidad nace vencida, venga de donde venga.
--    3. SUSPENDER POR IMPAGO. El botón de Cobranza cambiaba el estado sin
--       decir que era por impago: escondía la carta entera (el trato es que
--       la carta y el QR siguen) y el pago no reactivaba al restaurante.
--       Además vuelve la pausa que el Super Admin pone a mano
--       (admin_override_suspend, mig. 046), que la 056 dejó fuera.
--    4. AVISOS. A quién escribirle por una mensualidad: tres días antes de
--       vencer, y una vez más si sigue pendiente.
--
--  Aplicar ANTES de desplegar el código: contratar un plan ya llama a
--  leogin_contratar_plan. No cambia cobros que ya existen.
--  Va después de la 220 y no depende de la 221.
-- ============================================================

-- ── 1. Abrir el primer cobro al contratar ───────────────────
--  Se llama cuando el plan YA cambió. `p_antes` es la mensualidad que tenía:
--  solo quien venía sin pagar abre su primer cobro; entre planes de pago el
--  precio nuevo cuenta desde el próximo corte, sin prorrateo.
create or replace function public.leogin_abrir_cobro_al_contratar(p_restaurante uuid, p_antes numeric)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  hoy   date := (now() at time zone 'America/Guatemala')::date;
  cobro restaurant_billing%rowtype;
  de_hoy uuid;
begin
  select * into cobro from restaurant_billing where restaurant_id = p_restaurante for update;
  if not found or not cobro.active then return 'sin-cobro'; end if;

  -- La primera mensualidad abierta hoy, sin pagar y sin comprobante en
  -- revisión: todavía se puede cambiar o retirar.
  select i.id into de_hoy
    from invoices i
   where i.restaurant_id = p_restaurante and i.concept = 'MONTHLY' and i.status = 'PENDING'
     and i.due_date = hoy and i.description like 'Primera mensualidad%'
     and not exists (select 1 from payment_proofs p
                      where p.restaurant_id = p_restaurante and p.status = 'SUBMITTED' and i.id = any (p.invoice_ids))
   for update;

  if coalesce(cobro.monthly_fee, 0) <= 0 then
    if de_hoy is null then return 'sin-cobro'; end if;
    update invoices set status = 'CANCELLED' where id = de_hoy;
    return 'retirado';
  end if;

  if de_hoy is not null then
    update invoices set amount = cobro.monthly_fee, currency = coalesce(cobro.currency, 'GTQ') where id = de_hoy;
    return 'ajustado';
  end if;

  if coalesce(p_antes, 0) > 0 then return 'sigue'; end if;

  -- Volvió a contratar dentro de un mes que ya se le cobró: sigue su día.
  if exists (
    select 1 from invoices
     where restaurant_id = p_restaurante and concept = 'MONTHLY' and status <> 'CANCELLED'
       and (due_date + interval '1 month')::date > hoy
  ) then
    return 'cubierto';
  end if;

  update restaurant_billing
     set billing_day = least(28, extract(day from hoy)::int),
         started_at  = coalesce(started_at, hoy),
         updated_at  = now()
   where restaurant_id = p_restaurante;

  -- Con la generación automática apagada, los cobros los crea el Super Admin.
  if not leogin_setting_bool('billing_auto_generate', true) then return 'dia-fijado'; end if;

  -- Una mensualidad retirada este mismo mes se vuelve a abrir (hay una sola
  -- por restaurante y mes).
  insert into invoices (restaurant_id, concept, description, period, amount, currency, status, due_date)
  values (p_restaurante, 'MONTHLY', 'Primera mensualidad', date_trunc('month', hoy)::date,
          cobro.monthly_fee, coalesce(cobro.currency, 'GTQ'), 'PENDING', hoy)
  on conflict (restaurant_id, period) where concept = 'MONTHLY' and period is not null
  do update set status = 'PENDING', description = excluded.description, amount = excluded.amount,
                currency = excluded.currency, due_date = excluded.due_date, created_at = now()
   where invoices.status = 'CANCELLED';
  return 'abierto';
end;
$$;

comment on function public.leogin_abrir_cobro_al_contratar(uuid, numeric) is
  'Primera mensualidad al contratar: vence hoy y fija el día de cobro (mig. 222).';

-- Contratar = confirmar el cambio (220) y abrir su cobro, en una sola
-- transacción. Aparte y no dentro de leogin_confirmar_cambio_de_plan porque
-- la prueba gratis también pasa por ahí, y no se cobra.
create or replace function public.leogin_contratar_plan(
  p_restaurante uuid, p_actor uuid, p_anterior text, p_nuevo text, p_nombre text,
  p_modulos_anteriores jsonb, p_modulos_nuevos jsonb,
  p_modos_anteriores jsonb, p_modos_nuevos jsonb, p_importe numeric, p_moneda text
)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  antes numeric;
begin
  -- Mismo orden de candados que la 220: restaurante y luego cobro.
  perform 1 from restaurants where id = p_restaurante for update;
  select monthly_fee into antes from restaurant_billing where restaurant_id = p_restaurante for update;

  if not leogin_confirmar_cambio_de_plan(p_restaurante, p_actor, p_anterior, p_nuevo, p_nombre,
      p_modulos_anteriores, p_modulos_nuevos, p_modos_anteriores, p_modos_nuevos, p_importe, p_moneda) then
    return false;
  end if;
  perform leogin_abrir_cobro_al_contratar(p_restaurante, coalesce(antes, 0));
  return true;
end;
$$;

-- ── 2. El corte mensual nunca crea un cobro ya vencido ──────
--  Cuerpo de la 191 con dos cambios: el vencimiento no queda antes de hoy, y
--  el mes es el de Guatemala (de noche, el 31, UTC ya va en el siguiente).
create or replace function public.leogin_generate_monthly_invoices()
returns int language plpgsql security definer set search_path = public as $$
declare
  v_hoy    date := (now() at time zone 'America/Guatemala')::date;
  v_period date := date_trunc('month', v_hoy)::date;
  v_count  int  := 0;
  c        record;
  v_fee    numeric;
  v_due    date;
begin
  for c in select * from restaurant_billing where active = true loop
    if c.auto_price then
      v_fee := leogin_apply_auto_price(c.restaurant_id);
    else
      v_fee := c.monthly_fee;
    end if;
    if v_fee is null or v_fee <= 0 then continue; end if;

    -- el índice único (restaurant_id, period) where MONTHLY garantiza no duplicar
    if exists (
      select 1 from invoices
      where restaurant_id = c.restaurant_id and concept = 'MONTHLY' and period = v_period
    ) then
      continue;
    end if;

    v_due := greatest(v_hoy, make_date(
      extract(year  from v_period)::int,
      extract(month from v_period)::int,
      least(28, greatest(1, coalesce(c.billing_day, 1)))
    ));

    insert into invoices (restaurant_id, concept, description, period, amount, currency, status, due_date)
    values (
      c.restaurant_id, 'MONTHLY',
      'Mensualidad ' || to_char(v_period, 'YYYY-MM'),
      v_period, v_fee, coalesce(c.currency, 'GTQ'), 'PENDING', v_due
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ── 3. Suspender por impago y volver a encender ─────────────
create or replace function public.leogin_fuera_de_plazo(p_restaurant_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from invoices
     where restaurant_id = p_restaurant_id and status = 'PENDING' and due_date is not null
       and due_date + leogin_effective_grace_days(p_restaurant_id) < (now() at time zone 'America/Guatemala')::date
  );
$$;

--  Cuerpo de la 056 con la pausa manual de la 046, que se había perdido:
--  «Habilitar» decía que la suspensión automática quedaba en pausa y no era así.
create or replace function public.leogin_sync_restaurant_status(p_restaurant_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_auto_suspend boolean := leogin_setting_bool('billing_auto_suspend', false);
  v_billing_act  boolean;
  v_flag         boolean;
  v_pausa        boolean;
  v_status       text;
begin
  select status into v_status from restaurants where id = p_restaurant_id;
  select active, suspended_for_nonpayment, coalesce(admin_override_suspend, false)
    into v_billing_act, v_flag, v_pausa
    from restaurant_billing where restaurant_id = p_restaurant_id;
  if v_billing_act is null then return 'no-billing'; end if;

  if leogin_fuera_de_plazo(p_restaurant_id) and v_billing_act then
    if v_status = 'active' and v_pausa then return 'override-active'; end if;
    if v_status = 'active' and v_auto_suspend then
      update restaurants        set status = 'suspended'            where id = p_restaurant_id;
      update restaurant_billing set suspended_for_nonpayment = true where restaurant_id = p_restaurant_id;
      return 'suspended';
    elsif v_status = 'active' then
      return 'needs_suspension';
    end if;
  else
    -- Al día o dentro de su plazo: reactiva SOLO lo suspendido por impago.
    if v_flag and v_status = 'suspended' then
      update restaurants        set status = 'active'                where id = p_restaurant_id;
      update restaurant_billing set suspended_for_nonpayment = false where restaurant_id = p_restaurant_id;
      return 'reactivated';
    elsif v_flag then
      update restaurant_billing set suspended_for_nonpayment = false where restaurant_id = p_restaurant_id;
    end if;
  end if;
  return 'unchanged';
end;
$$;

--  «Suspender ahora» de Cobranza. Marca que es por impago: la carta y el QR
--  siguen, dejan de entrar pedidos y el pago lo vuelve a encender. Dentro de
--  los días de gracia no se puede (es lo que prometen los términos, y el
--  corte del día siguiente lo reactivaría).
create or replace function public.leogin_suspender_por_impago(p_restaurant_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_status text;
  v_activo boolean;
begin
  select status into v_status from restaurants where id = p_restaurant_id for update;
  select active into v_activo from restaurant_billing where restaurant_id = p_restaurant_id for update;
  if v_status is distinct from 'active' then
    raise exception 'Ese restaurante ya no está activo.' using errcode = 'LGP01';
  end if;
  if v_activo is distinct from true or not leogin_fuera_de_plazo(p_restaurant_id) then
    raise exception 'Todavía está dentro de su plazo para pagar.' using errcode = 'LGP01';
  end if;
  update restaurants        set status = 'suspended' where id = p_restaurant_id;
  update restaurant_billing set suspended_for_nonpayment = true, updated_at = now() where restaurant_id = p_restaurant_id;
end;
$$;

-- ── 4. A quién avisarle por correo ──────────────────────────
--  Dos avisos por cobro como mucho, con la reserva temporal de la 204.
create table if not exists public.cobro_aviso_envios (
  invoice_id      uuid        not null references public.invoices(id) on delete cascade,
  tipo            text        not null check (tipo in ('por-vencer', 'pendiente')),
  reservado_hasta timestamptz not null,
  enviado_en      timestamptz,
  primary key (invoice_id, tipo)
);
alter table public.cobro_aviso_envios enable row level security;
drop policy if exists super_admin_segundo_factor on public.cobro_aviso_envios;
create policy super_admin_segundo_factor on public.cobro_aviso_envios
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.cobro_aviso_envios from public, anon, authenticated, service_role;
grant select, update on public.cobro_aviso_envios to service_role;

--  El correo del dueño. Las cuentas de antes de las membresías (113) solo
--  tienen el perfil.
create or replace function public.leogin_correo_del_dueno(p_restaurant_id uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select email from (
    select u.email, 0 as orden, m.created_at
      from restaurant_members m join auth.users u on u.id = m.user_id
     where m.restaurant_id = p_restaurant_id and m.role = 'OWNER' and m.status = 'active'
    union all
    select u.email, 1, u.created_at
      from profiles p join auth.users u on u.id = p.id
     where p.restaurant_id = p_restaurant_id and p.role = 'RESTAURANT_OWNER'
  ) d
  where coalesce(email, '') <> ''
  order by orden, created_at
  limit 1;
$$;

--  «por-vencer»: desde tres días antes hasta el día en que vence.
--  «pendiente»: tres días después de vencer, mientras le quede plazo.
--  Solo de 8 a 18 h de Guatemala, y nunca si ya mandó su comprobante.
create or replace function public.leogin_tomar_avisos_de_cobro(p_ahora timestamptz default now())
returns table (factura uuid, tipo text, correo text, restaurante uuid, nombre text, slug text,
               importe numeric, moneda text, vence date, limite date, reserva timestamptz)
language sql security definer set search_path = public
as $$
  with reloj as (
    select (p_ahora at time zone 'America/Guatemala')::date as hoy,
           extract(hour from p_ahora at time zone 'America/Guatemala')::int as hora
  ), pendientes as (
    select i.id, i.restaurant_id, i.amount, i.currency, i.due_date, r.name, r.slug,
           greatest(0, leogin_effective_grace_days(i.restaurant_id)) as gracia, k.hoy
      from reloj k
      join invoices i on i.status = 'PENDING' and i.amount > 0
                     and i.due_date between k.hoy - 120 and k.hoy + 3
      join restaurants r on r.id = i.restaurant_id and r.status = 'active'
     where k.hora between 8 and 17
       and not exists (select 1 from payment_proofs p
                        where p.restaurant_id = i.restaurant_id and p.status = 'SUBMITTED' and i.id = any (p.invoice_ids))
  ), candidatos as (
    select p.*, case when p.due_date >= p.hoy then 'por-vencer' else 'pendiente' end as clase,
           leogin_correo_del_dueno(p.restaurant_id) as email
      from pendientes p
     where p.due_date >= p.hoy
        or p.hoy between p.due_date + least(3, greatest(1, p.gracia)) and p.due_date + greatest(3, p.gracia)
  ), nuevos as (
    select c.*
      from candidatos c
      left join cobro_aviso_envios e on e.invoice_id = c.id and e.tipo = c.clase
     where c.email is not null and e.enviado_en is null
       and coalesce(e.reservado_hasta, '-infinity'::timestamptz) <= p_ahora
     order by c.due_date, c.id
     limit 6
  ), reservados as (
    insert into cobro_aviso_envios as e (invoice_id, tipo, reservado_hasta)
      select n.id, n.clase, p_ahora + interval '15 minutes' from nuevos n
    on conflict on constraint cobro_aviso_envios_pkey
    do update set reservado_hasta = excluded.reservado_hasta
      where e.enviado_en is null and e.reservado_hasta <= p_ahora
    returning e.invoice_id, e.tipo, e.reservado_hasta
  )
  select n.id, n.clase, n.email::text, n.restaurant_id, n.name, n.slug, n.amount, n.currency,
         n.due_date, n.due_date + n.gracia, e.reservado_hasta
    from nuevos n join reservados e on e.invoice_id = n.id and e.tipo = n.clase;
$$;

-- ── 5. Permisos: solo el servidor (como la 084) ─────────────
revoke execute on function public.leogin_abrir_cobro_al_contratar(uuid, numeric) from public, anon, authenticated;
grant  execute on function public.leogin_abrir_cobro_al_contratar(uuid, numeric) to service_role;
revoke execute on function public.leogin_contratar_plan(uuid, uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, numeric, text) from public, anon, authenticated;
grant  execute on function public.leogin_contratar_plan(uuid, uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, numeric, text) to service_role;
revoke execute on function public.leogin_generate_monthly_invoices() from public, anon, authenticated;
grant  execute on function public.leogin_generate_monthly_invoices() to service_role;
revoke execute on function public.leogin_fuera_de_plazo(uuid) from public, anon, authenticated;
grant  execute on function public.leogin_fuera_de_plazo(uuid) to service_role;
revoke execute on function public.leogin_sync_restaurant_status(uuid) from public, anon, authenticated;
grant  execute on function public.leogin_sync_restaurant_status(uuid) to service_role;
revoke execute on function public.leogin_suspender_por_impago(uuid) from public, anon, authenticated;
grant  execute on function public.leogin_suspender_por_impago(uuid) to service_role;
revoke execute on function public.leogin_correo_del_dueno(uuid) from public, anon, authenticated;
grant  execute on function public.leogin_correo_del_dueno(uuid) to service_role;
revoke execute on function public.leogin_tomar_avisos_de_cobro(timestamptz) from public, anon, authenticated;
grant  execute on function public.leogin_tomar_avisos_de_cobro(timestamptz) to service_role;
