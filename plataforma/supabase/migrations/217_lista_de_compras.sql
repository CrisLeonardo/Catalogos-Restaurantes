-- ============================================================
-- 217 · Lista de compras (fase 1)
-- ------------------------------------------------------------
-- Plan: docs/planes/PLAN_LISTA_DE_COMPRAS_2026-12-07.md
--
-- Leogin arma la lista de lo que hay que comprar:
--     comprar = «tener siempre» − lo que hay
-- redondeado a la presentación en que se compra (caja, quintal,
-- paquete), agrupado por proveedor y con el precio estimado.
-- Se marca lo comprado en el mercado y, al guardar, se crea una compra
-- ya RECIBIDA por proveedor (misma lógica de 159 y 088): sube la
-- existencia y se recalcula el costo promedio.
--
-- La venta todavía no descuenta insumos (ficha 4.1), así que «lo que
-- hay» de un insumo solo es fiable si se cuenta: `leogin_contar_compras`
-- lo fija con motivo «conteo» en el kárdex.
--
-- La lista se congela al abrirla: mientras se compra, los números no se
-- mueven. Contar, cambiar «tener siempre» o «Recalcular» la vuelven a
-- armar y conservan lo ya marcado y lo agregado a mano.
--
-- Todo se escribe desde acciones del servidor con la llave de servicio,
-- después de revisar permiso y módulo. Las tablas nuevas tienen RLS sin
-- políticas (solo service_role), como stock_movements.
--
-- Orden: se aplica ANTES de desplegar el código. Sin ella, la pantalla
-- Compras dice que falta preparar la base y no escribe nada.
-- ============================================================

-- ── 1. Lo que cada insumo o platillo necesita para la lista ───────────
alter table public.ingredients
  add column if not exists nivel_surtido          numeric(12,3),
  add column if not exists supplier_id            uuid references public.suppliers(id) on delete set null,
  add column if not exists presentacion_nombre    text,
  add column if not exists presentacion_cantidad  numeric(12,3),
  add column if not exists contado_at             timestamptz;

alter table public.products
  add column if not exists nivel_surtido          numeric(12,3),
  add column if not exists supplier_id            uuid references public.suppliers(id) on delete set null,
  add column if not exists presentacion_nombre    text,
  add column if not exists presentacion_cantidad  numeric(12,3),
  add column if not exists contado_at             timestamptz;

comment on column public.ingredients.nivel_surtido is
  'Cuánto debe haber siempre (en ingredients.unit). Null = no entra a la lista de compras.';
comment on column public.ingredients.presentacion_cantidad is
  'Cuántas unidades trae la presentación en que se compra (caja de 20 lb = 20). Null = se compra suelto.';
comment on column public.products.nivel_surtido is
  'Para lo que se revende con control de existencias: cuánto debe haber siempre. Null = no entra a la lista.';

alter table public.ingredients drop constraint if exists ingredients_surtido_valido;
alter table public.ingredients add constraint ingredients_surtido_valido check (
  (nivel_surtido is null or nivel_surtido >= 0)
  and ((presentacion_nombre is null and presentacion_cantidad is null)
       or (nullif(btrim(presentacion_nombre), '') is not null and presentacion_cantidad > 0))
);
alter table public.products drop constraint if exists products_surtido_valido;
alter table public.products add constraint products_surtido_valido check (
  (nivel_surtido is null or nivel_surtido >= 0)
  and ((presentacion_nombre is null and presentacion_cantidad is null)
       or (nullif(btrim(presentacion_nombre), '') is not null and presentacion_cantidad > 0))
);

-- ── 2. La lista y sus renglones ───────────────────────────────────────
create table if not exists public.listas_compra (
  id            uuid        primary key default gen_random_uuid(),
  restaurant_id uuid        not null references public.restaurants(id) on delete cascade,
  estado        text        not null default 'ABIERTA'
                            check (estado in ('ABIERTA', 'GUARDADA', 'DESCARTADA')),
  creada_por    uuid,
  created_at    timestamptz not null default now(),
  guardada_at   timestamptz,
  guardada_por  uuid
);
-- Una sola lista abierta por restaurante: dos aparatos ven la misma.
create unique index if not exists listas_compra_una_abierta
  on public.listas_compra(restaurant_id) where estado = 'ABIERTA';
create index if not exists listas_compra_restaurante_idx
  on public.listas_compra(restaurant_id, created_at desc);
alter table public.listas_compra enable row level security;

