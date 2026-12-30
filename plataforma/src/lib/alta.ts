/* ============================================================
   ALTA HASTA EL PRIMER VALOR (ficha 2.3 de la auditoría integral)
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/MAQUETA_ALTA_PRIMER_VALOR_2026-11-16.html

   El alta pregunta lo que hace falta para que la carta sirva —el
   nombre, cómo le piden y qué vende— y de ahí sugiere el plan y los
   modos de pedido. Reglas puras, con pruebas en alta.test.ts.
   ============================================================ */

/* Las MISMAS cuatro respuestas que la web (Planes y la portada). Antes el
   alta tenía tres y quien eligió «En mostrador» en Planes no encontraba su
   caso: con «mesas» le proponía Premium y con «para llevar», En línea
   (auditoría de lanzamiento 2026-11-23, LZ-11; maqueta
   docs/diseno/MAQUETA_ALTA_CON_PLAN_2026-11-23.html). */
import { esPlanPublico, planPriceLabel, planPriceQ, type PlanPricing, type PUBLIC_PLANS } from './plans';
import { leerMonto } from './money';

export type ComoTePiden = 'carta' | 'llevar' | 'mostrador' | 'mesas';
export type PlanAlta = (typeof PUBLIC_PLANS)[number];
export type ModoPedido = 'dine_in' | 'pickup' | 'delivery';

export function precioVisibleEnAlta(pricing: PlanPricing, plan: PlanAlta): string {
  return plan === 'BASICO' ? planPriceQ(pricing, plan) : planPriceLabel(pricing, plan);
}

const COMOS: ComoTePiden[] = ['carta', 'llevar', 'mostrador', 'mesas'];
export const CASO_DEL_PLAN: Record<PlanAlta, ComoTePiden> = {
  BASICO: 'carta', EN_LINEA: 'llevar', ESTANDAR: 'mesas', PREMIUM: 'mesas',
};

export function planSugerido(como: ComoTePiden): PlanAlta {
  if (como === 'carta') return 'BASICO';
  if (como === 'llevar' || como === 'mostrador') return 'EN_LINEA';
  return 'ESTANDAR';
}

/** Los casos de la web pública son los mismos del alta. */
export type CasoDeLaWeb = ComoTePiden;

/** El plan para un caso de la web (misma regla que el alta). */
export function planParaTuCaso(caso: CasoDeLaWeb, _masDe300 = false): PlanAlta {
  void _masDe300;
  return planSugerido(caso);
}

/** Lo que eligió en la web y viaja hasta el alta. */
export interface IntencionAlta { plan: PlanAlta; caso: ComoTePiden }

/**
 * Lee el plan y el caso que llegan por el enlace (o guardados en la cuenta)
 * sin confiar en ellos: cualquier valor fuera de lista se ignora. Con solo
 * el caso, el plan sale de la regla de la web; con solo el plan, del caso
 * que lo sugiere.
 */
export function leerIntencion(plan: unknown, caso: unknown): IntencionAlta | null {
  const c = typeof caso === 'string' && (COMOS as string[]).includes(caso) ? caso as ComoTePiden : null;
  const p = esPlanPublico(plan) ? plan : null;
  if (c && p) return { plan: p, caso: c };
  if (c) return { plan: planSugerido(c), caso: c };
  if (p) {
    return { plan: p, caso: CASO_DEL_PLAN[p] };
  }
  return null;
}

/** La dirección del registro con lo que eligió en la web. */
export function enlaceDeAlta(intencion: IntencionAlta | null, base = '/registro'): string {
  if (!intencion) return base;
  const q = new URLSearchParams({ plan: intencion.plan, caso: intencion.caso });
  return `${base}?${q.toString()}`;
}

/** Los dos modos de Estándar según cómo le piden. */
export function modosEstandar(como: ComoTePiden): ModoPedido[] {
  return como === 'llevar' ? ['pickup', 'delivery'] : ['dine_in', 'pickup'];
}

export interface PlatoAlta { nombre: string; precio: number }

/** Los platillos del alta: hasta 20, nombre de 2 a 120 letras y precio > 0.
    Las filas vacías se ignoran; una a medias se rechaza con su motivo. */
