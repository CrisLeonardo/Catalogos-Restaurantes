-- La vista histórica agrega ventas por restaurante y su propietario es postgres.
-- Conserva la consulta para el servidor y aplica los permisos del rol que la usa.
alter view public.restaurant_gmv_current_month set (security_invoker = true);
revoke all on public.restaurant_gmv_current_month from public, anon, authenticated;
grant select on public.restaurant_gmv_current_month to service_role;
