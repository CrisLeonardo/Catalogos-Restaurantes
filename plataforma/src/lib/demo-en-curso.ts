/* ============================================================
   EL PEDIDO EN CURSO DE LA DEMO (correcciones dic-2026, D12-04)
   ------------------------------------------------------------
   La demo abría con un pedido #128 que nadie había hecho y, al
   enviar uno propio, Pedidos seguía enseñando aquel. Ahora no hay
   pedido hasta que el visitante lo envía, y la barra y Pedidos
   enseñan ESE: sus platillos, su total y su modalidad.
   Vive en la pestaña (sessionStorage); no toca la base.
   ============================================================ */

import type { PublicOrder } from '@/lib/actions/orders';
import { limpiarPedido, type EtapaDemo, type PedidoDemo } from '@/lib/pidelo';

export const CLAVE_PEDIDO_DEMO = 'leogin-demo-pedido';
const NUMERO = 'ORD-0128';

/** 0 recibido · 1 en cocina · 2 listo · 3 entregado. */
export type PasoDemo = 0 | 1 | 2 | 3;
const PASO_DE_ETAPA: Record<EtapaDemo, PasoDemo> = { nuevo: 0, cocina: 1, listo: 2 };

export interface EnCursoDemo {
  pedido: PedidoDemo;
  paso: PasoDemo;
  /** Cuándo llegó a cada paso (ms), con el paso como posición. */
  horas: number[];
  puntos: number;
}

export function empezarDemo(pedido: PedidoDemo, puntos: number): EnCursoDemo {
  return { pedido, paso: 0, horas: [pedido.enviado], puntos };
}

/** «Simular avance»: un paso más y, tras entregarlo, vuelta a empezar. */
export function avanzarDemo(d: EnCursoDemo, ahora: number): EnCursoDemo {
  if (d.paso === 3) return { ...d, paso: 0, horas: [ahora] };
  return { ...d, paso: (d.paso + 1) as PasoDemo, horas: [...d.horas.slice(0, d.paso + 1), ahora] };
}

/** «Aceptar» y «Marcar listo» del panel mueven el mismo pedido. No retrocede. */
export function llevarDemoA(d: EnCursoDemo, etapa: EtapaDemo, ahora: number): EnCursoDemo {
  let r = d;
  while (r.paso < PASO_DE_ETAPA[etapa]) r = avanzarDemo(r, ahora);
  return r;
}

/** Lo guardado en la pestaña, o null si no tiene forma de pedido. */
export function leerEnCursoDemo(raw: string | null, ahora: number): EnCursoDemo | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<EnCursoDemo>;
    const pedido = limpiarPedido(d.pedido, ahora);
    if (!pedido || ![0, 1, 2, 3].includes(d.paso as number)) return null;
    const horas = Array.isArray(d.horas) ? d.horas.filter((h) => Number.isFinite(h) && h <= ahora) : [];
    if (horas.length !== (d.paso as number) + 1) return null;
    return {
      pedido: { ...pedido, enviado: horas[0] }, paso: d.paso as PasoDemo, horas,
      puntos: Number.isFinite(d.puntos) ? Math.max(0, Number(d.puntos)) : 0,
    };
  } catch { return null; }
}

function platosDe(d: EnCursoDemo): { listos: number; total: number } {
  const total = d.pedido.lineas.reduce((s, l) => s + l.cantidad, 0);
  return { listos: Math.max(0, total - 1), total };
}

/** Lo que dice la barra de seguimiento de la carta. */
export function barraDemo(d: EnCursoDemo): { titulo: string; detalle: string; avance: number; hecho: boolean } {
  const tipo = d.pedido.tipo ?? 'DINE_IN';
  const { listos, total } = platosDe(d);
  const n = '#128';
  if (d.paso === 0) return { titulo: `Recibido · ${n}`, detalle: 'Confirmando…', avance: 25, hecho: false };
  if (d.paso === 1) return { titulo: `En cocina · ${n}`, detalle: `${listos}/${total} listos`, avance: 66, hecho: false };
  if (d.paso === 2) {
    const detalle = tipo === 'DELIVERY' ? 'Sale a entrega' : tipo === 'PICKUP' ? 'Pasa a recogerlo' : 'Va a tu mesa';
    return { titulo: `Listo · ${n}`, detalle, avance: 88, hecho: false };
  }
  return {
    titulo: `${tipo === 'DINE_IN' ? 'Servido' : 'Entregado'} · ${n}`,
    detalle: d.puntos > 0 ? `+${d.puntos} pts ganados` : 'Completado', avance: 100, hecho: true,
  };
}

/** El mismo pedido con la forma que pinta la pantalla de Pedidos. */
export function pedidoPublicoDemo(d: EnCursoDemo): PublicOrder {
  const { pedido, paso, horas } = d;
  const tipo = pedido.tipo ?? 'DINE_IN';
  const iso = (i: number) => (horas[i] === undefined ? null : new Date(horas[i]).toISOString());
  return {
    orderId: 'demo-live-128',
    orderNumber: NUMERO,
    status: (['NEW', 'PREP', 'READY', tipo === 'DINE_IN' ? 'SERVED' : 'DELIVERED'] as const)[paso],
    orderType: tipo,
    customerName: pedido.cliente,
    subtotal: Math.round((pedido.total - (pedido.envio ?? 0)) * 100) / 100,
    deliveryFee: pedido.envio ?? 0,
    discount: 0,
    loyaltyDiscount: 0,
    loyaltyPoints: 0,
    total: pedido.total,
    createdAt: new Date(horas[0]).toISOString(),
    acceptedAt: iso(1),
    readyAt: iso(2),
    finishedAt: iso(3),
    platos: paso === 1 ? platosDe(d) : null,
    esPrueba: false,
    programadoPara: null,
    programadoAceptado: false,
    puntosGanados: paso === 3 && d.puntos > 0 ? { compra: d.puntos, bienvenida: 0 } : undefined,
    items: pedido.lineas.map((l) => ({
      name: l.nombre, quantity: l.cantidad, subtotal: l.importe ?? 0,
      options: l.detalle ? [{ group: '', choice: l.detalle, priceDelta: 0 }] : null,
    })),
  };
}
