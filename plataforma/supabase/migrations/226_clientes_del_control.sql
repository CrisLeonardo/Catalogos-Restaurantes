-- ============================================================
--  226 · Clientes del super admin
--  ------------------------------------------------------------
--    1. restaurants.es_muestra: una carta hecha para enseñar no es un
--       cliente. Fuera de los conteos, del dinero y de los pendientes, y
--       con noindex. Se marca y se quita desde la ficha del local.
--    2. leogin_super_clientes(): dueño, último acceso y actividad de 30 días
--       de cada local en UNA consulta. Antes se traían los pedidos y las
--       visitas fila por fila y PostgREST corta en 1,000: con más pedidos
--       que eso, las cifras del super admin salían cortas sin avisar.
--       Los días son los de Guatemala y no cuentan los pedidos de práctica.
--    3. El perfil del super admin se llama «Leogin». Quince pantallas del
--       panel (actividad, caja, pedidos, inventario) muestran el nombre de
--       quien hizo algo: así todas dicen lo mismo, también las que vengan.
--
--    4. A una carta de muestra no se le abren cobros, tenga el plan que tenga.
--
--  Aplicar ANTES de desplegar el código. El código viejo la ignora.
-- ============================================================

alter table public.restaurants
  add column if not exists es_muestra boolean not null default false;

comment on column public.restaurants.es_muestra is
  'Carta hecha por Leogin para enseñar: no cuenta como cliente y no sale en buscadores (226).';

create or replace function public.leogin_super_clientes()
returns table (
  restaurant_id uuid, dueno_id uuid, dueno_nombre text, dueno_correo text,
  personas int, ultimo_acceso timestamptz,
  pedidos30 int, venta30 numeric, visitas30 int, serie int[], serie_venta numeric[]
)
language sql stable security definer set search_path = public
as $$
  with hoy as (select (now() at time zone 'America/Guatemala')::date as d),
  desde as (select (d - 29)::timestamp at time zone 'America/Guatemala' as t from hoy),
  ped as (
    select o.restaurant_id as rid, (o.created_at at time zone 'America/Guatemala')::date as dia,
           count(*)::int as n, sum(o.total) as q
      from orders o, desde
     where o.created_at >= desde.t and o.status <> 'CANCEL' and not coalesce(o.es_prueba, false)
     group by 1, 2
  ),
  vis as (
    select v.restaurant_id as rid, count(*)::int as n
      from page_visits v, desde where v.created_at >= desde.t group by 1
  ),
  gente as (
    select m.restaurant_id as rid, m.user_id as uid, (m.role = 'OWNER') as dueno, m.created_at as en
      from restaurant_members m where m.status = 'active'
    union
    select p.restaurant_id, p.id, (p.role = 'RESTAURANT_OWNER'), null
      from profiles p where p.restaurant_id is not null
  ),
  persona as (
    select g.rid, g.uid, bool_or(g.dueno) as dueno, min(g.en) as en, p.full_name, u.email, u.last_sign_in_at
      from gente g join profiles p on p.id = g.uid left join auth.users u on u.id = g.uid
     where p.role <> 'SUPER_ADMIN'
     group by g.rid, g.uid, p.full_name, u.email, u.last_sign_in_at
  ),
  dueno as (
    select distinct on (rid) rid, uid, full_name, email from persona where dueno order by rid, en nulls last
  ),
  acceso as (
    select x.rid, max(x.en) as en from (
      select rid, last_sign_in_at as en from persona
      union all
      select l.restaurant_id, l.created_at from panel_access_log l
        left join profiles p on p.id = l.profile_id
       where coalesce(p.role, '') <> 'SUPER_ADMIN'
    ) x group by x.rid
  )
  select r.id, d.uid, nullif(btrim(d.full_name), ''), d.email::text,
         (select count(*)::int from persona pe where pe.rid = r.id), a.en,
         coalesce((select sum(n)::int from ped where rid = r.id), 0),
         coalesce((select sum(q) from ped where rid = r.id), 0),
         coalesce(v.n, 0),
         array(select coalesce(p.n, 0) from hoy, generate_series(0, 29) g left join ped p on p.rid = r.id and p.dia = (select h.d from hoy h) - 29 + g order by g),
         array(select coalesce(p.q, 0) from hoy, generate_series(0, 29) g left join ped p on p.rid = r.id and p.dia = (select h.d from hoy h) - 29 + g order by g)
    from restaurants r
    left join dueno d on d.rid = r.id
    left join acceso a on a.rid = r.id
    left join vis v on v.rid = r.id;
$$;
revoke execute on function public.leogin_super_clientes() from public, anon, authenticated;
grant execute on function public.leogin_super_clientes() to service_role;

create or replace function public.nombre_para_bitacora(p_id uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select case when p.role = 'SUPER_ADMIN' then 'Leogin'
              else coalesce(nullif(btrim(p.full_name), ''), u.email, p.id::text) end
    from public.profiles p
    left join auth.users u on u.id = p.id
   where p.id = p_id;
$$;

create or replace function public.leogin_super_admin_se_llama_leogin()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if new.role = 'SUPER_ADMIN' then new.full_name := 'Leogin'; end if;
  return new;
end;
$$;
drop trigger if exists profiles_super_admin_se_llama_leogin on public.profiles;
create trigger profiles_super_admin_se_llama_leogin before insert or update of role, full_name on public.profiles
  for each row execute function public.leogin_super_admin_se_llama_leogin();
update public.profiles set full_name = 'Leogin' where role = 'SUPER_ADMIN';

-- Iguales a la 222; solo se agrega que una muestra no se cobra.
CREATE OR REPLACE FUNCTION public.leogin_generate_monthly_invoices()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_hoy    date := (now() at time zone 'America/Guatemala')::date;
  v_period date := date_trunc('month', v_hoy)::date;
  v_count  int  := 0;
  c        record;
  v_fee    numeric;
  v_due    date;
begin
  for c in select b.* from restaurant_billing b join restaurants r on r.id = b.restaurant_id where b.active and not r.es_muestra loop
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
$function$;

CREATE OR REPLACE FUNCTION public.leogin_abrir_cobro_al_contratar(p_restaurante uuid, p_antes numeric)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  hoy   date := (now() at time zone 'America/Guatemala')::date;
  cobro restaurant_billing%rowtype;
  de_hoy uuid;
begin
  select * into cobro from restaurant_billing where restaurant_id = p_restaurante for update;
  if not found or not cobro.active then return 'sin-cobro'; end if;
  if exists (select 1 from restaurants where id = p_restaurante and es_muestra) then return 'sin-cobro'; end if;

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
$function$;
