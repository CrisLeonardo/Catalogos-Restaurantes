import 'server-only';

import { revalidatePath, revalidateTag } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
import { ErrorRecurrente, leerCheckout, MINIMO, modoRecurrente } from '@/lib/recurrente/cliente';
import { avisarPagoRecibido } from '@/lib/db/avisos-de-cobro';
import { sendPushToSuperAdmins } from '@/lib/push';
import { faltaLaTabla } from '@/lib/db/migracion-ausente';
import { fmtMoney } from '@/lib/money';

/* ============================================================
   PAGOS EN LÍNEA DE LA MENSUALIDAD — confirmar (migración 224)
   ------------------------------------------------------------
   Tres caminos llegan aquí y pueden llegar a la vez: el aviso de
   Recurrente, el dueño que vuelve a su suscripción y el repaso de cada
   hora. Ninguno se cree lo que le dicen: se le pregunta a Recurrente cómo
   va ese pago y Postgres lo registra una sola vez.
   ============================================================ */

export type ResultadoPago =
  | 'pagado'        // confirmado, ahora o antes
  | 'por-revisar'   // el dinero entró, pero no cuadra con lo pendiente
  | 'en-proceso'    // ya pagó y falta que se acredite (transferencia)
  | 'sin-pagar'     // la página sigue abierta
  | 'vencido'       // la página caducó sin pago
  | 'desconocido';  // ese pago no es de una mensualidad de Leogin

interface Confirmacion {
  resultado: 'pagado' | 'por-revisar' | 'ya-estaba' | 'desconocido';
  estado?: string;
  restaurante?: string;
  importe?: number;
  moneda?: string;
  reactivado?: boolean;
  nota?: string;
}

const SIN_ACREDITAR = {
  payment_in_progress: ['EN_CAMINO', 'en-proceso'],
  unpaid: ['ABIERTO', 'sin-pagar'],
  expired: ['VENCIDO', 'vencido'],
} as const;

/** Lanza si no se pudo preguntar o guardar: quien llama decide si reintenta. */
export async function confirmarPagoEnLinea(checkoutId: string): Promise<ResultadoPago> {
  const db = createServiceClient();
  const { data: pago, error } = await db.from('pagos_en_linea')
    .select('id, status').eq('checkout_id', checkoutId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!pago) return 'desconocido';
  if (pago.status === 'PAGADO') return 'pagado';
  if (pago.status === 'POR_REVISAR') return 'por-revisar';

  const checkout = await leerCheckout(checkoutId);
  if (checkout.estado !== 'paid') {
    // La vencida se queda vencida: aquí solo cambia la que está en curso.
    const [status, resultado] = SIN_ACREDITAR[checkout.estado];
    if (status !== pago.status) {
      const { error: errorEstado } = await db.from('pagos_en_linea').update({ status })
        .eq('id', pago.id).in('status', ['ABIERTO', 'EN_CAMINO']);
      if (errorEstado) throw new Error(errorEstado.message);
      revalidatePath('/admin/suscripcion');
    }
    return resultado;
  }

  const { data, error: errorPago } = await db.rpc('leogin_confirmar_pago_en_linea', {
    p_checkout: checkoutId, p_importe: checkout.importe, p_moneda: checkout.moneda,
    p_intento: checkout.intento, p_metodo: checkout.metodo,
  });
  if (errorPago) throw new Error(errorPago.message);
  const r = data as Confirmacion;
  if (r.resultado === 'desconocido') return 'desconocido';
  if (r.resultado === 'ya-estaba') return r.estado === 'POR_REVISAR' ? 'por-revisar' : 'pagado';

  // Desde aquí el pago ya quedó guardado: nada de esto puede deshacerlo.
  const restaurante = r.restaurante as string;
  revalidatePath('/admin/suscripcion');
  revalidatePath('/super/finanzas', 'layout');
  if (r.reactivado) revalidateTag(`restaurant:${restaurante}`, { expire: 0 });
  if (r.resultado === 'por-revisar') {
    await avisarALeogin('Pago en línea por revisar', `${fmtMoney(Number(r.importe), r.moneda ?? 'GTQ')}. ${r.nota ?? ''}`.trim());
    return 'por-revisar';
  }
  await avisarPagoRecibido(restaurante, {
    monto: Number(r.importe), moneda: r.moneda ?? 'GTQ', reactivado: r.reactivado === true,
  });
  return 'pagado';
}

