import { mesaDeFila, direccionDeMesa } from '@/lib/mesa';
import { stageClock } from '@/lib/order-status';
import { nombreConGrupo } from '@/lib/pedido-grupo';
import type { OrderStatus } from '@/types';

type PedidoParaNombrar = {
  order_type: string;
  customer_name?: string | null;
  address?: string | null;
  table_number?: number | null;
  delivery_zone?: string | null;
  waiter_name?: string | null;
  /** Un pedido entre amigos (223) se llama «Marcos y 2 más». */
  items?: readonly { persona?: string | null }[] | null;
};

const TIPO: Record<string, { icono: string; texto: string }> = {
  DINE_IN: { icono: 'utensils', texto: 'Comer en local' },
  PICKUP: { icono: 'bag', texto: 'Para llevar' },
  DELIVERY: { icono: 'truck', texto: 'A domicilio' },
};

/**
 * Cómo se llama un pedido en Ahora y en Cocina.
 *
 * El número (#128) sirve para buscar, no para atender: lo que se grita en el
 * pase es «la 4» o «lo de Carlos». Ese nombre va grande (`titulo`) y debajo
 * lo que falta para no confundirlo (`detalle`), sin repetir nada: una mesa ya
 * dice que comen aquí.
 */
export function quienDePedido(o: PedidoParaNombrar): { titulo: string; detalle: string[]; icono: string; tipo: string } {
  const { icono, texto } = TIPO[o.order_type] ?? TIPO.PICKUP;
  const mesa = o.order_type === 'DINE_IN' ? mesaDeFila(o) : null;
  // El nombre de un pedido de mesa puede traer la mesa en que se tomó
  // («Mesa 1 · Kevin»). Si la cuenta se movió, diría dos mesas distintas.
  const cliente = (mesa != null ? o.customer_name?.replace(/^\s*mesa\s+\d+\s*(?:·\s*)?/i, '') : o.customer_name)?.trim() || null;
  const nombre = cliente && nombreConGrupo(cliente, o.items);
  const titulo = mesa != null ? direccionDeMesa(mesa) : nombre ?? texto;
  const detalle = [
    mesa == null ? texto : null,
    mesa != null ? nombre : null,
    o.waiter_name?.trim() || (mesa != null ? 'Pidió por QR' : null),
    o.order_type === 'DELIVERY' ? o.delivery_zone?.trim() : null,
  ].filter((d, i, todos): d is string => !!d && d !== titulo && todos.indexOf(d) === i);
  return { titulo, detalle, icono, tipo: texto };
}

export type NivelTiempo = 'bien' | 'aviso' | 'tarde';

/**
 * Cuánto lleva un pedido en su etapa, medido contra el límite de ESA etapa
 * (un pedido nuevo se pasa a los 5 min; uno en cocina, al límite del local).
 * `proporcion` = 1 justo en el límite.
 */
export function tiempoEnEtapa(
  o: { status: OrderStatus; created_at: string; accepted_at: string | null; ready_at: string | null },
  now: number | null,
  amarilloMin: number,
  rojoMin: number,
): { ms: number; proporcion: number; nivel: NivelTiempo; desde: string } | null {
  const reloj = stageClock(o, amarilloMin, rojoMin);
  if (!reloj || now == null) return null;
  const ms = Math.max(0, now - new Date(reloj.since).getTime());
  const min = ms / 60000;
  const nivel: NivelTiempo = min >= reloj.redMin ? 'tarde' : min >= reloj.yellowMin ? 'aviso' : 'bien';
  return { ms, proporcion: reloj.redMin > 0 ? min / reloj.redMin : 0, nivel, desde: reloj.since };
}
