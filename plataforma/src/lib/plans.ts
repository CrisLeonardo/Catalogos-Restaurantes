/* ============================================================
   PLANES — Definición centralizada de todos los tiers de Leogin
   ------------------------------------------------------------
   Única fuente de verdad para nombres, precios y features de plan.
   La usan: la página pública /planes, el panel admin (upsell),
   el editor del super admin y el sistema de billing (a través de
   platform_settings, que puede sobreescribir estos precios por
   defecto sin tocar código — ver src/lib/db/billing.ts).

   Modelo (desde 2026-08-21): SIN cobro por GMV/ventas y SIN precio
   variable. Planes de precio fijo (EN_LINEA se sumó el 2026-10-28, ver
   docs/planes/PLAN_NECESIDAD_Y_PLAN_EN_LINEA_2026-10-28.md §2), cada uno con su set de módulos
   ya definido — nada de comprar módulos sueltos ni de descuento por
   desactivar un canal. Quien quiere solo lo de entrada va a Estándar;
   quien lo quiere todo va a Premium. (Antes hubo un modelo de "módulos
   a la carta" + "descuento por canal"; se retiró por decisión de
   Leonardo al bajar los precios base — dos precios variables sobre un
   precio ya reducido era complejidad sin beneficio claro. Puede volver
   en el futuro si hace falta, pero por ahora los planes son fijos.)

   El dueño de un restaurante SIGUE pudiendo apagar un módulo o un canal
   desde su panel por preferencia propia (no quiere verlo, no lo usa) —
   eso es restaurants.module_settings, es puramente de visibilidad y
   nunca fue parte del cobro. Ver src/lib/modules.ts.

   PAUSADO (2026-07-12, decisión de Leonardo): el plan PRO y los
   módulos "proveedores" y "fel" existen en el código y siguen
   soportados por billing/DB, pero NO se ofrecen a clientes todavía
   (proveedores/facturación electrónica aún no están listos). El código
   histórico EN_LINEA se usa para Emprendedor desde diciembre de 2026.
   ============================================================ */

import { ACTIVATABLE_MODULES, isModuleActive, type ActivatableModuleKey, type ModuleSettings } from './modules';
import { fmtMoney } from './money';

export const DIAS_PRUEBA = 14;

export type PlanCode = 'BASICO' | 'EN_LINEA' | 'ESTANDAR' | 'PREMIUM' | 'PRO';

export interface PlanFeatures {
  products: 'unlimited';
  /** Tope duro de productos (solo el plan gratuito lo tiene; el resto es ilimitado). */
  maxProducts?: number;
  users: number | 'unlimited';
  mesas: number | 'unlimited';
  hasOrders: boolean;
  hasWhatsapp: boolean;
  hasRealtime: boolean;
  /** Editor completo de la carta (estructuras, diseños, Vitrina). Decisión
      del dueño (2026-11-25): lo tienen TODOS los planes, como ya pasaba en el
      panel; antes la comparativa lo anunciaba solo en Premium. */
  hasFullTheme: boolean;
  hasWaiterPanel: boolean;
  hasKitchen: boolean;
  hasTeam: boolean;
  /** Impresión de comandas a cocina (agente de impresión). */
  hasPrinting: boolean;
  hasPrintStations: boolean;
  /** Compra mínima y límite de usos al configurar cupones. */
  hasAdvancedCoupons: boolean;
  /** Reportes financieros (ingreso/utilidad/margen) + corte de caja. */
  hasFinance: boolean;
  /** Analítica avanzada + inventario + personal (finanzas va aparte, ver hasFinance). */
  hasAnalytics: boolean;
  hasProductInventory: boolean;
  /** Visitas mensuales al menú público a partir de las que se avisa (solo aviso, nunca bloquea el menú). */
  monthlyVisitWarning?: number;
  /** Pedidos al mes incluidos (tope BLANDO: avisa y pide subir, nunca corta un pedido). Ver lib/tope-pedidos.ts. */
  monthlyOrderCap?: number;
  priceMonthly: number;
  priceLabel: string;
  /** Cobro único de configuración asistida (referencia; el cobro real es manual). */
  setupFee: number;
  /* «MÁS POPULAR» salió el 2026-10-27: sin clientes que lo respalden, si un
     prospecto pregunta cuántos lo usan la etiqueta se cae y arrastra la
     confianza en lo demás (auditoría de experiencia, EV-11). Volver a ella
     cuando sea cierto. */
  badge?: 'RECOMENDADO' | 'TODO INCLUIDO' | 'GRATIS';
  highlight: boolean;
}

