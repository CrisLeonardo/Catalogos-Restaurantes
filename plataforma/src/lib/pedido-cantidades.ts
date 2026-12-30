import type { OrderItem, OrderVoid } from '@/types';

/* Cuentas de un pedido que también se hacen en el navegador. Aparte de
   lib/db/orders.ts, que consulta la base: importar una función de allá mete el
   cliente de servicio en las pantallas (lib/solo-servidor.test.ts lo vigila). */

/** Unidades de un ítem que ya se anularon (suma de order_voids con ese item_id). */
export function voidedQuantity(item: OrderItem, voids: OrderVoid[]): number {
  return voids.reduce((s, v) => (v.item_id === item.id ? s + (v.quantity ?? 0) : s), 0);
}

/** Unidades de un ítem que quedan en pie (nunca negativo). */
export function remainingQuantity(item: OrderItem, voids: OrderVoid[]): number {
  return Math.max(0, item.quantity - voidedQuantity(item, voids));
}

/** Columnas de lo anulado para pedirlas junto al pedido. */
export const ANULADO = 'voids:order_voids(item_id, quantity)';

type Linea = { id?: unknown; quantity?: unknown; subtotal?: unknown };
type Anulada = { item_id: string | null; quantity: number | null };

/** Las líneas como quedaron: cada una sin las unidades anuladas, en cantidad y
    en importe, y fuera la que se anuló entera. Anular baja el total del pedido
    pero no toca la línea; sin esto el ticket decía «5x Limonada Q90.00» y abajo
    «TOTAL Q54.00» (auditoría 2026-12-29). */
export function lineasEnPie<T extends Linea>(items: T[] | null | undefined, voids: Anulada[] | null | undefined): T[] {
  if (!items?.length || !voids?.length) return items ?? [];
  const anuladas = new Map<string, number>();
  for (const v of voids) if (v.item_id) anuladas.set(v.item_id, (anuladas.get(v.item_id) ?? 0) + Number(v.quantity ?? 0));
  return items.flatMap((it) => {
    const menos = anuladas.get(String(it.id)) ?? 0;
    if (!menos) return [it];
    const habia = Number(it.quantity);
    const quedan = habia - menos;
    if (!(quedan > 0)) return [];
    const linea = { ...it, quantity: quedan };
    if (it.subtotal != null) linea.subtotal = Math.round((Number(it.subtotal) * quedan * 100) / habia) / 100;
    return [linea];
  });
}
