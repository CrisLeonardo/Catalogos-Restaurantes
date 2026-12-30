-- 238_lectura_de_lo_mio_una_vez.sql
-- ============================================================
-- «¿QUÉ LOCALES SON MÍOS?» SE PREGUNTA UNA VEZ, NO POR CADA FILA
-- ------------------------------------------------------------
-- Las reglas de lectura llamaban a `is_member_of(restaurant_id)` y a
-- `is_my_group_branch(restaurant_id)` por CADA fila de la tabla, las de todos
-- los restaurantes incluidas. Con 27 000 pedidos en total, una sola consulta
-- sin filtro de cualquier persona con sesión ocupaba la base de 5 a 8
-- segundos (prueba de fuego 2026-12-29).
--
-- Dos funciones devuelven la lista completa y la regla compara contra ella.
-- Quién ve qué NO cambia: son las mismas dos condiciones, y la prueba 238 las
-- compara persona por persona y local por local. Solo se tocan las tablas que
-- crecen con el uso; las demás se quedan como están.
--
-- ORDEN: en cualquier momento. Se puede correr más de una vez.
-- ============================================================

begin;

create or replace function public.leogin_locales_de_mi_equipo()
returns uuid[]
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(array_agg(m.restaurant_id), '{}')
    from public.restaurant_members m
   where m.user_id = auth.uid() and m.status = 'active';
$$;

create or replace function public.leogin_locales_de_mi_grupo()
returns uuid[]
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(array_agg(r.id), '{}')
    from public.restaurants r
   where r.organization_id = public.get_my_org_id();
$$;

comment on function public.leogin_locales_de_mi_equipo() is
  'Los locales donde quien consulta es miembro activo: is_member_of() para todos a la vez. La usan las reglas RLS.';
comment on function public.leogin_locales_de_mi_grupo() is
  'Los locales del grupo de quien consulta: is_my_group_branch() para todos a la vez. La usan las reglas RLS.';

revoke all on function public.leogin_locales_de_mi_equipo() from public, anon;
revoke all on function public.leogin_locales_de_mi_grupo() from public, anon;
grant execute on function public.leogin_locales_de_mi_equipo() to authenticated, service_role;
grant execute on function public.leogin_locales_de_mi_grupo() to authenticated, service_role;

-- Pedidos: leer y escribir.
alter policy orders_member on public.orders
  using (restaurant_id = any ((select public.leogin_locales_de_mi_equipo())::uuid[]))
  with check (restaurant_id = any ((select public.leogin_locales_de_mi_equipo())::uuid[]));
alter policy orders_group_owner on public.orders
  using (restaurant_id = any ((select public.leogin_locales_de_mi_grupo())::uuid[]))
  with check (restaurant_id = any ((select public.leogin_locales_de_mi_grupo())::uuid[]));

-- Sus líneas.
alter policy "order_items_member (lectura)" on public.order_items
  using (exists (select 1 from public.orders o where o.id = order_items.order_id
                 and o.restaurant_id = any ((select public.leogin_locales_de_mi_equipo())::uuid[])));
alter policy "order_items_group_owner (lectura)" on public.order_items
  using (exists (select 1 from public.orders o where o.id = order_items.order_id
                 and o.restaurant_id = any ((select public.leogin_locales_de_mi_grupo())::uuid[])));

-- Lo demás que crece con el uso, todo de solo lectura.
do $$
declare t text;
begin
  foreach t in array array['page_visits', 'customers', 'loyalty_accounts', 'loyalty_transactions', 'stock_movements', 'order_ratings']
  loop
    execute format('alter policy %I on public.%I using (restaurant_id = any ((select public.leogin_locales_de_mi_equipo())::uuid[]))', t || '_member (lectura)', t);
    execute format('alter policy %I on public.%I using (restaurant_id = any ((select public.leogin_locales_de_mi_grupo())::uuid[]))', t || '_group_owner (lectura)', t);
  end loop;

  -- Cobros y mesas preguntaban además por el perfil de casa en cada fila.
  foreach t in array array['order_payments', 'table_sessions']
  loop
    execute format($p$alter policy %I on public.%I using (
      restaurant_id = any ((select public.leogin_locales_de_mi_equipo())::uuid[])
      or restaurant_id = (select p.restaurant_id from public.profiles p where p.id = auth.uid())
      or (select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'SUPER_ADMIN')))$p$,
      'staff can manage ' || t || ' (lectura)', t);
  end loop;
end $$;

commit;
