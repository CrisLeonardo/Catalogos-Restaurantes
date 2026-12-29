-- ============================================================
-- 232 · El PIN con el que el dueño desbloquea su pantalla
-- ------------------------------------------------------------
-- El equipo desbloquea con su PIN de entrar (staff_pins). El dueño no tiene
-- uno, y ahí no puede ir: aparecería en «¿Quién eres?». Esta tabla solo sirve
-- para quitar el bloqueo de una sesión que ya está abierta; no abre ninguna.
-- ============================================================

create table if not exists public.pins_de_bloqueo (
  user_id         uuid        primary key references auth.users(id) on delete cascade,
  pin_hash        text        not null,
  pin_salt        text        not null,
  failed_attempts int         not null default 0,
  locked_until    timestamptz,
  updated_at      timestamptz not null default now()
);
comment on table public.pins_de_bloqueo is
  'PIN de desbloqueo de quien no tiene PIN de equipo (mig. 232). Solo el servidor.';

alter table public.pins_de_bloqueo enable row level security;
drop policy if exists super_admin_segundo_factor on public.pins_de_bloqueo;
create policy super_admin_segundo_factor on public.pins_de_bloqueo
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.pins_de_bloqueo from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.pins_de_bloqueo to service_role;