export const PLANS: Record<PlanCode, PlanFeatures & { code: PlanCode; name: string; tagline: string }> = {
  BASICO: {
    code: 'BASICO',
    name: 'Gratis',
    tagline: 'Digitaliza tu menú gratis con tu propio código QR',
    badge: 'GRATIS',
    priceMonthly: 0,
    priceLabel: 'Gratis',
    setupFee: 0,
    products: 'unlimited',
    maxProducts: 150,
    monthlyVisitWarning: 3000,
    users: 1,
    mesas: 0,
    hasOrders: false,
    hasWhatsapp: false,
    hasRealtime: false,
    hasFullTheme: true,
    hasWaiterPanel: false,
    hasKitchen: false,
    hasTeam: false,
    hasPrinting: false,
    hasPrintStations: false,
    hasAdvancedCoupons: false,
    hasFinance: false,
    hasAnalytics: false,
    hasProductInventory: false,
    highlight: false,
  },
  // Emprendedor conserva el código de cobro EN_LINEA para las cuentas existentes.
  EN_LINEA: {
    code: 'EN_LINEA',
    name: 'Emprendedor',
    tagline: 'Recibe pedidos y controla ventas, gastos e inventario',
    priceMonthly: 99,
    priceLabel: 'Q99 / mes',
    setupFee: 0,
    products: 'unlimited',
    users: 1,
    mesas: 5,
    hasOrders: true,
    hasWhatsapp: true,
    hasRealtime: true,
    hasFullTheme: true,
    hasWaiterPanel: false,
    hasKitchen: false,
    hasTeam: false,
    hasPrinting: false,
    hasPrintStations: false,
    hasAdvancedCoupons: false,
    hasFinance: true,
    hasAnalytics: false,
    hasProductInventory: true,
    highlight: false,
  },
  ESTANDAR: {
    code: 'ESTANDAR',
    name: 'Estándar',
    tagline: 'Coordina el salón, los meseros y la cocina de tu restaurante',
    priceMonthly: 149,
    priceLabel: 'Q149 / mes',
    setupFee: 0,
    products: 'unlimited',
    users: 3,
    mesas: 10,
    hasOrders: true,
    hasWhatsapp: true,
    hasRealtime: true,
    hasFullTheme: true,
    hasWaiterPanel: true,
    hasKitchen: true,
    hasTeam: true,
    hasPrinting: true,
    hasPrintStations: false,
    hasAdvancedCoupons: false,
    hasFinance: true,
    hasAnalytics: false,
    hasProductInventory: true,
    highlight: false,
  },
  PREMIUM: {
    code: 'PREMIUM',
    name: 'Premium',
    tagline: 'Controla tus costos y fideliza a tus clientes',
    badge: 'RECOMENDADO',
    highlight: true,
    priceMonthly: 299,
    priceLabel: 'Q299 / mes',
    setupFee: 0,
    products: 'unlimited',
    users: 'unlimited',
    mesas: 'unlimited',
    hasOrders: true,
    hasWhatsapp: true,
    hasRealtime: true,
    hasFullTheme: true,
    hasWaiterPanel: true,
    hasKitchen: true,
    hasTeam: true,
    hasPrinting: true,
    hasPrintStations: true,
    hasAdvancedCoupons: true,
    hasFinance: true,
    hasAnalytics: true,
    hasProductInventory: true,
  },
  PRO: {
    code: 'PRO',
    name: 'Pro',
    tagline: 'Todo Premium + facturación electrónica, proveedores y soporte prioritario',
    badge: 'TODO INCLUIDO',
    highlight: false,
    // Provisional: reubicado al bajar Premium a Q349 (lanzamiento 2026-08-17).
    // Pro sigue pausado comercialmente hasta que Proveedores y FEL estén listos.
    priceMonthly: 599,
    priceLabel: 'Q599 / mes',
    setupFee: 0,
    products: 'unlimited',
    users: 'unlimited',
    mesas: 'unlimited',
    hasOrders: true,
    hasWhatsapp: true,
    hasRealtime: true,
    hasFullTheme: true,
    hasWaiterPanel: true,
    hasKitchen: true,
    hasTeam: true,
    hasPrinting: true,
    hasPrintStations: true,
    hasAdvancedCoupons: true,
    hasFinance: true,
    hasAnalytics: true,
    hasProductInventory: true,
  },
};

/**
 * Conserva cerrada la landing anterior de «En línea». La oferta actual de
 * Emprendedor se publica en la portada y en /planes.
 */
export const PLAN_EN_LINEA_HABILITADO = false;

/** Pro se mantiene disponible para soporte en el superadmin. */
export const PUBLIC_PLANS: Exclude<PlanCode, 'PRO'>[] = ['BASICO', 'EN_LINEA', 'ESTANDAR', 'PREMIUM'];

export function esPlanPublico(plan: unknown): plan is (typeof PUBLIC_PLANS)[number] {
  return PUBLIC_PLANS.some((code) => code === plan);
}

export const PLAN_ORDER: PlanCode[] = ['BASICO', 'EN_LINEA', 'ESTANDAR', 'PREMIUM', 'PRO'];

export function isUpgrade(current: PlanCode, target: PlanCode): boolean {
  return PLAN_ORDER.indexOf(target) > PLAN_ORDER.indexOf(current);
}

/** Quien solo publica su carta conserva su modo de respaldo, para llevar. */
export const PLAN_ORDER_TYPES_BLOCKED: Partial<Record<PlanCode, ('dine_in' | 'pickup' | 'delivery')[]>> = {
  BASICO: ['dine_in', 'delivery'],
};

/** Los modos que el plan deja usar, de una lista pedida. */
/** Comer en local por mostrador, sin QR de mesa: Estándar lo trae y los
 *  planes superiores lo heredan (los planes son acumulativos). En Premium
 *  convive con el servicio por mesa: si el comensal escaneó su mesa, el
 *  pedido va a esa mesa. */
export function tieneMostrador(plan: PlanCode | string | null | undefined): boolean {
  return PLANS[validPlanCode(plan)].hasOrders;
}

/** La configuración se conserva al bajar de plan; solo las mesas activas se acotan. */
export function mesasHabilitadas(plan: string | null | undefined, configuradas: number): number {
  const cupo = PLANS[validPlanCode(plan)].mesas;
  return cupo === 'unlimited' ? configuradas : Math.min(cupo, configuradas);
}

