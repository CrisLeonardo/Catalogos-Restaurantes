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
