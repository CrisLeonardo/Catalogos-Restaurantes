'use server';

import { leerTramosEnvio } from '@/lib/envio-por-distancia';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { resolveGroupBranchId, canActOnGroupBranch } from '@/lib/db/admin';
import { canActOnRestaurant, resolveOwnRestaurantId } from '@/lib/db/membership';
import { logChannelChanges } from '@/lib/db/channel-history';
import { logActivity } from '@/lib/activity';
import { mismoJson } from '@/lib/activity-diff';
import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { DAY_LABELS, type HourInterval, type WeeklyHours, type HourExceptions } from '@/lib/hours';
import { problemaDeTiempos, turnosQueSePisan } from '@/lib/ajustes-estado';
import { DEFAULT_CONFIG, type ThemeConfig, type ThemeContent, type OrderType } from '@/lib/theme/defaults';
import { extractVisualConfig, type TemplateConfig } from '@/lib/theme/templates';
import { mesasHabilitadas, orderTypesForPlan, PLANS, validPlanCode } from '@/lib/plans';
import { MAX_NUMERO_MESA } from '@/lib/mesa-valida';

const PLAN_SIN_LOCAL = 'Para recibir pedidos en el local o a domicilio, elige un plan de pago.';
import { panelLink } from '@/lib/panel-links-server';
import { puedeEnSeccion, SIN_SECCION } from '@/lib/auth/seccion';
import { horaACorte } from '@/lib/caja/dia';
import { faltaLaColumna } from '@/lib/db/migracion-ausente';
import {
  esDuracionPausa, estadoDePausa, extenderPausa, finDePausa, type PausaGuardada,
} from '@/lib/pausa-pedidos';

export type RestaurantState = { error: string } | null;

/**
 * Normalizes a Guatemala WhatsApp number to +502XXXXXXXX.
 * Accepts: "5555 0000", "55550000", "5555-0000", "+502 5555 0000", "50255550000".
 * Returns null for empty input, or an error string if the format is invalid.
 */
function normalizeWhatsApp(raw: string | null): { value: string | null } | { error: string } {
  if (!raw?.trim()) return { value: null };
  const digits = raw.replace(/[\s\-\(\)\+\.]/g, '');
  if (/^\d{8}$/.test(digits)) return { value: `+502${digits}` };
  if (/^502\d{8}$/.test(digits)) return { value: `+${digits}` };
  return {
    error: `Número inválido: "${raw}". Ingresa 8 dígitos (ej. 5555 0000) o +502 5555 0000`,
  };
}

/**
 * `secciones`: la llave de la pantalla desde la que se llama (SEC-06). Con
 * pertenecer al restaurante no basta: un mesero no cambia el horario.
 */
async function resolveContext(formData: FormData, ...secciones: string[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id, role')
    .eq('id', user.id)
    .single();

  if (!profile) return null;

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  // Sucursal del grupo que administra, si administra alguno (migración 116).
  const groupBranchId = isSuperAdmin ? null : await resolveGroupBranchId();
  const isGroupOwner = groupBranchId !== null;
  const restaurantId = isSuperAdmin
    ? (formData.get('restaurantId') as string)
    : (groupBranchId ?? (await resolveOwnRestaurantId(profile.restaurant_id)));

  if (!restaurantId) return null;

  // SEC-06: además de pertenecer, la SECCIÓN de la pantalla que llama.
  if (!isSuperAdmin && secciones.length && !(await puedeEnSeccion(restaurantId, ...secciones))) return null;

  // `isSuperAdmin` se mantiene estricto (controla el redirect al panel /super);
  // el dueño de grupo usa el cliente elevado pero sigue el flujo de /admin.
  const db = (isSuperAdmin || isGroupOwner) ? createServiceClient() : supabase;
  return { db, restaurantId, isSuperAdmin, userId: user.id };
}

export async function updateRestaurantInfo(
  prevState: RestaurantState,
  formData: FormData,
): Promise<RestaurantState> {
  const ctx = await resolveContext(formData, 'perfil');
  if (!ctx) return { error: 'No autorizado.' };

  const name = (formData.get('name') as string)?.trim();
  if (!name) return { error: 'El nombre del restaurante es requerido.' };

  const waResult = normalizeWhatsApp(formData.get('whatsapp_number') as string | null);
  if ('error' in waResult) return { error: waResult.error };

  const ordersWaResult = normalizeWhatsApp(formData.get('orders_whatsapp') as string | null);
  if ('error' in ordersWaResult) return { error: ordersWaResult.error };

  const { error } = await ctx.db
    .from('restaurants')
    .update({
      name,
      tagline: (formData.get('tagline') as string)?.trim() || null,
      address: (formData.get('address') as string)?.trim() || null,
      whatsapp_number: waResult.value,
      orders_whatsapp: ordersWaResult.value,
      orders_whatsapp_enabled: formData.get('orders_whatsapp_enabled') === 'true',
      contact_email: (formData.get('contact_email') as string)?.trim() || null,
    })
    .eq('id', ctx.restaurantId);

  if (error) return { error: error.message };

  revalidatePath('/admin/perfil');
  revalidatePath('/');
  updateTag(`restaurant:${ctx.restaurantId}`);
  redirect(await panelLink('/admin/perfil?saved=1'));
}

/**
 * Apariencia del DUEÑO (modelo "Leonardo diseña"): el dueño solo controla
 * su logo y el color de acento. Se escribe en `config` (JSONB), que es lo
 * que el resolver realmente lee — las columnas legacy se sincronizan solo
 * para la lista del Super Admin. Así sus cambios ya no quedan enmascarados
 * por el editor completo del Super Admin.
 */
export async function updateRestaurantTheme(
  prevState: RestaurantState,
  formData: FormData,
): Promise<RestaurantState> {
  const ctx = await resolveContext(formData, 'personalizar');
  if (!ctx) return { error: 'No autorizado.' };

  const logoUrl = (formData.get('logo_url') as string) || null;
  const colorAccent = (formData.get('color_primary') as string)?.trim();
  if (colorAccent && !/^#[0-9a-fA-F]{3,8}$/.test(colorAccent)) {
    return { error: 'Color inválido.' };
  }

  // Merge sobre el config existente: NO pisar el diseño del Super Admin.
  const { data: row } = await ctx.db
    .from('restaurant_themes')
    .select('config')
    .eq('restaurant_id', ctx.restaurantId)
    .single();

  const config = {
    ...((row?.config as Record<string, unknown>) ?? {}),
    logoUrl,
    ...(colorAccent ? { colorAccent } : {}),
  };

  const payload = {
    config,
    // Sincronía legacy (el punto de color en la lista del Super Admin).
    logo_url: logoUrl,
    ...(colorAccent ? { color_primary: colorAccent } : {}),
  };

  // El dueño solo tiene política RLS de UPDATE sobre su tema; el insert
  // (fila aún inexistente) solo ocurre vía Super Admin (service role).
  const { error } = row
    ? await ctx.db
        .from('restaurant_themes')
        .update(payload)
        .eq('restaurant_id', ctx.restaurantId)
    : await ctx.db
        .from('restaurant_themes')
        .upsert({ restaurant_id: ctx.restaurantId, ...payload }, { onConflict: 'restaurant_id' });

  if (error) return { error: error.message };

  revalidatePath('/admin/perfil');
  revalidatePath('/');
  updateTag(`restaurant:${ctx.restaurantId}`);
  redirect(await panelLink('/admin/perfil?saved=1'));
}

/* ── Operación: horarios, pausa de pedidos, zona horaria ──── */

function parseHours(raw: string | null): { hours: WeeklyHours | null } | { error: string } {
  if (!raw?.trim()) return { hours: null };
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return { error: 'Horario inválido.' };
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return { error: 'Horario inválido.' };
  }

  const out: WeeklyHours = {};
  for (const [day, list] of Object.entries(obj as Record<string, unknown>)) {
    if (!/^[0-6]$/.test(day) || !Array.isArray(list)) return { error: 'Horario inválido.' };
    const intervals: HourInterval[] = [];
    for (const iv of list) {
      if (!Array.isArray(iv) || iv.length !== 2) return { error: 'Horario inválido.' };
      const [open, close] = iv as [unknown, unknown];
      if (
        typeof open !== 'string' || typeof close !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(open) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(close)
      ) {
        return { error: 'Las horas deben tener formato HH:MM.' };
      }
      intervals.push([open, close]);
    }
    // Ficha 2.8 (PA-T03): dos turnos del mismo día que se pisan no se guardan.
    if (turnosQueSePisan(intervals)) {
      return { error: `El ${DAY_LABELS[day as keyof typeof DAY_LABELS].toLowerCase()} tiene dos turnos que se pisan. Corrígelos y vuelve a guardar.` };
    }
    if (intervals.length > 0) out[day as keyof WeeklyHours] = intervals;
  }
  // Sin ningún día con horario = "a toda hora" (siempre abierto).
  return { hours: Object.keys(out).length > 0 ? out : null };
}