/** Emprendedor puede tomar sus propios pedidos. Los puestos de mesero se abren desde Estándar. */
export function planPermiteTomarPedido(plan: string | null | undefined, rol: string): boolean {
  const funciones = PLANS[validPlanCode(plan)];
  return rol === 'SUPER_ADMIN' || funciones.hasWaiterPanel || (funciones.hasOrders && rol === 'RESTAURANT_OWNER');
}

export function orderTypesForPlan<T extends string>(plan: PlanCode | string | null | undefined, types: T[]): T[] {
  const bloqueados = (PLAN_ORDER_TYPES_BLOCKED[(plan ?? 'BASICO') as PlanCode] ?? []) as string[];
  return types.filter((t) => !bloqueados.includes(t));
}

/** Siguiente plan que se le puede ofrecer a un cliente (solo dentro de
 *  PUBLIC_PLANS — nunca recomienda un plan pausado como Pro). */
export function nextPlan(current: PlanCode): PlanCode | null {
  const idx = PUBLIC_PLANS.findIndex((plan) => plan === current);
  return idx >= 0 && idx < PUBLIC_PLANS.length - 1 ? PUBLIC_PLANS[idx + 1] : null;
}

/* ── Precios efectivos (platform_settings puede sobreescribirlos) ──
   Los montos de PLANS son los DEFAULTS de fábrica. El super admin puede
   cambiarlos en /super/ajustes/precios sin tocar código; ese override vive
   en platform_settings y llega a la UI en esta forma. Toda superficie
   que muestre un precio debe usar un PlanPricing (el servidor lo obtiene
   con getEffectivePlanPricing() de lib/db/billing; los componentes
   cliente lo reciben por props o por usePlanPricing()). */

export interface PlanPricing {
  /** Precio mensual vigente de cada plan. */
  prices: Record<PlanCode, number>;
  /** Mensualidad del panel de grupo (franquicias). */
  groupPanelFee: number;
  /** Días de prueba gratis del registro self-serve. */
  trialDays: number;
  /** Tarifas de configuración asistida; opcional para conservar consumidores anteriores. */
  setupFees?: Record<PlanCode, number>;
}

/** Precios de fábrica (fallback cuando no hay override cargado). */
export function defaultPlanPricing(): PlanPricing {
  return {
    prices: Object.fromEntries(
      PLAN_ORDER.map((code) => [code, PLANS[code].priceMonthly]),
    ) as Record<PlanCode, number>,
    groupPanelFee: GROUP_PANEL_FEE,
    // El servidor la anuncia solo si leyó el ajuste de la base.
    trialDays: 0,
  };
}

/** "Q349" o "Q349.50" — precio vigente del plan, conservando centavos. */
export function planPriceQ(pricing: PlanPricing, code: PlanCode): string {
  return formatPlanAmount(pricing.prices[code]);
}

/** "Q349 / mes" — etiqueta de precio vigente (reemplaza a PLANS[x].priceLabel). "Gratis" si el precio vigente es Q0. */
export function planPriceLabel(pricing: PlanPricing, code: PlanCode): string {
  if (pricing.prices[code] === 0) return 'Gratis';
  return `${planPriceQ(pricing, code)} / mes`;
}

/** Módulos incluidos en cada plan — es lo que el plan trae, sin costo extra ni compra suelta. */
export const INCLUDED_MODULES: Record<PlanCode, ActivatableModuleKey[]> = {
  BASICO: [],
  EN_LINEA: ['cupones'],
  ESTANDAR: ['cupones', 'llamada_mesero'],
  PREMIUM: ['llamada_mesero', 'encuestas', 'cupones', 'loyalty', 'recetas', 'reservaciones', 'lista_espera'],
  PRO: ['reservaciones', 'lista_espera', 'llamada_mesero', 'encuestas', 'cupones', 'loyalty', 'recetas', 'proveedores', 'fel'],
};

export function isModuleIncluded(plan: PlanCode, key: ActivatableModuleKey): boolean {
  return INCLUDED_MODULES[plan]?.includes(key) ?? false;
}

/* ── Titularidad efectiva: el PLAN manda ───────────────────────
   Durante mucho tiempo hubo dos verdades sobre "qué tiene este
   restaurante" y no coincidían:

     1. el plan (plans.ts) — lo que se vende en /planes y se cobra;
     2. restaurants.modules (jsonb) — banderas que se escriben a mano
        desde el super admin y en el alta self-serve, y que es lo que
        el panel leía de verdad.

   Cuando (2) se quedaba corto respecto de (1), el cliente pagaba por
   algo que su panel nunca le mostraba, sin candado ni aviso: la
   función simplemente no existía para él. Ese hueco es exactamente lo
   que pasaba en Premium con Reservaciones, Lista de espera y Lealtad.

   Regla única a partir de aquí: el jsonb solo puede AÑADIR sobre lo
   que el plan ya incluye, nunca quitarlo. Lo que el plan incluye se
   entrega siempre; lo que no, solo se entrega si Leogin lo activó a
   mano como excepción interna (no hay compra a la carta — los planes
   son de precio fijo, ver nota de cabecera). */

/** ¿Este restaurante tiene derecho al módulo? (incluido en su plan O habilitado a mano). */
export function hasModuleEntitlement(
  plan: PlanCode | string | null | undefined,
  modules: Record<string, boolean> | null | undefined,
  key: ActivatableModuleKey,
): boolean {
  const p = (plan ?? 'BASICO') as PlanCode;
  return isModuleIncluded(p, key) || modules?.[key] === true;
}

