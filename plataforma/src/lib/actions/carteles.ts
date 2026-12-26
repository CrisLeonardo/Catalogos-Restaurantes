'use server';

import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { actorEn, tiene } from '@/lib/auth/capacidades';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { logActivity } from '@/lib/activity';
import { faltaLaMigracion } from '@/lib/db/migracion-ausente';
import { medianocheLocalUtc } from '@/lib/periodo';
import { esCodigo, type OfertaCartel } from '@/lib/cartel';
import { esFormato } from '@/lib/formatos-atrae';
import { precioSuma } from '@/lib/ideas-atrae';
import type { ProductOptionGroup } from '@/types';

/* Lo que se guarda de un cartel de «Atrae clientes» (migración 221): que se
   compartió, su oferta por horas y cuántos lo abrieron. */

const UUID = /^[0-9a-f-]{36}$/i;
const TIPOS = new Set(['platillo', 'premio', 'bienvenida', 'sin-llamar', 'horario']);
const NO = 'No autorizado.';

export interface CartelNuevo {
  codigo: string;
  tipo: string;
  formato: string;
  productId?: string | null;
  nombre: string;
  /** Cuándo se compartió (ISO): si no había señal, se guarda después. */
  cuando?: string;
}

/** Los datos ya revisados para guardar; null si algo no cuadra. */
async function filaDe(db: ReturnType<typeof createServiceClient>, restaurantId: string, c: CartelNuevo, userId: string) {
  const nombre = typeof c?.nombre === 'string' ? c.nombre.trim().slice(0, 120) : '';
  if (!esCodigo(c?.codigo) || !TIPOS.has(c.tipo) || !nombre) return null;
  let productId: string | null = null;
  if (c.tipo === 'platillo') {
    if (!c.productId || !UUID.test(c.productId)) return null;
    const { data } = await db.from('products').select('id').eq('id', c.productId).eq('restaurant_id', restaurantId).maybeSingle();
    if (!data) return null;
    productId = c.productId;
  }
  const t = c.cuando ? Date.parse(c.cuando) : NaN;
  const ahora = Date.now();
  const cuando = t > ahora - 7 * 86_400_000 && t <= ahora ? new Date(t).toISOString() : new Date(ahora).toISOString();
  return {
    restaurant_id: restaurantId, codigo: c.codigo, tipo: c.tipo, formato: esFormato(c.formato) ? c.formato : 'clasico',
    product_id: productId, nombre, created_by: userId, created_at: cuando,
  };
}

/**
 * Un cartel que ya se compartió o se descargó. Repetirlo con el mismo código
 * no crea otro. `definitivo` = no vale la pena reintentar.
 */
export async function registrarCartel(restaurantId: string, cartel: CartelNuevo): Promise<{ ok: true } | { error: string; definitivo: boolean }> {
  if (!UUID.test(restaurantId)) return { error: NO, definitivo: true };
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'qr')) return { error: NO, definitivo: true };
  const db = createServiceClient();
  const fila = await filaDe(db, restaurantId, cartel, actor.userId);
  if (!fila) return { error: 'Ese cartel no se puede guardar.', definitivo: true };
  const { error } = await db.from('atrae_carteles').upsert(fila, { onConflict: 'restaurant_id,codigo', ignoreDuplicates: true });
  if (error) return { error: 'No se pudo guardar.', definitivo: faltaLaMigracion(error) };
  return { ok: true };
}

/**
 * Enciende la oferta de «La hora del antojo»: hoy, de `desde` a `hasta`, en
 * la hora del restaurante. Cambia lo que se cobra, así que pide poder editar
 * el menú o los cupones, además de Atrae clientes.
 */
