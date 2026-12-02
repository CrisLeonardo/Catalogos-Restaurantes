'use server';

import { headers } from 'next/headers';
import { refresh, updateTag } from 'next/cache';
import { z } from 'zod';
import { actorEn, tiene } from '@/lib/auth/capacidades';
import { SIN_SECCION } from '@/lib/auth/seccion';
import { COLUMNAS_RESUMEN } from '@/lib/db/encargos';
import { enlaceEncargo, fechaHoyEncargos, whatsappEncargos, type ResumenEncargo } from '@/lib/encargos';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { waDigits } from '@/lib/reminder';
import { createServiceClient } from '@/lib/supabase/service';

const solicitudSchema = z.object({
  id: z.uuid(),
  trabajoId: z.uuid().nullable(),
  fecha: z.iso.date(),
  cantidad: z.number().int().min(1).max(9999),
  nombre: z.string().trim().min(1).max(80),
  telefono: z.string().trim().regex(/^[+0-9() .-]{8,24}$/),
  detalles: z.string().trim().max(500),
});
const NO_GUARDADO = 'No pudimos guardar el encargo. Intenta de nuevo.';
const DATOS_CONTACTO = 'id, timezone, encargos_activos, orders_whatsapp_enabled, orders_whatsapp, whatsapp_number';

function responder(fila: ResumenEncargo & { nombre: string; telefono: string }, telefono: string, numero: string) {
  const { nombre, telefono: contacto, ...resumen } = fila;
  if (telefono !== contacto) return { error: NO_GUARDADO };
  return { resumen, whatsapp: enlaceEncargo(numero, nombre, resumen) };
}

export async function solicitarEncargo(input: z.input<typeof solicitudSchema>) {
  const validado = solicitudSchema.safeParse(input);
  if (!validado.success) return { error: 'Revisa la fecha, la cantidad y tus datos de contacto.' };
  const solicitud = validado.data;
  const telefono = waDigits(solicitud.telefono);
  if (!telefono || telefono.length > 15) return { error: 'Escribe un número de WhatsApp válido.' };
  if (!solicitud.trabajoId && !solicitud.detalles) return { error: 'Cuéntanos qué necesitas para tu encargo.' };

  const h = await headers();
  const slug = h.get('x-tenant-slug');
  if (!slug) return { error: 'Abre la carta del negocio para hacer tu encargo.' };
  const db = createServiceClient();
  const { data: local, error: errorLocal } = await db.from('restaurants').select(DATOS_CONTACTO)
    .eq('slug', slug).eq('status', 'active').maybeSingle();
  if (errorLocal) return { error: NO_GUARDADO };
  const numero = local ? whatsappEncargos(local) : null;
  if (!local?.encargos_activos || !numero) return { error: 'El negocio dejó de recibir encargos desde su carta.' };
  const columnas = `${COLUMNAS_RESUMEN}, nombre, telefono`;
  const existente = async () => db.from('encargo_solicitudes').select(columnas)
    .eq('restaurant_id', local.id).eq('id', solicitud.id).maybeSingle();
  const anterior = await existente();
  if (anterior.error) return { error: NO_GUARDADO };
  if (anterior.data) return responder(anterior.data, telefono, numero);
  if (solicitud.fecha < fechaHoyEncargos(local.timezone || 'America/Guatemala')) {
    return { error: 'Elige una fecha de hoy en adelante.' };
  }

  if (!(await rateLimit(`encargo:${local.id}:${clientIp(h)}`, 8, 15 * 60_000))) {
    return { error: 'Has enviado varias solicitudes. Espera unos minutos e inténtalo otra vez.' };
  }
  let titulo = 'Encargo personalizado';
  if (solicitud.trabajoId) {
    const { data: trabajo, error } = await db.from('encargo_trabajos').select('nombre')
      .eq('restaurant_id', local.id).eq('id', solicitud.trabajoId).eq('publicado', true).maybeSingle();
    if (error) return { error: NO_GUARDADO };
    if (!trabajo) return { error: 'Este trabajo ya no está disponible. Puedes pedir algo a medida.' };
    titulo = trabajo.nombre;
  }

  const guardado = await db.from('encargo_solicitudes').upsert({
    id: solicitud.id,
    restaurant_id: local.id,
    trabajo_id: solicitud.trabajoId,
    trabajo_nombre: titulo,
    fecha: solicitud.fecha,
    cantidad: solicitud.cantidad,
    nombre: solicitud.nombre,
    telefono,
    detalles: solicitud.detalles,
  }, { onConflict: 'id', ignoreDuplicates: true }).select(columnas).maybeSingle();
  if (guardado.error) return { error: NO_GUARDADO };
  const fila = guardado.data ?? (await existente()).data;
  return fila ? responder(fila, telefono, numero) : { error: NO_GUARDADO };
}