/** Banderas de plan "legacy" que viven en restaurants.modules pero las define el plan. */
export type PlanFeatureFlag = 'orders' | 'whatsapp_notify' | 'analitica' | 'inventario' | 'personal' | 'finanzas';

/** Mínimo que cada plan garantiza para esas banderas — derivado de PLANS, sin listas paralelas. */
export function planFeatureFloor(plan: PlanCode): Record<PlanFeatureFlag, boolean> {
  const f = PLANS[plan];
  return {
    orders:          f.hasOrders,
    whatsapp_notify: f.hasWhatsapp,
    finanzas:        f.hasFinance,
    analitica:       f.hasAnalytics,
    inventario:      f.hasProductInventory,
    personal:        f.hasTeam,
  };
}

/** ¿La función está disponible? El plan la garantiza, o se habilitó a mano. */
export function hasPlanFeature(
  plan: PlanCode | string | null | undefined,
  modules: Record<string, boolean> | null | undefined,
  flag: PlanFeatureFlag,
): boolean {
  const p = (PLAN_ORDER as string[]).includes(plan ?? '') ? (plan as PlanCode) : 'BASICO';
  return planFeatureFloor(p)[flag] || modules?.[flag] === true;
}

/**
 * Aplica el piso del plan sobre un mapa de módulos: nunca quita lo que ya
 * estaba encendido, solo garantiza lo que el plan promete. Se usa al crear
 * un restaurante y al guardar plan desde el super admin, para que el jsonb
 * no pueda volver a quedarse por debajo de lo vendido.
 */
export function withPlanFloor(
  plan: PlanCode,
  modules: Record<string, boolean> = {},
): Record<string, boolean> {
  const out: Record<string, boolean> = { ...modules, catalog: true };
  const floor = planFeatureFloor(plan);
  for (const [flag, on] of Object.entries(floor)) {
    if (on) out[flag] = true;
  }
  for (const key of INCLUDED_MODULES[plan]) {
    out[key] = true;
  }
  return out;
}

/* ── Color por plan (páginas públicas) ─────────────────────────
   Vivía duplicado en /planes/page.tsx y en el armador de planes, y las dos
   copias tenían los tonos -400 pensados para la web ANTIGUA (fondo negro):
   sobre el blanco del sitio claro, #94a3b8 daba 2.3:1 y #10b981 2.5:1 — el
   precio grande del Básico y el Estándar se leían lavados. Estos son los
   -600/-700 de la misma familia, todos por encima de 4.5:1 sobre blanco.

   Premium usa el coral de Leogin en lugar de un índigo prestado: es el plan
   destacado y es lo que ata la página al resto de la marca. */
export const PLAN_ACCENT: Record<PlanCode, string> = {
  BASICO: '#475569',
  EN_LINEA: '#0369a1',
  ESTANDAR: '#047857',
  PREMIUM: '#c2542f',
  PRO: '#6d28d9',
};

/* El mismo color como variable CSS (`--plan-*`, globals.css): sale de esta
   paleta en claro y sube un paso en el panel oscuro. Es lo que usan el
   Super y el panel del dueño — chips, puntos de la barra lateral, precios. */
export const PLAN_COLOR_VAR: Record<PlanCode, string> = {
  BASICO: 'var(--plan-basico)',
  EN_LINEA: 'var(--plan-en-linea)',
  ESTANDAR: 'var(--plan-estandar)',
  PREMIUM: 'var(--plan-premium)',
  PRO: 'var(--plan-pro)',
};

/* Misma familia, un paso más oscura, para cuando el color va como TEXTO.
   Es la misma separación que ya existe entre --brand-accent (rellenos) y
   --brand-accent-ink (tinta) en globals.css, y por el mismo motivo: el coral
   de Premium da 4.56:1 sobre BLANCO PURO, pero los sitios donde se usa como
   texto pequeño están encima de la propia tarjeta tintada al 8-12 %, y ahí
   se cae a 3.9:1. Como relleno con texto blanco encima, PLAN_ACCENT sigue
   siendo el bueno — no uses este. */
export const PLAN_ACCENT_INK: Record<PlanCode, string> = {
  BASICO: '#3f4b5c',
  EN_LINEA: '#075985',
  ESTANDAR: '#04624a',
  PREMIUM: '#9c3f21',
  PRO: '#5b21b6',
};

/* ── Grupos y franquicias ──────────────────────────────────────── */

export const GROUP_PANEL_FEE = 299;

/* ============================================================
   LO QUE SE DICE DE CADA PLAN (auditoría 2026-10-02, MIC-05)
   ------------------------------------------------------------
   La portada, «Crear otro restaurante» y Suscripción describían los
   planes cada una a su manera («Lealtad, encuestas y reservaciones»
   aquí, «Panel de mesero, recetas y cupones» allá). Cuatro puntos por
   plan, aquí, y todas las pantallas los leen de este sitio. `false`
   marca lo que el plan NO trae (se pinta tachado o en gris).
   ============================================================ */