create table if not exists public.lista_compra_renglones (
  id                    uuid          primary key default gen_random_uuid(),
  lista_id              uuid          not null references public.listas_compra(id) on delete cascade,
  restaurant_id         uuid          not null references public.restaurants(id) on delete cascade,
  ingredient_id         uuid          references public.ingredients(id) on delete set null,
  product_id            uuid          references public.products(id) on delete set null,
  supplier_id           uuid          references public.suppliers(id) on delete set null,
  descripcion           text          not null check (btrim(descripcion) <> ''),
  -- Unidad del insumo (lb, unidad, L…): la de la existencia.
  unidad                text          not null default 'unidad',
  -- Lo que dijo el cálculo, para explicar el número («tener 25 − hay 6»).
  hay                   numeric(12,3),
  tener                 numeric(12,3),
  presentacion_nombre   text,
  presentacion_cantidad numeric(12,3),
  -- Cuánto comprar, en presentaciones si las hay; si no, en la unidad.
  cantidad              numeric(12,3) not null check (cantidad > 0),
  -- Precio por presentación (o por unidad). Null = sin precio.
  costo_estimado        numeric(12,4) check (costo_estimado is null or costo_estimado >= 0),
  costo_real            numeric(12,4) check (costo_real is null or costo_real >= 0),
  agregado_a_mano       boolean       not null default false,
  orden                 integer       not null default 0,
  comprado_at           timestamptz,
  comprado_por          uuid,
  created_at            timestamptz   not null default now(),
  check (not (ingredient_id is not null and product_id is not null))
);
create index if not exists lista_compra_renglones_lista_idx
  on public.lista_compra_renglones(lista_id, orden);
alter table public.lista_compra_renglones enable row level security;

-- Sin políticas de acceso: solo el servidor (service_role) las toca. La
-- restrictiva del segundo factor es obligatoria en toda tabla con RLS
-- (migración 137 / audit-rls-candados).
revoke all on public.listas_compra, public.lista_compra_renglones from anon, authenticated;
grant select, insert, update, delete on public.listas_compra, public.lista_compra_renglones to service_role;

drop policy if exists super_admin_segundo_factor on public.listas_compra;
create policy super_admin_segundo_factor on public.listas_compra
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));

drop policy if exists super_admin_segundo_factor on public.lista_compra_renglones;
create policy super_admin_segundo_factor on public.lista_compra_renglones
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));

-- ── 3. Candados ───────────────────────────────────────────────────────
-- El proveedor habitual tiene que ser del mismo restaurante.
create or replace function public.leogin_candado_proveedor_mismo_restaurante()
returns trigger language plpgsql set search_path = '' as $$
begin
  if NEW.supplier_id is not null and not exists (
       select 1 from public.suppliers s
        where s.id = NEW.supplier_id and s.restaurant_id = NEW.restaurant_id) then
    raise exception 'El proveedor no es de este restaurante.' using errcode = 'check_violation';
  end if;
  return NEW;
end;
$$;

drop trigger if exists candado_proveedor_insumo on public.ingredients;
create trigger candado_proveedor_insumo
  before insert or update of supplier_id, restaurant_id on public.ingredients
  for each row execute function public.leogin_candado_proveedor_mismo_restaurante();

drop trigger if exists candado_proveedor_platillo on public.products;
create trigger candado_proveedor_platillo
  before insert or update of supplier_id, restaurant_id on public.products
  for each row execute function public.leogin_candado_proveedor_mismo_restaurante();

drop trigger if exists candado_proveedor_renglon_lista on public.lista_compra_renglones;
create trigger candado_proveedor_renglon_lista
  before insert or update of supplier_id, restaurant_id on public.lista_compra_renglones
  for each row execute function public.leogin_candado_proveedor_mismo_restaurante();

-- Una lista guardada o descartada ya no se toca: su compra está en el
-- inventario. El borrado en cascada (restaurante o lista) pasa.
create or replace function public.leogin_candado_renglon_lista_cerrada()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_lista  uuid := case when TG_OP = 'DELETE' then OLD.lista_id else NEW.lista_id end;
  v_estado text;
  v_rest   uuid;
