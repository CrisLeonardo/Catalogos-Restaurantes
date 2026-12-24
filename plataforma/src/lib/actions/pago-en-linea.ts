'use server';

/* ============================================================
   PAGAR LA MENSUALIDAD EN LÍNEA — server actions (migración 224)
   ------------------------------------------------------------
   El dueño toca «Pagar» y se va a la página de Recurrente, donde elige
   tarjeta o transferencia. Un restaurante tiene una sola página en curso a
   la vez: si vuelve a tocar, o lo hace en otra pestaña, regresa a la misma.
   ============================================================ */

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { usuarioDelCobro } from '@/lib/auth/acceso-cobro';
import { currentSuperAdmin } from '@/lib/auth/super-admin-guard';
import { logSuper } from '@/lib/super-admin-log';
import { rateLimit } from '@/lib/rate-limit';
import { publicOrigin } from '@/lib/public-origin';
import { adminUrl } from '@/lib/tenant';
import { crearCheckout, ErrorRecurrente, MINIMO, modoRecurrente, vencerCheckout, type Checkout } from '@/lib/recurrente/cliente';
import {
  avisarALeogin, confirmarPagoEnLinea, registrarFalloDePago, type ResultadoPago,
} from '@/lib/db/pagos-en-linea';

const UUID_RE = /^[0-9a-f-]{36}$/i;
const NO_SE_PUDO = 'No se pudo abrir la página de pago. Inténtalo de nuevo o transfiere directo a la cuenta de Leogin.';

type Db = ReturnType<typeof createServiceClient>;
type Pago = {
  id: string; invoice_ids: string[]; amount: number; currency: string;
  checkout_id: string | null; checkout_url: string | null; expires_at: string; status: string;
};
const COLUMNAS = 'id, invoice_ids, amount, currency, checkout_id, checkout_url, expires_at, status';
/** Una transferencia de noche se acredita por la mañana: con menos no alcanza. */
const MARGEN_MS = 18 * 60 * 60_000;

async function enCurso(db: Db, restaurantId: string): Promise<Pago | null> {
  const { data, error } = await db.from('pagos_en_linea').select(COLUMNAS)
    .eq('restaurant_id', restaurantId).in('status', ['ABIERTO', 'EN_CAMINO']).maybeSingle();
  if (error) throw new Error(error.message);
  return data as Pago | null;
}

export type RespuestaPago = { error: string } | { url: string } | { pagado: true };

export async function pagarEnLinea(restaurantId: string): Promise<RespuestaPago> {
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };
  const userId = await usuarioDelCobro(restaurantId);
  if (!userId) return { error: 'No autorizado.' };
  if (!modoRecurrente()) return { error: 'Por ahora se paga por transferencia a la cuenta de Leogin.' };
  if (!(await rateLimit(`pago-en-linea:${restaurantId}`, 20, 60 * 60_000))) {
    return { error: 'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.' };
  }

  const db = createServiceClient();
  try {
    // Lo que quedó abierto manda: si ya lo pagó en otra pestaña, no se cobra otra vez.
    let previo = await enCurso(db, restaurantId);
    if (previo?.checkout_id) {
      const como = await confirmarPagoEnLinea(previo.checkout_id);
      if (como === 'pagado' || como === 'por-revisar') return { pagado: true };
      // Ya va en camino: se le enseña ese mismo pago, no se abre otro.
      if (como === 'en-proceso') return previo.checkout_url ? { url: previo.checkout_url } : { error: NO_SE_PUDO };
      if (como === 'vencido') previo = null;
    }

    const [{ data: local }, { data: pendientes, error: errCobros }, { data: enRevision }] = await Promise.all([
      db.from('restaurants').select('name, slug, status').eq('id', restaurantId).single(),
      db.from('invoices').select('id, amount, currency').eq('restaurant_id', restaurantId).eq('status', 'PENDING').order('id'),
      db.from('payment_proofs').select('id').eq('restaurant_id', restaurantId).eq('status', 'SUBMITTED').limit(1),
    ]);
    if (errCobros || !local) return { error: NO_SE_PUDO };
    if (!pendientes?.length) return { error: 'No tienes cobros pendientes: ya estás al día.' };
    if (enRevision?.length) return { error: 'Ya mandaste un comprobante y lo estamos revisando. Así no pagas dos veces.' };

    const moneda = (pendientes[0].currency as string | null) ?? 'GTQ';
    const importe = Math.round(pendientes.reduce((s, i) => s + Number(i.amount ?? 0), 0) * 100) / 100;
    if (pendientes.some((i) => ((i.currency as string | null) ?? 'GTQ') !== moneda) || !(importe >= (MINIMO[moneda] ?? Infinity))) {
      return { error: 'Este cobro se paga por transferencia a la cuenta de Leogin.' };
    }
    const ids = pendientes.map((i) => i.id as string);

    const mismo = (p: Pago) => Number(p.amount) === importe && p.currency === moneda
      && [...p.invoice_ids].sort().join() === [...ids].sort().join();
    const alcanza = (p: Pago) => new Date(p.expires_at).getTime() - Date.now() > MARGEN_MS;

    if (previo && mismo(previo) && previo.checkout_url && alcanza(previo)) return { url: previo.checkout_url };
    if (previo && !(mismo(previo) && !previo.checkout_id && alcanza(previo))) {
      // Cambió lo que debe: la página vieja se cierra para que no pague de menos.
      if (previo.checkout_id) await vencerCheckout(previo.checkout_id).catch((e) => registrarFalloDePago('vencer', e));
      await db.from('pagos_en_linea').update({ status: 'VENCIDO' }).eq('id', previo.id).in('status', ['ABIERTO', 'EN_CAMINO']);
      previo = null;
    }

    let pago = previo;
    if (!pago) {
      const { data, error } = await db.from('pagos_en_linea')
        .insert({ restaurant_id: restaurantId, invoice_ids: ids, amount: importe, currency: moneda, created_by: userId })
        .select(COLUMNAS).single();
      // 23505: otra pestaña lo abrió en este mismo momento; se usa esa.
      if (error && error.code !== '23505') throw new Error(error.message);
      pago = (data as Pago | null) ?? await enCurso(db, restaurantId);
      if (!pago || !mismo(pago)) return { error: NO_SE_PUDO };
      if (pago.checkout_url) return { url: pago.checkout_url };
    }

    /* En pausa por impago el panel no abre: vuelve a Mi cuenta › Pagos. */
    const vuelta = `${publicOrigin({ headers: await headers() } as Request)}${
      local.status === 'active' ? `${adminUrl(local.slug as string)}/suscripcion` : '/mi-cuenta/pagos'}`;
    // Repetirlo con el mismo id devuelve la misma página, no abre otra.
    const checkout = await crearCheckout({
      pagoId: pago.id, importe, moneda, vence: new Date(pago.expires_at).toISOString(),
      concepto: `Leogin · Mensualidad de ${local.name as string}`.slice(0, 120),
      alPagar: `${vuelta}?pago=${pago.id}`, alVolver: vuelta,
    });
    return await guardarPagina(db, pago.id, checkout, importe, moneda);
  } catch (e) {
    registrarFalloDePago('abrir', e);
    if (e instanceof ErrorRecurrente && [401, 403, 422].includes(e.http)) {
      await avisarALeogin('Recurrente no dejó abrir un pago', `${e.message}. Revisa tu cuenta de Recurrente.`);
    }
    return { error: NO_SE_PUDO };
  }
}