/** Excepciones puntuales por fecha (feriados) — mismo formato que parseHours pero con clave "YYYY-MM-DD". */
function parseHourExceptions(raw: string | null): { exceptions: HourExceptions | null } | { error: string } {
  if (!raw?.trim()) return { exceptions: null };
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return { error: 'Excepciones de horario inválidas.' };
  }
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return { error: 'Excepciones de horario inválidas.' };
  }

  const out: HourExceptions = {};
  for (const [date, list] of Object.entries(obj as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(list)) {
      return { error: 'Excepciones de horario inválidas.' };
    }
    const intervals: HourInterval[] = [];
    for (const iv of list) {
      if (!Array.isArray(iv) || iv.length !== 2) return { error: 'Excepciones de horario inválidas.' };
      const [open, close] = iv as [unknown, unknown];
      if (
        typeof open !== 'string' || typeof close !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(open) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(close)
      ) {
        return { error: 'Las horas de las excepciones deben tener formato HH:MM.' };
      }
      intervals.push([open, close]);
    }
    out[date] = intervals; // [] = cerrado ese día (feriado completo)
  }
  return { exceptions: Object.keys(out).length > 0 ? out : null };
}

/* ── Cobertura de delivery: zonas a las que llega el restaurante ── */

/** Respuesta de las acciones que GUARDAN Y SE QUEDAN en su pantalla. Horario,
 *  zona de entrega y zonas terminaban en `redirect('/admin/perfil?saved=1')`:
 *  quien guardaba su horario aparecía de golpe en Perfil, otra pantalla
 *  (auditoría 2026-10-02, AJU-20). Ahora responden «guardado» y el editor lo
 *  dice en su sitio. */
export type SaveState = { error: string } | { saved: true } | null;
export type ZonesState = SaveState;

export async function updateDeliveryZones(
  prevState: ZonesState,
  formData: FormData,
): Promise<ZonesState> {
  const ctx = await resolveContext(formData, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };

  // Desde la migración 104 las zonas viven en su propia tabla y traen tarifa.
  // El formulario manda [{nombre, tarifa}]; se sanea todo aquí porque la
  // tarifa es dinero y no se confía en lo que llega del cliente.
  const zones: { nombre: string; tarifa: number }[] = [];
  try {
    const raw = JSON.parse((formData.get('zones') as string) || '[]');
    if (!Array.isArray(raw)) return { error: 'Zonas inválidas.' };

    const vistos = new Set<string>();
    for (const z of raw) {
      const nombre = typeof z?.nombre === 'string' ? z.nombre.trim().slice(0, 80) : '';
      if (!nombre) continue;
      const clave = nombre.toLowerCase();
      if (vistos.has(clave)) continue;
      vistos.add(clave);

      const tarifaNum = Number(z?.tarifa);
      zones.push({
        nombre,
        tarifa: Number.isFinite(tarifaNum) && tarifaNum > 0 ? Math.min(tarifaNum, 99999) : 0,
      });
      if (zones.length >= 60) break;
    }
  } catch {
    return { error: 'Zonas inválidas.' };
  }

  /* «Por zonas» sin zonas = cualquier dirección. Eso no se decide guardando
     una lista vacía (auditoría 28-nov, P0-01): se elige «A cualquier
     dirección» a propósito, o se queda el reparto por distancia. */
  const cambiarModo = formData.get('cambiar_modo') === 'zonas';
  if (zones.length === 0) {
    const { data: rr } = await ctx.db
      .from('restaurants').select('location_lat, location_lng, delivery_radius_km').eq('id', ctx.restaurantId).single();
    const conRadio = rr?.delivery_radius_km != null && rr?.location_lat != null && rr?.location_lng != null;
    if (cambiarModo || !conRadio) return { error: 'Agrega al menos una zona para guardar.' };
  }

  // Las filas NO se borran: orders.delivery_zone_id las referencia y un pedido
  // viejo no puede quedarse sin la zona con la que se cobró. Lo que desaparece
  // del formulario se desactiva.
  const { data: existentes } = await ctx.db
    .from('delivery_zones')
    .select('id, nombre')
    .eq('restaurant_id', ctx.restaurantId);

  const porNombre = new Map(
    ((existentes ?? []) as { id: string; nombre: string }[])
      .map((z) => [z.nombre.toLowerCase(), z.id]),
  );

  const conservados = new Set<string>();
  for (const [i, z] of zones.entries()) {
    const existenteId = porNombre.get(z.nombre.toLowerCase());
    if (existenteId) {
      conservados.add(existenteId);
      await ctx.db
        .from('delivery_zones')
        .update({ nombre: z.nombre, tarifa: z.tarifa, activo: true, sort_order: i })
        .eq('id', existenteId);
    } else {
      await ctx.db.from('delivery_zones').insert({
        restaurant_id: ctx.restaurantId,
        nombre: z.nombre,
        tarifa: z.tarifa,
        sort_order: i,
      });
    }
  }

  const aDesactivar = ((existentes ?? []) as { id: string }[])
    .map((z) => z.id)
    .filter((id) => !conservados.has(id));

  if (aDesactivar.length > 0) {
    await ctx.db.from('delivery_zones').update({ activo: false }).in('id', aDesactivar);
  }

  /* Desde «Por distancia» a «Por zonas»: la distancia se apaga al guardar,
     no al tocar la pestaña. */
  if (cambiarModo) {
    const { error } = await ctx.db.from('restaurants').update({ delivery_radius_km: null }).eq('id', ctx.restaurantId);
    if (error) return { error: 'Las zonas se guardaron, pero no se pudo apagar la distancia. Inténtalo de nuevo.' };
    revalidatePath('/admin/ajustes');
  }

  /* Antes terminaba en `redirect('/admin/perfil?saved=1')`: quien guardaba
     sus zonas desde Repartidores aparecía de golpe en Perfil, otra pantalla
     (auditoría 2026-10-02, N-03). Se queda donde está y el editor dice que
     guardó. */
  revalidatePath('/admin/ajustes/entrega');
  revalidatePath('/admin/repartidores');
  revalidatePath('/');
  updateTag(`restaurant:${ctx.restaurantId}`);
  return { saved: true };
}

