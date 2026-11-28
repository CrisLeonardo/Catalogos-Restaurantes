'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { actorEn, tiene } from '@/lib/auth/capacidades';
import { createServiceClient } from '@/lib/supabase/service';
import { accesoCupones, diagnosticarCupon, type DiscountType } from '@/lib/db/cupones';
import { fmtMoney } from '@/lib/money';
import { conservarSiNoCambio, vigenciaDesdeFormulario } from '@/lib/cupones/vigencia';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { logActivity } from '@/lib/activity';

export type CouponResult = { error?: string; ok?: boolean };

const UUID_RE = /^[0-9a-f-]{36}$/i;
const REGLAS_AVANZADAS = 'La compra mínima y el límite de usos se configuran con Premium.';

/* ── Preview público (checkout) ─────────────────────────────── */
/**
 * Comprueba un código de cupón desde el checkout (público, sin sesión).
 *
 * Al ser un oráculo de "existe / no existe" abierto a internet, sin freno se
 * podían adivinar los códigos de cualquier restaurante a fuerza bruta (los
 * códigos suelen ser cortos y legibles). El límite por IP+restaurante deja
 * pasar de sobra los intentos honestos de un comensal.
 */
export async function validateCoupon(
  restaurantId: string,
  code: string,
  subtotal: number,
): Promise<{ ok: true; discount: number; code: string } | { ok: false; error: string }> {
  if (!UUID_RE.test(restaurantId)) return { ok: false, error: 'Restaurante inválido.' };
  if (!code?.trim()) return { ok: false, error: 'Escribe un código.' };
  if (code.length > 64) return { ok: false, error: 'No encontramos ese cupón. Revisa cómo se escribe.' };

  const ip = clientIp(await headers());
  if (!(await rateLimit(`coupon:${ip}:${restaurantId}`, 15, 10 * 60_000))) {
    return { ok: false, error: 'Demasiados intentos. Espera unos minutos.' };
  }

  const res = await diagnosticarCupon(restaurantId, code, Number(subtotal) || 0, (n) => fmtMoney(n));
  if (!res.ok) return res;
  return { ok: true, discount: res.discount, code: res.coupon.code };
}

async function getAuthorized(restaurantId: string) {
  // Misma regla que el resto del panel (1.7): dueño, dueño de grupo, super
  // admin o quien tenga «cupones» en ESTA sucursal. Antes miraba sólo
  // `profiles.role`, y dejaba fuera al dueño con membresía y al encargado.
  const actor = await actorEn(restaurantId);
  if (!actor) return { ok: false as const, error: 'No autorizado.' };
  if (!tiene(actor, 'cupones')) return { ok: false as const, error: 'No tienes permiso para gestionar cupones.' };
  const acceso = await accesoCupones(restaurantId);
  if (!acceso?.active) return { ok: false as const, error: 'Los cupones no están activos en este restaurante.' };
  return { ok: true as const, userId: actor.userId, ...acceso };
}

/* Las fechas del formulario son días del calendario del LOCAL ("AAAA-MM-DD").
   Antes iban sueltas a una columna timestamptz y Postgres las guardaba como
   medianoche UTC: el cupón vencía a las 18:00 del día anterior en Guatemala
   (auditoría 2026-11-03, X05). Ver lib/cupones/vigencia. */
/** Datos del formulario. En las fechas, `null` = sin límite por ese lado. */
export interface CouponInput {
  code: string;
  description?: string;
  discount_type: DiscountType;
  discount_value: number;
  min_order?: number;
  max_uses?: number;
  /** "AAAA-MM-DD" en la zona del local. */
  valid_from: string | null;
  /** "AAAA-MM-DD" en la zona del local; vale el día completo. */
  valid_until: string | null;
}

/* Bitácora antifraude (PROD-10): un cupón del 100 % para un amigo es
   exactamente lo que el dueño quiere poder ver después, con el importe. */
function anotarCupon(
  restaurantId: string,
  userId: string,
  code: string,
  evento: 'creado' | 'editado' | 'borrado' | 'activado' | 'desactivado',
  extra: Record<string, unknown> = {},
) {
  return logActivity({ restaurantId, actorId: userId, action: 'cupon', entity: code, meta: { evento, ...extra } });
}

export async function createCoupon(
  restaurantId: string,
  data: CouponInput,
): Promise<CouponResult> {
  const auth = await getAuthorized(restaurantId);
  if (!auth.ok) return { error: auth.error };

  const code = data.code?.toUpperCase().trim().replace(/\s+/g, '');
  if (!code) return { error: 'El código es requerido.' };
  if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return { error: 'Código inválido (3-20 caracteres, letras, números, guión o guión bajo).' };
  if (!data.discount_value || data.discount_value <= 0) return { error: 'El valor del descuento debe ser mayor a 0.' };
  if (data.discount_type !== 'PERCENT' && data.discount_type !== 'FIXED') return { error: 'Elige un monto fijo o un porcentaje.' };
  if (data.discount_type === 'PERCENT' && data.discount_value > 100) return { error: 'El porcentaje no puede superar 100%.' };

  if (!auth.advanced && (data.min_order || data.max_uses)) return { error: REGLAS_AVANZADAS };
  const vigencia = vigenciaDesdeFormulario(data.valid_from, data.valid_until, auth.timezone);
  if ('error' in vigencia) return { error: vigencia.error };

  const db = createServiceClient();
  const { error } = await db.from('coupons').insert({
    restaurant_id: restaurantId,
    code,
    description: data.description?.trim() || null,
    discount_type: data.discount_type,
    discount_value: data.discount_value,
    min_order: data.min_order || null,
    max_uses: data.max_uses || null,
    valid_from: vigencia.valid_from,
    valid_until: vigencia.valid_until,
    is_active: true,
  });
  if (error) {
    if (error.message.includes('unique')) return { error: 'Ya existe un cupón con ese código.' };
    return { error: error.message };
  }

  await anotarCupon(restaurantId, auth.userId, code, 'creado', {
    tipo: data.discount_type, valor: data.discount_value, maxUsos: data.max_uses || null,
  });

  revalidatePath('/admin/cupones');
  return { ok: true };
}

