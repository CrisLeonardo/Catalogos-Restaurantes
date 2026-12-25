-- ============================================================
--  225 · Control del super admin
--  ------------------------------------------------------------
--    1. invoices: un cobro de Leogin ya no se borra, se ANULA, con su
--       motivo, quién y cuándo. Antes «Eliminar» quitaba la fila: no
--       quedaba rastro y el corte del día siguiente la volvía a crear.
--       La base también lo impide; borrar el restaurante entero sigue
--       llevándose sus cobros (que antes se copian a la bitácora,
--       lib/borrar-local.ts).
--    2. rate_limit_buckets: RLS encendida. Producción ya la tenía; la
--       migración 100 no, así que una base nueva nacía distinta.
--    3. super_revisiones: la revisión de cada hora (salud de los clientes,
--       avisos de cobro, pagos en línea) la pide la propia base con un
--       pase de un solo uso que vence a los 10 minutos. No hay ninguna
--       clave que guardar ni copiar. De paso queda escrito cuándo corrió
--       y cómo le fue.
--       Nace APAGADA: no llama a nadie hasta que el super admin la enciende
--       desde el panel, que es cuando se guarda la dirección.
--
--  Aplicar ANTES de desplegar el código. El código viejo sigue
--  funcionando con ella, salvo «Eliminar» un cobro, que dará error.
-- ============================================================

-- 1 · Anular en vez de borrar ─────────────────────────────────
alter table public.invoices
  add column if not exists anulado_en  timestamptz,
  add column if not exists anulado_por uuid references auth.users(id) on delete set null,
  add column if not exists anulado_motivo text;

alter table public.invoices drop constraint if exists invoices_anulado_con_motivo;
alter table public.invoices add constraint invoices_anulado_con_motivo
  check (anulado_en is null or (status = 'CANCELLED' and char_length(btrim(coalesce(anulado_motivo, ''))) between 3 and 200));

create or replace function public.leogin_cobro_no_se_borra()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- En cascada, el restaurante ya no está cuando le toca a sus cobros.
  if exists (select 1 from restaurants where id = old.restaurant_id) then
    raise exception 'Un cobro de Leogin no se borra: se anula con su motivo.' using errcode = 'LGP02';
  end if;
  return old;
end;
$$;
revoke execute on function public.leogin_cobro_no_se_borra() from public, anon, authenticated;

drop trigger if exists invoices_no_se_borra on public.invoices;
create trigger invoices_no_se_borra before delete on public.invoices
  for each row execute function public.leogin_cobro_no_se_borra();

-- 2 · Igual que producción ────────────────────────────────────
alter table public.rate_limit_buckets enable row level security;
revoke all on public.rate_limit_buckets from public, anon, authenticated;
drop policy if exists super_admin_segundo_factor on public.rate_limit_buckets;
create policy super_admin_segundo_factor on public.rate_limit_buckets
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));

-- 3 · La revisión de cada hora ────────────────────────────────
create table if not exists public.super_revisiones (
  id         uuid        primary key default gen_random_uuid(),
  -- La huella del pase, no el pase: leer la tabla no sirve para llamar.
  pase       text        not null unique,
  pedida_en  timestamptz not null default now(),
  usada_en   timestamptz,
  terminada_en timestamptz,
  bien       boolean,
  resultado  jsonb
);
create index if not exists super_revisiones_recientes on public.super_revisiones (pedida_en desc);
comment on table public.super_revisiones is
  'Cada revisión automática de Leogin: cuándo se pidió, cuándo corrió y cómo le fue (mig. 225).';

alter table public.super_revisiones enable row level security;
drop policy if exists super_admin_segundo_factor on public.super_revisiones;
create policy super_admin_segundo_factor on public.super_revisiones
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.super_revisiones from public, anon, authenticated, service_role;
grant select, update on public.super_revisiones to service_role;

create extension if not exists pg_net with schema extensions;

create or replace function public.leogin_pedir_revision()
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_url  text;
  v_pase text;
begin
  delete from super_revisiones where pedida_en < now() - interval '30 days';
  select nullif(btrim(value), '') into v_url from platform_settings where key = 'revision_url';
  if v_url is null then return 'apagada'; end if;
  -- Solo a un sitio con candado: el pase viaja en la petición.
  if v_url !~ '^https://[a-z0-9.-]+/api/cron/salud-clientes$' then return 'direccion-invalida'; end if;

  v_pase := encode(extensions.gen_random_bytes(32), 'hex');
  insert into super_revisiones (pase) values (encode(extensions.digest(v_pase, 'sha256'), 'hex'));
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_pase),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  return 'pedida';
end;
$$;
comment on function public.leogin_pedir_revision() is
  'Pide la revisión de cada hora con un pase de un solo uso (mig. 225). Sin platform_settings.revision_url no hace nada.';
revoke execute on function public.leogin_pedir_revision() from public, anon, authenticated;
grant  execute on function public.leogin_pedir_revision() to service_role;

-- Canjea el pase: devuelve la revisión solo la primera vez y a tiempo.
create or replace function public.leogin_usar_pase_de_revision(p_huella text)
returns uuid
language sql security definer set search_path = public
as $$
  update super_revisiones set usada_en = now()
   where pase = p_huella and usada_en is null and pedida_en > now() - interval '10 minutes'
  returning id;
$$;
revoke execute on function public.leogin_usar_pase_de_revision(text) from public, anon, authenticated;
grant  execute on function public.leogin_usar_pase_de_revision(text) to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('leogin-revision-de-cada-hora', '7 * * * *', 'select public.leogin_pedir_revision()');
  end if;
end;
$$;