/* ── Geolocalización del restaurante + radio de entrega ─────── */

export async function updateRestaurantLocation(
  prevState: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const ctx = await resolveContext(formData, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };

  const latRaw   = (formData.get('location_lat')       as string)?.trim();
  const lngRaw   = (formData.get('location_lng')       as string)?.trim();
  const radRaw   = (formData.get('delivery_radius_km') as string)?.trim();

  const lat    = latRaw   ? parseFloat(latRaw)   : null;
  const lng    = lngRaw   ? parseFloat(lngRaw)   : null;
  const radius = radRaw   ? parseFloat(radRaw)   : null;

  if (lat !== null && (isNaN(lat) || lat < -90  || lat > 90))
    return { error: 'Latitud inválida (debe estar entre -90 y 90).' };
  if (lng !== null && (isNaN(lng) || lng < -180 || lng > 180))
    return { error: 'Longitud inválida (debe estar entre -180 y 180).' };
  if (radius !== null && (isNaN(radius) || radius <= 0 || radius > 500))
    return { error: 'Radio inválido (debe ser mayor a 0 y máximo 500 km).' };

  // Si se indica lat/lng, ambos son obligatorios
  if ((lat === null) !== (lng === null))
    return { error: 'Debes indicar tanto la latitud como la longitud.' };

  /* Desde «Por zonas» a «Por distancia» (auditoría 28-nov, P0-01): las
     zonas se apagan al guardar, no al tocar la pestaña. */
  const cambiarModo = formData.get('cambiar_modo') === 'distancia';
  if (cambiarModo && (lat === null || radius === null))
    return { error: 'Marca tu local en el mapa y elige hasta cuántos km repartes.' };

  /* Costo según la distancia (ENTREGA-01). Solo viaja desde el editor que
     lo enseña: sin el campo, los tramos guardados no se tocan. */
  const conTramos = formData.has('tramos_envio');
  const tramos = conTramos ? leerTramosEnvio(formData.get('tramos_envio'), radius) : null;
  if (tramos && 'error' in tramos) return { error: tramos.error };

  const { error } = await ctx.db
    .from('restaurants')
    .update({
      location_lat:       lat,
      location_lng:       lng,
      delivery_radius_km: radius,
    })
    .eq('id', ctx.restaurantId);

  if (error) return { error: 'No se pudo guardar la ubicación. Inténtalo de nuevo.' };

  if (tramos) {
    // Con el cliente de servicio, como el resto de la configuración del tema
    // (saveOrdersAndCurrency): el permiso ya lo comprobó resolveContext, y con
    // la sesión del dueño la RLS dejaba el cambio en cero filas sin avisar.
    const svc = createServiceClient();
    const { data: tema } = await svc.from('restaurant_themes').select('config').eq('restaurant_id', ctx.restaurantId).maybeSingle();
    const config = { ...((tema?.config as Record<string, unknown>) ?? {}), deliveryFeeTiers: tramos.tramos };
    const { error: eT } = await svc.from('restaurant_themes')
      .upsert({ restaurant_id: ctx.restaurantId, config }, { onConflict: 'restaurant_id' });
    if (eT) return { error: 'La ubicación se guardó, pero no el costo por distancia. Inténtalo de nuevo.' };
  }

  if (cambiarModo) {
    const { error: e2 } = await ctx.db.from('delivery_zones').update({ activo: false }).eq('restaurant_id', ctx.restaurantId);
    if (e2) return { error: 'La ubicación se guardó, pero no se pudieron apagar las zonas. Inténtalo de nuevo.' };
    revalidatePath('/admin/ajustes');
  }

  updateTag(`restaurant:${ctx.restaurantId}`);
  if (ctx.isSuperAdmin) {
    revalidatePath(`/super/restaurantes/${ctx.restaurantId}`, 'layout');
    redirect(`/super/restaurantes/${ctx.restaurantId}/informacion?saved=location`);
  }
  revalidatePath('/admin/ajustes/entrega');
  revalidatePath('/');
  return { saved: true };
}