export async function configurarEncargos(restaurantId: string, activo: boolean) {
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'pedidos') || !tiene(actor, 'ajustes')) return { error: SIN_SECCION };
  const db = createServiceClient();
  if (activo === true) {
    const { data } = await db.from('restaurants').select(DATOS_CONTACTO).eq('id', restaurantId).single();
    if (!data || !whatsappEncargos(data)) {
      return { error: 'Configura primero el WhatsApp del negocio en Ajustes de pedidos.' };
    }
  }
  const { error } = await db.from('restaurants').update({ encargos_activos: activo === true }).eq('id', restaurantId);
  if (error) return { error: 'No pudimos cambiar la configuración. Intenta de nuevo.' };
  updateTag(`restaurant:${restaurantId}`);
  refresh();
  return { ok: true };
}

const trabajoSchema = z.object({
  id: z.uuid(),
  nombre: z.string().trim().min(1).max(100),
  descripcion: z.string().trim().max(240),
  imagenUrl: z.url().max(1500),
});

function imagenDelLocal(value: string, restaurantId: string) {
  const url = new URL(value);
  const base = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
  const ruta = `/storage/v1/object/public/restaurant-assets/${restaurantId}/encargos/`;
  return url.origin === base.origin && !url.username && !url.password && url.pathname.startsWith(ruta)
    && /^\d+\.(jpe?g|png|webp|avif|gif)$/i.test(url.pathname.slice(ruta.length));
}

export async function guardarTrabajoEncargo(restaurantId: string, input: z.input<typeof trabajoSchema>) {
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'pedidos') || !tiene(actor, 'catalogo')) return { error: SIN_SECCION };
  const result = trabajoSchema.safeParse(input);
  if (!result.success || !imagenDelLocal(result.data.imagenUrl, restaurantId)) {
    return { error: 'Escribe un nombre y sube una imagen para el trabajo.' };
  }
  const trabajo = result.data;
  const db = createServiceClient();
  const { data: existe, error: errorLectura } = await db.from('encargo_trabajos').select('id')
    .eq('restaurant_id', restaurantId).eq('id', trabajo.id).maybeSingle();
  if (errorLectura) return { error: 'No pudimos consultar el trabajo. Intenta de nuevo.' };
  const cambios = { nombre: trabajo.nombre, descripcion: trabajo.descripcion, imagen_url: trabajo.imagenUrl };
  const { error } = existe
    ? await db.from('encargo_trabajos').update(cambios).eq('restaurant_id', restaurantId).eq('id', trabajo.id)
    : await db.from('encargo_trabajos').insert({ ...cambios, id: trabajo.id, restaurant_id: restaurantId });
  if (error) return { error: 'No pudimos guardar el trabajo. Intenta de nuevo.' };
  refresh();
  return { ok: true };
}

export async function publicarTrabajoEncargo(restaurantId: string, id: string, publicado: boolean) {
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'pedidos') || !tiene(actor, 'catalogo')) return { error: SIN_SECCION };
  if (!z.uuid().safeParse(id).success) return { error: 'No encontramos este trabajo.' };
  const { error } = await createServiceClient().from('encargo_trabajos')
    .update({ publicado: publicado === true }).eq('restaurant_id', restaurantId).eq('id', id).select('id').single();
  if (error) return { error: 'No pudimos cambiar la visibilidad. Intenta de nuevo.' };
  refresh();
  return { ok: true };
}

export async function confirmarEncargo(restaurantId: string, id: string) {
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'pedidos')) return { error: SIN_SECCION };
  if (!z.uuid().safeParse(id).success) return { error: 'No encontramos esta solicitud.' };
  const db = createServiceClient();
  const { data, error } = await db.from('encargo_solicitudes')
    .update({ confirmado_at: new Date().toISOString() }).eq('restaurant_id', restaurantId)
    .eq('id', id).is('confirmado_at', null).select('id').maybeSingle();
  if (error) return { error: 'No pudimos confirmar el encargo. Intenta de nuevo.' };
  if (!data) {
    const anterior = await db.from('encargo_solicitudes').select('confirmado_at')
      .eq('restaurant_id', restaurantId).eq('id', id).maybeSingle();
    if (!anterior.data?.confirmado_at) return { error: 'No encontramos esta solicitud. Actualiza la página.' };
  }
  refresh();
  return { ok: true };
}