export const PLAN_POINTS: Record<PlanCode, { text: string; positive: boolean }[]> = {
  BASICO: [
    { text: 'Menú digital con código QR', positive: true },
    { text: `Hasta ${PLANS.BASICO.maxProducts} platillos activos · ${PLANS.BASICO.users} usuario`, positive: true },
    { text: 'Tu logo y color de marca', positive: true },
    { text: 'Sin pedidos en línea', positive: false },
  ],
  EN_LINEA: [
    { text: 'Pedidos en línea y mostrador', positive: true },
    { text: 'Ventas, gastos y corte de caja', positive: true },
    { text: `${PLANS.EN_LINEA.users} usuario · hasta ${PLANS.EN_LINEA.mesas} mesas`, positive: true },
    { text: 'Platillos ilimitados e inventario básico', positive: true },
  ],
  ESTANDAR: [
    { text: 'Pantalla de cocina y comandas', positive: true },
    { text: 'Meseros con acceso propio y plano de mesas', positive: true },
    { text: `${PLANS.ESTANDAR.users} usuarios · hasta ${PLANS.ESTANDAR.mesas} mesas`, positive: true },
    { text: 'Impresión automática en una impresora', positive: true },
  ],
  PREMIUM: [
    { text: 'Recetas, costos y lista de compras', positive: true },
    { text: 'Puntos de lealtad y reservaciones', positive: true },
    { text: 'Usuarios y mesas ilimitados', positive: true },
    { text: 'Analítica avanzada e impresión por estación', positive: true },
  ],
  PRO: [
    { text: 'Todo lo de Premium', positive: true },
    { text: 'Facturación electrónica (FEL)', positive: true },
    { text: 'Proveedores y compras', positive: true },
    { text: 'Soporte prioritario', positive: true },
  ],
};

const ESCALON_WEB: Record<(typeof PUBLIC_PLANS)[number], string> = {
  BASICO: 'Para publicar tu menú hoy',
  EN_LINEA: 'Para cafés, cocinas de entrega y quienes operan solos',
  ESTANDAR: 'Todo Emprendedor + equipo de salón y cocina',
  PREMIUM: 'Todo Estándar + control de costos y fidelización',
};

export function planesDeLaWeb(pricing: PlanPricing) {
  return PUBLIC_PLANS.map((code) => ({
    code, nombre: PLANS[code].name, precio: planPriceQ(pricing, code),
    escalon: ESCALON_WEB[code], puntos: PLAN_POINTS[code],
  }));
}

/* Contrato de presentación 0.2. Solo lectura: no recalcula cobros ni facturas.
   La tarifa pública es GTQ; el acuerdo particular solo viaja al panel autorizado. */
export const PLAN_CONTRACT_VERSION = '2026-12-20';

type BooleanPlanFeature = 'hasOrders' | 'hasWhatsapp' | 'hasRealtime' | 'hasFullTheme'
  | 'hasWaiterPanel' | 'hasKitchen' | 'hasTeam' | 'hasPrinting' | 'hasPrintStations' | 'hasFinance' | 'hasAnalytics' | 'hasAdvancedCoupons' | 'hasProductInventory';
export type PlanCapability = {
  key: string;
  label: string;
  feature?: BooleanPlanFeature;
  flag?: PlanFeatureFlag;
  module?: ActivatableModuleKey;
  always?: boolean;
};

/** La comparativa y la suscripción muestran el mismo catálogo y cuentan sus filas. */
export const PLAN_CAPABILITIES: PlanCapability[] = [
  { key: 'catalogue', label: 'Menú digital con código QR', always: true },
  { key: 'atrae', label: 'Atrae clientes', always: true },
  { key: 'orders', label: 'Pedidos en línea', feature: 'hasOrders', flag: 'orders' },
  { key: 'sales-summary', label: 'Resumen de ventas', feature: 'hasOrders' },
  // Avisos automáticos por WhatsApp Cloud API siguen ocultos para dueños
  // (`WHATSAPP_PARA_DUENOS = false`) y Leogin no toma pedidos dentro del chat;
  // por eso no se anuncia como función en /planes ni en Suscripción.
  { key: 'realtime', label: 'Alertas en tiempo real', feature: 'hasRealtime', flag: 'orders' },
  { key: 'kitchen', label: 'Pantalla de cocina', feature: 'hasKitchen' },
  { key: 'theme', label: 'Personalización completa', feature: 'hasFullTheme' },
  { key: 'waiter', label: 'Panel de mesero independiente', feature: 'hasWaiterPanel' },
  { key: 'printing', label: 'Impresión automática de comandas y recibos (una impresora, con la PC del local)', feature: 'hasPrinting' },
  { key: 'print-stations', label: 'Una impresora por estación (cocina, barra…)', feature: 'hasPrintStations' },
  { key: 'advanced-coupons', label: 'Reglas avanzadas de cupón: compra mínima y límite de usos', feature: 'hasAdvancedCoupons' },
  { key: 'finance', label: 'Reportes financieros y corte de caja', feature: 'hasFinance', flag: 'finanzas' },
  { key: 'analytics', label: 'Analítica', feature: 'hasAnalytics', flag: 'analitica' },
  { key: 'inventory', label: 'Inventario de platillos', feature: 'hasProductInventory', flag: 'inventario' },
  { key: 'staff', label: 'Personal y permisos', feature: 'hasTeam', flag: 'personal' },
  ...ACTIVATABLE_MODULES.map((m) => ({ key: m.key, label: m.key === 'recetas' ? 'Recetas, costos y lista de compras' : m.label, module: m.key })),
];

export function publicPlanCapabilities(): PlanCapability[] {
  return PLAN_CAPABILITIES.filter((item) => PUBLIC_PLANS.some((code) =>
    item.module ? isModuleIncluded(code, item.module) : !!(item.always || (item.feature && PLANS[code][item.feature]))));
}

