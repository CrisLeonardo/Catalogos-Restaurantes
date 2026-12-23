/* ============================================================
   PEDIDOS ANTERIORES DE LA DEMO (correcciones dic-2026, D12-03)
   ------------------------------------------------------------
   Salen de la carta que se está enseñando (la de Rincón 502 en la
   base o la copia fija), así que «Pedir de nuevo» siempre encuentra
   los platillos y el total es la suma de sus precios de hoy.
   ============================================================ */

import { isUnavailable, type AvailabilityFields } from '@/lib/product-availability';
import { grupoEsObligatorio } from '@/lib/menu/opciones';
import type { LineaAnterior } from '@/lib/menu/pedir-de-nuevo';
import type { OrderItemOption, OrderStatus, ProductOptionGroup } from '@/types';

type Producto = { id: string; name: string; price: number; options?: ProductOptionGroup[] | null } & AvailabilityFields;

export interface PedidoAnteriorDemo {
  id: string;
  orderNumber: string;
  diasAtras: number;
  orderType: 'PICKUP' | 'DELIVERY' | 'DINE_IN';
  status: OrderStatus;
  total: number;
  items: LineaAnterior[];
}

/** Cada renglón: cantidad y nombres en orden de preferencia. */
const GUION: Array<Omit<PedidoAnteriorDemo, 'total' | 'items'> & { platos: Array<[number, string[]]> }> = [
  { id: 'demo-hist-1', orderNumber: 'ORD-0114', diasAtras: 4, orderType: 'PICKUP', status: 'DELIVERED',
    platos: [[1, ['Rincón Clásica']], [1, ['Papas a la Francesa con Queso', 'Papas con Queso']], [1, ['Limonada con Menta']]] },
  { id: 'demo-hist-2', orderNumber: 'ORD-0097', diasAtras: 11, orderType: 'DINE_IN', status: 'SERVED',
    platos: [[2, ['Doble Bacon']], [1, ['Aros de Cebolla', 'Alitas BBQ']]] },
];

/** Lo mínimo para poder pedirlo: la primera opción de cada grupo obligatorio. */
function opcionesBase(p: Producto): OrderItemOption[] {
  return (p.options ?? []).filter((g) => g.type !== 'combo' && grupoEsObligatorio(g)).flatMap((g) => {
    const n = g.type === 'multi' ? Math.max(1, g.min ?? 1) : 1;
    return g.choices.slice(0, n).map((c) => ({ group: g.name, choice: c.name, priceDelta: Number(c.priceDelta) || 0 }));
  });
}

export function pedidosAnterioresDemo(productos: readonly Producto[]): PedidoAnteriorDemo[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const disponibles = productos.filter((p) => !isUnavailable(p) && Number(p.price) > 0);
  return GUION.map(({ platos, ...pedido }) => {
    let total = 0;
    const items = platos.flatMap(([quantity, nombres]) => {
      const p = nombres.map((n) => disponibles.find((x) => norm(x.name) === norm(n))).find(Boolean);
      if (!p) return [];
      const options = opcionesBase(p);
      total += quantity * (Number(p.price) + options.reduce((s, o) => s + o.priceDelta, 0));
      return [{ productId: p.id, name: p.name, quantity, options }];
    });
    return { ...pedido, total, items };
  }).filter((p) => p.items.length > 0);
}
