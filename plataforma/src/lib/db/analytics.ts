import { createServiceClient } from '@/lib/supabase/service';
import { porBloques } from '@/lib/db/por-bloques';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';
import { normalize as normalizarMetodo, labelOf as nombreDelMetodo } from '@/lib/payment-method';
import type { EstadoLectura } from '@/lib/db/lectura';

/* ============================================================
   ANALÍTICA AVANZADA — Fase B (Admin Pro)
   ------------------------------------------------------------
   Operación y comportamiento (complementa a /admin/finanzas, que
   ve el dinero): horas pico, velocidad de productos, tasa de
   cancelación y tiempos de preparación/entrega.
   Capa de datos pura (service role); el llamador valida sesión.
   ============================================================ */

export type HeatCell = { day: number; hour: number; count: number };
/** `id` es el del platillo cuando sigue en la carta; `null` si se borró. */
export type Velocity = { id: string | null; name: string; qty: number };
export type CountSplit = { key: string; label: string; count: number };

export interface Analytics {
  /** ¿Se pudo leer todo? `error`: los ceros de abajo NO significan cero
   *  pedidos. `parcial`: se llegó al tope de filas y hay más de lo contado
   *  (auditoría 2026-11-03, X20/PA-T16). */
  estado: EstadoLectura;
  from: string;
  to: string;
  totalOrders: number;     // incluye cancelados
  validOrders: number;     // sin cancelados
  cancelled: number;
  cancelRate: number;      // % sobre el total
  /** Mapa de calor 7×24 (día de semana 0=Dom × hora local). */
  heat: HeatCell[];
  heatMax: number;
  peakLabel: string | null;     // "Vie 13:00" la franja más activa
  busiestWeekday: string | null;
  topSellers: Velocity[];
  deadStock: Velocity[];        // productos con menos (o cero) ventas
  /** Todos los platillos de la carta sin un solo pedido en el rango. */
  sinPedidos: Velocity[];
  byChannel: CountSplit[];
  byPayment: CountSplit[];
  byZone: CountSplit[];
  avgPrepMin: number | null;    // NEW → READY
  avgDeliveryMin: number | null;// NEW → DELIVERED (solo domicilio)
  prepSamples: number;
  deliverySamples: number;
}

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const CHANNEL_LABEL: Record<string, string> = {
  PICKUP: 'Para llevar', DELIVERY: 'A domicilio', DINE_IN: 'Comer en local',
};

const EMPTY = (from: string, to: string, estado: EstadoLectura = 'ok'): Analytics => ({
  estado, from, to, totalOrders: 0, validOrders: 0, cancelled: 0, cancelRate: 0,
  heat: [], heatMax: 0, peakLabel: null, busiestWeekday: null,
  topSellers: [], deadStock: [], sinPedidos: [], byChannel: [], byPayment: [], byZone: [],
  avgPrepMin: null, avgDeliveryMin: null, prepSamples: 0, deliverySamples: 0,
});

/** Lo que devuelve `leogin_analitica` (migración 236). */
type Resumen = {
  pedidos: number; cancelados: number; calor: HeatCell[];
  canales: Record<string, number>; pagos: Record<string, number>; zonas: Record<string, number>;
  prep: { min: number | null; n: number }; entrega: { min: number | null; n: number };
  platillos: { id: string | null; name: string; qty: number }[];
};