export type PlanOrderType = 'dine_in' | 'pickup' | 'delivery';
export const PLAN_ORDER_TYPE_LABELS: Record<PlanOrderType, string> = {
  dine_in: 'Comer en local', pickup: 'Para llevar', delivery: 'A domicilio',
};
export const ALL_PLAN_ORDER_TYPES: PlanOrderType[] = ['dine_in', 'pickup', 'delivery'];

export function validPlanCode(value: string | null | undefined): PlanCode {
  return PLAN_ORDER.includes(value as PlanCode) ? value as PlanCode : 'BASICO';
}

export function formatPlanAmount(amount: number, currency = 'GTQ'): string {
  return fmtMoney(amount, currency, Number.isInteger(amount) ? 0 : 2);
}

/* ── Una sola manera de decirlo (auditoría 28-nov, P0-07 y P0-08) ──
   La landing decía «impresión en Premium», la demo «con Premium» y /planes
   «desde Estándar»; la configuración asistida era «consulta su tarifa»,
   «Q0» y «¡te lo armamos hoy!» a la vez. Estas frases salen de PLANS y de
   la tarifa vigente, así que todas las pantallas dicen lo mismo. */

/** «Desde Estándar: impresión automática con 1 impresora. Premium: una impresora por estación.» */
export function impresionCopy(): string {
  const una = PUBLIC_PLANS.find((c) => PLANS[c].hasPrinting);
  const varias = PUBLIC_PLANS.find((c) => PLANS[c].hasPrintStations);
  if (!una) return '';
  const base = `Desde ${PLANS[una].name}: impresión automática con 1 impresora.`;
  return varias && varias !== una ? `${base} ${PLANS[varias].name}: una impresora por estación.` : base;
}

/** El plan más barato que imprime solo («Estándar»). */
export function primerPlanConImpresion(): string {
  return PLANS[PUBLIC_PLANS.find((c) => PLANS[c].hasPrinting) ?? 'PREMIUM'].name;
}

/** El plan público más económico que permite recibir pedidos («Estándar» mientras En línea esté deshabilitado). */
export function primerPlanConPedidos(): PlanCode {
  return PUBLIC_PLANS.find((c) => PLANS[c].hasOrders) ?? 'ESTANDAR';
}

/** La configuración asistida no se cobra (decisión del dueño, 2026-12-07): la web
    nunca anuncia un cobro de implementación, aunque el Super tenga una referencia. */
export function configAsistidaCopy(_pricing?: PlanPricing): string {
  return 'Te ayudamos a configurarlo sin costo';
}

export type PlanBillingSnapshot = {
  monthly_fee: number;
  auto_price: boolean;
  /** Plan con el que se acordó `monthly_fee` (mig. 191). */
  plan_del_precio?: string | null;
  currency?: string;
  started_at?: string | null;
};

export type PlanPresentationInput = {
  plan?: string | null;
  pricing: PlanPricing;
  modules?: Record<string, boolean> | null;
  settings?: ModuleSettings | null;
  orderTypes?: PlanOrderType[];
  /** Solo el llamador que comprobó la configuración puede afirmar que está lista. */
  configured?: Record<string, boolean | null>;
  billing?: PlanBillingSnapshot | null;
  /** Importe del motor existente de facturación, nunca calculado de nuevo aquí. */
  computedFee?: number | null;
};