begin
  select estado, restaurant_id into v_estado, v_rest from public.listas_compra where id = v_lista;
  if v_estado is null then
    return case when TG_OP = 'DELETE' then OLD else NEW end;
  end if;
  -- Borrar un insumo, platillo o proveedor deja su vínculo en null
  -- (on delete set null): eso sí pasa, el renglón conserva lo comprado.
  if v_estado <> 'ABIERTA' and TG_OP = 'UPDATE'
     and (NEW.lista_id, NEW.restaurant_id, NEW.descripcion, NEW.cantidad, NEW.costo_estimado,
          NEW.costo_real, NEW.comprado_at, NEW.unidad)
         is not distinct from
         (OLD.lista_id, OLD.restaurant_id, OLD.descripcion, OLD.cantidad, OLD.costo_estimado,
          OLD.costo_real, OLD.comprado_at, OLD.unidad)
     and (NEW.ingredient_id is null or NEW.ingredient_id is not distinct from OLD.ingredient_id)
     and (NEW.product_id is null or NEW.product_id is not distinct from OLD.product_id)
     and (NEW.supplier_id is null or NEW.supplier_id is not distinct from OLD.supplier_id) then
    return NEW;
  end if;
  if v_estado <> 'ABIERTA' then
    raise exception 'Esta lista ya se guardó: no se puede cambiar.' using errcode = 'LGC04';
  end if;
  if TG_OP <> 'DELETE' and NEW.restaurant_id <> v_rest then
    raise exception 'El renglón no es de este restaurante.' using errcode = 'check_violation';
  end if;
  return case when TG_OP = 'DELETE' then OLD else NEW end;
end;
$$;

drop trigger if exists candado_renglon_lista_cerrada on public.lista_compra_renglones;
create trigger candado_renglon_lista_cerrada
  before insert or update or delete on public.lista_compra_renglones
  for each row execute function public.leogin_candado_renglon_lista_cerrada();

