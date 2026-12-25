import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
import { DIAS_PRUEBA, PLANS, planPresentation, type PlanCode, type PlanPricing } from '@/lib/plans';
import { resolveTheme, type ThemeRow } from '@/lib/theme/resolve';
import type { ModuleSettings } from '@/lib/modules';
import { cobroVencido, hoyEnGuatemala } from '@/lib/cobro-fechas';

/**
 * Tag de caché de la configuración de precios de la plataforma.
 * Quien escriba en `platform_settings` debe invalidarlo con updateTag() —
 * si no, la web pública seguirá mostrando el precio viejo hasta 5 minutos.
 */
export const PRICING_SETTINGS_TAG = 'pricing-settings';

/* ============================================================
   FACTURACIÓN — Cobro de Leogin a sus restaurantes (mig. 028)
   ------------------------------------------------------------
   Capa de datos pura (service role). Los llamadores validan la
   sesión: las páginas /super/* ya están protegidas por su layout
   (SUPER_ADMIN); el panel del dueño accede vía server actions que
   autorizan al restaurante.
   ============================================================ */

export type InvoiceConcept = 'MONTHLY' | 'SETUP' | 'PRORATE' | 'OTHER';
export type InvoiceStatus = 'PENDING' | 'PAID' | 'CANCELLED';

export interface BillingConfig {
  restaurant_id: string;
  currency: string;
  setup_fee: number;
  monthly_fee: number;
  billing_day: number;
  active: boolean;
  started_at: string | null;
  notes: string | null;
  /** true = la mensualidad es el precio del plan al contratarlo; false = monto manual (override). */
  auto_price: boolean;
  /** Plan con el que se fijó `monthly_fee` (mig. 191). Si no coincide con el
   *  plan actual, el próximo corte vuelve a fijar el precio. */
  plan_del_precio: string | null;
  /** Cuándo se acordó `monthly_fee` por última vez (mig. 191). */
  precio_fijado_en: string | null;
  /** Override de días de gracia; null = usa el global. */
  grace_days: number | null;
  /** El sistema lo suspendió por impago (no una suspensión manual). */
  suspended_for_nonpayment: boolean;
  /** El admin pausó la suspensión automática; el cron no suspenderá aunque haya mora. */
  admin_override_suspend: boolean;
  /** Fin de la prueba gratis (null = sin prueba). En prueba: active=false y esta fecha futura. */
  trial_ends_at: string | null;
  trial_started_at?: string | null;
  trial_confirmed_at?: string | null;
  trial_finished_at?: string | null;
  created_at: string;
  updated_at: string;
}

/** Parámetros globales de precio + gracia (platform_settings, mig. 035 + 072). */
export interface PricingSettings {
  basico: number;
  enLinea: number;
  estandar: number;
  premium: number;
  pro: number;
  /** Cobro único de configuración asistida por plan (referencia; se factura manual). */
  setupFeeBasico: number;
  setupFeeEnLinea: number;
  setupFeeEstandar: number;
  setupFeePremium: number;
  setupFeePro: number;
  setupFeeDefault: number;
  groupPanelFee: number;
  graceDays: number;
  autoSuspend: boolean;
  autoGenerate: boolean;
  trialDays: number;
  /** Correos antes de vencer y cuando sigue pendiente. */
  avisosCorreo: boolean;
}

/** Metadatos de plan para UI (color de badge, etc.) — precio/label vienen de plans.ts. */
export const PLAN_META: Record<string, {
  label: string;
  price: number;
  hasOrders: boolean;
  color: string;
}> = Object.fromEntries(
  (Object.keys(PLANS) as PlanCode[]).map((code) => [
    code,
    {
      label: PLANS[code].name,
      price: PLANS[code].priceMonthly,
      hasOrders: PLANS[code].hasOrders,
      color: code === 'BASICO' ? 'gray' : code === 'EN_LINEA' ? 'sky' : code === 'ESTANDAR' ? 'emerald' : code === 'PREMIUM' ? 'blue' : 'purple',
    },
  ]),
);

export function planLabel(plan: string | null | undefined): string {
  return PLAN_META[plan ?? '']?.label ?? (plan ?? '—');
}

export function planHasOrders(plan: string | null | undefined): boolean {
  return PLAN_META[plan ?? '']?.hasOrders ?? false;
}