async function guardarPagina(db: Db, id: string, c: Checkout & { url: string }, importe: number, moneda: string): Promise<RespuestaPago> {
  if (c.importe !== importe || c.moneda !== moneda) {
    registrarFalloDePago('abrir', new Error('Recurrente abrió el pago por otro monto'));
    await vencerCheckout(c.id).catch(() => {});
    await db.from('pagos_en_linea').update({ status: 'VENCIDO' }).eq('id', id);
    return { error: NO_SE_PUDO };
  }
  // Sin guardar cuál es la página no se podría confirmar el pago: no se le da.
  const { data, error } = await db.from('pagos_en_linea')
    .update({ checkout_id: c.id, checkout_url: c.url }).eq('id', id).select('id').maybeSingle();
  if (error || !data) throw new Error(error?.message ?? 'el pago ya no está');
  return { url: c.url };
}

/** Al volver de Recurrente: ¿ya quedó? */
export async function comoVaMiPago(deLaUrl: string): Promise<ResultadoPago | 'error'> {
  // Por si Recurrente le agrega algo a la dirección de regreso.
  const pagoId = deLaUrl.slice(0, 36);
  if (!UUID_RE.test(pagoId)) return 'desconocido';
  const db = createServiceClient();
  const { data: pago, error } = await db.from('pagos_en_linea')
    .select('restaurant_id, checkout_id').eq('id', pagoId).maybeSingle();
  if (error) return 'error';
  if (!pago?.checkout_id || !(await usuarioDelCobro(pago.restaurant_id as string))) return 'desconocido';
  try {
    return await confirmarPagoEnLinea(pago.checkout_id as string);
  } catch (e) {
    registrarFalloDePago('volver', e);
    return 'error';
  }
}

/** Super Admin: ese pago que no cuadraba ya se devolvió o se acomodó. */
export async function resolverPagoEnLinea(
  _prev: { error: string } | null, formData: FormData,
): Promise<{ error: string } | null> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return { error: 'No autorizado.' };
  const id = String(formData.get('id') ?? '');
  if (!UUID_RE.test(id)) return { error: 'Pago inválido.' };
  const { data, error } = await sesion.db.from('pagos_en_linea')
    .update({ resuelto_en: new Date().toISOString() })
    .eq('id', id).eq('status', 'POR_REVISAR').is('resuelto_en', null)
    .select('restaurant_id, amount, currency, intent_id, restaurants(name)').maybeSingle();
  if (error) return { error: 'No se pudo guardar. Inténtalo de nuevo.' };
  if (data) {
    await logSuper(sesion, {
      action: 'cobro.en-linea-resuelto',
      targetRestaurantId: data.restaurant_id as string,
      targetLabel: (data as { restaurants?: { name?: string } | null }).restaurants?.name ?? null,
      meta: { pago: id, monto: Number(data.amount), moneda: data.currency, recurrente: data.intent_id },
    });
  }
  revalidatePath('/super/finanzas', 'layout');
  return null;
}
