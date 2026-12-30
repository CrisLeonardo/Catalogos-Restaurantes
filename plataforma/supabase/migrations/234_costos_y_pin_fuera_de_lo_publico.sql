-- 234_costos_y_pin_fuera_de_lo_publico.sql
-- ============================================================
-- LA LLAVE PÚBLICA YA NO LEE COSTOS, EXISTENCIAS NI EL PIN DE ENTRADA
-- ------------------------------------------------------------
-- La carta se sirve desde el servidor, pero la llave anónima viaja en el
-- navegador y con ella se podía preguntar directo a la base. Las reglas
-- dejaban leer la FILA entera de cualquier platillo visible y de cualquier
-- local activo: el costo, las existencias, el proveedor y la huella del PIN de
-- entrada (auditoría 2026-12-29). Lo mismo cualquier cuenta con sesión: el
-- dueño de un local leía los costos del de enfrente.
--
--   · Sin sesión: solo las columnas que la carta ya enseña.
--   · Con sesión: solo lo de sus propios locales (las reglas de miembro,
--     dueño de grupo y super admin no cambian).
--
-- ORDEN: DESPUÉS de desplegar el código de la misma entrega. El código
-- anterior leía la carta con la sesión de quien la abre: con esta migración
-- puesta, un dueño con sesión que abriera la carta de otro local vería «no
-- existe». El código nuevo la lee con la llave de servicio.
--
-- Se puede correr más de una vez.
-- ============================================================

begin;

-- ── Platillos ───────────────────────────────────────────────
drop policy if exists products_select_available on public.products;
create policy products_select_available on public.products
  for select to anon using (is_active = true);

revoke select on public.products from anon;
grant select (
  id, restaurant_id, category_id, name, description, price, image_url, tags,
  is_available, sort_order, created_at, icon, options, is_active,
  unavailable_at, loyalty_points, dietary_tags, name_en, description_en,
  updated_at, vuelve_at
) on public.products to anon;

-- ── Restaurantes ────────────────────────────────────────────
drop policy if exists restaurants_select_active on public.restaurants;
create policy restaurants_select_active on public.restaurants
  for select to anon using (status = 'active');

revoke select on public.restaurants from anon;
grant select (
  id, slug, name, tagline, status, whatsapp_number, address, timezone, hours,
  hour_exceptions, orders_paused, orders_paused_until, pause_message,
  menu_languages, location_lat, location_lng, delivery_radius_km,
  delivery_zones, google_review_url
) on public.restaurants to anon;

commit;