export interface Invoice {
  id: string;
  restaurant_id: string;
  concept: InvoiceConcept;
  description: string | null;
  period: string | null;
  amount: number;
  currency: string;
  status: InvoiceStatus;
  due_date: string | null;
  paid_at: string | null;
  paid_amount: number | null;
  payment_method: string | null;
  notes: string | null;
  /** Por qué se anuló (mig. 225). Solo lo ve el super admin. */
  anulado_motivo: string | null;
  created_at: string;
}

/** Primer día del mes actual de Guatemala en formato YYYY-MM-DD, como el corte (mig. 222). */
export function currentPeriod(date = new Date()): string {
  return `${hoyEnGuatemala(date).slice(0, 7)}-01`;
}

const CONCEPTS: InvoiceConcept[] = ['MONTHLY', 'SETUP', 'PRORATE', 'OTHER'];
const STATUSES: InvoiceStatus[] = ['PENDING', 'PAID', 'CANCELLED'];

/** Una fila de `invoices` tal como la entrega la base, con sus tipos. */
export function normInvoice(row: Record<string, unknown>): Invoice {
  return {
    id: row.id as string,
    restaurant_id: row.restaurant_id as string,
    concept: (CONCEPTS.includes(row.concept as InvoiceConcept) ? row.concept : 'OTHER') as InvoiceConcept,
    description: (row.description as string | null) ?? null,
    period: (row.period as string | null) ?? null,
    amount: Number(row.amount ?? 0),
    currency: (row.currency as string) ?? 'GTQ',
    status: (STATUSES.includes(row.status as InvoiceStatus) ? row.status : 'PENDING') as InvoiceStatus,
    due_date: (row.due_date as string | null) ?? null,
    paid_at: (row.paid_at as string | null) ?? null,
    paid_amount: row.paid_amount != null ? Number(row.paid_amount) : null,
    payment_method: (row.payment_method as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    anulado_motivo: (row.anulado_motivo as string | null) ?? null,
    created_at: row.created_at as string,
  };
}

export const getBillingConfig = cache(
  async (restaurantId: string): Promise<BillingConfig | null> => {
    const db = createServiceClient();
    const { data } = await db
      .from('restaurant_billing')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    if (!data) return null;
    return normConfig(data);
  },
);

function normConfig(data: Record<string, unknown>): BillingConfig {
  return {
    restaurant_id: data.restaurant_id as string,
    currency: (data.currency as string) ?? 'GTQ',
    setup_fee: Number(data.setup_fee ?? 0),
    monthly_fee: Number(data.monthly_fee ?? 0),
    billing_day: Number(data.billing_day ?? 1),
    active: data.active !== false,
    started_at: (data.started_at as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
    auto_price: data.auto_price !== false,
    plan_del_precio: (data.plan_del_precio as string | null) ?? null,
    precio_fijado_en: (data.precio_fijado_en as string | null) ?? null,
    grace_days: data.grace_days != null ? Number(data.grace_days) : null,
    suspended_for_nonpayment: data.suspended_for_nonpayment === true,
    admin_override_suspend: data.admin_override_suspend === true,
    trial_ends_at: (data.trial_ends_at as string | null) ?? null,
    trial_started_at: (data.trial_started_at as string | null) ?? null,
    trial_confirmed_at: (data.trial_confirmed_at as string | null) ?? null,
    trial_finished_at: (data.trial_finished_at as string | null) ?? null,
    created_at: data.created_at as string,
    updated_at: data.updated_at as string,
  };
}

/** ¿El restaurante está en prueba gratis ahora mismo? */
export function isOnTrial(cfg: { active: boolean; trial_ends_at: string | null } | null): boolean {
  if (!cfg || cfg.active || !cfg.trial_ends_at) return false;
  return new Date(cfg.trial_ends_at).getTime() > Date.now();
}

/** Días que faltan para que termine la prueba (0 si ya venció o no hay). */
export function trialDaysLeft(cfg: { trial_ends_at: string | null } | null): number {
  if (!cfg?.trial_ends_at) return 0;
  const ms = new Date(cfg.trial_ends_at).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

/**
 * Parámetros globales de precio + gracia.
 *
 * Dos capas de caché a propósito:
 *  · `unstable_cache` (ENTRE peticiones): esto es configuración de PLATAFORMA
 *    —una sola fila de precios para todo Leogin— que cambia cuando el super
 *    admin la edita, o sea casi nunca. Estaba consultándose en vivo en cada
 *    visita a leogin.online, a /planes, a /registro y en cada pantalla del
 *    panel que enseña un precio: una ida y vuelta a Supabase, en la ruta
 *    crítica de la landing, para leer un número que lleva meses igual.
 *  · `cache` de React (DENTRO de una petición): la landing la pide desde
 *    varios sitios; sin esto, cada uno pagaría su propia lectura.
 *
 * No espera a que expiren los 5 minutos: `guardarAjustes` invalida el
 * tag `pricing-settings` con updateTag(), así que un cambio de precios se ve
 * en la web al instante (ver lib/super/guardar-ajustes.ts). El TTL es solo la red
 * de seguridad por si alguien toca la tabla por fuera de la app.
 */
const fetchPricingSettingsCached = unstable_cache(
  async (): Promise<PricingSettings> => leerPricingSettings(),
  ['platform-pricing-settings'],
  { revalidate: 300, tags: [PRICING_SETTINGS_TAG] },
);

/* Una lectura FALLIDA no es lo mismo que ajustes ausentes (auditoría de
   lanzamiento 2026-11-23, LZ-01). Antes el error se ignoraba y los valores
   de fábrica quedaban 5 minutos en la caché como si fueran los vigentes.
   Ahora `leerPricingSettings` lanza —unstable_cache no guarda un error— y
   aquí se avisa en el log y se responde con los de fábrica SOLO en esta
   petición: la siguiente vuelve a leer. Esto solo afecta lo que se MUESTRA;
   lo que se cobra lo calcula Postgres con sus propios ajustes. */
export const getPricingSettings = cache(async (): Promise<PricingSettings> => {
  try {
    return await fetchPricingSettingsCached();
  } catch (e) {
    console.error('[precios] No se pudo leer platform_settings; valores de fábrica solo en esta petición.', e);
    return construirPricingSettings(new Map());
  }
});

/** Lo guardado ahora mismo, sin caché. Lanza si no se pudo leer: Ajustes no
 *  puede enseñar los valores de fábrica como si fueran los vigentes. */
export async function leerPricingSettings(): Promise<PricingSettings> {
  const db = createServiceClient();
  const { data, error } = await db.from('platform_settings').select('key, value');
  if (error) throw new Error(`platform_settings: ${error.message}`);
  return construirPricingSettings(new Map((data ?? []).map((r: { key: string; value: string }) => [r.key, r.value])));
}

/** Ajustes de precios a partir de las filas de platform_settings; lo que
 *  falte toma el valor de fábrica. Exportada para probarla. */
export function construirPricingSettings(map: Map<string, string>): PricingSettings {
  const n = (k: string, d: number) => { const v = parseFloat(map.get(k) ?? ''); return isNaN(v) ? d : v; };
  const b = (k: string, d: boolean) => { const v = map.get(k); return v == null || v === '' ? d : v === 'true'; };
  return {
    basico:             n('plan_price_BASICO',   PLANS.BASICO.priceMonthly),
    enLinea:            n('plan_price_EN_LINEA', PLANS.EN_LINEA.priceMonthly),
    estandar:           n('plan_price_ESTANDAR', PLANS.ESTANDAR.priceMonthly),
    premium:            n('plan_price_PREMIUM',  PLANS.PREMIUM.priceMonthly),
    pro:                n('plan_price_PRO',      PLANS.PRO.priceMonthly),
    setupFeeBasico:     n('setup_fee_BASICO',   PLANS.BASICO.setupFee),
    setupFeeEnLinea:    n('setup_fee_EN_LINEA', PLANS.EN_LINEA.setupFee),
    setupFeeEstandar:   n('setup_fee_ESTANDAR', PLANS.ESTANDAR.setupFee),
    setupFeePremium:    n('setup_fee_PREMIUM',  PLANS.PREMIUM.setupFee),
    setupFeePro:        n('setup_fee_PRO',      PLANS.PRO.setupFee),
    setupFeeDefault:    n('setup_fee_default',  300),
    groupPanelFee:      n('group_panel_fee',    299),
    graceDays:          n('billing_grace_days',  10),
    autoSuspend:        b('billing_auto_suspend', true),
    autoGenerate:       b('billing_auto_generate', true),
    trialDays:          n('prueba_voluntaria_activa', 0) === 1 ? DIAS_PRUEBA : 0,
    avisosCorreo:       b('cobro_avisos_correo', true),
  };
}

/** Precios vigentes en la forma que consumen las superficies públicas
 *  (landing, /planes, /registro, suscripción, upsells del panel).
 *  Única puerta para MOSTRAR precios: refleja los overrides que el
 *  super admin guarda en /super/ajustes/precios. */
export const getEffectivePlanPricing = cache(async (): Promise<PlanPricing> => {
  const s = await getPricingSettings();
  return {
    prices: {
      BASICO: s.basico,
      EN_LINEA: s.enLinea,
      ESTANDAR: s.estandar,
      PREMIUM: s.premium,
      PRO: s.pro,
    },
    groupPanelFee: s.groupPanelFee,
    trialDays: s.trialDays,
    setupFees: { BASICO: s.setupFeeBasico, EN_LINEA: s.setupFeeEnLinea, ESTANDAR: s.setupFeeEstandar, PREMIUM: s.setupFeePremium, PRO: s.setupFeePro },
  };
});

/** Precio mensual sugerido por el plan + sucursales (vía RPC org-aware). */
export async function computeSuggestedFee(restaurantId: string): Promise<number> {
  const db = createServiceClient();
  const { data, error } = await db.rpc('leogin_compute_monthly_fee', { p_restaurant_id: restaurantId });
  if (error || data == null) return 0;
  return Number(data);
}

/**
 * Lo que se facturará el mes que viene si el restaurante deja su configuración
 * como está ahora.
 *
 * No es una estimación: se le pregunta al MISMO motor que factura
 * (leogin_compute_monthly_fee) por el periodo siguiente. Su ventana de
 * evaluación es el mes en curso, y el último tramo del historial se extiende
 * hasta el final del mes — o sea, "si lo dejas así". Cualquier cálculo hecho
 * aparte en la app acabaría desviándose de la factura real; esto no puede.
 */
export async function computeNextPeriodFee(restaurantId: string): Promise<number | null> {
  const db = createServiceClient();
  const now = new Date();
  const nextPeriodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
    .toISOString()
    .slice(0, 10);
  const { data, error } = await db.rpc('leogin_compute_monthly_fee', {
    p_restaurant_id: restaurantId,
    p_period_start: nextPeriodStart,
  });
  if (error || data == null) return null;
  return Number(data);
}

/** Desglose de mensualidad para mostrar al dueño / super admin. Precio fijo
 *  del plan — sin descuento por canal ni módulos a la carta (ver plans.ts). */
export interface FeeBreakdown {
  plan: string | null;
  base: number;
  final: number;
}

export async function getFeeBreakdown(restaurantId: string): Promise<FeeBreakdown | null> {
  const db = createServiceClient();
  const { data, error } = await db.rpc('leogin_fee_breakdown', { p_restaurant_id: restaurantId });
  if (error || !data) return null;
  const d = data as Record<string, unknown>;
  if (!d.plan) return null;
  return {
    plan:  (d.plan as string) ?? null,
    base:  Number(d.base ?? 0),
    final: Number(d.final ?? 0),
  };
}

/** Contrato de solo lectura compartido por Hoy, Suscripción, Funciones y Super.
 * Los llamadores autorizan el restaurante. No aplica precios ni modifica historia. */
export const getRestaurantPlanPresentation = cache(async (restaurantId: string) => {
  const [{ data: restaurant }, billing, fee, pricing] = await Promise.all([
    createServiceClient().from('restaurants')
      .select('plan_actual, modules, module_settings, restaurant_themes(*)').eq('id', restaurantId).maybeSingle(),
    getBillingConfig(restaurantId), getFeeBreakdown(restaurantId), getEffectivePlanPricing(),
  ]);
  if (!restaurant) return null;
  const embedded = restaurant.restaurant_themes;
  const theme = (Array.isArray(embedded) ? embedded[0] : embedded) as ThemeRow | null;
  return planPresentation({
    plan: restaurant.plan_actual as string | null,
    pricing, billing, computedFee: fee?.final,
    modules: restaurant.modules as Record<string, boolean> | null,
    settings: restaurant.module_settings as ModuleSettings | null,
    orderTypes: resolveTheme(theme).config.orderTypes,
  });
});

export const getInvoices = cache(
  async (restaurantId: string, limit = 100): Promise<Invoice[]> => {
    const db = createServiceClient();
    const { data } = await db
      .from('invoices')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 500));
    return (data ?? []).map((r) => normInvoice(r as Record<string, unknown>));
  },
);

/** ¿La factura está vencida? (pendiente y su fecha límite ya pasó en Guatemala). */
export function isOverdue(inv: Invoice, today = new Date()): boolean {
  return cobroVencido(inv, hoyEnGuatemala(today));
}
