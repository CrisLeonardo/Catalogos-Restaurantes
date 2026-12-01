'use server';

import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { isModuleActive, type ModulesMap, type ModuleSettings } from '@/lib/modules';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { sendPushToRestaurant } from '@/lib/push';
import { shortOrderNumber } from '@/lib/order-number';
import { avisaAlDueno, avisoCalificacionBaja, normalizarEnlaceGoogle } from '@/lib/resenas-google';
import { getAdminContext } from '@/lib/db/admin';
import { can } from '@/lib/permissions';
import { resolveModuleContext } from '@/lib/modules-server';
import { faltaLaColumna } from '@/lib/db/migracion-ausente';
import { logActivity } from '@/lib/activity';

const UUID_RE = /^[0-9a-f-]{36}$/i;
const MAX_COMMENT = 500;
const MAX_NAME = 80;

/**
 * El comensal califica su pedido (público, sin sesión). No es anónima: guarda
 * el nombre del pedido y el comensal lo sabe antes de enviar.
 *
 * Es una acción sin sesión: el único dato que hace falta para invocarla es el
 * restaurantId, que está a la vista en el menú público. Antes no validaba
 * nada más que el rango de la estrella, así que cualquiera podía hundir (o
 * inflar) el promedio de un restaurante con un bucle, con comentarios de
 * longitud ilimitada. Los controles:
 *  · la calificación debe ir atada a un pedido REAL de ese restaurante;
 *  · un pedido se califica una sola vez;
 *  · límite por IP y techo por restaurante para el resto;
 *  · textos recortados a un largo sensato.
 */
export async function submitRating(input: {
  restaurantId: string;
  rating: number;
  comment?: string;
  orderId?: string;
  customerName?: string;
}): Promise<{ ok?: boolean; error?: string }> {
  const { restaurantId, rating, comment, orderId, customerName } = input;

  if (!UUID_RE.test(restaurantId ?? '')) return { error: 'Restaurante no especificado.' };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Calificación inválida.' };
  if (orderId && !UUID_RE.test(orderId)) return { error: 'Pedido inválido.' };

  const ip = clientIp(await headers());
  if (!(await rateLimit(`rating:${ip}`, 10, 10 * 60_000)) ||
      !(await rateLimit(`rating:${restaurantId}`, 120, 10 * 60_000))) {
    return { error: 'Recibimos demasiadas calificaciones seguidas. Intenta en unos minutos.' };
  }

  const db = createServiceClient();

  const { data: rest } = await db
    .from('restaurants')
    .select('modules, module_settings, status')
    .eq('id', restaurantId)
    .maybeSingle();
  if (!rest || rest.status !== 'active') return { error: 'Restaurante no disponible.' };
  if (!isModuleActive(rest.modules as ModulesMap, rest.module_settings as ModuleSettings, 'encuestas')) {
    return { error: 'Este restaurante no tiene activadas las encuestas.' };
  }

  // Sin pedido no hay forma de saber si quien califica llegó a comer aquí.
  if (!orderId) return { error: 'No encontramos el pedido de esta calificación.' };

  const { data: order } = await db
    .from('orders')
    .select('id, restaurant_id, order_number')
    .eq('id', orderId)
    .maybeSingle();
  if (!order || order.restaurant_id !== restaurantId) {
    return { error: 'No encontramos el pedido de esta calificación.' };
  }

  const { data: existing } = await db
    .from('order_ratings')
    .select('id')
    .eq('order_id', orderId)
    .maybeSingle();
  if (existing) return { error: 'Este pedido ya fue calificado. ¡Gracias!' };

  const { error } = await db.from('order_ratings').insert({
    restaurant_id: restaurantId,
    rating,
    comment: comment?.trim().slice(0, MAX_COMMENT) || null,
    order_id: orderId,
    customer_name: customerName?.trim().slice(0, MAX_NAME) || null,
  });

  if (error) return { error: error.message };

  /* Con 1 o 2 estrellas el dueño se entera en su teléfono al momento
     (maqueta de reseñas en Google, 2026-11-30). Va después de responder:
     un aviso que falla nunca le quita al comensal su «gracias». */
  if (avisaAlDueno(rating)) {
    const aviso = avisoCalificacionBaja({
      calificacion: rating,
      nombre: customerName,
      numero: shortOrderNumber(order.order_number as string | null),
      comentario: comment,
    });
    after(() => sendPushToRestaurant(restaurantId, { ...aviso, requireInteraction: true }).catch(() => {}));
  }
  return { ok: true };
}

/**
 * El comensal tocó «Dejar una reseña en Google» al terminar la encuesta.
 * Solo se anota CUÁNDO, para que el dueño vea cuántos lo abrieron; qué
 * escribió en Google no se sabe. Sin la migración 208 no hace nada.
 */
export async function marcarAbrioGoogle(input: { restaurantId: string; orderId: string }): Promise<void> {
  const { restaurantId, orderId } = input;
  if (!UUID_RE.test(restaurantId ?? '') || !UUID_RE.test(orderId ?? '')) return;
  const ip = clientIp(await headers());
  if (!(await rateLimit(`rating-google:${ip}`, 20, 10 * 60_000))) return;
  await createServiceClient()
    .from('order_ratings')
    .update({ abrio_google_at: new Date().toISOString() })
    .eq('restaurant_id', restaurantId)
    .eq('order_id', orderId)
    .is('abrio_google_at', null);
}

/**
 * El dueño (o quien tenga Encuestas) pega el enlace de «Pedir reseñas» de
 * su Perfil de Empresa en Google. Vacío lo quita.
 */
export async function guardarEnlaceGoogle(texto: string): Promise<{ ok?: boolean; url?: string | null; error?: string }> {
  const ctx = await getAdminContext();
  if (!ctx || !can(ctx.profile.role, ctx.profile.permissions, 'encuestas')) {
    return { error: 'No tienes permiso para cambiar las encuestas.' };
  }
  const mc = await resolveModuleContext('encuestas');
  if (!mc.ok) return { error: 'Las encuestas no están activas en este restaurante.' };

  const enlace = normalizarEnlaceGoogle(texto);
  if (!enlace.ok) return { error: enlace.error };

  const { error } = await createServiceClient()
    .from('restaurants')
    .update({ google_review_url: enlace.url })
    .eq('id', mc.restaurantId);
  if (faltaLaColumna(error)) return { error: 'Falta aplicar la migración 208 en la base de datos.' };
  if (error) return { error: 'No se pudo guardar el enlace. Inténtalo de nuevo.' };

  await logActivity({
    restaurantId: mc.restaurantId, actorId: ctx.profile.id, action: 'ajuste',
    entity: 'Reseñas en Google', meta: { google_review_url: enlace.url },
  });
  revalidatePath('/admin/encuestas');
  return { ok: true, url: enlace.url };
}