export async function updateRestaurantOps(
  prevState: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const ctx = await resolveContext(formData, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };

  const parsed = parseHours(formData.get('hours') as string | null);
  if ('error' in parsed) return { error: parsed.error };

  const parsedExceptions = parseHourExceptions(formData.get('hour_exceptions') as string | null);
  if ('error' in parsedExceptions) return { error: parsedExceptions.error };

  const timezone = (formData.get('timezone') as string)?.trim() || 'America/Guatemala';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    return { error: 'Zona horaria inválida.' };
  }

  // Lo de antes, para anotar en la bitácora solo lo que de verdad cambió
  // (PROD-10): pausar los pedidos o mover el horario cambia lo que se vende.
  const { data: previo } = await ctx.db
    .from('restaurants')
    .select('hours, hour_exceptions, timezone')
    .eq('id', ctx.restaurantId)
    .maybeSingle();

  /* La hora en que termina el día de caja (migración 145). Hasta el
     mediodía: un «día» que empieza más tarde ya no es un día. */
  const corteTexto = (formData.get('day_cutoff') as string | null)?.trim();
  let corte: number | undefined;
  if (corteTexto) {
    const c = horaACorte(corteTexto);
    if (c == null) return { error: 'La hora de cierre del día tiene que estar entre las 00:00 y las 12:00.' };
    corte = c;
  }

  /* La pausa de pedidos YA NO se guarda aquí (auditoría 2026-11-03, X01):
     es una acción inmediata, pausarPedidos/reanudarPedidos. Guardar el
     horario con la página abierta desde antes podía quitar una pausa que
     otro aparato acababa de poner. */
  const cambios: Record<string, unknown> = {
    hours: parsed.hours,
    hour_exceptions: parsedExceptions.exceptions,
    timezone,
    ...(corte != null ? { day_cutoff_minutes: corte } : {}),
  };
  let { error } = await ctx.db.from('restaurants').update(cambios).eq('id', ctx.restaurantId);
  // Sin la 145 la columna no existe: se guarda el horario igual.
  if (error && faltaLaColumna(error) && 'day_cutoff_minutes' in cambios) {
    delete cambios.day_cutoff_minutes;
    ({ error } = await ctx.db.from('restaurants').update(cambios).eq('id', ctx.restaurantId));
  }

  if (error) return { error: error.message };
  revalidatePath('/admin/caja');

  if (previo) {
    const horarioIgual = mismoJson(
      [previo.hours, previo.hour_exceptions, previo.timezone],
      [parsed.hours, parsedExceptions.exceptions, timezone],
    );
    if (!horarioIgual) {
      await logActivity({
        restaurantId: ctx.restaurantId, actorId: ctx.userId,
        action: 'horario',
        meta: {
          antes: { hours: previo.hours ?? null, hour_exceptions: previo.hour_exceptions ?? null, timezone: previo.timezone ?? null },
          despues: { hours: parsed.hours ?? null, hour_exceptions: parsedExceptions.exceptions ?? null, timezone },
        },
      });
    }
  }

  revalidatePath('/admin/ajustes/restaurante');
  revalidatePath('/');
  updateTag(`restaurant:${ctx.restaurantId}`);
  return { saved: true };
}

/* ── Pausa de pedidos (auditoría 2026-11-03, ficha 0.4) ────────────────
   Acciones INMEDIATAS: el panel solo cambia de estado cuando una de estas
   responde bien. Antes la pausa era un interruptor del formulario de
   horario que decía «Pedidos en pausa» sin haber pausado nada. */

export type PausaResult =
  | { ok: true; orders_paused: boolean; orders_paused_until: string | null; pause_message: string | null }
  | { error: string };

const MAX_MENSAJE_PAUSA = 160;
const FALTA_155 = 'Para pausar por un tiempo hace falta aplicar la migración 155. Mientras tanto, usa «Hasta reactivar».';

