-- 235_fotos_solo_con_permiso.sql
-- ============================================================
-- LAS FOTOS DE LA CARTA SOLO LAS TOCA QUIEN PUEDE EDITARLA
-- ------------------------------------------------------------
-- La 142 dejó escribir en la carpeta del local a cualquiera cuyo perfil
-- apuntara a él, sin mirar el puesto. Con su propia sesión, un mesero o
-- alguien de cocina podía pedirle al almacén que borrara o cambiara el logo
-- y las fotos de los platillos (auditoría 2026-12-29). En pantalla no salía;
-- la petición directa sí pasaba.
--
-- Ahora manda solo `leogin_puede`: Catálogo (platillos, estados y encargos),
-- Personalizar (logo, ícono y fondo) o Lealtad (premios). El dueño, el dueño
-- del grupo y el super admin no pierden nada: esa función ya los incluye.
--
-- ORDEN: no depende del código; antes o después del despliegue.
-- Se puede correr más de una vez.
-- ============================================================

create or replace function public.leogin_puede_subir_foto(p_name text)
returns boolean
language sql
stable
set search_path = public
as $$
  select case
    when (string_to_array(p_name, '/'))[1] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.get_my_role() = 'SUPER_ADMIN'
    else
      public.leogin_puede(((string_to_array(p_name, '/'))[1])::uuid, 'catalogo', 'personalizar', 'loyalty')
  end;
$$;
