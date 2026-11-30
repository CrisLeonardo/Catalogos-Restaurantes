-- ============================================================
--  209 · Pedidos programados (30-nov-2026)
--  ------------------------------------------------------------
--  Maqueta aprobada: docs/diseno/MAQUETA_PEDIDOS_GUARDADOS_Y_PROGRAMADOS_2026-11-30.html
--
--  El cliente (en línea) o el cajero (mostrador, «¿Cuándo pasa?») dejan un
--  pedido para una hora. El pedido se crea en NEW y se queda «en espera»:
--  ni la cocina ni la impresora lo ven hasta `preparar_desde`. A esa hora,
--  si alguien del local ya lo aceptó, pasa solo a PREP e imprime su
--  comanda (lib/programados-servidor.ts, llamado desde el panel abierto y
--  desde el agente de la PC del local).
--
--  1. `restaurants.acepta_programados`: el interruptor del dueño. Apagado
--     de entrada (decisión del 30 de noviembre): nadie debe recibir
--     pedidos para mañana sin saberlo.
--  2. `orders.programado_para`: la hora a la que el cliente lo quiere.
--  3. `orders.preparar_desde`: cuándo pasa a cocina (la hora menos el
--     tiempo estimado del local, mínimo 20 minutos).
--  4. `orders.programado_aceptado_at`: cuándo lo aceptó el local. Un
--     programado sin aceptar llega a su hora como un pedido nuevo más.
--
--  El código funciona sin esta migración: no ofrece programar. Se aplica
--  antes o después del despliegue y se puede repetir.
-- ============================================================

alter table public.restaurants
  add column if not exists acepta_programados boolean not null default false;

alter table public.orders
  add column if not exists programado_para timestamptz,
  add column if not exists preparar_desde timestamptz,
  add column if not exists programado_aceptado_at timestamptz;

-- Los que esperan su hora: lo que recorre el panel cada minuto.
create index if not exists orders_programados_en_espera
  on public.orders (restaurant_id, preparar_desde)
  where programado_para is not null and status = 'NEW';
