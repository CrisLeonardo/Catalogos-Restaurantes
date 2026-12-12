import { mesaDeFila, direccionDeMesa } from '@/lib/mesa';
import { shortOrderNumber } from '@/lib/order-number';
import { stageClock } from '@/lib/order-status';
import type { OrderStatus } from '@/types';

type PedidoParaNombrar = {
  order_type: string;
  order_number?: string | number | null;
  customer_name?: string | null;
  address?: string | null;
  table_number?: number | null;
  delivery_zone?: string | null;
};

function primerNombre(nombre: string | null | undefined): string | null {
  const n = nombre?.trim().split(/\s+/)[0];
  return n ? n : null;
}

/**
 * Cómo se llama un pedido en la comanda (regla R4: nombre grande).
 *
 * El número (#128) sirve para buscar, no para atender: lo que se grita en el
 * pase es «la 4» o «lo de Carlos». `titulo` va grande; `corto` cabe en una
 * marca del riel.
 */
export function quienDePedido(o: PedidoParaNombrar): { titulo: string; corto: string } {
  const numero = o.order_number != null ? shortOrderNumber(String(o.order_number)) : '';
  if (o.order_type === 'DINE_IN') {
    const mesa = mesaDeFila(o);
    if (mesa != null) return { titulo: direccionDeMesa(mesa), corto: `M${mesa}` };
    return { titulo: 'Comer en local', corto: numero || 'Local' };
  }
  const nombre = primerNombre(o.customer_name);
  if (o.order_type === 'PICKUP') {
    return { titulo: nombre ? `Para llevar · ${nombre}` : 'Para llevar', corto: nombre ?? (numero || 'Llevar') };
  }
  const zona = o.delivery_zone?.trim() || null;
  const donde = zona ?? nombre;
  /* En el riel cabe una palabra: el nombre del cliente antes que una zona
     larga («Colonias cercanas»). */
  return { titulo: donde ? `A domicilio · ${donde}` : 'A domicilio', corto: nombre ?? zona ?? (numero || 'A domicilio') };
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
