/* ============================================================
   QUÉ PLAN TRAE CADA FUNCIÓN (correcciones dic-2026, D12-02)
   ------------------------------------------------------------
   La landing escribía a mano «Plan Premium» o «Desde Estándar» y
   contradecía la comparativa de /planes. Aquí cada función se lee
   UNA vez de `plans.ts`; la comparativa, las pestañas de la landing
   y /descargas sacan de aquí tanto el ✓ como la etiqueta.
   ============================================================ */

import { PLANS, PUBLIC_PLANS, isModuleIncluded, type PlanCode } from './plans';

const siempre = () => true;

const FUNCIONES = {
  catalogue: siempre,
  importar: siempre,
  atrae: siempre,
  orders: (c) => PLANS[c].hasOrders,
  encargos: (c) => PLANS[c].hasOrders,
  realtime: (c) => PLANS[c].hasRealtime,
  cupones: (c) => isModuleIncluded(c, 'cupones'),
  'advanced-coupons': (c) => PLANS[c].hasAdvancedCoupons,
  loyalty: (c) => isModuleIncluded(c, 'loyalty'),
  'te-extranamos': (c) => isModuleIncluded(c, 'loyalty'),
  encuestas: (c) => isModuleIncluded(c, 'encuestas'),
  kitchen: (c) => PLANS[c].hasKitchen,
  escritorio: (c) => PLANS[c].hasPrinting,
  printing: (c) => PLANS[c].hasPrinting,
  'print-stations': (c) => PLANS[c].hasPrintStations,
  waiter: (c) => PLANS[c].hasWaiterPanel,
  llamada_mesero: (c) => isModuleIncluded(c, 'llamada_mesero'),
  reservaciones: (c) => isModuleIncluded(c, 'reservaciones'),
  lista_espera: (c) => isModuleIncluded(c, 'lista_espera'),
  'sales-summary': (c) => PLANS[c].hasOrders,
  finance: (c) => PLANS[c].hasFinance,
  inventory: (c) => PLANS[c].hasProductInventory,
  recetas: (c) => isModuleIncluded(c, 'recetas'),
  analytics: (c) => PLANS[c].hasAnalytics,
  staff: (c) => PLANS[c].hasTeam,
} satisfies Record<string, (c: PlanCode) => boolean>;

export type FuncionPlan = keyof typeof FUNCIONES;
export const FUNCIONES_PLAN = Object.keys(FUNCIONES) as FuncionPlan[];

/** ¿El plan trae esta función? */
export function planIncluye(plan: PlanCode, funcion: FuncionPlan): boolean {
  return (FUNCIONES[funcion] as (c: PlanCode) => boolean)(plan);
}

/** El plan público más económico que trae la función. */
export function planMinimo(funcion: FuncionPlan): (typeof PUBLIC_PLANS)[number] {
  const code = PUBLIC_PLANS.find((c) => planIncluye(c, funcion));
  if (!code) throw new Error(`Ningún plan público incluye «${funcion}».`);
  return code;
}

/** «Estándar»: para usarlo dentro de una frase. */
export function nombrePlanMinimo(funcion: FuncionPlan): string {
  return PLANS[planMinimo(funcion)].name;
}

/** El plan más económico que trae mesas (Emprendedor: hasta 5). */
export const PLAN_MINIMO_CON_MESAS = PUBLIC_PLANS.find((c) => PLANS[c].mesas !== 0) ?? 'ESTANDAR';

/** La etiqueta, siempre con la misma forma: «Gratis», «Desde Estándar» o
    «Premium» (el plan más alto no lleva «Desde»). */
export function etiquetaPlan(funcion: FuncionPlan): string {
  const code = planMinimo(funcion);
  const enLosExtremos = code === PUBLIC_PLANS[0] || code === PUBLIC_PLANS[PUBLIC_PLANS.length - 1];
  return enLosExtremos ? PLANS[code].name : `Desde ${PLANS[code].name}`;
}