async function guardarPausa(
  restaurantId: string,
  cambios: { orders_paused: boolean; orders_paused_until: string | null; pause_message?: string | null },
  meta: Record<string, unknown>,
): Promise<PausaResult> {
  const fd = new FormData();
  fd.set('restaurantId', restaurantId);
  const ctx = await resolveContext(fd, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };

  let { data, error } = await ctx.db
    .from('restaurants')
    .update(cambios)
    .eq('id', ctx.restaurantId)
    .select('orders_paused, orders_paused_until, pause_message')
    .maybeSingle();
  if (error && faltaLaColumna(error)) {
    // Sin la 155 solo se puede pausar sin fecha (o reanudar).
    if (cambios.orders_paused_until) return { error: FALTA_155 };
    const { orders_paused_until: _sinColumna, ...resto } = cambios;
    void _sinColumna;
    ({ data, error } = await ctx.db
      .from('restaurants')
      .update(resto)
      .eq('id', ctx.restaurantId)
      .select('orders_paused, pause_message')
      .maybeSingle());
  }
  if (error) return { error: 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.' };
  if (!data) return { error: 'No autorizado.' };

  await logActivity({ restaurantId: ctx.restaurantId, actorId: ctx.userId, action: 'pausa_pedidos', meta });

  updateTag(`restaurant:${ctx.restaurantId}`);
  revalidatePath('/admin/ajustes/restaurante');
  revalidatePath('/');
  const fila = data as { orders_paused: boolean; orders_paused_until?: string | null; pause_message: string | null };
  return {
    ok: true,
    orders_paused: fila.orders_paused === true,
    orders_paused_until: fila.orders_paused_until ?? null,
    pause_message: fila.pause_message ?? null,
  };
}

/** Pausa ya. `minutos` 0 = hasta reactivar. */
export async function pausarPedidos(restaurantId: string, minutos: number, mensaje: string | null): Promise<PausaResult> {
  if (!esDuracionPausa(minutos)) return { error: 'Duración inválida.' };
  const texto = (mensaje ?? '').trim().slice(0, MAX_MENSAJE_PAUSA) || null;
  const hasta = finDePausa(minutos);
  return guardarPausa(
    restaurantId,
    { orders_paused: true, orders_paused_until: hasta, pause_message: texto },
    { pausado: true, minutos: minutos || null, hasta },
  );
}

/** +15 min a una pausa con fin. Se lee lo guardado: el panel puede estar viejo. */
export async function extenderPausaPedidos(restaurantId: string): Promise<PausaResult> {
  const fd = new FormData();
  fd.set('restaurantId', restaurantId);
  const ctx = await resolveContext(fd, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };
  const { data, error } = await ctx.db
    .from('restaurants')
    .select('orders_paused, orders_paused_until')
    .eq('id', ctx.restaurantId)
    .maybeSingle();
  if (error || !data) return { error: 'No se pudo leer la pausa. Intenta de nuevo.' };
  const fila = data as PausaGuardada;
  const estado = estadoDePausa(fila);
  if (estado.tipo !== 'pausa' || !estado.hasta) {
    return { error: 'Esta pausa ya terminó o no tiene hora de fin. Vuelve a pausar si hace falta.' };
  }
  const hasta = extenderPausa(estado.hasta);
  return guardarPausa(restaurantId, { orders_paused: true, orders_paused_until: hasta }, { pausado: true, extendida: true, hasta });
}

/** Vuelve a recibir pedidos ya. */
export async function reanudarPedidos(restaurantId: string): Promise<PausaResult> {
  return guardarPausa(restaurantId, { orders_paused: false, orders_paused_until: null }, { pausado: false });
}

/** Idiomas de menú soportados hoy además del español (siempre disponible). */
const SUPPORTED_MENU_LANGUAGES = ['en'];

/**
 * Activa/desactiva el selector de idioma del menú público (Fase 3 auditoría
 * de lanzamiento). El dueño no tiene que traducir todo su catálogo primero:
 * los productos/categorías sin traducción muestran el español (fallback,
 * ver lib/locale) — esto solo prende o apaga el switch ES/EN que ve el
 * comensal.
 */
export async function updateMenuLanguages(formData: FormData): Promise<void> {
  const ctx = await resolveContext(formData, 'ajustes');
  if (!ctx) return;

  const requested = (formData.get('menu_languages') as string | null)
    ?.split(',').map((l) => l.trim()).filter(Boolean) ?? [];
  const menu_languages = SUPPORTED_MENU_LANGUAGES.filter((l) => requested.includes(l));

  await ctx.db
    .from('restaurants')
    .update({ menu_languages })
    .eq('id', ctx.restaurantId);

  revalidatePath('/admin/ajustes/restaurante');
  revalidatePath('/');
  updateTag(`restaurant:${ctx.restaurantId}`);
}

export type SaveThemeResult = { error?: string; ok?: boolean; /** Hay un diseño anterior para «Volver al anterior» (ficha 2.7). */ hayAnterior?: boolean };

export async function saveOrdersAndCurrency(input: {
  restaurantId: string;
  patch: Pick<ThemeConfig,
    'orderTypes' | 'dineInTableCount' | 'dineInCourseOptions' |
    'tipEnabled' | 'tipPercent' | 'acceptsCard' |
    'currencySymbol' | 'currencyPosition' | 'locale' | 'animations'
  > & Partial<Pick<ThemeConfig,
    'kdsYellowMin' | 'kdsRedMin' | 'kdsConfirmFirst' |
    'salonReadyMin' | 'salonUnpaidMin' | 'salonUnacceptedMin' |
    'autoConfirmEnabled' | 'autoConfirmMinutes' | 'tipOrderTypes' | 'deliveryFee' | 'deliveryMinOrder' | 'pedidoDeMesa' | 'pedidoPorWhatsapp' | 'pedidoEntreAmigos' | 'etaRecogerMin' | 'etaDomicilioMin' | 'pasoLimpieza'
    | 'cocinaConPantalla' | 'entregaQuienPrepara'
  >>;
}): Promise<SaveThemeResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id, role')
    .eq('id', user.id)
    .single();

  if (!profile) return { error: 'No autorizado.' };

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  const allowed = isSuperAdmin
    || (await canActOnRestaurant(profile.restaurant_id, input.restaurantId))
    || (await canActOnGroupBranch(input.restaurantId));
  if (!allowed) {
    return { error: 'No autorizado.' };
  }
  // SEC-06: se guarda desde Ajustes › Pedidos y cobro y desde Ajustes › Salón.
  if (!isSuperAdmin && !(await puedeEnSeccion(input.restaurantId, 'ajustes', 'mesas'))) {
    return { error: SIN_SECCION };
  }

  const db = createServiceClient();

  const [{ data: rest }, { data: row, error: errorTema }] = await Promise.all([
    db.from('restaurants').select('plan_actual').eq('id', input.restaurantId).single(),
    db.from('restaurant_themes').select('config').eq('restaurant_id', input.restaurantId).maybeSingle(),
  ]);
  if (!rest || errorTema) return { error: 'No se pudieron comprobar los ajustes del local. Inténtalo de nuevo.' };
  const plan = validPlanCode(rest.plan_actual);
  if (orderTypesForPlan(plan, input.patch.orderTypes).length !== input.patch.orderTypes.length) {
    return { error: PLAN_SIN_LOCAL };
  }

  const existingConfig = (row?.config as Record<string, unknown>) ?? {};
  const previousOrderTypes = (existingConfig.orderTypes as OrderType[] | undefined) ?? input.patch.orderTypes;
  const newConfig: typeof input.patch & Record<string, unknown> = { ...existingConfig, ...input.patch };
  const mesasGuardadas = Number(existingConfig.dineInTableCount ?? DEFAULT_CONFIG.dineInTableCount);
  const mesasAntes = mesasHabilitadas(plan, mesasGuardadas);
  const mesasDespues = Number(input.patch.dineInTableCount ?? mesasAntes);
  const cupo = PLANS[plan].mesas;
  if (!Number.isSafeInteger(mesasDespues) || mesasDespues < (cupo === 0 ? 0 : 1) || mesasDespues > MAX_NUMERO_MESA) {
    return { error: 'Indica una cantidad válida de mesas.' };
  }
  if (cupo !== 'unlimited' && mesasDespues > cupo) {
    return { error: cupo ? `Tu plan ${PLANS[plan].name} incluye hasta ${cupo} mesas.` : 'Tu plan Gratis incluye la carta con QR. Para configurar mesas, elige un plan de pago.' };
  }
  // Un ajuste que deja intacta la cantidad visible conserva las mesas guardadas de un plan anterior.
  newConfig.dineInTableCount = mesasDespues === mesasAntes ? mesasGuardadas : mesasDespues;
  /* El plano se guarda en `guardarPlano` (Mesas › Acomodar). Aquí solo se
     levantan de él las mesas que se quitan; las que un plan anterior dejó por
     encima del cupo siguen guardadas. */
  const planoGuardado = existingConfig.floorPlan as ThemeConfig['floorPlan'];
  if (planoGuardado && mesasDespues < mesasAntes) {
    newConfig.floorPlan = { ...planoGuardado, tables: planoGuardado.tables.filter((m) => m.n <= mesasDespues || m.n > mesasAntes) };
  }
  // Viene de un campo numérico del navegador: se acota igual que en el
  // esquema del pedido (0 a 10,000) para no guardar un negativo ni un NaN.
  if ('pedidoPorWhatsapp' in input.patch) newConfig.pedidoPorWhatsapp = input.patch.pedidoPorWhatsapp === true;
  if ('pedidoEntreAmigos' in input.patch) newConfig.pedidoEntreAmigos = input.patch.pedidoEntreAmigos !== false;
  if ('pasoLimpieza' in input.patch) newConfig.pasoLimpieza = input.patch.pasoLimpieza !== false;
  if ('cocinaConPantalla' in input.patch && PLANS[plan].hasKitchen) newConfig.cocinaConPantalla = input.patch.cocinaConPantalla !== false;
  else if (!PLANS[plan].hasKitchen) {
    delete newConfig.cocinaConPantalla;
    if (typeof existingConfig.cocinaConPantalla === 'boolean') newConfig.cocinaConPantalla = existingConfig.cocinaConPantalla;
  }
  if ('entregaQuienPrepara' in input.patch) newConfig.entregaQuienPrepara = input.patch.entregaQuienPrepara === true;
  for (const k of ['etaRecogerMin', 'etaDomicilioMin'] as const) {
    if (k in input.patch) {
      const n = Math.round(Number(input.patch[k]));
      newConfig[k] = Number.isFinite(n) ? Math.max(0, Math.min(240, n)) : 0;
    }
  }
  if ('deliveryFee' in input.patch) {
    const fee = Number(input.patch.deliveryFee);
    newConfig.deliveryFee = Number.isFinite(fee) ? Math.max(0, Math.min(10_000, Math.round(fee * 100) / 100)) : 0;
  }
  if ('deliveryMinOrder' in input.patch) {
    const min = Number(input.patch.deliveryMinOrder);
    newConfig.deliveryMinOrder = Number.isFinite(min) ? Math.max(0, Math.min(10_000, Math.round(min * 100) / 100)) : 0;
  }

  /* Ficha 2.8 (R29.3): el candado está aquí y no solo en la pantalla. Un
     ámbar después del rojo o un tiempo en cero no se guardan. */
  const tiempo = (k: string, def: number) => Number((newConfig as Record<string, unknown>)[k] ?? def);
  const problema = problemaDeTiempos({
    kdsYellowMin: tiempo('kdsYellowMin', 10), kdsRedMin: tiempo('kdsRedMin', 20),
    autoConfirmMinutes: tiempo('autoConfirmMinutes', 5), salonReadyMin: tiempo('salonReadyMin', 5),
    salonUnpaidMin: tiempo('salonUnpaidMin', 15), salonUnacceptedMin: tiempo('salonUnacceptedMin', 5),
  });
  if (problema) return { error: problema };

  /* Ficha 2.8 (R27.2): bajar el número de mesas no deja fuera una mesa con
     cuenta abierta (quedaría «fuera del salón» sin que nadie lo decida). */
  if ('dineInTableCount' in input.patch && mesasDespues < mesasAntes) {
    const { getActiveTableNumbers } = await import('@/lib/db/orders');
    const ocupadas = await getActiveTableNumbers(input.restaurantId).catch(() => null);
    if (!ocupadas) return { error: 'No se pudo comprobar qué mesas siguen abiertas. Inténtalo otra vez.' };
    const fuera = Object.keys(ocupadas).map(Number).filter((n) => n > mesasDespues);
    if (fuera.length) return { error: `La mesa ${fuera.join(', ')} tiene una cuenta abierta: ciérrala antes de quitarla.` };
  }

  const { error } = await db
    .from('restaurant_themes')
    .upsert({ restaurant_id: input.restaurantId, config: newConfig }, { onConflict: 'restaurant_id' });

  if (error) return { error: error.message };

  // Bitácora legible (activity_log) — el registro que sostiene el cobro
  // (restaurant_channel_log) lo escribe un trigger en restaurant_themes,
  // no esta llamada (ver channel-history.ts).
  await logChannelChanges(input.restaurantId, previousOrderTypes, input.patch.orderTypes, user.id);

  revalidatePath('/admin/perfil');
  revalidatePath('/admin/personalizacion');
  revalidatePath('/admin/mesas');
  revalidatePath('/admin/mesero');
  revalidatePath('/admin/pedidos');
  revalidatePath('/admin/cocina');
  revalidatePath('/');
  updateTag(`restaurant:${input.restaurantId}`);
  return { ok: true };
}

