-- ============================================================
--  227 · Seguridad y estado del sistema en el super admin
--  ------------------------------------------------------------
--    1. Ver dónde está abierta la sesión del super admin y cerrar las
--       que no reconozca. Vive en auth.sessions, que la API no enseña.
--       super_aparatos anota desde qué aparato se usa cada una: Supabase
--       solo ve al servidor de Leogin, que es quien abre la sesión.
--    2. Ver qué cuentas tienen control total y si ya pusieron su segundo
--       paso, y quitarle el control a una. Nunca a uno mismo.
--    3. Saber cuándo corrió por última vez cada tarea programada y si
--       falló: hasta ahora una tarea detenida no se notaba.
--
--  Solo service_role. Las que tocan sesiones comprueban aquí dentro que
--  la cuenta sea de super admin: con ellas no se puede cerrar la sesión
--  de un cliente.
--
--  Aplicar ANTES de desplegar el código. El código viejo no la usa.
-- ============================================================

-- 1 · Sesiones ────────────────────────────────────────────────
create table if not exists public.super_aparatos (
  sesion   uuid        primary key references auth.sessions(id) on delete cascade,
  aparato  text        not null check (char_length(aparato) <= 120),
  ip       text        check (char_length(ip) <= 64),
  visto_en timestamptz not null default now()
);
comment on table public.super_aparatos is
  'Desde qué aparato se usa cada sesión de super admin (mig. 227). Se borra con la sesión.';
alter table public.super_aparatos enable row level security;
drop policy if exists super_admin_segundo_factor on public.super_aparatos;
create policy super_admin_segundo_factor on public.super_aparatos
  as restrictive for all to authenticated
  using ((select public.leogin_sesion_con_segundo_factor()))
  with check ((select public.leogin_sesion_con_segundo_factor()));
revoke all on public.super_aparatos from public, anon, authenticated, service_role;
grant select, insert, update on public.super_aparatos to service_role;

create or replace function public.leogin_super_sesiones(p_usuario uuid)
returns table (id uuid, creada_en timestamptz, usada_en timestamptz, aparato text, ip text)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.created_at,
         greatest(a.visto_en, s.refreshed_at at time zone 'utc', s.created_at), a.aparato, a.ip
    from auth.sessions s
    join public.profiles p on p.id = s.user_id and p.role = 'SUPER_ADMIN'
    left join public.super_aparatos a on a.sesion = s.id
   where s.user_id = p_usuario and (s.not_after is null or s.not_after > now())
   order by 3 desc;
$$;
revoke execute on function public.leogin_super_sesiones(uuid) from public, anon, authenticated;
grant  execute on function public.leogin_super_sesiones(uuid) to service_role;

create or replace function public.leogin_super_cerrar_sesiones(p_usuario uuid, p_sesiones uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_cuantas integer;
begin
  if not exists (select 1 from public.profiles where id = p_usuario and role = 'SUPER_ADMIN') then
    raise exception 'Esa cuenta no es de super admin.' using errcode = '42501';
  end if;
  -- Los refresh tokens se van con ella (llave foránea en cascada).
  delete from auth.sessions where user_id = p_usuario and id = any (p_sesiones);
  get diagnostics v_cuantas = row_count;
  return v_cuantas;
end;
$$;
revoke execute on function public.leogin_super_cerrar_sesiones(uuid, uuid[]) from public, anon, authenticated;
grant  execute on function public.leogin_super_cerrar_sesiones(uuid, uuid[]) to service_role;

-- 2 · Cuentas con control total ───────────────────────────────
create or replace function public.leogin_super_cuentas()
returns table (id uuid, correo text, entro_en timestamptz, telefonos integer, sesiones integer)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.email::text, u.last_sign_in_at,
         (select count(*)::integer from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'),
         (select count(*)::integer from auth.sessions s where s.user_id = u.id and (s.not_after is null or s.not_after > now()))
    from auth.users u
    join public.profiles p on p.id = u.id
   where p.role = 'SUPER_ADMIN'
   order by u.created_at;
$$;
revoke execute on function public.leogin_super_cuentas() from public, anon, authenticated;
grant  execute on function public.leogin_super_cuentas() to service_role;

-- La cuenta no se borra: queda como la de cualquiera que se registró y aún
-- no tiene restaurante.
create or replace function public.leogin_super_quitar_control(p_actor uuid, p_objetivo uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_correo text;
begin
  if p_actor = p_objetivo then
    raise exception 'No puedes quitarte el control a ti mismo.' using errcode = '42501';
  end if;
  -- Dos a la vez podrían quitarse el control uno al otro y no quedar nadie.
  perform pg_advisory_xact_lock(hashtext('leogin_super_quitar_control'));
  if not exists (select 1 from public.profiles where id = p_actor and role = 'SUPER_ADMIN') then
    raise exception 'Solo quien tiene control total puede quitarlo.' using errcode = '42501';
  end if;

  select u.email into v_correo from auth.users u where u.id = p_objetivo;
  update public.profiles
     set role = 'RESTAURANT_OWNER', full_name = coalesce(nullif(split_part(v_correo, '@', 1), ''), 'Sin nombre')
   where id = p_objetivo and role = 'SUPER_ADMIN';
  if not found then
    raise exception 'Esa cuenta ya no tiene control total.' using errcode = 'P0002';
  end if;
  delete from auth.sessions where user_id = p_objetivo;
  delete from public.super_push_subscriptions where user_id = p_objetivo;
  return v_correo;
end;
$$;
revoke execute on function public.leogin_super_quitar_control(uuid, uuid) from public, anon, authenticated;
grant  execute on function public.leogin_super_quitar_control(uuid, uuid) to service_role;

-- 3 · Tareas programadas ──────────────────────────────────────
-- Con SQL dinámico: en una base sin pg_cron (la de pruebas) no hay tablas
-- que leer y la función debe crearse igual.
create or replace function public.leogin_super_tareas()
returns table (nombre text, horario text, activa boolean, corrio_en timestamptz, bien boolean, mensaje text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if to_regclass('cron.job') is null or to_regclass('cron.job_run_details') is null then return; end if;
  return query execute $q$
    select j.jobname::text, j.schedule::text, j.active, u.start_time,
           case when u.status = 'succeeded' then true when u.status = 'failed' then false end,
           case when u.status = 'failed' then left(u.return_message, 200) end
      from cron.job j
      left join lateral (
        select d.start_time, d.status, d.return_message
          from cron.job_run_details d
         where d.jobid = j.jobid and d.status in ('succeeded', 'failed')
         order by d.runid desc limit 1
      ) u on true
     where j.jobname is not null
     order by j.jobname
  $q$;
end;
$$;
revoke execute on function public.leogin_super_tareas() from public, anon, authenticated;
grant  execute on function public.leogin_super_tareas() to service_role;
