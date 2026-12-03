-- ============================================================
--  211 · Encargos y galería de trabajos realizados (02-dic-2026)
--  ------------------------------------------------------------
--  Plan:    docs/planes/PLAN_ENCARGOS_Y_GALERIA_2026-12-02.md
--  Maqueta: docs/diseno/MAQUETA_ENCARGOS_Y_GALERIA_2026-12-02.html
--
--  1. encargo_ajustes: configuración por restaurante (activo,
--     solo_encargo, anticipación mínima en horas, ventana máxima
--     de días, cupo diario opcional, fechas bloqueadas y texto
--     habitual de anticipo/condiciones).
--  2. galeria_trabajos: vitrina pública de trabajos ya hechos por
--     la repostería o restaurante, con ocasión y precio flexible
--     (FIJO, DESDE o COTIZAR). Disponible desde Básico (Q0).
--  3. encargo_pedidos: encargos basados en un trabajo pasado, en
--     una idea nueva del cliente (hasta 2 fotos) o en catálogo,
--     con seguimiento público por token (/encargo/[token]) y cierre
--     de precio/condiciones desde el panel (desde En línea Q75).
--
--  Acceso exclusivo por service_role desde el servidor; las tres
--  tablas llevan RLS activo y la política restrictiva obligatoria
--  `super_admin_segundo_factor` (migración 137 / audit-rls-candados).
--  Idempotente: puede correrse más de una vez sin fallar.
-- ============================================================

create table if not exists public.encargo_ajustes (
  restaurant_id       uuid        primary key references public.restaurants(id) on delete cascade,
  activo              boolean     not null default false,
  solo_encargo        boolean     not null default false,
  anticipacion_horas  integer     not null default 48 check (anticipacion_horas between 2 and 720),
  max_dias_adelante   integer     not null default 90 check (max_dias_adelante between 7 and 365),
  cupo_diario         integer     check (cupo_diario is null or (cupo_diario between 1 and 200)),
  fechas_bloqueadas   date[]      not null default '{}',
  condicion_habitual  text        not null default 'Se aparta la fecha con 50 % de anticipo.'
                                  check (char_length(condicion_habitual) <= 280),
  updated_at          timestamptz not null default now()
);

comment on table public.encargo_ajustes is
  'Ajustes de encargos y galería por restaurante (mig. 211). Acceso vía service_role.';

create table if not exists public.galeria_trabajos (
  id                  uuid           primary key default gen_random_uuid(),
  restaurant_id       uuid           not null references public.restaurants(id) on delete cascade,
  titulo              text           not null check (char_length(titulo) between 2 and 100),
  ocasion             text           not null default 'Especiales' check (char_length(ocasion) between 2 and 40),
  descripcion         text           check (descripcion is null or char_length(descripcion) <= 400),
  porciones           text           check (porciones is null or char_length(porciones) <= 60),
  anticipacion_horas  integer        check (anticipacion_horas is null or (anticipacion_horas between 2 and 720)),
  imagen_url          text           not null check (char_length(imagen_url) between 5 and 600),
  tipo_precio         text           not null default 'DESDE' check (tipo_precio in ('FIJO', 'DESDE', 'COTIZAR')),
  precio              numeric(10,2)  check (precio is null or (precio >= 0 and precio <= 999999.99)),
  visible             boolean        not null default true,
  orden               integer        not null default 0,
  created_at          timestamptz    not null default now(),
  constraint galeria_trabajos_precio_coherente check (
    (tipo_precio = 'COTIZAR' and precio is null)
    or (tipo_precio in ('FIJO', 'DESDE') and precio is not null and precio > 0)
  )
);

comment on table public.galeria_trabajos is
  'Galería pública de trabajos realizados por el local (mig. 211). Acceso vía service_role.';

create index if not exists galeria_trabajos_restaurante_idx
  on public.galeria_trabajos (restaurant_id, visible, orden asc, created_at desc);