export async function updateOwnOrderTypes(
  restaurantId: string,
  orderTypes: ThemeConfig['orderTypes'],
): Promise<SaveThemeResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id, role')
    .eq('id', user.id)
    .single();
  if (!profile) return { error: 'No autorizado.' };

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  const allowed = isSuperAdmin
    || (await canActOnRestaurant(profile.restaurant_id, restaurantId))
    || (await canActOnGroupBranch(restaurantId));
  if (!allowed) {
    return { error: 'No autorizado para este restaurante.' };
  }
  // SEC-06: los modos de pedido se cambian en Funciones (solo quien la tiene).
  if (!isSuperAdmin && !(await puedeEnSeccion(restaurantId, 'modulos'))) {
    return { error: SIN_SECCION };
  }
  // Mínimo un tipo de pedido activo
  if (orderTypes.length === 0) return { error: 'Debe haber al menos un modo de pedido activo.' };

  const db = createServiceClient();

  // Los planes con pedidos administran las modalidades que tienen incluidas.
  if (!isSuperAdmin) {
    const { data: rest } = await db
      .from('restaurants')
      .select('plan_actual')
      .eq('id', restaurantId)
      .single();
    const plan = (rest?.plan_actual as string | null) ?? null;
    if (plan === 'BASICO') {
      return { error: 'Tu plan no permite cambiar los canales de pedido. Escríbenos para ajustar tu paquete.' };
    }
    if (orderTypesForPlan(plan, orderTypes).length !== orderTypes.length) {
      return { error: PLAN_SIN_LOCAL };
    }
  }
  const { data: row } = await db
    .from('restaurant_themes')
    .select('config')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  const existing = (row?.config as Record<string, unknown>) ?? {};
  const previousOrderTypes = (existing.orderTypes as OrderType[] | undefined) ?? orderTypes;
  const { error } = await db
    .from('restaurant_themes')
    .upsert({ restaurant_id: restaurantId, config: { ...existing, orderTypes } }, { onConflict: 'restaurant_id' });
  if (error) return { error: error.message };

  // Bitácora legible (activity_log) — el registro que sostiene el cobro
  // (restaurant_channel_log) lo escribe un trigger en restaurant_themes,
  // no esta llamada (ver channel-history.ts).
  await logChannelChanges(restaurantId, previousOrderTypes, orderTypes, user.id);

  // Desde la mig. 120 los canales no cambian el precio, y desde la 191 esto
  // solo vuelve a fijar la mensualidad si el plan cambió: apagar o encender
  // un canal nunca mueve el precio acordado.
  await db.rpc('leogin_apply_auto_price', { p_restaurant_id: restaurantId });

  revalidatePath('/admin/modulos');
  revalidatePath('/admin/personalizacion');
  revalidatePath('/admin/mesas');
  revalidatePath('/admin/suscripcion');
  revalidatePath('/');
  updateTag(`restaurant:${restaurantId}`);
  return { ok: true };
}

/**
 * Marca el onboarding guiado como completado (oculta el asistente del Inicio).
 * Solo el dueño de su propio restaurante (o super admin).
 */
export async function dismissOnboarding(restaurantId: string): Promise<SaveThemeResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id, role')
    .eq('id', user.id)
    .single();
  if (!profile) return { error: 'No autorizado.' };

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  if (!isSuperAdmin && !(await canActOnRestaurant(profile.restaurant_id, restaurantId))) {
    return { error: 'No autorizado para este restaurante.' };
  }

  const db = createServiceClient();
  const { error } = await db
    .from('restaurants')
    .update({ onboarding_done: true })
    .eq('id', restaurantId);
  if (error) return { error: error.message };

  revalidatePath('/admin');
  return { ok: true };
}

