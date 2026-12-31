/* ============================================================
   EJEMPLOS DE RINCÓN 502 EN LA WEB PÚBLICA (dic-2026, D12-13)
   ------------------------------------------------------------
   Los pedidos y premios que se enseñan en la portada, en
   /descargas y en la demo. Los totales se calculan: antes se
   escribían a mano y un mismo pedido tenía dos importes.
   Los precios se comparan con la carta en la prueba.
   ============================================================ */

import type { PublicReward } from '@/lib/db/loyalty';

export const PRECIOS_EJEMPLO = {
  'Rincón Clásica': 52,
  'Doble Bacon': 68,
  'Papas con Queso': 35,
  'Alitas BBQ': 55,
  'Nachos Supremos': 48,
  'Volcán de Chocolate': 32,
  'Limonada con Menta': 18,
} as const;

export type PlatoEjemplo = keyof typeof PRECIOS_EJEMPLO;

interface PedidoEjemplo { lugar: string; platos: ReadonlyArray<readonly [number, PlatoEjemplo]> }

export const PEDIDOS_EJEMPLO = {
  127: { lugar: 'Mesa 1', platos: [[3, 'Alitas BBQ']] },
  128: { lugar: 'Mesa 4', platos: [[2, 'Rincón Clásica'], [1, 'Papas con Queso']] },
  129: { lugar: 'Para llevar', platos: [[1, 'Doble Bacon'], [1, 'Papas con Queso']] },
  130: { lugar: 'Mesa 7', platos: [[3, 'Alitas BBQ'], [1, 'Nachos Supremos']] },
  131: { lugar: 'Mesa 6', platos: [[2, 'Doble Bacon'], [1, 'Papas con Queso']] },
  132: { lugar: 'Mostrador', platos: [[1, 'Rincón Clásica'], [1, 'Volcán de Chocolate']] },
  133: { lugar: 'Mesa 2', platos: [[3, 'Alitas BBQ'], [2, 'Limonada con Menta']] },
} as const satisfies Record<number, PedidoEjemplo>;

export type NumeroEjemplo = keyof typeof PEDIDOS_EJEMPLO;

/** Nombres cortos para los dibujos pequeños. */
const CORTO: Partial<Record<PlatoEjemplo, string>> = {
  'Papas con Queso': 'Papas', 'Volcán de Chocolate': 'Volcán', 'Limonada con Menta': 'Limonada',
};

export function lineasEjemplo(n: NumeroEjemplo, corto = false): string[] {
  return PEDIDOS_EJEMPLO[n].platos.map(([c, p]) => `${c}× ${(corto && CORTO[p]) || p}`);
}

export function totalEjemplo(n: NumeroEjemplo): string {
  return `Q${PEDIDOS_EJEMPLO[n].platos.reduce((s, [c, p]) => s + c * PRECIOS_EJEMPLO[p], 0)}`;
}

/** Los premios de la demo. */
export const PREMIOS_EJEMPLO: PublicReward[] = [
  { id: 'demo-r1', product_id: 'p12', title: 'Malteada de la casa', description: 'Cremosa, con crema batida y cereza.', image_url: '/demo/rincon502/malteada.webp', icon: 'licuados', tags: ['Nuevo'], points_cost: 50, stock: null },
  { id: 'demo-r2', product_id: 'p3', title: 'Papas con Queso', description: 'Papas fritas cubiertas de queso fundido, tocino y cebollín.', image_url: '/demo/rincon502/papas-con-queso.webp', icon: 'papas', tags: ['Favorito'], points_cost: 80, stock: null },
  { id: 'demo-r3', product_id: 'p10', title: 'Volcán de Chocolate', description: 'Pastel tibio con centro fundido y helado de vainilla.', image_url: '/demo/rincon502/volcan-de-chocolate.webp', icon: 'chocolates', tags: ['Favorito'], points_cost: 100, stock: null },
  { id: 'demo-r4', product_id: 'p1', title: 'Rincón Clásica Gratis', description: 'Nuestra hamburguesa clásica de 150 g con papas.', image_url: '/demo/rincon502/rincon-clasica.webp', icon: 'hamburguesa', tags: ['Favorito'], points_cost: 150, stock: null },
];

/** La clienta de la tarjeta de puntos: le falta un sello para las papas. */
const PREMIO = PREMIOS_EJEMPLO[1];
const SELLO = 20;
export const CLIENTA_EJEMPLO = {
  nombre: 'Ana López',
  premio: PREMIO.title,
  meta: PREMIO.points_cost,
  puntos: PREMIO.points_cost - SELLO,
  faltan: SELLO,
  sellos: PREMIO.points_cost / SELLO,
};