export async function activarOferta(
  restaurantId: string,
  cartel: CartelNuevo,
  oferta: { precio: number; desde: number; hasta: number; fecha: string },
): Promise<{ ok: true; oferta: OfertaCartel } | { error: string }> {
  if (!UUID.test(restaurantId)) return { error: NO };
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'qr')) return { error: NO };
  if (!tiene(actor, 'catalogo') && !tiene(actor, 'cupones')) return { error: 'Para cobrar una oferta sola necesitas permiso de Menú o de Cupones.' };

  const { precio, desde, hasta, fecha } = oferta ?? {};
  const enteros = [desde, hasta].every((h) => Number.isInteger(h) && h >= 0 && h <= 24);
  if (!enteros || hasta <= desde || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: 'Revisa las horas de la oferta.' };
  const monto = Math.round(Number(precio) * 100) / 100;
  if (!(monto > 0)) return { error: 'Escribe el precio de la oferta.' };

  const db = createServiceClient();
  const fila = await filaDe(db, restaurantId, cartel, actor.userId);
  if (!fila?.product_id) return { error: 'Elige un platillo para la oferta.' };
  const [{ data: rest }, { data: plato }] = await Promise.all([
    db.from('restaurants').select('timezone').eq('id', restaurantId).single(),
    db.from('products').select('name, price, options').eq('id', fila.product_id).eq('restaurant_id', restaurantId).single(),
  ]);
  if (!rest || !plato) return { error: 'No se pudo activar. Vuelve a intentarlo.' };
  if (precioSuma(plato.options as ProductOptionGroup[] | null)) return { error: 'El precio de este combo sale de sus partes: esta oferta la cobras tú.' };
  if (monto >= Number(plato.price)) return { error: 'La oferta tiene que ser menos que el precio normal.' };

  const zona = (rest.timezone as string | null) || 'America/Guatemala';
  const medianoche = Date.parse(medianocheLocalUtc(fecha, zona));
  const de = medianoche + desde * 3_600_000, a = medianoche + hasta * 3_600_000;
  const ahora = Date.now();
  if (Number.isNaN(medianoche) || Math.abs(medianoche - ahora) > 2 * 86_400_000) return { error: 'Revisa la fecha de tu teléfono.' };
  if (a <= ahora) return { error: 'Esas horas ya pasaron. Elige otras.' };

  const ventana = { desde: new Date(de).toISOString(), hasta: new Date(a).toISOString() };
  const { error } = await db.from('atrae_carteles').upsert(
    { ...fila, oferta_precio: monto, oferta_desde: ventana.desde, oferta_hasta: ventana.hasta },
    { onConflict: 'restaurant_id,codigo' },
  );
  if (error) {
    return { error: faltaLaMigracion(error) ? 'Todavía no se puede cobrar sola. Mientras tanto, esta oferta la cobras tú.' : 'No se pudo activar. Vuelve a intentarlo.' };
  }
  void logActivity({ restaurantId, actorId: actor.userId, action: 'oferta', entity: plato.name as string, meta: { evento: 'activada', precio: monto, normal: Number(plato.price), ...ventana } });
  return { ok: true, oferta: { productId: fila.product_id, precio: monto, ...ventana } };
}

/** Termina la oferta ya. El cartel sigue contando sus visitas. */
export async function quitarOferta(restaurantId: string, codigo: string): Promise<{ ok: true } | { error: string }> {
  if (!UUID.test(restaurantId) || !esCodigo(codigo)) return { error: NO };
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'qr')) return { error: NO };
  const { data, error } = await createServiceClient()
    .from('atrae_carteles')
    .update({ oferta_precio: null, oferta_desde: null, oferta_hasta: null })
    .eq('restaurant_id', restaurantId)
    .eq('codigo', codigo)
    .select('nombre')
    .maybeSingle();
  if (error || !data) return { error: 'No se pudo quitar. Vuelve a intentarlo.' };
  void logActivity({ restaurantId, actorId: actor.userId, action: 'oferta', entity: data.nombre as string, meta: { evento: 'quitada' } });
  return { ok: true };
}

/** Público: alguien abrió la carta desde un cartel. El aparato lo cuenta una vez. */
export async function contarVisitaDeCartel(restaurantId: string, codigo: string): Promise<void> {
  if (!UUID.test(restaurantId) || !esCodigo(codigo)) return;
  const ip = clientIp(await headers());
  if (!(await rateLimit(`cartel:${ip}:${restaurantId}`, 30, 60_000))) return;
  try {
    await createServiceClient().rpc('leogin_visita_cartel', { p_restaurant_id: restaurantId, p_codigo: codigo });
  } catch { /* medir nunca rompe la carta */ }
}