export function leerPlatosDelAlta(raw: unknown): { lista: PlatoAlta[] } | { error: string } {
  if (typeof raw !== 'string' || !raw.trim()) return { lista: [] };
  let filas: unknown;
  try { filas = JSON.parse(raw); } catch { return { error: 'No pudimos leer tus platillos. Vuelve a escribirlos.' }; }
  if (!Array.isArray(filas)) return { lista: [] };
  const lista: PlatoAlta[] = [];
  for (const f of filas.slice(0, 20)) {
    const nombre = String((f as { nombre?: unknown } | null)?.nombre ?? '').trim().slice(0, 120);
    const precioTxt = String((f as { precio?: unknown } | null)?.precio ?? '').trim();
    if (!nombre && !precioTxt) continue;
    if (nombre.length < 2) return { error: 'A un platillo le falta el nombre.' };
    const precio = Math.round(leerMonto(precioTxt) * 100) / 100;
    if (!precioTxt || !Number.isFinite(precio) || precio <= 0 || precio > 100000) {
      return { error: `Revisa el precio de «${nombre}».` };
    }
    lista.push({ nombre, precio });
  }
  return { lista };
}

/* ── Horario del alta (auditoría 28-nov, ONB-01) ─────────────
   Todo restaurante nuevo nacía «a toda hora» y, con pedidos, aceptaba
   pedidos a las 3 a. m. El alta trae un horario puesto (lunes a sábado,
   11:00 a 21:00) que se cambia en el mismo renglón: un solo turno para los
   días elegidos. Turnos partidos, madrugada y feriados siguen en
   Ajustes › Horario. Maqueta: docs/diseno/MAQUETA_PENDIENTES_QA_2026-11-29.html. */

export interface HorarioAlta {
  /** Días con la clave de `restaurants.hours` (0 = domingo … 6 = sábado). */
  dias: number[];
  abre: string;
  cierra: string;
}

export const HORARIO_ALTA_INICIAL: HorarioAlta = { dias: [1, 2, 3, 4, 5, 6], abre: '11:00', cierra: '21:00' };

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lo que manda el formulario → `restaurants.hours`, o el motivo del error. */
export function horarioDelAlta(raw: unknown): { hours: Partial<Record<'0' | '1' | '2' | '3' | '4' | '5' | '6', [string, string][]>> } | { error: string } {
  if (typeof raw !== 'string' || !raw.trim()) return { error: 'Falta el horario.' };
  let h: Partial<HorarioAlta>;
  try { h = JSON.parse(raw); } catch { return { error: 'Horario inválido.' }; }
  const dias = Array.isArray(h.dias) ? [...new Set(h.dias)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  if (dias.length === 0) return { error: 'Elige al menos un día que abras.' };
  if (typeof h.abre !== 'string' || typeof h.cierra !== 'string' || !HORA.test(h.abre) || !HORA.test(h.cierra)) {
    return { error: 'Las horas deben tener formato HH:MM.' };
  }
  if (h.abre === h.cierra) return { error: 'La hora de abrir y la de cerrar no pueden ser la misma.' };
  const hours: Partial<Record<'0' | '1' | '2' | '3' | '4' | '5' | '6', [string, string][]>> = {};
  for (const d of dias) hours[String(d) as '0'] = [[h.abre, h.cierra]];
  return { hours };
}

const DIA_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** «Lun a sáb, 11:00 a 21:00», «Todos los días, …», «Lun, mié y vie, …». */
export function textoHorarioAlta(h: HorarioAlta): string {
  // Lunes primero: la semana del restaurante empieza el lunes.
  const orden = [...new Set(h.dias)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const pos = orden.map((d) => (d + 6) % 7);
  let dias: string;
  if (orden.length === 7) dias = 'Todos los días';
  else if (orden.length >= 3 && pos.every((p, i) => i === 0 || p === pos[i - 1] + 1)) dias = `${DIA_CORTO[orden[0]]} a ${DIA_CORTO[orden[orden.length - 1]]}`;
  else dias = orden.length === 1 ? DIA_CORTO[orden[0]] : `${orden.slice(0, -1).map((d) => DIA_CORTO[d]).join(', ')} y ${DIA_CORTO[orden[orden.length - 1]]}`;
  dias = dias.charAt(0).toUpperCase() + dias.slice(1);
  return `${dias}, ${h.abre} a ${h.cierra}`;
}