/** Aviso al celular del Super Admin. Cortesía: nunca lanza. */
export async function avisarALeogin(title: string, body: string): Promise<void> {
  try {
    await sendPushToSuperAdmins({ title, body, url: '/super/finanzas/comprobantes', tag: 'super-pago-en-linea' });
  } catch { /* el pago ya quedó guardado y se ve en Comprobantes */ }
}

/** Al registro va el motivo, nunca la llave ni datos de quien paga. */
export function registrarFalloDePago(donde: string, e: unknown): void {
  console.error(`[pago en línea] ${donde}:`, e instanceof ErrorRecurrente || e instanceof Error ? e.message : 'error desconocido');
}

/** El repaso de cada hora: lo que se pagó y no se llegó a confirmar. */
export async function repasarPagosEnLinea(): Promise<{ confirmados: number; fallidos: number }> {
  if (!modoRecurrente()) return { confirmados: 0, fallidos: 0 };
  const db = createServiceClient();
  /* También las vencidas hace poco: quien tocó «Pagar» en el último segundo
     pudo terminar cuando aquí ya se daba por vencida. */
  const reciente = new Date(Date.now() - 4 * 86_400_000).toISOString();
  const { data, error } = await db.from('pagos_en_linea')
    .select('id, checkout_id, expires_at')
    .or(`status.in.(ABIERTO,EN_CAMINO),and(status.eq.VENCIDO,checkout_id.not.is.null,created_at.gt.${reciente})`)
    .order('created_at', { ascending: false }).limit(20);
  if (error) {
    registrarFalloDePago('no se pudo leer lo abierto', new Error(error.message));
    return { confirmados: 0, fallidos: 1 };
  }
  const cuenta = { confirmados: 0, fallidos: 0 };
  for (const p of data ?? []) {
    try {
      // Se quedó a medias antes de tener página de pago: nadie pudo pagarlo.
      if (!p.checkout_id) {
        if (new Date(p.expires_at as string) < new Date()) {
          await db.from('pagos_en_linea').update({ status: 'VENCIDO' }).eq('id', p.id).is('checkout_id', null);
        }
        continue;
      }
      const r = await confirmarPagoEnLinea(p.checkout_id as string);
      if (r === 'pagado' || r === 'por-revisar') cuenta.confirmados++;
    } catch (e) {
      registrarFalloDePago('repaso', e);
      cuenta.fallidos++;
    }
  }
  return cuenta;
}

export interface PagoPorRevisar {
  id: string;
  restaurantId: string;
  restaurantName: string;
  importe: number;
  moneda: string;
  nota: string;
  pagadoEn: string;
  /** Con él se busca el pago en Recurrente para devolverlo. */
  intento: string | null;
}

/** Dinero que entró y no cuadró. Sin la 224 no hay ninguno; null si no se pudo leer. */
export async function pagosEnLineaPorRevisar(): Promise<PagoPorRevisar[] | null> {
  const { data, error } = await createServiceClient().from('pagos_en_linea')
    .select('id, restaurant_id, amount, currency, nota, paid_at, intent_id, restaurants(name)')
    .eq('status', 'POR_REVISAR').is('resuelto_en', null).order('paid_at').limit(50);
  if (error) {
    if (faltaLaTabla(error)) return [];
    registrarFalloDePago('por revisar', new Error(error.message));
    return null;
  }
  return (data ?? []).map((p) => ({
    id: p.id as string,
    restaurantId: p.restaurant_id as string,
    restaurantName: (p as { restaurants?: { name?: string } | null }).restaurants?.name ?? '—',
    importe: Number(p.amount), moneda: p.currency as string,
    nota: (p.nota as string | null) ?? '', pagadoEn: p.paid_at as string,
    intento: (p.intent_id as string | null) ?? null,
  }));
}

/** Lo que la pantalla del dueño necesita: si se ofrece el pago en línea y si
 *  ya tiene uno en camino. Sin llave, sin la 224 o si la lectura falla, no se
 *  ofrece y queda la transferencia de siempre. */
export async function pagoEnLineaDe(
  restaurantId: string, pendiente: number, moneda: string,
): Promise<{ disponible: boolean; enCamino: boolean }> {
  if (!modoRecurrente() || !(pendiente >= (MINIMO[moneda] ?? Infinity))) return { disponible: false, enCamino: false };
  const { data, error } = await createServiceClient().from('pagos_en_linea')
    .select('id').eq('restaurant_id', restaurantId).eq('status', 'EN_CAMINO').limit(1);
  if (error) {
    if (!faltaLaTabla(error)) registrarFalloDePago('leer', new Error(error.message));
    return { disponible: false, enCamino: false };
  }
  return { disponible: true, enCamino: (data ?? []).length > 0 };
}
