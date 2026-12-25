-- ============================================================
--  228 · Prospectos y visitas en el super admin
--  ------------------------------------------------------------
--    1. prospectos: los negocios a los que Leogin les quiere vender, en
--       qué van y qué sigue. Antes vivían en un Excel.
--    2. prospecto_visitas: qué pasó en cada visita. No se edita.
--    3. leogin_prospecto_visita: anota la visita y mueve al prospecto en
--       un solo paso.
--
--  Son datos de personas que no son clientes: solo service_role, desde el
--  super admin. Ni un restaurante ni un visitante los puede leer.
--
--  Aplicar ANTES de desplegar el código. El código viejo no la usa.
-- ============================================================

create table if not exists public.prospectos (
  id         uuid        primary key default gen_random_uuid(),
  nombre     text        not null check (char_length(btrim(nombre)) between 2 and 120),
  -- «Pupusería», «Cafetería»…
  tipo       text        check (char_length(tipo) <= 80),
  -- El pueblo: por ahí se arma la ruta de visitas.
  lugar      text        check (char_length(lugar) <= 120),
  direccion  text        check (char_length(direccion) <= 200),
  contacto   text        check (char_length(contacto) <= 80),
  telefono   text        check (char_length(telefono) <= 40),
  -- Qué usa hoy para tomar pedidos.
  usa        text        check (char_length(usa) <= 200),
  etapa      text        not null default 'contactar' check (etapa in ('contactar', 'carta', 'visitado', 'cliente', 'no')),
  sigue      text        check (char_length(sigue) <= 200),
  volver_el  date,
  notas      text        check (char_length(notas) <= 4000),
  -- Su carta de muestra y, cuando empieza, su local. Suele ser el mismo.
  muestra_id uuid        references public.restaurants(id) on delete set null,
  cliente_id uuid        references public.restaurants(id) on delete set null,
  -- El orden en que venía en el Excel: ya estaba puesto por prioridad.
  orden      integer     not null default 0,
  creado_en  timestamptz not null default now(),
  cambio_en  timestamptz not null default now()
);
comment on table public.prospectos is
  'Negocios a los que Leogin les quiere vender (mig. 228). Solo el super admin.';
-- El mismo negocio en el mismo lugar no entra dos veces.
create unique index if not exists prospectos_uno_por_lugar
  on public.prospectos (lower(btrim(nombre)), lower(btrim(coalesce(lugar, ''))));
create index if not exists prospectos_muestra on public.prospectos (muestra_id) where muestra_id is not null;
create index if not exists prospectos_cliente on public.prospectos (cliente_id) where cliente_id is not null;

create table if not exists public.prospecto_visitas (
  id           uuid        primary key default gen_random_uuid(),
  prospecto_id uuid        not null references public.prospectos(id) on delete cascade,
  resultado    text        not null check (resultado in ('interesa', 'ausente', 'no')),
  nota         text        check (char_length(nota) <= 2000),
  creada_en    timestamptz not null default now()
);
comment on table public.prospecto_visitas is
  'Qué pasó en cada visita a un prospecto (mig. 228).';
create index if not exists prospecto_visitas_de on public.prospecto_visitas (prospecto_id, creada_en desc);

alter table public.prospectos enable row level security;
alter table public.prospecto_visitas enable row level security;
drop policy if exists super_admin_segundo_factor on public.prospectos;
create policy super_admin_segundo_factor on public.prospectos
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
drop policy if exists super_admin_segundo_factor on public.prospecto_visitas;
create policy super_admin_segundo_factor on public.prospecto_visitas
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.prospectos, public.prospecto_visitas from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.prospectos to service_role;
grant select, insert on public.prospecto_visitas to service_role;

-- Una visita que interesa lo pasa a «Visitados»; si no estaba quien decide,
-- se queda donde iba; un «no por ahora» lo saca de la lista.
create or replace function public.leogin_prospecto_visita(p_prospecto uuid, p_resultado text, p_volver date, p_nota text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_nombre text;
begin
  update public.prospectos
     set etapa = case p_resultado when 'no' then 'no' when 'interesa' then 'visitado' else etapa end,
         volver_el = case when p_resultado = 'no' then null else p_volver end,
         sigue = case p_resultado
                   when 'no' then null
                   when 'interesa' then 'Volver a visitarlo'
                   else 'Volver, no estaba quien decide' end,
         cambio_en = now()
   where id = p_prospecto and etapa <> 'cliente'
   returning nombre into v_nombre;
  if v_nombre is null then
    raise exception 'Ese prospecto ya no está en la lista.' using errcode = 'P0002';
  end if;
  insert into public.prospecto_visitas (prospecto_id, resultado, nota)
  values (p_prospecto, p_resultado, nullif(btrim(p_nota), ''));
  return v_nombre;
end;
$$;
revoke execute on function public.leogin_prospecto_visita(uuid, text, date, text) from public, anon, authenticated;
grant  execute on function public.leogin_prospecto_visita(uuid, text, date, text) to service_role;
