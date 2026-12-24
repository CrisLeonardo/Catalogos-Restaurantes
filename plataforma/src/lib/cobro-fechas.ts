/* ============================================================
   FECHAS DEL COBRO DE LEOGIN — una sola cuenta para todas las pantallas
   ------------------------------------------------------------
   Mi suscripción, Pagos, «Cambiar de plan» y Cobranza calculaban cada una
   el próximo cobro y si algo estaba vencido, y en hora UTC: desde las seis
   de la tarde de Guatemala ya era «mañana» y un cobro de hoy salía vencido.

   La regla es la misma que aplica Postgres (migración 222): contratar abre
   el primer cobro ese día, cada mensualidad vence el día en que contrató
   (del 29 al 31, el 28) y ninguna nace vencida. Sin dependencias de
   servidor: la usan también componentes de cliente.
   ============================================================ */

import { TZ_GT, fechaCorta } from '@/lib/dates';

/** Lo que hace falta de un cobro (cabe la fila de `invoices`). */
export interface CobroConFecha {
  concept: string;
  status: string;
  period: string | null;
  due_date: string | null;
  description?: string | null;
}

/** La fecha de hoy en Guatemala, «2026-12-23». */
export function hoyEnGuatemala(ahora: Date = new Date()): string {
  return ahora.toLocaleDateString('en-CA', { timeZone: TZ_GT });
}

/** Mismo día del mes siguiente; si no existe, el último (31 ene → 28 feb). */
function unMesDespues(ymd: string): string {
  const [a, m, d] = ymd.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

export function sumarDias(ymd: string, dias: number): string {
  const [a, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Vence el día `billingDay` de ese mes, nunca antes de hoy. */
export function vencimientoDelMes(periodo: string, billingDay: number, hoy: string): string {
  const dia = Math.min(28, Math.max(1, billingDay || 1));
  const fecha = `${periodo.slice(0, 7)}-${String(dia).padStart(2, '0')}`;
  return fecha < hoy ? hoy : fecha;
}

/** ¿Pendiente y con la fecha ya pasada? Vencer hoy todavía no es estar vencido. */
export function cobroVencido(c: Pick<CobroConFecha, 'status' | 'due_date'>, hoy: string = hoyEnGuatemala()): boolean {
  return c.status === 'PENDING' && !!c.due_date && c.due_date < hoy;
}

/** Cuándo vence la próxima mensualidad. La de este mes ya cobrada no cuenta. */
export function proximoCobro(billingDay: number, cobros: CobroConFecha[], hoy: string = hoyEnGuatemala()): string {
  const delMes = cobros.find((c) => c.concept === 'MONTHLY' && c.period?.slice(0, 7) === hoy.slice(0, 7));
  if (!delMes) return vencimientoDelMes(hoy, billingDay, hoy);
  if (delMes.status === 'PENDING' && delMes.due_date && delMes.due_date >= hoy) return delMes.due_date;
  return vencimientoDelMes(unMesDespues(`${hoy.slice(0, 7)}-01`), billingDay, hoy);
}

/**
 * Cuándo se cobra por primera vez si contrata HOY un plan de pago: espejo de
 * `leogin_abrir_cobro_al_contratar`. Quien ya paga sigue con su día; quien
 * viene de Gratis paga hoy, salvo que el mes que ya se le cobró siga corriendo.
 */
export function cobroAlContratar(
  cfg: { monthly_fee: number; billing_day: number } | null,
  cobros: CobroConFecha[],
  hoy: string = hoyEnGuatemala(),
): string {
  if (!cfg) return hoy;
  const mensualidades = cobros.filter((c) => c.concept === 'MONTHLY' && c.status !== 'CANCELLED');
  const abiertaHoy = mensualidades.some((c) =>
    c.status === 'PENDING' && c.due_date === hoy && c.description?.startsWith('Primera mensualidad'));
  if (abiertaHoy) return hoy;
  const cubierto = mensualidades.some((c) => !!c.due_date && unMesDespues(c.due_date) > hoy);
  return cfg.monthly_fee > 0 || cubierto ? proximoCobro(cfg.billing_day, cobros, hoy) : hoy;
}

/** «hoy» o «23 ene 2027». */
export function diaDelCobro(fecha: string, hoy: string = hoyEnGuatemala()): string {
  return fecha === hoy ? 'hoy' : fechaCorta(fecha);
}

/**
 * La línea de fechas de «Paga tu mensualidad»: cuándo vence y, si ya venció,
 * hasta cuándo puede pagar sin que se pausen sus pedidos (días de gracia).
 */
export function lineaDeVencimiento(
  cobros: CobroConFecha[],
  gracia: number,
  opciones: { recibePedidos: boolean; pausado: boolean },
  hoy: string = hoyEnGuatemala(),
): string | null {
  const vence = cobros
    .filter((c) => c.status === 'PENDING' && c.due_date)
    .map((c) => c.due_date as string)
    .sort()[0];
  if (!vence) return null;
  if (vence === hoy) return 'Vence hoy.';
  if (vence > hoy) return `Vence el ${fechaCorta(vence)}.`;
  const vencio = `Venció el ${fechaCorta(vence)}.`;
  if (opciones.pausado) return `${vencio} Al confirmar tu pago vuelves a recibir pedidos.`;
  const limite = sumarDias(vence, gracia);
  return opciones.recibePedidos && limite >= hoy
    ? `${vencio} Págalo a más tardar ${limite === hoy ? 'hoy' : `el ${fechaCorta(limite)}`} para no pausar tus pedidos en línea.`
    : vencio;
}
