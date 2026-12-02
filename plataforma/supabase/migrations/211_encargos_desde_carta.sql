-- Encargos con fecha a convenir. Las solicitudes personales se leen y
-- modifican desde el servidor después de comprobar el permiso de la sucursal.
alter table public.restaurants add column if not exists encargos_activos boolean not null default false;

create table if not exists public.encargo_trabajos (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 100),
  descripcion text not null default '' check (char_length(descripcion) <= 240),
  imagen_url text not null,
  publicado boolean not null default true,
  creado_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create table if not exists public.encargo_solicitudes (
  id uuid primary key,
  referencia bigint generated always as identity unique,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  trabajo_id uuid,
  trabajo_nombre text not null,
  fecha date not null,
  cantidad integer not null check (cantidad between 1 and 9999),
  nombre text not null check (char_length(nombre) between 1 and 80),
  telefono text not null check (telefono ~ '^[0-9]{8,15}$'),
  detalles text not null check (char_length(detalles) <= 500),
  creado_at timestamptz not null default now(),
  confirmado_at timestamptz,
  foreign key (restaurant_id, trabajo_id) references public.encargo_trabajos(restaurant_id, id),
  check (trabajo_id is not null or char_length(detalles) > 0)
);

create index if not exists encargo_trabajos_carta_idx
  on public.encargo_trabajos (restaurant_id, creado_at desc) where publicado;
create index if not exists encargo_solicitudes_panel_idx
  on public.encargo_solicitudes (restaurant_id, creado_at desc, referencia desc);

alter table public.encargo_trabajos enable row level security;
alter table public.encargo_solicitudes enable row level security;
revoke all on public.encargo_trabajos, public.encargo_solicitudes from anon, authenticated;
grant select, insert, update, delete on public.encargo_trabajos, public.encargo_solicitudes to service_role;
grant usage, select on sequence public.encargo_solicitudes_referencia_seq to service_role;