export async function updateCoupon(
  restaurantId: string,
  couponId: string,
  data: CouponInput,
): Promise<CouponResult> {
  const auth = await getAuthorized(restaurantId);
  if (!auth.ok) return { error: auth.error };

  const code = data.code?.toUpperCase().trim().replace(/\s+/g, '');
  if (!code) return { error: 'El código es requerido.' };
  if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return { error: 'Código inválido (3-20 caracteres, letras, números, guión o guión bajo).' };
  if (!data.discount_value || data.discount_value <= 0) return { error: 'El valor del descuento debe ser mayor a 0.' };
  if (data.discount_type !== 'PERCENT' && data.discount_type !== 'FIXED') return { error: 'Elige un monto fijo o un porcentaje.' };
  if (data.discount_type === 'PERCENT' && data.discount_value > 100) return { error: 'El porcentaje no puede superar 100%.' };

  const zona = auth.timezone;
  const pedida = vigenciaDesdeFormulario(data.valid_from, data.valid_until, zona);
  if ('error' in pedida) return { error: pedida.error };

  const db = createServiceClient();
  const { data: previo, error: errorPrevio } = await db
    .from('coupons')
    .select('discount_type, discount_value, valid_from, valid_until, min_order, max_uses')
    .eq('id', couponId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle();
  if (errorPrevio || !previo) return { error: 'No se pudo leer el cupón de este restaurante.' };
  if (!auth.advanced && (
    (data.min_order && data.min_order !== Number(previo.min_order)) ||
    (data.max_uses && data.max_uses !== Number(previo.max_uses))
  )) return { error: REGLAS_AVANZADAS };
  const vigencia = conservarSiNoCambio(
    pedida, { valid_from: previo.valid_from, valid_until: previo.valid_until }, zona,
  );
  const { error } = await db.from('coupons').update({
    code,
    description: data.description?.trim() || null,
    discount_type: data.discount_type,
    discount_value: data.discount_value,
    min_order: data.min_order || null,
    max_uses: data.max_uses || null,
    valid_from: vigencia.valid_from,
    valid_until: vigencia.valid_until,
  }).eq('id', couponId).eq('restaurant_id', restaurantId);
  if (error) {
    if (error.message.includes('unique')) return { error: 'Ya existe un cupón con ese código.' };
    return { error: error.message };
  }

  await anotarCupon(restaurantId, auth.userId, code, 'editado', {
    tipo: data.discount_type,
    valor: data.discount_value,
    antes: { tipo: previo.discount_type, valor: Number(previo.discount_value) },
  });

  revalidatePath('/admin/cupones');
  return { ok: true };
}

export async function toggleCoupon(
  restaurantId: string,
  couponId: string,
  isActive: boolean,
): Promise<CouponResult> {
  const auth = await getAuthorized(restaurantId);
  if (!auth.ok) return { error: auth.error };

  const db = createServiceClient();
  const { data: cambiados, error } = await db
    .from('coupons')
    .update({ is_active: isActive })
    .eq('id', couponId)
    .eq('restaurant_id', restaurantId)
    .select('code');
  if (error) return { error: error.message };
  if (cambiados?.[0]) {
    await anotarCupon(restaurantId, auth.userId, cambiados[0].code as string, isActive ? 'activado' : 'desactivado');
  }

  revalidatePath('/admin/cupones');
  return { ok: true };
}

export async function deleteCoupon(
  restaurantId: string,
  couponId: string,
): Promise<CouponResult> {
  const auth = await getAuthorized(restaurantId);
  if (!auth.ok) return { error: auth.error };

  /* Un cupón que ya se usó no se borra: se pausa, para que sus usos sigan
     contando (línea N, decisión del dueño del 2026-11-18). La condición va
     en el mismo DELETE para que un uso que entra a la vez no se pierda. */
  const db = createServiceClient();
  const { data: borrados, error } = await db
    .from('coupons')
    .delete()
    .eq('id', couponId)
    .eq('restaurant_id', restaurantId)
    .eq('uses', 0)
    .select('code, discount_type, discount_value, uses');
  if (error) return { error: error.message };
  const borrado = borrados?.[0];
  if (!borrado) {
    const { data: sigue } = await db
      .from('coupons').select('uses').eq('id', couponId).eq('restaurant_id', restaurantId).maybeSingle();
    if (sigue && Number(sigue.uses) > 0) {
      return { error: 'Este cupón ya se usó y no se puede eliminar. Páusalo para que nadie más lo use.' };
    }
  }
  if (borrado) {
    await anotarCupon(restaurantId, auth.userId, borrado.code as string, 'borrado', {
      tipo: borrado.discount_type, valor: Number(borrado.discount_value), usos: borrado.uses,
    });
  }

  revalidatePath('/admin/cupones');
  return { ok: true };
}
