-- ============================================================
-- 219 · Índices de los pedidos vivos
-- ------------------------------------------------------------
-- Auditoría: docs/auditorias/AUDITORIA_PEDIDOS_PROFESIONAL_2026-12-12.md (P2, §6)
--
-- Tres lecturas de las pantallas en vivo recorrían el historial entero de
-- pedidos del restaurante para quedarse con un puñado (medido en local con
-- EXPLAIN ANALYZE): los activos de Pedidos, Mesas y Tomar pedido (3.037
-- filas leídas para 6), la rotación de mesas de hoy (2.843 para 3) y las
-- salidas recientes de Cocina (3.024 para 0). Hoy cuestan 1,5–10 ms, pero
-- crecen con cada pedido que se cierra.
--
-- Índices parciales: solo guardan las filas que esas lecturas buscan, así
-- que pesan poco y no estorban al insertar.
--
-- Sin `concurrently`: la tabla es pequeña, el bloqueo dura milisegundos y
-- así la migración corre igual que las demás, dentro de su transacción.
-- No depende del orden respecto al despliegue del código.
-- ============================================================

begin;

-- Pedidos ahora, Mesas, Tomar pedido y Cocina: lo que sigue abierto.
create index if not exists orders_vivos_idx
  on public.orders (restaurant_id, created_at)
  where status not in ('DELIVERED', 'CANCEL');

-- Rotación de mesas de hoy (`lib/db/orders.ts`, entregados desde una hora).
create index if not exists orders_entregados_idx
  on public.orders (restaurant_id, delivered_at)
  where status = 'DELIVERED';

-- Cocina: salidas recientes.
create index if not exists orders_cocina_salida_idx
  on public.orders (restaurant_id, cocina_salida_at)
  where cocina_salida_at is not null;

-- Cocina: anulados recientes.
create index if not exists orders_anulados_idx
  on public.orders (restaurant_id, cancelled_at)
  where status = 'CANCEL';

commit;