export function planPresentation(input: PlanPresentationInput) {
  const code = validPlanCode(input.plan);
  const plan = PLANS[code];
  const modules = withPlanFloor(code, input.modules ?? {});
  const publicKeys = new Set(publicPlanCapabilities().map((item) => item.key));
  const capabilities = PLAN_CAPABILITIES.map((item) => {
    const included = item.module ? isModuleIncluded(code, item.module) : !!(item.always || (item.feature && plan[item.feature]));
    const enabled = included || (item.module ? modules[item.module] === true : !!(item.flag && modules[item.flag]));
    const configured = input.configured?.[item.key] ?? null;
    const active = enabled && (item.module ? isModuleActive(modules, input.settings, item.module) : true);
    return { ...item, included, enabled, configured, active };
  }).filter((item) => item.enabled || publicKeys.has(item.key));
  const availableOrderTypes = plan.hasOrders ? orderTypesForPlan(code, ALL_PLAN_ORDER_TYPES) : [];
  const selectedOrderTypes = (input.orderTypes ?? []).filter((type) => availableOrderTypes.includes(type));
  const maxOrderTypes = availableOrderTypes.length;
  const publicAmount = input.pricing.prices[code];
  const billing = input.billing;
  const manual = billing?.auto_price === false;
  /* Precio acordado (mig. 191): en automático se cobra el precio del plan
     al contratarlo, aunque la tarifa pública cambie después. Solo si el plan
     cambió y aún no se volvió a fijar, vale el cálculo del motor. */
  const agreed = !manual && !!billing && billing.plan_del_precio === code;
  const monthlyAmount = manual || agreed ? billing!.monthly_fee
    : billing ? input.computedFee ?? billing.monthly_fee : publicAmount;
  const currency = billing?.currency ?? 'GTQ';
  const monthlyLabel = monthlyAmount === 0 ? 'Gratis' : `${formatPlanAmount(monthlyAmount, currency)}${currency === 'GTQ' ? '' : ` ${currency}`} / mes`;
  const policy = plan.monthlyOrderCap
    ? `Hasta ${plan.monthlyOrderCap} pedidos al mes · límite blando: ningún pedido se corta`
    : plan.hasOrders ? 'Sin tope de pedidos ni comisión por venta' : 'Menú digital · sin pedidos';
  const orderScope = !plan.hasOrders ? 'Menú digital · sin pedidos'
    : availableOrderTypes.map((type) => PLAN_ORDER_TYPE_LABELS[type]).join(' · ');
  const selectedScope = selectedOrderTypes.length
    ? `Modalidades activas: ${selectedOrderTypes.map((type) => PLAN_ORDER_TYPE_LABELS[type]).join(' · ')}`
    : ''; // Sin dato no se dice nada: «sin comprobar» era un texto interno (P0-05).
  return {
    version: PLAN_CONTRACT_VERSION, code, name: plan.name, tagline: plan.tagline,
    points: PLAN_POINTS[code], capabilities,
    includedCount: capabilities.filter((item) => item.included).length,
    enabledCount: capabilities.filter((item) => item.enabled).length,
    activeCount: capabilities.filter((item) => item.active).length,
    moduleCounts: {
      included: capabilities.filter((item) => item.module && item.included).length,
      enabled: capabilities.filter((item) => item.module && item.enabled).length,
      active: capabilities.filter((item) => item.module && item.active).length,
      configured: capabilities.filter((item) => item.module && item.enabled && item.configured === true).length,
    },
    availableOrderTypes, selectedOrderTypes, maxOrderTypes, orderScope, selectedScope, policy,
    publicAmount, publicLabel: planPriceLabel(input.pricing, code),
    setupAmount: input.pricing.setupFees?.[code] ?? plan.setupFee,
    monthlyAmount, monthlyLabel, currency, manual, agreed,
    billingConfigured: !!billing,
    priceExplanation: manual ? 'Precio acordado para este restaurante. La tarifa pública es una referencia.'
      : agreed ? 'Precio del plan al contratarlo. Si la tarifa pública cambia, el tuyo se mantiene mientras sigas en este plan.'
      : billing && input.computedFee == null ? 'Mensualidad guardada; no se pudo comprobar el cálculo actual.'
      : billing ? 'Mensualidad automática del plan; encender o apagar funciones no cambia la tarifa.'
        : 'Tarifa pública de referencia; el cobro de este restaurante aún no está configurado.',
    billingStartedAt: billing?.started_at ?? null,
    usersLabel: plan.users === 'unlimited' ? 'Usuarios ilimitados' : `${plan.users} ${plan.users === 1 ? 'usuario' : 'usuarios'} del panel`,
    mesasLabel: plan.mesas === 'unlimited' ? 'Mesas ilimitadas' : plan.mesas ? `Hasta ${plan.mesas} mesas` : 'Sin mesas',
    productsLabel: plan.maxProducts ? `Hasta ${plan.maxProducts} platillos activos` : 'Platillos ilimitados',
  };
}

/** Resumen de operación para Hoy, sin confundir lo permitido con lo encendido. */
export function planOperationCopy(presentation: ReturnType<typeof planPresentation>): string {
  return `Tu plan ${presentation.name}: ${presentation.orderScope}.${presentation.selectedScope ? ` ${presentation.selectedScope}.` : ''}`;
}

/** Una selección de plan no elimina un acuerdo manual: el motor solo aplica
 *  auto_price. Salvo bajar a un plan gratis, que es cancelar y detiene los
 *  cobros también para un acuerdo manual (LZ-08, actions/cambiar-plan.ts). */
export function planChangePresentation(current: ReturnType<typeof planPresentation> | null | undefined, target: PlanCode, pricing: PlanPricing) {
  const conservaAcuerdo = current?.manual && pricing.prices[target] !== 0;
  return planPresentation({
    plan: target, pricing,
    billing: conservaAcuerdo ? { auto_price: false, monthly_fee: current.monthlyAmount, currency: current.currency } : null,
  });
}

export function capabilityStateLabel(item: ReturnType<typeof planPresentation>['capabilities'][number]): string {
  if (!item.enabled) return 'No incluido ni habilitado';
  const origin = item.included ? 'Incluido en tu plan' : 'Habilitado por excepción';
  const config = item.configured === null ? null : item.configured ? 'configurado' : 'sin configurar';
  return `${origin} · ${item.active ? 'encendido' : 'apagado'}${config ? ` · ${config}` : ''}`;
}

/** La misma política se utiliza en las tarjetas y en la FAQ. */
export function planGrowthCopy(pricing: PlanPricing): string {
  void pricing;
  return 'Los planes de pago tienen mensualidad fija, sin tope de pedidos y con 0 % de comisión por venta. Encender o apagar canales no cambia el precio del plan.';
}

export function planComparisonCopy(pricing: PlanPricing): string {
  return PUBLIC_PLANS.map((code) => {
    const c = planPresentation({ plan: code, pricing });
    return `${c.name} (${c.publicLabel}): ${c.orderScope}. ${c.productsLabel}, ${c.usersLabel}, ${c.mesasLabel}. ${c.policy}. Configuración asistida: ${formatPlanAmount(c.setupAmount)}.`;
  }).join(' ');
}

/* ============================================================
   CAMBIAR DE PLAN (desde el panel del dueño, 2026-10-28)
   ------------------------------------------------------------
   `withPlanFloor` solo SUBE: garantiza lo que el plan nuevo promete,
   pero no apaga lo que traía el anterior. Al bajar de Premium a En
   línea, analítica, inventario, cupones o lealtad se quedaban
   encendidos en el jsonb y el restaurante seguía teniendo lo que ya
   no paga. Aquí se apaga lo que el plan de antes daba y el nuevo no,
   y después se aplica el piso del nuevo.
   ============================================================ */