create table if not exists public.encargo_pedidos (
  id                    uuid           primary key default gen_random_uuid(),
  token                 uuid           not null unique default gen_random_uuid(),
  restaurant_id         uuid           not null references public.restaurants(id) on delete cascade,
  folio                 integer        not null check (folio >= 1),
  origen                text           not null check (origen in ('TRABAJO', 'IDEA', 'CATALOGO')),
  trabajo_id            uuid           references public.galeria_trabajos(id) on delete set null,
  producto_id           uuid           references public.products(id) on delete set null,
  titulo_referencia     text           not null check (char_length(titulo_referencia) between 2 and 140),
  imagen_referencia     text           check (imagen_referencia is null or char_length(imagen_referencia) <= 600),
  cliente_nombre        text           not null check (char_length(cliente_nombre) between 2 and 100),
  cliente_telefono      text           not null check (char_length(cliente_telefono) between 6 and 30),
  tipo_entrega          text           not null default 'PICKUP' check (tipo_entrega in ('PICKUP', 'DELIVERY')),
  direccion_entrega     text           check (direccion_entrega is null or char_length(direccion_entrega) <= 300),
  fecha_entrega         date           not null,
  hora_entrega          text           check (hora_entrega is null or char_length(hora_entrega) <= 30),
  porciones             text           check (porciones is null or char_length(porciones) <= 60),
  detalles_cliente      text           check (detalles_cliente is null or char_length(detalles_cliente) <= 800),
  fotos_referencia      text[]         not null default '{}' check (coalesce(array_length(fotos_referencia, 1), 0) <= 2),
  estado                text           not null default 'POR_COTIZAR'
                                       check (estado in ('POR_COTIZAR', 'COTIZADO', 'CONFIRMADO', 'ENTREGADO', 'DESCARTADO')),
  precio_sugerido       numeric(10,2)  check (precio_sugerido is null or (precio_sugerido >= 0 and precio_sugerido <= 999999.99)),
  precio_acordado       numeric(10,2)  check (precio_acordado is null or (precio_acordado >= 0 and precio_acordado <= 999999.99)),
  nota_restaurante      text           check (nota_restaurante is null or char_length(nota_restaurante) <= 500),
  anticipo_recibido     boolean        not null default false,
  cotizado_at           timestamptz,
  confirmado_at         timestamptz,
  entregado_at          timestamptz,
  publicado_galeria_id  uuid           references public.galeria_trabajos(id) on delete set null,
  created_at            timestamptz    not null default now(),
  unique (restaurant_id, folio)
);

comment on table public.encargo_pedidos is
  'Solicitudes y agenda de encargos con seguimiento por token (mig. 211). Acceso vía service_role.';

create index if not exists encargo_pedidos_agenda_idx
  on public.encargo_pedidos (restaurant_id, estado, fecha_entrega asc);

create index if not exists encargo_pedidos_cupo_idx
  on public.encargo_pedidos (restaurant_id, fecha_entrega)
  where estado in ('CONFIRMADO', 'ENTREGADO');

-- RLS encendido + regla restrictiva obligatoria de segundo factor (mig. 137)
alter table public.encargo_ajustes enable row level security;
alter table public.galeria_trabajos enable row level security;
alter table public.encargo_pedidos enable row level security;

revoke all on public.encargo_ajustes, public.galeria_trabajos, public.encargo_pedidos from anon, authenticated;
grant select, insert, update, delete on public.encargo_ajustes, public.galeria_trabajos, public.encargo_pedidos to service_role;

drop policy if exists super_admin_segundo_factor on public.encargo_ajustes;
create policy super_admin_segundo_factor on public.encargo_ajustes
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));

drop policy if exists super_admin_segundo_factor on public.galeria_trabajos;
create policy super_admin_segundo_factor on public.galeria_trabajos
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));

drop policy if exists super_admin_segundo_factor on public.encargo_pedidos;
create policy super_admin_segundo_factor on public.encargo_pedidos
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
