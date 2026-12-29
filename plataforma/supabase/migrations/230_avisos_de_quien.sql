-- ============================================================
--  230 · De quién es cada aparato que recibe avisos
--  ------------------------------------------------------------
--  `push_subscriptions` solo guardaba el restaurante: al quitar a alguien
--  del equipo, su teléfono seguía recibiendo los pedidos, con el nombre
--  del cliente. Con el dueño de la suscripción, borrar la cuenta la quita
--  en cascada y retirar el acceso la borra desde el código.
--
--  Las que ya existen quedan sin dueño hasta que ese aparato vuelva a
--  abrir el panel.
--
--  El código funciona antes y después de aplicarla. Se puede aplicar antes
--  del despliegue.
-- ============================================================

alter table public.push_subscriptions
  add column if not exists user_id uuid references public.profiles(id) on delete cascade;

comment on column public.push_subscriptions.user_id is
  'Quién activó los avisos en este aparato (mig. 230). Null: anterior a la 230.';

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);