const BANDERAS_DE_PLAN: PlanFeatureFlag[] = ['orders', 'whatsapp_notify', 'analitica', 'inventario', 'personal', 'finanzas'];

/** Módulos con los que queda el restaurante al pasar de `antes` a `despues`. */
export function modulosAlCambiarDePlan(
  antes: PlanCode,
  despues: PlanCode,
  modules: Record<string, boolean> = {},
): Record<string, boolean> {
  const out: Record<string, boolean> = { ...modules };
  const piso = planFeatureFloor(despues);
  for (const f of BANDERAS_DE_PLAN) out[f] = piso[f];
  for (const key of INCLUDED_MODULES[antes] ?? []) {
    if (!INCLUDED_MODULES[despues].includes(key)) out[key] = false;
  }
  return withPlanFloor(despues, out);
}

/** Modos de pedido con los que queda el tema al cambiar de plan: se quita lo
 *  que el plan nuevo no permite y, si no queda ninguno, los de fábrica. */
export function modosAlCambiarDePlan(
  plan: PlanCode,
  actuales: ('dine_in' | 'pickup' | 'delivery')[],
): ('dine_in' | 'pickup' | 'delivery')[] {
  if (plan === 'BASICO') return ['pickup'];
  const modos = orderTypesForPlan(plan, actuales);
  if (modos.length > 0) return modos;
  return ['dine_in', 'delivery', 'pickup'];
}

/** Lo que el restaurante deja de tener al pasar de `antes` a `despues`, para avisarle antes de confirmar. */
export function loQueSePierde(antes: PlanCode, despues: PlanCode): string[] {
  const a = PLANS[antes];
  const d = PLANS[despues];
  const fuera: string[] = [];
  if (a.hasOrders && !d.hasOrders) fuera.push('Pedidos en línea');
  // Básico no recibe pedidos: pasar de Básico a En línea no quita «comer en local».
  if (a.hasOrders && d.hasOrders && !orderTypesForPlan(despues, ['dine_in']).length && orderTypesForPlan(antes, ['dine_in']).length) fuera.push('Pedidos para comer en local');
  if (a.hasWaiterPanel && !d.hasWaiterPanel) fuera.push('Panel de mesero independiente');
  if (a.hasKitchen && !d.hasKitchen) fuera.push('Pantalla de cocina');
  if (d.mesas !== 'unlimited' && (a.mesas === 'unlimited' || a.mesas > d.mesas)) {
    fuera.push(d.mesas ? `Mesas por encima del cupo de ${d.mesas}` : 'Servicio en mesas');
  }
  if (a.hasPrinting && !d.hasPrinting) fuera.push('Impresión de comandas');
  if (a.hasFinance && !d.hasFinance) fuera.push('Reportes financieros y corte de caja');
  if (a.hasAnalytics && !d.hasAnalytics) fuera.push('Analítica avanzada');
  if (a.hasProductInventory && !d.hasProductInventory) fuera.push('Inventario de platillos');
  if (a.hasFullTheme && !d.hasFullTheme) fuera.push('Personalización completa');
  const modulos = (INCLUDED_MODULES[antes] ?? []).filter((k) => !INCLUDED_MODULES[despues].includes(k));
  if (modulos.length > 0) fuera.push(`${modulos.length} ${modulos.length === 1 ? 'herramienta incluida' : 'herramientas incluidas'} (lealtad, cupones y más)`);
  if (d.maxProducts && !a.maxProducts) fuera.push(`Platillos ilimitados (el plan nuevo llega a ${d.maxProducts})`);
  return fuera;
}

/**
 * La regla del tope de En línea, con las MISMAS palabras en Planes, Vende en
 * línea y donde haga falta explicarla (WEB-UX-03). Antes Planes decía que el
 * precio era fijo «sin importar cuántos pedidos recibas» mientras Vende en
 * línea hablaba de 300 al mes: el dueño tenía que adivinar cuál valía. La
 * regla es la de lib/tope-pedidos.ts: tope blando, se avisa y se sube el mes
 * siguiente.
 */
/* PLAN-02 (auditoría funcional 2026-11-25): la regla vigente en código es
   un tope BLANDO (lib/tope-pedidos.ts): ningún pedido se corta, el panel
   avisa al 80 % y al pasarlo, y pide subir el mes siguiente. No hay ningún
   cambio de plan automático: lo confirma el dueño en Mi suscripción. El
   texto anterior («al mes siguiente pasas a Estándar») sonaba automático y
   no decía cuánto costaba Estándar.
   Decisión del dueño (2026-11-25): si no acepta el cambio, se queda en En
   línea al mismo precio, ningún pedido se corta y el aviso vuelve cada mes
   que pase el tope. */
export function reglaDelTopeEnLinea(precioEstandar?: string): string {
  const tope = PLANS.EN_LINEA.monthlyOrderCap ?? 300;
  const estandar = precioEstandar ? `Estándar (${precioEstandar})` : 'Estándar';
  return `En línea incluye hasta ${tope} pedidos al mes. Si un mes los pasas, ningún pedido se corta: te avisamos y te proponemos pasar a ${estandar}. El cambio lo confirmas tú; si prefieres quedarte, sigues en En línea al mismo precio y recibiendo pedidos, y el aviso vuelve cada mes que pases el tope.`;
}
