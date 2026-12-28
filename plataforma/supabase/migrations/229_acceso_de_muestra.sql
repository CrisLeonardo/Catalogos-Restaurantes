-- ============================================================
--  229 · El acceso de cada carta de muestra
--  ------------------------------------------------------------
--  Para enseñarle a un negocio su panel en vivo, cada carta de muestra
--  tiene un usuario «demo» y su contraseña. El super admin necesita
--  volver a verla (en Ventas y en su Excel), así que se guarda tal cual:
--  es la llave de una demostración, sin datos de nadie, y se borra junto
--  con la cuenta cuando el negocio pasa a ser cliente.
--
--  Solo service_role, desde el super admin. Ni un restaurante ni un
--  visitante la pueden leer.
--
--  Aplicar ANTES de desplegar el código. El código viejo no la usa.
-- ============================================================

create table if not exists public.accesos_de_muestra (
  restaurant_id uuid        primary key references public.restaurants(id) on delete cascade,
  user_id       uuid        not null unique references auth.users(id) on delete cascade,
  clave         text        not null check (char_length(clave) between 8 and 40),
  creado_en     timestamptz not null default now()
);
comment on table public.accesos_de_muestra is
  'La contraseña del usuario «demo» de cada carta de muestra (mig. 229). Solo el super admin.';

alter table public.accesos_de_muestra enable row level security;
drop policy if exists super_admin_segundo_factor on public.accesos_de_muestra;
create policy super_admin_segundo_factor on public.accesos_de_muestra
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.accesos_de_muestra from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.accesos_de_muestra to service_role;