export async function saveAdminRestaurantTheme(input: {
  restaurantId: string;
  config: ThemeConfig;
  content: ThemeContent;
  customCss: string;
  /** true cuando el dueño aplicó una plantilla: el CSS a medida existente se
      ELIMINA (se inyecta al final del documento y pisaría los colores de la
      plantilla → mezcla ilegible). Es solo un borrado — el dueño sigue sin
      poder escribir CSS propio. */
  resetCustomCss?: boolean;
}): Promise<SaveThemeResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado.' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id, role')
    .eq('id', user.id)
    .single();

  if (!profile) return { error: 'No autorizado.' };

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  if (!isSuperAdmin && !(await canActOnRestaurant(profile.restaurant_id, input.restaurantId))) {
    return { error: 'No autorizado.' };
  }
  // SEC-06: el diseño del menú es de Personalizar.
  if (!isSuperAdmin && !(await puedeEnSeccion(input.restaurantId, 'personalizar'))) {
    return { error: SIN_SECCION };
  }

  const db = createServiceClient();
  const { restaurantId, config, content, customCss } = input;

  // custom_css es CSS crudo (superficie de inyección): solo el Super Admin
  // puede definirlo (modelo "Leonardo diseña"). Para un dueño NO se toca —
  // se conserva el valor existente, ignorando lo que mande el cliente (la UI
  // ya le oculta el campo, pero el server action es el candado real).
  // EXCEPCIÓN segura: si aplicó una plantilla (resetCustomCss), el CSS se
  // BORRA — borrar no es inyección, y sin esto el CSS del look anterior
  // pisaba las variables de la plantilla recién elegida.
  let effectiveCss: string | null;
  if (isSuperAdmin) {
    effectiveCss = customCss?.trim() ? customCss : null;
  } else if (input.resetCustomCss === true) {
    effectiveCss = null;
  } else {
    const { data: existing } = await db
      .from('restaurant_themes')
      .select('custom_css')
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    effectiveCss = (existing?.custom_css as string | null) ?? null;
  }

  const legacyPortada = ['spotlight', 'poster', 'stack'].includes(config.portadaVariant)
    ? config.portadaVariant
    : 'spotlight';

  /* «Volver al anterior» (ficha 2.7, migración 185): si cambió el DISEÑO
     (lo visual), el que había se guarda. Si solo cambiaron textos o el logo,
     el anterior que ya hubiera se conserva. */
  const { data: previo } = await db
    .from('restaurant_themes')
    .select('config')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();
  const configPrevia = (previo?.config as ThemeConfig | null) ?? null;
  const cambioDiseno = !!configPrevia
    && JSON.stringify(extractVisualConfig({ ...config, ...configPrevia } as ThemeConfig)) !== JSON.stringify(extractVisualConfig(config));
  const anterior = cambioDiseno ? { config_anterior: extractVisualConfig({ ...config, ...configPrevia } as ThemeConfig) } : {};

  const fila = {
        restaurant_id: restaurantId,
        config,
        content,
        custom_css: effectiveCss,
        brand_name: config.brandName || null,
        logo_url: config.logoUrl || null,
        color_primary: config.colorAccent,
        color_bg: config.colorBg,
        color_text: config.colorText,
        font_display: config.fontDisplay,
        portada_style: legacyPortada,
        catalog_view: config.catalogView,
        glass_intensity: config.glassIntensity,
        background_image: config.backgroundImage,
  };
  let { error } = await db.from('restaurant_themes').upsert({ ...fila, ...anterior }, { onConflict: 'restaurant_id' });
  // Sin la migración 185 se publica como siempre, sin anterior.
  let sinAnterior = false;
  if (error && cambioDiseno && faltaLaColumna(error)) {
    ({ error } = await db.from('restaurant_themes').upsert(fila, { onConflict: 'restaurant_id' }));
    sinAnterior = true;
  }

  if (error) return { error: error.message };

  revalidatePath('/admin/personalizacion');
  revalidatePath('/admin/perfil');
  revalidatePath('/');
  updateTag(`restaurant:${restaurantId}`);
  return { ok: true, hayAnterior: cambioDiseno && !sinAnterior };
}

/**
 * «Volver al anterior» (ficha 2.7, migración 185). Intercambia el diseño
 * publicado con el anterior —así volver también se puede deshacer—. Solo lo
 * visual: el logo, el nombre, los textos y los pedidos no se tocan.
 */
export async function volverAlDisenoAnterior(
  restaurantId: string,
): Promise<{ ok: true; config: ThemeConfig } | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado.' };
  const { data: profile } = await supabase.from('profiles').select('restaurant_id, role').eq('id', user.id).single();
  if (!profile) return { error: 'No autorizado.' };
  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  if (!isSuperAdmin && !(await canActOnRestaurant(profile.restaurant_id, restaurantId))) return { error: 'No autorizado.' };
  if (!isSuperAdmin && !(await puedeEnSeccion(restaurantId, 'personalizar'))) return { error: SIN_SECCION };

  const db = createServiceClient();
  const { data, error: errLeer } = await db
    .from('restaurant_themes')
    .select('config, config_anterior')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();
  if (errLeer) return { error: faltaLaColumna(errLeer) ? 'Falta aplicar la migración 185 en la base.' : 'No se pudo leer el diseño.' };
  const actual = data?.config as ThemeConfig | null;
  const anterior = data?.config_anterior as TemplateConfig | null;
  if (!actual || !anterior) return { error: 'No hay un diseño anterior al que volver.' };

  const config = { ...actual, ...anterior } as ThemeConfig;
  const legacyPortada = ['spotlight', 'poster', 'stack'].includes(config.portadaVariant) ? config.portadaVariant : 'spotlight';
  const { error } = await db.from('restaurant_themes').update({
    config,
    config_anterior: extractVisualConfig(actual),
    color_primary: config.colorAccent,
    color_bg: config.colorBg,
    color_text: config.colorText,
    font_display: config.fontDisplay,
    portada_style: legacyPortada,
    catalog_view: config.catalogView,
    glass_intensity: config.glassIntensity,
    background_image: config.backgroundImage,
  }).eq('restaurant_id', restaurantId);
  if (error) return { error: 'No se pudo volver al diseño anterior. Inténtalo de nuevo.' };

  revalidatePath('/admin/personalizacion');
  revalidatePath('/');
  updateTag(`restaurant:${restaurantId}`);
  return { ok: true, config };
}

/* ============================================================
   PLANTILLAS PROPIAS DEL RESTAURANTE
   ------------------------------------------------------------
   Cada restaurante puede guardar su propio diseño (mismo subconjunto
   visual que una plantilla builtin — ver TEMPLATE_VISUAL_KEYS) como
   plantilla reutilizable, hasta un máximo. A diferencia de
   theme_templates (biblioteca GLOBAL, solo Super Admin), estas viven
   en restaurant_theme_templates, una fila por diseño guardado,
   scoped por restaurant_id.
   ============================================================ */