-- ── 4. Armar (o rearmar) la lista abierta ─────────────────────────────
-- p_recalcular = false: devuelve la abierta tal cual o crea una nueva.
-- p_recalcular = true:  rearma lo calculado y conserva lo marcado y lo
--                       agregado a mano.
create or replace function public.leogin_abrir_lista_compra(
  p_restaurant uuid, p_actor uuid, p_recalcular boolean default false
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_lista uuid;
  v_nueva boolean := false;
begin
  if p_restaurant is null then
    raise exception 'Restaurante inválido.' using errcode = '22023';
  end if;

  -- Dos aparatos que abren a la vez esperan turno: una sola lista.
  perform pg_advisory_xact_lock(hashtextextended('leogin_lista_compra:' || p_restaurant::text, 0));

  select id into v_lista from public.listas_compra
   where restaurant_id = p_restaurant and estado = 'ABIERTA';

  if v_lista is null then
    insert into public.listas_compra (restaurant_id, creada_por)
    values (p_restaurant, p_actor) returning id into v_lista;
    v_nueva := true;
  elsif not p_recalcular then
    return v_lista;
  end if;

  if not v_nueva then
    delete from public.lista_compra_renglones
     where lista_id = v_lista and comprado_at is null and not agregado_a_mano;
  end if;

  insert into public.lista_compra_renglones
    (lista_id, restaurant_id, ingredient_id, product_id, supplier_id, descripcion, unidad,
     hay, tener, presentacion_nombre, presentacion_cantidad, cantidad, costo_estimado)
  select v_lista, p_restaurant, c.ingredient_id, c.product_id, c.supplier_id, c.nombre, c.unidad,
         c.hay, c.tener, c.pres_nombre, c.pres_cantidad,
         case when c.pres_cantidad is not null then ceil(c.falta / c.pres_cantidad)
              when c.entero then ceil(c.falta)
              else round(c.falta, 3) end,
         case when c.costo > 0 then round(c.costo * coalesce(c.pres_cantidad, 1), 4) end
    from (
      select i.id as ingredient_id, null::uuid as product_id, i.supplier_id, i.name as nombre,
             i.unit as unidad, greatest(coalesce(i.stock, 0), 0) as hay, i.nivel_surtido as tener,
             i.nivel_surtido - greatest(coalesce(i.stock, 0), 0) as falta,
             i.presentacion_nombre as pres_nombre, i.presentacion_cantidad as pres_cantidad,
             coalesce(i.cost_per_unit, 0) as costo,
             i.unit in ('unidad', 'pieza', 'porción', 'rebanada', 'botella', 'lata', 'caja', 'bolsa', 'paquete', 'rollo') as entero
        from public.ingredients i
       where i.restaurant_id = p_restaurant and i.nivel_surtido is not null
      union all
      select null, p.id, p.supplier_id, p.name, 'unidad',
             greatest(coalesce(p.stock, 0), 0), p.nivel_surtido,
             p.nivel_surtido - greatest(coalesce(p.stock, 0), 0),
             p.presentacion_nombre, p.presentacion_cantidad,
             coalesce(p.cost, 0), true
        from public.products p
       where p.restaurant_id = p_restaurant and p.nivel_surtido is not null
         and coalesce(p.track_stock, false)
    ) c
   where c.falta > 0
     -- Lo ya marcado como comprado en esta lista no se vuelve a pedir.
     and not exists (
       select 1 from public.lista_compra_renglones r
        where r.lista_id = v_lista and r.comprado_at is not null
          and (r.ingredient_id = c.ingredient_id or r.product_id = c.product_id));

  -- Orden: por proveedor (los sin proveedor al final) y por nombre.
  update public.lista_compra_renglones r
     set orden = o.n
    from (
      select r2.id, row_number() over (
               order by (s.name is null), lower(s.name), r2.agregado_a_mano, lower(r2.descripcion)) as n
        from public.lista_compra_renglones r2
        left join public.suppliers s on s.id = r2.supplier_id
       where r2.lista_id = v_lista
    ) o
   where r.id = o.id and r.orden is distinct from o.n;

  return v_lista;
end;
$$;

-- ── 5. Contar lo que hay ─────────────────────────────────────────────
-- p_conteos: [{ "ingredient_id"?: uuid, "product_id"?: uuid, "hay": número }, …]
-- Fija la existencia con motivo «conteo» y rearma la lista abierta.
create or replace function public.leogin_contar_compras(
  p_restaurant uuid, p_conteos jsonb, p_actor uuid
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  c         record;
  v_antes   numeric;
  v_nombre  text;
  v_cambios integer := 0;
begin
  if p_conteos is null or jsonb_typeof(p_conteos) <> 'array' then
    raise exception 'Conteo inválido.' using errcode = '22023';
  end if;

  for c in
    select nullif(v->>'ingredient_id', '')::uuid as ingredient_id,
           nullif(v->>'product_id', '')::uuid as product_id,
           (v->>'hay')::numeric as hay
      from jsonb_array_elements(p_conteos) v
  loop
    if c.hay is null or c.hay < 0 or c.hay > 1000000 then
      raise exception 'Escribe cuánto hay (cero o más).' using errcode = 'LGD01';
    end if;

    if c.ingredient_id is not null then
      select coalesce(stock, 0), name into v_antes, v_nombre
        from public.ingredients
       where id = c.ingredient_id and restaurant_id = p_restaurant
       for update;
      if v_nombre is null then
        raise exception 'Ese insumo ya no existe.' using errcode = 'LGD01';
      end if;
      update public.ingredients set stock = round(c.hay, 3), contado_at = now()
       where id = c.ingredient_id;
      if round(c.hay, 3) <> v_antes then
        insert into public.stock_movements
          (restaurant_id, ingredient_id, delta, reason, balance_after, created_by)
        values (p_restaurant, c.ingredient_id, round(c.hay, 3) - v_antes, 'conteo', round(c.hay, 3), p_actor);
        v_cambios := v_cambios + 1;
      end if;

    elsif c.product_id is not null then
      if c.hay <> trunc(c.hay) then
        raise exception 'Las existencias de un platillo se cuentan en unidades enteras.' using errcode = 'LGD01';
      end if;
      select coalesce(stock, 0), name into v_antes, v_nombre
        from public.products
       where id = c.product_id and restaurant_id = p_restaurant;
      if v_nombre is null then
        raise exception 'Ese platillo ya no existe.' using errcode = 'LGD01';
      end if;
      -- Mismo camino que Inventario: bloqueo, motivo, kárdex y agotados.
      if c.hay::integer <> v_antes then
        perform public.leogin_ajustar_existencias(
          p_restaurant, c.product_id, 'fijar', c.hay::integer, 'conteo', null, p_actor);
        v_cambios := v_cambios + 1;
      end if;
      update public.products set contado_at = now() where id = c.product_id;
    end if;
  end loop;

  perform public.leogin_abrir_lista_compra(p_restaurant, p_actor, true);
  return jsonb_build_object('ok', true, 'cambios', v_cambios);
end;
$$;

-- ── 6. Guardar lo comprado ───────────────────────────────────────────
-- Todo o nada: una compra RECIBIDA por proveedor con lo marcado, la lista
-- pasa a GUARDADA y se abre la siguiente con lo agregado a mano que no se
-- compró. Si ya estaba guardada, no repite nada.
create or replace function public.leogin_guardar_lista_compra(
  p_restaurant uuid, p_lista uuid, p_actor uuid
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_estado  text;
  g         record;
  v_compra  uuid;
  v_compras integer := 0;
  v_total   numeric := 0;
  v_nueva   uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('leogin_lista_compra:' || p_restaurant::text, 0));

  select estado into v_estado from public.listas_compra
   where id = p_lista and restaurant_id = p_restaurant
   for update;
  if v_estado is null then
    raise exception 'Esa lista ya no existe.' using errcode = 'LGD01';
  end if;
  if v_estado = 'GUARDADA' then
    return jsonb_build_object('ok', true, 'yaGuardada', true);
  end if;
  if v_estado <> 'ABIERTA' then
    raise exception 'Esta lista se descartó.' using errcode = 'LGC04';
  end if;
  if not exists (select 1 from public.lista_compra_renglones
                  where lista_id = p_lista and comprado_at is not null) then
    raise exception 'Marca primero lo que compraste.' using errcode = 'LGD01';
  end if;

  for g in
    select r.supplier_id,
           jsonb_agg(jsonb_build_object(
             'descripcion',    r.descripcion
                               || case when r.presentacion_nombre is not null
                                       then ' (' || r.presentacion_nombre || ')' else '' end,
             'cantidad',       round(r.cantidad * coalesce(r.presentacion_cantidad, 1), 3),
             'unidad',         r.unidad,
             'costo_unitario', round(coalesce(r.costo_real, r.costo_estimado, 0)
                                     / coalesce(r.presentacion_cantidad, 1), 4),
             'ingredient_id',  r.ingredient_id,
             'product_id',     r.product_id
           ) order by r.orden) as lineas
      from public.lista_compra_renglones r
     where r.lista_id = p_lista and r.comprado_at is not null
     group by r.supplier_id
  loop
    select id into v_compra
      from public.leogin_crear_compra(
             p_restaurant, g.supplier_id,
             'Lista de compras · ' || to_char(now() at time zone 'America/Guatemala', 'DD/MM/YYYY'),
             g.lineas);
    perform public.leogin_receive_purchase_order(v_compra, p_restaurant);
    v_compras := v_compras + 1;
    v_total := v_total + (select total from public.purchase_orders where id = v_compra);
  end loop;

  update public.listas_compra
     set estado = 'GUARDADA', guardada_at = now(), guardada_por = p_actor
   where id = p_lista;

  -- La siguiente lista: lo calculado se arma solo; lo agregado a mano que
  -- no se compró se pasa para no perderlo.
  v_nueva := public.leogin_abrir_lista_compra(p_restaurant, p_actor, false);
  insert into public.lista_compra_renglones
    (lista_id, restaurant_id, supplier_id, descripcion, unidad, cantidad, costo_estimado, agregado_a_mano, orden)
  select v_nueva, p_restaurant, r.supplier_id, r.descripcion, r.unidad, r.cantidad,
         coalesce(r.costo_real, r.costo_estimado), true, r.orden + 100000
    from public.lista_compra_renglones r
   where r.lista_id = p_lista and r.agregado_a_mano and r.comprado_at is null;
  if found then
    perform public.leogin_abrir_lista_compra(p_restaurant, p_actor, true);
  end if;

  insert into public.activity_log (restaurant_id, actor_id, action, entity, meta)
  values (p_restaurant, p_actor, 'lista_compra_guardada', 'Lista de compras',
          jsonb_build_object('listaId', p_lista, 'compras', v_compras, 'total', v_total));

  return jsonb_build_object('ok', true, 'compras', v_compras, 'total', v_total);
end;
$$;

-- ── 7. Permisos de ejecución ─────────────────────────────────────────
revoke all on function public.leogin_candado_proveedor_mismo_restaurante() from public, anon, authenticated;
revoke all on function public.leogin_candado_renglon_lista_cerrada() from public, anon, authenticated;
revoke all on function public.leogin_abrir_lista_compra(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.leogin_contar_compras(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.leogin_guardar_lista_compra(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.leogin_abrir_lista_compra(uuid, uuid, boolean) to service_role;
grant execute on function public.leogin_contar_compras(uuid, jsonb, uuid) to service_role;
grant execute on function public.leogin_guardar_lista_compra(uuid, uuid, uuid) to service_role;
