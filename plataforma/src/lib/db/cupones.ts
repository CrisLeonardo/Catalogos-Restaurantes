import { createServiceClient } from '@/lib/supabase/service';
import { lecturaDe, type Lectura } from '@/lib/db/lectura';
import { isModuleActive, type ModuleSettings } from '@/lib/modules';
import { hasModuleEntitlement, hasPlanFeature, PLANS, validPlanCode } from '@/lib/plans';
import { estadoDelCupon, type CuponVigencia } from '@/lib/cupones/vigencia';

export async function accesoCupones(restaurantId: string) {
  const { data: local } = await createServiceClient()
    .from('restaurants')
    .select('plan_actual, modules, module_settings, timezone')
    .eq('id', restaurantId)
    .maybeSingle();
  if (!local) return null;

  return accesoDesdeLocal(local);
}

function accesoDesdeLocal(local: {
  plan_actual: string | null;
  modules: Record<string, boolean> | null;
  module_settings: ModuleSettings | null;
  timezone: string | null;
}) {
  const plan = validPlanCode(local.plan_actual);
  const modules = local.modules as Record<string, boolean> | null;
  const enabled = hasModuleEntitlement(plan, modules, 'cupones');
  const active = isModuleActive({ cupones: enabled }, local.module_settings as ModuleSettings | null, 'cupones');
  return {
    active,
    acceptsOrders: hasPlanFeature(plan, modules, 'orders'),
    advanced: PLANS[plan].hasAdvancedCoupons,
    timezone: (local.timezone as string | null) || 'America/Guatemala',
  };
}

export type DiscountType = 'PERCENT' | 'FIXED';

export interface Coupon {
  id: string;
  restaurant_id: string;
  code: string;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number;
  min_order: number | null;
  max_uses: number | null;
  uses: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
}

/** Un error ya no se pinta «Aún no tienes cupones» (auditoría 2026-11-03, X20). */
export async function getCoupons(restaurantId: string): Promise<Lectura<Coupon[]>> {
  const db = createServiceClient();
  const { data, error } = await db
    .from('coupons')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });
  return lecturaDe(error, data as Coupon[] | null, [], { contexto: 'getCoupons' });
}

export async function getCouponByCode(restaurantId: string, code: string): Promise<Coupon | null> {
  const db = createServiceClient();
  const { data } = await db
    .from('coupons')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('code', code.toUpperCase().trim())
    .eq('is_active', true)
    .maybeSingle();
  return data as Coupon | null;
}

/** Descuento en dinero que aplica un cupón sobre el subtotal. */
export function computeCouponDiscount(coupon: Coupon, subtotal: number): number {
  const d = coupon.discount_type === 'PERCENT'
    ? subtotal * (Number(coupon.discount_value) / 100)
    : Number(coupon.discount_value);
  return Math.max(0, Math.min(d, subtotal));
}

/** Mismo estado que ve el dueño en su panel (lib/cupones/vigencia) + el mínimo de compra. */
export function isCouponLive(c: Coupon, subtotal: number): boolean {
  if (estadoDelCupon(c) !== 'vigente') return false;
  if (c.min_order != null && subtotal < Number(c.min_order)) return false;
  return true;
}

/**
 * Por qué un código no aplica, dicho al comensal (auditoría 28-nov, CHK-08).
 * Antes todo era «Cupón no válido o no aplica a tu pedido» y quien estaba a
 * Q10 del mínimo no sabía que le bastaba agregar algo.
 */
export async function diagnosticarCupon(
  restaurantId: string,
  code: string,
  subtotal: number,
  formato: (n: number) => string,
): Promise<{ ok: true; coupon: Coupon; discount: number } | { ok: false; error: string }> {
  const NO_EXISTE = 'No encontramos ese cupón. Revisa cómo se escribe.';
  const acceso = await accesoCupones(restaurantId);
  if (!acceso?.active || !acceso.acceptsOrders) return { ok: false, error: 'Este restaurante no tiene cupones activos.' };
  const coupon = await getCouponByCode(restaurantId, code);
  if (!coupon) return { ok: false, error: NO_EXISTE };
  switch (estadoDelCupon(coupon)) {
    case 'vencido': return { ok: false, error: 'Este cupón venció.' };
    case 'agotado': return { ok: false, error: 'Este cupón ya se usó el máximo de veces.' };
    case 'pausado': return { ok: false, error: 'Este cupón no está disponible ahora.' };
    case 'programado': return { ok: false, error: 'Este cupón todavía no empieza.' };
  }
  if (coupon.min_order != null && subtotal < Number(coupon.min_order)) {
    const min = Number(coupon.min_order);
    return { ok: false, error: `Aplica desde ${formato(min)} (te faltan ${formato(Math.round((min - subtotal) * 100) / 100)}).` };
  }
  const discount = computeCouponDiscount(coupon, subtotal);
  if (discount <= 0) return { ok: false, error: 'Este cupón no aplica a tu pedido.' };
  return { ok: true, coupon, discount };
}

/**
 * Resuelve el cupón aplicable a un pedido a partir del código escrito por
 * el cliente en el checkout. Devuelve el cupón + el descuento, o null si
 * el código no existe, está pausado/vencido/agotado, o no aplica al monto.
 */
export async function resolveCoupon(
  restaurantId: string,
  code: string | null | undefined,
  subtotal: number,
): Promise<{ coupon: Coupon; discount: number } | null> {
  if (!code?.trim()) return null;
  const acceso = await accesoCupones(restaurantId);
  if (!acceso?.active || !acceso.acceptsOrders) return null;
  const coupon = await getCouponByCode(restaurantId, code);
  if (!coupon || !isCouponLive(coupon, subtotal)) return null;
  const discount = computeCouponDiscount(coupon, subtotal);
  if (discount <= 0) return null;
  return { coupon, discount };
}

/**
 * ¿Tiene el restaurante al menos un cupón vigente? (para mostrar el campo
 * en el checkout).
 *
 * Antes traía 20 cupones activos y filtraba fechas después: con veinte
 * vencidos por delante, uno válido no habilitaba el campo (auditoría
 * 2026-11-03, X06). Ahora las fechas se filtran en la base y no hay tope;
 * los usos se miran aquí porque PostgREST no compara dos columnas.
 */
export async function hasActiveCoupons(restaurantId: string): Promise<boolean> {
  const db = createServiceClient();
  const ahora = new Date().toISOString();
  // La configuración y los cupones pertenecen al mismo restaurante: la
  // relación evita otra ida y vuelta antes de poder mostrar la carta.
  // El filtro de fechas sigue en SQL, sin truncar la lista a 20 cupones.
  const { data } = await db
    .from('restaurants')
    .select('plan_actual, modules, module_settings, timezone, coupons(is_active, valid_from, valid_until, max_uses, uses)')
    .eq('id', restaurantId)
    .eq('coupons.is_active', true)
    .or(`valid_from.is.null,valid_from.lte.${ahora}`, { referencedTable: 'coupons' })
    .or(`valid_until.is.null,valid_until.gt.${ahora}`, { referencedTable: 'coupons' })
    .maybeSingle();
  if (!data) return false;
  const acceso = accesoDesdeLocal(data);
  if (!acceso.active || !acceso.acceptsOrders) return false;

  return (data.coupons ?? []).some((c) => estadoDelCupon(c as CuponVigencia) === 'vigente');
}