export interface RestaurantThemeTemplate {
  id: string;
  restaurant_id: string;
  name: string;
  config: TemplateConfig;
  created_at: string;
}

const MAX_RESTAURANT_TEMPLATES = 5;

/** Verifica sesión + pertenencia al restaurante; null si no autorizado. */
async function resolveOwnerThemeContext(restaurantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id, role')
    .eq('id', user.id)
    .single();
  if (!profile) return null;

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  if (!isSuperAdmin && !(await canActOnRestaurant(profile.restaurant_id, restaurantId))) return null;
  // SEC-06: las plantillas propias son de Personalizar.
  if (!isSuperAdmin && !(await puedeEnSeccion(restaurantId, 'personalizar'))) return null;

  return createServiceClient();
}

export async function listRestaurantThemeTemplates(restaurantId: string): Promise<RestaurantThemeTemplate[]> {
  const db = await resolveOwnerThemeContext(restaurantId);
  if (!db) return [];
  const { data } = await db
    .from('restaurant_theme_templates')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false });
  return (data ?? []) as RestaurantThemeTemplate[];
}

export async function saveRestaurantThemeTemplate(input: {
  restaurantId: string;
  name: string;
  config: ThemeConfig;
}): Promise<{ error?: string; template?: RestaurantThemeTemplate }> {
  const db = await resolveOwnerThemeContext(input.restaurantId);
  if (!db) return { error: 'No autorizado.' };

  const name = input.name.trim();
  if (!name) return { error: 'Ponle un nombre a la plantilla.' };
  if (name.length > 60) return { error: 'Nombre demasiado largo (máx. 60 caracteres).' };

  const { count } = await db
    .from('restaurant_theme_templates')
    .select('id', { count: 'exact', head: true })
    .eq('restaurant_id', input.restaurantId);
  if ((count ?? 0) >= MAX_RESTAURANT_TEMPLATES) {
    return { error: `Ya tienes ${MAX_RESTAURANT_TEMPLATES} plantillas guardadas (el máximo). Elimina una para guardar otra.` };
  }

  const { data, error } = await db
    .from('restaurant_theme_templates')
    .insert({
      restaurant_id: input.restaurantId,
      name,
      config: extractVisualConfig(input.config),
    })
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath('/admin/personalizacion');
  return { template: data as RestaurantThemeTemplate };
}

export async function deleteRestaurantThemeTemplate(input: {
  restaurantId: string;
  id: string;
}): Promise<{ error?: string }> {
  const db = await resolveOwnerThemeContext(input.restaurantId);
  if (!db) return { error: 'No autorizado.' };

  const { error } = await db
    .from('restaurant_theme_templates')
    .delete()
    .eq('id', input.id)
    .eq('restaurant_id', input.restaurantId); // candado extra: no borrar plantillas de otro restaurante aunque adivinen el id

  if (error) return { error: error.message };
  revalidatePath('/admin/personalizacion');
  return {};
}

/**
 * «¿A dónde repartes?» (ficha 2.8, R28.1). Antes «a cualquier dirección» era
 * lo que pasaba si no se agregaban zonas, y el dueño lo descubría tarde. Ahora
 * se elige una manera y los datos quedan coherentes con ella:
 *
 *   · zonas ........ se apaga la distancia (la ubicación se conserva).
 *   · distancia .... se desactivan las zonas (no se borran: los pedidos
 *                    viejos las referencian) y se enciende el radio.
 *   · cualquiera ... se apagan las dos.
 */
export async function elegirModoDeEntrega(
  restaurantId: string, modo: 'zonas' | 'distancia' | 'cualquiera',
): Promise<{ ok: true } | { error: string }> {
  if (modo !== 'zonas' && modo !== 'distancia' && modo !== 'cualquiera') return { error: 'Manera de repartir inválida.' };
  const fd = new FormData();
  fd.set('restaurantId', restaurantId);
  const ctx = await resolveContext(fd, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };

  const { data: r } = await ctx.db
    .from('restaurants').select('location_lat, location_lng, delivery_radius_km').eq('id', ctx.restaurantId).single();

  if (modo !== 'zonas') {
    const { error } = await ctx.db.from('delivery_zones').update({ activo: false }).eq('restaurant_id', ctx.restaurantId);
    if (error) return { error: 'No se pudieron quitar las zonas. Inténtalo de nuevo.' };
  }
  /* Por distancia necesita un punto: si el local todavía no lo marcó, se
     parte del centro de la Ciudad de Guatemala y el editor pide moverlo. */
  const cambios = modo === 'distancia'
    ? {
        location_lat: (r?.location_lat as number | null) ?? 14.64072,
        location_lng: (r?.location_lng as number | null) ?? -90.51327,
        delivery_radius_km: (r?.delivery_radius_km as number | null) ?? 3,
      }
    : { delivery_radius_km: null };
  const { error } = await ctx.db.from('restaurants').update(cambios).eq('id', ctx.restaurantId);
  if (error) return { error: 'No se pudo guardar. Inténtalo de nuevo.' };

  revalidatePath('/admin/ajustes/entrega');
  revalidatePath('/admin/ajustes');
  updateTag(`restaurant:${ctx.restaurantId}`);
  return { ok: true };
}

/**
 * «Empezar a recibir domicilios» (auditoría 26-nov, hallazgo 5, migración 207).
 *
 * Un local nuevo publica su carta sin domicilios: antes nacía repartiendo a
 * cualquier dirección y a toda hora sin que nadie lo hubiera decidido. El
 * dueño ve su cobertura, su tarifa y su horario y los confirma aquí; desde
 * ese momento la carta ofrece «A domicilio». `confirmar: false` lo apaga.
 */
export async function confirmarReparto(
  restaurantId: string, confirmar = true,
): Promise<{ ok: true } | { error: string }> {
  const fd = new FormData();
  fd.set('restaurantId', restaurantId);
  const ctx = await resolveContext(fd, 'ajustes');
  if (!ctx) return { error: 'No autorizado.' };

  const { error } = await ctx.db.from('restaurants')
    .update({ reparto_confirmado_en: confirmar ? new Date().toISOString() : null })
    .eq('id', ctx.restaurantId);
  if (error) {
    return { error: faltaLaColumna(error) ? 'Falta aplicar la migración 207.' : 'No se pudo guardar. Inténtalo de nuevo.' };
  }
  await logActivity({ restaurantId: ctx.restaurantId, actorId: ctx.userId, action: 'reparto_confirmado', meta: { confirmar } });

  revalidatePath('/admin/ajustes/entrega');
  revalidatePath('/admin/ajustes');
  revalidatePath('/admin');
  updateTag(`restaurant:${ctx.restaurantId}`);
  return { ok: true };
}