export async function getAnalytics(
  restaurantId: string,
  from: string,
  to: string,
  timezone: string = 'America/Guatemala',
): Promise<Analytics> {
  if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return EMPTY(from, to);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return EMPTY(from, to);

  const db = createServiceClient();
  const corte = await corteDelRestaurante(restaurantId);
  /* Suma la base (migración 236). Leyendo los pedidos uno por uno, PostgREST
     entrega 1,000 y calla: con 4,078 pedidos esta pantalla decía 978
     (auditoría 2026-12-29). */
  const [resumen, carta] = await Promise.all([
    db.rpc('leogin_analitica', { p_restaurant: restaurantId, p_from: from, p_to: to, p_timezone: timezone, p_cutoff_minutes: corte }),
    porBloques<{ id: string; name: string; is_available: boolean | null }>((a, b) => db
      .from('products').select('id, name, is_available').eq('restaurant_id', restaurantId).order('id').range(a, b)),
  ]);
  if (resumen.error || !resumen.data || carta.error) {
    console.error('[analytics]', resumen.error?.code ?? '', resumen.error?.message ?? '', carta.error?.code ?? '', carta.error?.message ?? '');
    return EMPTY(from, to, 'error');
  }
  const d = resumen.data as Resumen;
  const totalOrders = d.pedidos, cancelled = d.cancelados;
  const heat = d.calor;
  const weekdayCount = new Array(7).fill(0);
  for (const c of heat) weekdayCount[c.day] += c.count;

  // Por id del platillo, no por el nombre del pedido: renombrar un
  // platillo partía su ranking en dos (auditoría 2026-11-03, X19/PA-T14).
  const sellMap = new Map<string, number>();
  const nombreVendido = new Map<string, string>();   // id → nombre del pedido, si el platillo ya no está
  for (const p of d.platillos) {
    const k = p.id ? `id:${p.id}` : `nombre:${p.name}`;
    sellMap.set(k, (sellMap.get(k) ?? 0) + p.qty);
    if (p.id) nombreVendido.set(k, p.name);
  }
  const channel = new Map(Object.entries(d.canales));
  const zone = new Map(Object.entries(d.zonas));
  const payment = new Map<string, number>();
  for (const [metodo, n] of Object.entries(d.pagos)) {
    const k = normalizarMetodo(metodo);
    payment.set(k, (payment.get(k) ?? 0) + n);
  }

  const heatMax = heat.reduce((m, c) => Math.max(m, c.count), 0);

  // Franja pico.
  let peakLabel: string | null = null;
  if (heat.length) {
    const top = heat.reduce((a, b) => (b.count > a.count ? b : a));
    peakLabel = `${WEEKDAYS[top.day]} ${String(top.hour).padStart(2, '0')}:00`;
  }
  let busiestWeekday: string | null = null;
  if (totalOrders > 0) {
    let bi = 0; for (let i = 1; i < 7; i++) if (weekdayCount[i] > weekdayCount[bi]) bi = i;
    if (weekdayCount[bi] > 0) busiestWeekday = WEEKDAYS[bi];
  }

  // Velocidad de productos: top y "no se mueven" (incluye productos con 0 ventas).
  // El nombre es el de HOY en la carta; uno borrado conserva el del pedido.
  const enCarta = carta.data ?? [];
  const velocity: Velocity[] = enCarta.map((p) => ({ id: p.id, name: p.name, qty: sellMap.get(`id:${p.id}`) ?? 0 }));
  const idsEnCarta = new Set(enCarta.map((p) => `id:${p.id}`));
  for (const [k, qty] of sellMap) {
    if (idsEnCarta.has(k)) continue;
    const name = k.startsWith('id:') ? (nombreVendido.get(k) ?? 'Platillo borrado') : k.slice('nombre:'.length);
    velocity.push({ id: null, name, qty });
  }
  const topSellers = [...velocity].filter((v) => v.qty > 0).sort((a, b) => b.qty - a.qty).slice(0, 10);
  const deadStock = [...velocity].sort((a, b) => a.qty - b.qty).slice(0, 10);
  // Solo los que se pueden pedir: uno agotado o escondido ya no está en la carta.
  const disponibles = new Set(enCarta.filter((p) => p.is_available !== false).map((p) => p.id));
  const sinPedidos = velocity.filter((v) => v.qty === 0 && v.id != null && disponibles.has(v.id)).sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const mkSplit = (m: Map<string, number>, labeler: (k: string) => string): CountSplit[] =>
    [...m.entries()].map(([key, count]) => ({ key, label: labeler(key), count })).sort((a, b) => b.count - a.count);

  return {
    estado: 'ok', from, to,
    totalOrders,
    validOrders: totalOrders - cancelled,
    cancelled,
    cancelRate: totalOrders > 0 ? (cancelled / totalOrders) * 100 : 0,
    heat, heatMax, peakLabel, busiestWeekday,
    topSellers, deadStock, sinPedidos,
    byChannel: mkSplit(channel, (k) => CHANNEL_LABEL[k] ?? k),
    // El vocabulario único de lib/payment-method: antes solo traducía CASH
    // y la pantalla imprimía «CARD» (auditoría 2026-11-03, X19).
    byPayment: mkSplit(payment, nombreDelMetodo),
    byZone: mkSplit(zone, (k) => k),
    avgPrepMin: d.prep.min,
    avgDeliveryMin: d.entrega.min,
    prepSamples: d.prep.n,
    deliverySamples: d.entrega.n,
  };
}
