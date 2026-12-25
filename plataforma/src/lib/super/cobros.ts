import type { Invoice } from '@/lib/db/billing';
import { cobroVencido, hoyEnGuatemala } from '@/lib/cobro-fechas';
import { diaMes, mesYAnio } from '@/lib/dates';
import { fmtMoney } from '@/lib/money';

/* ============================================================
   UN COBRO DE LEOGIN EN UNA LÍNEA — su nombre y en qué va
   ------------------------------------------------------------
   Puro, sin red: lo usan la ficha de un cliente y la pantalla de Cobros.
   ============================================================ */

export type EstadoDeCobro = 'pagado' | 'revisar' | 'vencido' | 'pendiente' | 'anulado';

export type CobroEnFila = {
  id: string;
  restaurantId: string;
  titulo: string;
  estado: EstadoDeCobro;
  detalle: string;
  monto: number;
  moneda: string;
  vence: string | null;
  pagadoEn: string | null;
  metodo: string | null;
  periodo: string | null;
};

const dias = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

/** «Mensualidad de diciembre», con el año solo si no es el de ahora. */
export function tituloDelCobro(i: Pick<Invoice, 'concept' | 'description' | 'period'>, hoy = hoyEnGuatemala()): string {
  const mes = i.period ? mesYAnio(i.period.slice(0, 7)).replace(` de ${hoy.slice(0, 4)}`, '') : null;
  if (i.concept === 'MONTHLY') return `${i.description?.startsWith('Primera') ? 'Primera mensualidad' : 'Mensualidad'}${mes ? ` de ${mes}` : ''}`;
  if (i.concept === 'PRORATE') return `Días de ${mes ?? 'este mes'}`;
  if (i.concept === 'SETUP') return 'Implementación';
  return i.description?.trim() || 'Cobro';
}

/** `enRevision`: cobros que cubre un comprobante todavía sin revisar, con su fecha. */
export function cobroEnFila(i: Invoice, enRevision: ReadonlyMap<string, string>, hoy = hoyEnGuatemala()): CobroEnFila {
  const enviado = enRevision.get(i.id);
  const estado: EstadoDeCobro = i.status === 'PAID' ? 'pagado'
    : i.status === 'CANCELLED' ? 'anulado'
      : enviado ? 'revisar'
        : cobroVencido(i, hoy) ? 'vencido' : 'pendiente';
  const pasaron = i.due_date ? dias(i.due_date, hoy) : 0;
  const detalle = {
    pagado: `Pagado${i.paid_at ? ` el ${diaMes(i.paid_at)}` : ''}${i.payment_method ? `. ${i.payment_method}` : ''}`,
    anulado: `Anulado${i.anulado_motivo ? `: ${i.anulado_motivo}` : ''}`,
    revisar: `Mandó comprobante el ${enviado ? diaMes(enviado) : ''}`,
    vencido: `Venció el ${diaMes(i.due_date ?? hoy)}, hace ${pasaron === 1 ? 'un día' : `${pasaron} días`}`,
    pendiente: !i.due_date ? 'Sin fecha de pago' : pasaron === 0 ? 'Vence hoy' : `Vence el ${diaMes(i.due_date)}`,
  }[estado];
  return {
    id: i.id, restaurantId: i.restaurant_id, titulo: tituloDelCobro(i, hoy), estado, detalle, moneda: i.currency,
    monto: i.status === 'PAID' ? i.paid_amount ?? i.amount : i.amount,
    vence: i.due_date, pagadoEn: i.paid_at, metodo: i.payment_method, periodo: i.period,
  };
}

/** Lo vencido primero y, dentro de eso, lo más viejo. */
export function porUrgencia(a: CobroEnFila, b: CobroEnFila): number {
  const orden = (c: CobroEnFila) => (c.estado === 'vencido' ? 0 : c.estado === 'revisar' ? 1 : 2);
  return orden(a) - orden(b) || (a.vence ?? '9999').localeCompare(b.vence ?? '9999') || a.titulo.localeCompare(b.titulo, 'es');
}

/** El mes de Guatemala («2026-12») en que entró un pago. */
export const mesDelPago = (pagadoEn: string) => hoyEnGuatemala(new Date(pagadoEn)).slice(0, 7);

export type MesCobrado = { mes: string; total: number };
const MESES_MAXIMO = 12;
const MESES_MINIMO = 6;

const mesAnterior = (mes: string) => {
  const [a, m] = mes.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
};

/** Del primer mes con pagos al de hoy, sin saltarse los vacíos. */
export function cobradoPorMes(pagados: CobroEnFila[], moneda: string, hoy = hoyEnGuatemala()): MesCobrado[] {
  const suma = new Map<string, number>();
  for (const c of pagados) if (c.pagadoEn && c.moneda === moneda) suma.set(mesDelPago(c.pagadoEn), (suma.get(mesDelPago(c.pagadoEn)) ?? 0) + c.monto);
  const primero = [...suma.keys()].sort()[0] ?? hoy.slice(0, 7);
  const meses: MesCobrado[] = [];
  for (let mes = hoy.slice(0, 7); meses.length < MESES_MAXIMO && (mes >= primero || meses.length < MESES_MINIMO); mes = mesAnterior(mes)) {
    meses.unshift({ mes, total: suma.get(mes) ?? 0 });
  }
  return meses;
}

/** Cuántos locales pagaron por primera vez en ese mes. */
export function empezaronAPagar(pagados: CobroEnFila[], mes: string): number {
  const primero = new Map<string, string>();
  for (const c of pagados) {
    if (!c.pagadoEn) continue;
    const antes = primero.get(c.restaurantId);
    if (!antes || c.pagadoEn < antes) primero.set(c.restaurantId, c.pagadoEn);
  }
  return [...primero.values()].filter((p) => mesDelPago(p) === mes).length;
}

/** Lo que Leogin puede comprobar solo de un comprobante, antes de que lo mires. */
export function revisarComprobante(p: { importe: number; moneda: string; debe: number; boletaRepetida: string | null; boleta: string | null }): { bien: boolean; texto: string }[] {
  const dif = Math.round((p.importe - p.debe) * 100) / 100;
  const q = (v: number) => fmtMoney(v, p.moneda, v % 1 ? 2 : 0);
  return [
    p.debe === 0 ? { bien: false, texto: 'Lo que cubre ya no está pendiente: revisa si ya se había registrado' }
      : dif === 0 ? { bien: true, texto: 'El monto es justo lo que debe' }
        : { bien: false, texto: dif > 0 ? `Mandó ${q(dif)} de más` : `Le faltan ${q(-dif)}` },
    p.boletaRepetida ? { bien: false, texto: `Esa boleta ya la mandó ${p.boletaRepetida}` }
      : p.boleta ? { bien: true, texto: 'Esa boleta no se ha usado antes' }
        : { bien: false, texto: 'No escribió el número de boleta' },
  ];
}
