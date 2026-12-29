-- ============================================================
--  231 · Sacar a alguien del equipo de donde tenga la sesión abierta
--  ------------------------------------------------------------
--  Las sesiones ya no vencen solas (decisión del dueño, 2026-12-28). Antes,
--  quien sabía un PIN viejo salía a las 12 horas como mucho; ahora hay que
--  cerrarlo al quitar o cambiar el PIN. Vive en auth.sessions, que la API no
--  enseña.
--
--  Solo service_role: la acción del servidor ya comprobó que quien la pide
--  administra a esa persona.
--
--  Aplicar ANTES de desplegar el código. El código viejo no la usa; sin ella,
--  el nuevo funciona pero no cierra esas sesiones.
-- ============================================================

create or replace function public.leogin_cerrar_sesiones_de(p_usuario uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_cerradas integer;
begin
  -- El control total se administra aparte (migración 227).
  if exists (select 1 from public.profiles where id = p_usuario and role = 'SUPER_ADMIN') then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  delete from auth.sessions where user_id = p_usuario;
  get diagnostics v_cerradas = row_count;
  return v_cerradas;
end;
$$;
revoke execute on function public.leogin_cerrar_sesiones_de(uuid) from public, anon, authenticated;
grant  execute on function public.leogin_cerrar_sesiones_de(uuid) to service_role;
