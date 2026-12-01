-- ============================================================
--  208 · Reseñas en Google desde la encuesta (30-nov-2026)
--  ------------------------------------------------------------
--  Maqueta aprobada: docs/diseno/MAQUETA_RESENAS_GOOGLE_2026-11-30.html
--
--  1. `restaurants.google_review_url`: el enlace de Google para pedir
--     reseñas («Pedir reseñas» del Perfil de Empresa). Al terminar la
--     encuesta, el comensal ve «Dejar una reseña en Google», sea cual
--     sea su calificación: Google prohíbe pedirlas solo a los contentos.
--  2. `order_ratings.abrio_google_at`: cuándo el comensal abrió ese
--     enlace desde la encuesta. No se sabe qué escribió en Google; solo
--     sirve para que el dueño vea cuántos lo abrieron.
--
--  El código funciona sin esta migración (no ofrece Google y no guarda
--  el enlace), así que se puede aplicar antes o después del despliegue.
--  Se puede repetir.
-- ============================================================

alter table public.restaurants
  add column if not exists google_review_url text;

alter table public.restaurants
  drop constraint if exists restaurants_google_review_url_valido;

-- Solo https y de largo sensato; el dominio (de Google) lo valida la app,
-- que es donde se puede explicar el error al dueño.
alter table public.restaurants
  add constraint restaurants_google_review_url_valido
  check (google_review_url is null
         or (google_review_url ~ '^https://' and length(google_review_url) <= 500));

alter table public.order_ratings
  add column if not exists abrio_google_at timestamptz;

create index if not exists order_ratings_abrio_google
  on public.order_ratings (restaurant_id, abrio_google_at)
  where abrio_google_at is not null;
