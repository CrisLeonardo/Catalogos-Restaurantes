'use server';

/* ============================================================
   ENCARGOS Y GALERÍA · acciones de servidor (mig. 211)
   ------------------------------------------------------------
   · Galería pública: editable desde cualquier plan (incluye Básico Q0).
   · Recepción y cierre de encargos/cotizaciones: requiere un plan con
     pedidos en línea (En línea Q75, Estándar, Premium o Pro).
   · Toda escritura pasa por `createServiceClient()` tras verificar el
     restaurante y la sección del miembro.
   ============================================================ */

import { headers } from 'next/headers';
import { updateTag } from 'next/cache';
import { contextoDeCatalogo } from '@/lib/catalogo/contexto';
import { createServiceClient } from '@/lib/supabase/service';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { getEncargoPublicoPorToken, type EncargoPublico } from '@/lib/db/encargos';
import { assetPath } from '@/lib/asset-image';
import { faltaLaMigracion } from '@/lib/db/migracion-ausente';
import { hasPlanFeature } from '@/lib/plans';
import { nombrePlanMinimo } from '@/lib/planes-comparativa';
import { fmtMoney } from '@/lib/money';
import { subdomainUrl } from '@/lib/tenant';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import {
  armarWhatsappPropuesta,
  calcularDiasEncargo,
  formatearFechaEncargo,
  type EstadoEncargo,
  type OrigenEncargo,
  type TipoEntregaEncargo,
  type TipoPrecioTrabajo,
} from '@/lib/encargos/fechas';

export type ResultadoAccionEncargo<T = void> =
  | ([T] extends [void] ? { ok: true } : { ok: true } & T)
  | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEMO_ASSET_RE = /^\/(demo|vitrina-prueba)\/[A-Za-z0-9/_-]+\.(webp|png|jpe?g)$/;
const MSG_SIN_MIGRACION = 'Falta aplicar la migración 211 de encargos y galería.';
const CODIGO_SIN_CUPO = 'P2110';
const MSG_SIN_CUPO = 'Esa fecha ya no tiene cupo o está bloqueada.';
const MSG_PROPUESTA_NUEVA = 'El local cambió su propuesta. Revísala y confirma si estás de acuerdo.';

function esImagenValidaDelRestaurante(url: string, restaurantId: string): boolean {
  const limpia = url.trim();
  if (DEMO_ASSET_RE.test(limpia)) return true;
  const ruta = assetPath(limpia);
  return !!ruta && ruta.startsWith(`${restaurantId}/`);
}

/* ── 1. Ajustes de encargos y galería (panel) ────────────────── */

export async function guardarAjustesEncargos(input: {
  restaurantId?: string | null;
  activo: boolean;
  soloEncargo: boolean;
  anticipacionHoras: number;
  maxDiasAdelante: number;
  cupoDiario: number | null;
  fechasBloqueadas: string[];
  condicionHabitual: string;
}): Promise<ResultadoAccionEncargo> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para cambiar los ajustes de encargos.' };

  const anticipacionHoras = Math.min(720, Math.max(2, Math.round(Number(input.anticipacionHoras) || 48)));
  const maxDiasAdelante = Math.min(365, Math.max(7, Math.round(Number(input.maxDiasAdelante) || 90)));
  const cupoRaw = input.cupoDiario == null || Number(input.cupoDiario) <= 0 ? null : Math.round(Number(input.cupoDiario));
  if (cupoRaw !== null && (cupoRaw < 1 || cupoRaw > 200)) {
    return { ok: false, error: 'El cupo diario debe estar entre 1 y 200 encargos.' };
  }
  const fechasBloqueadas = Array.from(
    new Set((input.fechasBloqueadas ?? []).map((f) => f.trim()).filter((f) => YMD_RE.test(f))),
  ).slice(0, 120);
  const condicionHabitual = (input.condicionHabitual ?? '').trim().slice(0, 280)
    || 'Se aparta la fecha con 50 % de anticipo.';

  const db = createServiceClient();
  const { error } = await db.from('encargo_ajustes').upsert(
    {
      restaurant_id: ctx.restaurantId,
      activo: Boolean(input.activo),
      solo_encargo: Boolean(input.activo && input.soloEncargo),
      anticipacion_horas: anticipacionHoras,
      max_dias_adelante: maxDiasAdelante,
      cupo_diario: cupoRaw,
      fechas_bloqueadas: fechasBloqueadas,
      condicion_habitual: condicionHabitual,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'restaurant_id' },
  );

  if (error) {
    return { ok: false, error: faltaLaMigracion(error) ? MSG_SIN_MIGRACION : 'No se pudieron guardar los ajustes.' };
  }
  updateTag(`encargos:${ctx.restaurantId}`);
  return { ok: true };
}

/* ── 2. Galería pública de trabajos realizados (panel · desde Básico Q0) ── */

export async function publicarTrabajoGaleria(input: {
  restaurantId?: string | null;
  titulo: string;
  ocasion: string;
  descripcion?: string | null;
  porciones?: string | null;
  anticipacionHoras?: number | null;
  imagenUrl: string;
  tipoPrecio: TipoPrecioTrabajo;
  precio?: number | null;
  desdeEncargoId?: string | null;
}): Promise<ResultadoAccionEncargo<{ id: string }>> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para editar la galería.' };

  const titulo = (input.titulo ?? '').trim();
  if (titulo.length < 2 || titulo.length > 100) {
    return { ok: false, error: 'Escribe un título de entre 2 y 100 caracteres.' };
  }
  const ocasion = (input.ocasion ?? '').trim().slice(0, 40) || 'Especiales';
  const descripcion = (input.descripcion ?? '').trim().slice(0, 400) || null;
  const porciones = (input.porciones ?? '').trim().slice(0, 60) || null;
  const anticipacionHoras = input.anticipacionHoras && Number(input.anticipacionHoras) >= 2
    ? Math.min(720, Math.round(Number(input.anticipacionHoras)))
    : null;

  if (!esImagenValidaDelRestaurante(input.imagenUrl ?? '', ctx.restaurantId)) {
    return { ok: false, error: 'Sube una foto válida antes de publicar.' };
  }

  const tipoPrecio: TipoPrecioTrabajo = ['FIJO', 'DESDE', 'COTIZAR'].includes(input.tipoPrecio)
    ? input.tipoPrecio
    : 'DESDE';
  let precio: number | null = null;
  if (tipoPrecio !== 'COTIZAR') {
    const n = Number(input.precio);
    if (!Number.isFinite(n) || n <= 0 || n > 999999.99) {
      return { ok: false, error: 'Indica un precio mayor a Q0.00 o elige «Cotizar».' };
    }
    precio = Math.round(n * 100) / 100;
  }

  const db = createServiceClient();
  const { data: creado, error } = await db
    .from('galeria_trabajos')
    .insert({
      restaurant_id: ctx.restaurantId,
      titulo,
      ocasion,
      descripcion,
      porciones,
      anticipacion_horas: anticipacionHoras,
      imagen_url: input.imagenUrl.trim(),
      tipo_precio: tipoPrecio,
      precio,
      visible: true,
    })
    .select('id')
    .single();

  if (error || !creado) {
    return { ok: false, error: faltaLaMigracion(error) ? MSG_SIN_MIGRACION : 'No se pudo publicar el trabajo.' };
  }

  // Si todavía no existía fila en encargo_ajustes, se enciende automáticamente
  // al subir el primer trabajo para que el dueño lo vea enseguida en su carta.
  const { data: aj } = await db
    .from('encargo_ajustes')
    .select('restaurant_id')
    .eq('restaurant_id', ctx.restaurantId)
    .maybeSingle();
  if (!aj) {
    await db.from('encargo_ajustes').insert({
      restaurant_id: ctx.restaurantId,
      activo: true,
    });
  }

  // Si nació de un encargo entregado («+ A galería»), lo deja enlazado.
  if (input.desdeEncargoId && UUID_RE.test(input.desdeEncargoId)) {
    await db
      .from('encargo_pedidos')
      .update({ publicado_galeria_id: creado.id })
      .eq('id', input.desdeEncargoId)
      .eq('restaurant_id', ctx.restaurantId);
  }

  updateTag(`encargos:${ctx.restaurantId}`);
  return { ok: true, id: String(creado.id) };
}

export async function actualizarTrabajoGaleria(input: {
  restaurantId?: string | null;
  id: string;
  titulo: string;
  ocasion: string;
  descripcion?: string | null;
  porciones?: string | null;
  anticipacionHoras?: number | null;
  imagenUrl: string;
  tipoPrecio: TipoPrecioTrabajo;
  precio?: number | null;
  visible: boolean;
}): Promise<ResultadoAccionEncargo> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para editar la galería.' };
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Trabajo no válido.' };

  const titulo = (input.titulo ?? '').trim();
  if (titulo.length < 2 || titulo.length > 100) {
    return { ok: false, error: 'Escribe un título de entre 2 y 100 caracteres.' };
  }
  const ocasion = (input.ocasion ?? '').trim().slice(0, 40) || 'Especiales';
  const descripcion = (input.descripcion ?? '').trim().slice(0, 400) || null;
  const porciones = (input.porciones ?? '').trim().slice(0, 60) || null;
  const anticipacionHoras = input.anticipacionHoras && Number(input.anticipacionHoras) >= 2
    ? Math.min(720, Math.round(Number(input.anticipacionHoras)))
    : null;

  if (!esImagenValidaDelRestaurante(input.imagenUrl ?? '', ctx.restaurantId)) {
    return { ok: false, error: 'Sube una foto válida.' };
  }

  const tipoPrecio: TipoPrecioTrabajo = ['FIJO', 'DESDE', 'COTIZAR'].includes(input.tipoPrecio)
    ? input.tipoPrecio
    : 'DESDE';
  let precio: number | null = null;
  if (tipoPrecio !== 'COTIZAR') {
    const n = Number(input.precio);
    if (!Number.isFinite(n) || n <= 0 || n > 999999.99) {
      return { ok: false, error: 'Indica un precio mayor a Q0.00 o elige «Cotizar».' };
    }
    precio = Math.round(n * 100) / 100;
  }

  const db = createServiceClient();
  const { error } = await db
    .from('galeria_trabajos')
    .update({
      titulo,
      ocasion,
      descripcion,
      porciones,
      anticipacion_horas: anticipacionHoras,
      imagen_url: input.imagenUrl.trim(),
      tipo_precio: tipoPrecio,
      precio,
      visible: Boolean(input.visible),
    })
    .eq('id', input.id)
    .eq('restaurant_id', ctx.restaurantId);

  if (error) return { ok: false, error: 'No se pudieron guardar los cambios.' };
  updateTag(`encargos:${ctx.restaurantId}`);
  return { ok: true };
}

export async function leerEncargoPublico(token: string, restaurantId: string): Promise<EncargoPublico | null> {
  return getEncargoPublicoPorToken(token, restaurantId);
}

export async function cambiarVisibilidadTrabajo(input: {
  restaurantId?: string | null;
  id: string;
  visible: boolean;
}): Promise<ResultadoAccionEncargo> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para editar la galería.' };
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Trabajo no válido.' };

  const db = createServiceClient();
  const { error } = await db
    .from('galeria_trabajos')
    .update({ visible: Boolean(input.visible) })
    .eq('id', input.id)
    .eq('restaurant_id', ctx.restaurantId);

  if (error) return { ok: false, error: 'No se pudo actualizar la visibilidad.' };
  updateTag(`encargos:${ctx.restaurantId}`);
  return { ok: true };
}

export async function eliminarTrabajoGaleria(input: {
  restaurantId?: string | null;
  id: string;
}): Promise<ResultadoAccionEncargo> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para borrar de la galería.' };
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Trabajo no válido.' };

  const db = createServiceClient();
  const { error } = await db
    .from('galeria_trabajos')
    .delete()
    .eq('id', input.id)
    .eq('restaurant_id', ctx.restaurantId);

  if (error) return { ok: false, error: 'No se pudo eliminar el trabajo.' };
  updateTag(`encargos:${ctx.restaurantId}`);
  return { ok: true };
}

/* ── 3. Responder cotización y gestionar estado de encargos (panel · En línea+) ── */

export async function responderCotizacionEncargo(input: {
  restaurantId?: string | null;
  id: string;
  precioAcordado: number;
  notaRestaurante?: string | null;
  confirmarDirecto?: boolean;
}): Promise<ResultadoAccionEncargo<{ whatsappUrl: string | null }>> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para gestionar encargos.' };
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Encargo no válido.' };

  const precio = Math.round(Number(input.precioAcordado) * 100) / 100;
  if (!Number.isFinite(precio) || precio <= 0 || precio > 999999.99) {
    return { ok: false, error: 'Escribe el precio acordado mayor a Q0.00.' };
  }

  const db = createServiceClient();
  const [{ data: rest }, { data: enc }] = await Promise.all([
    db.from('restaurants').select('name, slug, plan_actual, modules').eq('id', ctx.restaurantId).single(),
    db.from('encargo_pedidos').select('*').eq('id', input.id).eq('restaurant_id', ctx.restaurantId).maybeSingle(),
  ]);

  if (!rest || !enc) return { ok: false, error: 'No se encontró el encargo.' };
  if (!hasPlanFeature(rest.plan_actual as string, rest.modules as Record<string, boolean>, 'orders')) {
    return { ok: false, error: `Tu plan actual muestra la galería. Sube al plan ${nombrePlanMinimo('encargos')} para gestionar solicitudes.` };
  }

  const nota = (input.notaRestaurante ?? '').trim().slice(0, 500) || null;
  const ahoraIso = new Date().toISOString();
  const nuevoEstado: EstadoEncargo = input.confirmarDirecto ? 'CONFIRMADO' : 'COTIZADO';

  /* Solo se cotiza lo que el cliente aún no acepta: desde una pestaña vieja se
     le podía cambiar el precio a un encargo ya confirmado. */
  const { data: guardado, error } = await db
    .from('encargo_pedidos')
    .update({
      precio_acordado: precio,
      nota_restaurante: nota,
      estado: nuevoEstado,
      cotizado_at: ahoraIso,
      ...(input.confirmarDirecto ? { confirmado_at: ahoraIso } : {}),
    })
    .eq('id', input.id)
    .eq('restaurant_id', ctx.restaurantId)
    .in('estado', ['POR_COTIZAR', 'COTIZADO'])
    .select('id')
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.code === CODIGO_SIN_CUPO ? MSG_SIN_CUPO : 'No se pudo guardar la propuesta.' };
  }
  if (!guardado) {
    return { ok: false, error: 'Este encargo ya no espera precio: el cliente lo aceptó o se descartó. Actualiza la página.' };
  }
  updateTag(`encargos:${ctx.restaurantId}`);

  const base = subdomainUrl(String(rest.slug));
  const enlaceSeguimiento = `${base}/encargo/${String(enc.token)}`;
  const { larga } = formatearFechaEncargo(String(enc.fecha_entrega));
  const whatsappUrl = armarWhatsappPropuesta({
    telefonoCliente: String(enc.cliente_telefono),
    nombreCliente: String(enc.cliente_nombre),
    nombreRestaurante: String(rest.name),
    folio: Number(enc.folio),
    titulo: String(enc.titulo_referencia),
    fechaLarga: larga,
    precioTexto: fmtMoney(precio, 'Q'),
    nota,
    enlaceSeguimiento,
  });

  return { ok: true, whatsappUrl };
}

export async function cambiarEstadoEncargo(input: {
  restaurantId?: string | null;
  id: string;
  estado?: EstadoEncargo;
  anticipoRecibido?: boolean;
}): Promise<ResultadoAccionEncargo> {
  const ctx = await contextoDeCatalogo(input.restaurantId ?? null);
  if (!ctx) return { ok: false, error: 'No tienes permiso para gestionar encargos.' };
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Encargo no válido.' };

  const parche: Record<string, unknown> = {};
  const ahoraIso = new Date().toISOString();
  if (input.estado) {
    if (!['POR_COTIZAR', 'COTIZADO', 'CONFIRMADO', 'ENTREGADO', 'DESCARTADO'].includes(input.estado)) {
      return { ok: false, error: 'Estado no válido.' };
    }
    parche.estado = input.estado;
    if (input.estado === 'CONFIRMADO') parche.confirmado_at = ahoraIso;
    if (input.estado === 'ENTREGADO') parche.entregado_at = ahoraIso;
  }
  if (typeof input.anticipoRecibido === 'boolean') {
    parche.anticipo_recibido = input.anticipoRecibido;
  }

  const db = createServiceClient();
  const { error } = await db
    .from('encargo_pedidos')
    .update(parche)
    .eq('id', input.id)
    .eq('restaurant_id', ctx.restaurantId);

  if (error) {
    return { ok: false, error: error.code === CODIGO_SIN_CUPO ? MSG_SIN_CUPO : 'No se pudo actualizar el encargo.' };
  }
  updateTag(`encargos:${ctx.restaurantId}`);
  return { ok: true };
}

/* ── 4. Acciones públicas del comensal (carta y seguimiento /encargo/[token]) ── */

export async function crearSolicitudEncargo(input: {
  restaurantId: string;
  origen: OrigenEncargo;
  trabajoId?: string | null;
  productoId?: string | null;
  tituloIdea?: string | null;
  fechaEntrega: string;
  horaEntrega?: string | null;
  porciones?: string | null;
  detallesCliente?: string | null;
  fotosReferencia?: string[];
  clienteNombre: string;
  clienteTelefono: string;
  tipoEntrega?: TipoEntregaEncargo;
  direccionEntrega?: string | null;
}): Promise<ResultadoAccionEncargo<{ token: string; folio: number }>> {
  const requestHeaders = await headers();
  const slug = requestHeaders.get('x-tenant-slug');
  const tenant = slug ? await getRestaurantBySlug(slug) : null;
  const restaurantId = tenant?.restaurant.id ?? input.restaurantId;
  if (!UUID_RE.test(restaurantId)) {
    return { ok: false, error: 'No pudimos identificar el establecimiento.' };
  }
  if (!(await rateLimit(`encargos:${restaurantId}:${clientIp(requestHeaders)}`, 10, 10 * 60_000))) {
    return { ok: false, error: 'Espera unos minutos antes de enviar más solicitudes.' };
  }

  const db = createServiceClient();
  const [{ data: rest }, { data: ajRow }] = await Promise.all([
    db.from('restaurants').select('id, timezone, plan_actual, modules').eq('id', restaurantId).maybeSingle(),
    db.from('encargo_ajustes').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
  ]);

  if (!rest) return { ok: false, error: 'Establecimiento no encontrado.' };
  if (!hasPlanFeature(rest.plan_actual as string, rest.modules as Record<string, boolean>, 'orders')) {
    return { ok: false, error: 'Este establecimiento usa su galería como vitrina y aún no recibe solicitudes en línea.' };
  }
  if (!ajRow || ajRow.activo !== true) {
    return { ok: false, error: 'Los encargos en línea no están disponibles en este momento.' };
  }

  const nombre = (input.clienteNombre ?? '').trim();
  if (nombre.length < 2 || nombre.length > 100) {
    return { ok: false, error: 'Escribe tu nombre para registrar el encargo.' };
  }
  const telLimpio = (input.clienteTelefono ?? '').replace(/[^\d+\s-]/g, '').trim();
  if (telLimpio.replace(/\D/g, '').length < 8 || telLimpio.length > 30) {
    return { ok: false, error: 'Escribe un número de WhatsApp o teléfono válido (mínimo 8 dígitos).' };
  }
  if (!YMD_RE.test(input.fechaEntrega ?? '')) {
    return { ok: false, error: 'Elige la fecha en que necesitas tu encargo.' };
  }

  const origen: OrigenEncargo = ['TRABAJO', 'IDEA', 'CATALOGO'].includes(input.origen) ? input.origen : 'IDEA';
  let tituloReferencia = (input.tituloIdea ?? '').trim().slice(0, 140) || 'Idea personalizada';
  let imagenReferencia: string | null = null;
  let precioSugerido: number | null = null;
  let anticipacionHoras = typeof ajRow.anticipacion_horas === 'number' ? ajRow.anticipacion_horas : 48;
  let trabajoId: string | null = null;
  let productoId: string | null = null;

  if (origen === 'TRABAJO' && input.trabajoId && UUID_RE.test(input.trabajoId)) {
    const { data: tr } = await db
      .from('galeria_trabajos')
      .select('id, titulo, imagen_url, precio, anticipacion_horas, visible')
      .eq('id', input.trabajoId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    if (!tr || tr.visible === false) {
      return { ok: false, error: 'Ese trabajo ya no está disponible en la galería.' };
    }
    trabajoId = String(tr.id);
    tituloReferencia = String(tr.titulo);
    imagenReferencia = String(tr.imagen_url);
    precioSugerido = tr.precio != null ? Number(tr.precio) : null;
    if (typeof tr.anticipacion_horas === 'number') {
      anticipacionHoras = Math.max(anticipacionHoras, tr.anticipacion_horas);
    }
  } else if (origen === 'CATALOGO' && input.productoId && UUID_RE.test(input.productoId)) {
    const { data: pr } = await db
      .from('products')
      .select('id, name, image_url, price, is_active')
      .eq('id', input.productoId)
      .eq('restaurant_id', restaurantId)
      .maybeSingle();
    if (!pr || pr.is_active === false) {
      return { ok: false, error: 'Ese producto ya no está disponible.' };
    }
    productoId = String(pr.id);
    tituloReferencia = String(pr.name);
    imagenReferencia = typeof pr.image_url === 'string' ? pr.image_url : null;
    precioSugerido = pr.price != null ? Number(pr.price) : null;
  } else {
    const detallesLimpios = (input.detallesCliente ?? '').trim();
    if (detallesLimpios.length < 5) {
      return { ok: false, error: 'Cuéntanos brevemente tu idea (sabores, ocasión o diseño).' };
    }
  }

  // Comprobar fecha y cupo real en el servidor
  const { count: confirmadosDia } = await db
    .from('encargo_pedidos')
    .select('id', { count: 'exact', head: true })
    .eq('restaurant_id', restaurantId)
    .eq('fecha_entrega', input.fechaEntrega)
    .in('estado', ['CONFIRMADO', 'ENTREGADO']);

  const diasValidos = calcularDiasEncargo({
    timezone: (rest.timezone as string) || 'America/Guatemala',
    anticipacionHoras,
    maxDiasAdelante: typeof ajRow.max_dias_adelante === 'number' ? ajRow.max_dias_adelante : 90,
    cupoDiario: typeof ajRow.cupo_diario === 'number' ? ajRow.cupo_diario : null,
    fechasBloqueadas: Array.isArray(ajRow.fechas_bloqueadas) ? (ajRow.fechas_bloqueadas as string[]) : [],
    ocupacionPorFecha: { [input.fechaEntrega]: confirmadosDia ?? 0 },
  });

  const diaElegido = diasValidos.find((d) => d.fecha === input.fechaEntrega);
  if (!diaElegido) {
    return { ok: false, error: 'La fecha elegida no cumple el tiempo mínimo de anticipación.' };
  }
  if (diaElegido.estado === 'lleno' || diaElegido.estado === 'bloqueado') {
    return { ok: false, error: 'Esa fecha acaba de llenarse o no está disponible. Elige otro día.' };
  }

  const fotosReferencia = (input.fotosReferencia ?? [])
    .map((u) => u.trim())
    .filter((u) => {
      const p = assetPath(u);
      return !!p && p.startsWith(`${restaurantId}/encargos-ref/`);
    })
    .slice(0, 2);

  if (!imagenReferencia && fotosReferencia.length > 0) {
    imagenReferencia = fotosReferencia[0];
  }

  const tipoEntrega: TipoEntregaEncargo = input.tipoEntrega === 'DELIVERY' ? 'DELIVERY' : 'PICKUP';
  const direccionEntrega = tipoEntrega === 'DELIVERY' ? (input.direccionEntrega ?? '').trim().slice(0, 300) || null : null;
  if (tipoEntrega === 'DELIVERY' && !direccionEntrega) {
    return { ok: false, error: 'Escribe la dirección de entrega o elige recoger en tienda.' };
  }

  // Folio correlativo por restaurante con reintento ante concurrencia
  for (let intento = 0; intento < 4; intento++) {
    const { data: ult } = await db
      .from('encargo_pedidos')
      .select('folio')
      .eq('restaurant_id', restaurantId)
      .order('folio', { ascending: false })
      .limit(1)
      .maybeSingle();

    const siguienteFolio = (ult?.folio ? Number(ult.folio) : 0) + 1;
    const { data: insertado, error } = await db
      .from('encargo_pedidos')
      .insert({
        restaurant_id: restaurantId,
        folio: siguienteFolio,
        origen,
        trabajo_id: trabajoId,
        producto_id: productoId,
        titulo_referencia: tituloReferencia,
        imagen_referencia: imagenReferencia,
        cliente_nombre: nombre,
        cliente_telefono: telLimpio,
        tipo_entrega: tipoEntrega,
        direccion_entrega: direccionEntrega,
        fecha_entrega: input.fechaEntrega,
        hora_entrega: (input.horaEntrega ?? '').trim().slice(0, 30) || null,
        porciones: (input.porciones ?? '').trim().slice(0, 60) || null,
        detalles_cliente: (input.detallesCliente ?? '').trim().slice(0, 800) || null,
        fotos_referencia: fotosReferencia,
        estado: 'POR_COTIZAR',
        precio_sugerido: precioSugerido,
      })
      .select('token, folio')
      .single();

    if (!error && insertado) {
      return { ok: true, token: String(insertado.token), folio: Number(insertado.folio) };
    }
    if (error && error.code !== '23505') {
      return { ok: false, error: 'No pudimos enviar tu solicitud. Intenta de nuevo.' };
    }
  }

  return { ok: false, error: 'Hubo mucha actividad al mismo tiempo. Intenta enviar de nuevo.' };
}

/** El cliente acepta la propuesta que tiene en pantalla. `cotizadoAt` dice cuál
 *  es: si el local cambió el precio o las condiciones mientras la miraba, no se
 *  acepta la nueva a ciegas (auditoría 2026-12-29). */
export async function confirmarPropuestaCliente(input: {
  token: string;
  restaurantId: string;
  cotizadoAt: string | null;
}): Promise<ResultadoAccionEncargo> {
  if (!UUID_RE.test(input.token) || !UUID_RE.test(input.restaurantId)) {
    return { ok: false, error: 'Enlace de encargo no válido.' };
  }

  const db = createServiceClient();
  const { data: enc } = await db
    .from('encargo_pedidos')
    .select('id, estado, cotizado_at')
    .eq('token', input.token)
    .eq('restaurant_id', input.restaurantId)
    .maybeSingle();

  if (!enc) return { ok: false, error: 'No encontramos este encargo.' };
  if (enc.estado === 'CONFIRMADO' || enc.estado === 'ENTREGADO') {
    return { ok: true };
  }
  if (enc.estado !== 'COTIZADO') {
    return { ok: false, error: 'Este encargo todavía está pendiente de cotización.' };
  }
  if (!enc.cotizado_at || input.cotizadoAt !== enc.cotizado_at) {
    return { ok: false, error: MSG_PROPUESTA_NUEVA };
  }

  const { data: confirmado, error } = await db
    .from('encargo_pedidos')
    .update({
      estado: 'CONFIRMADO',
      confirmado_at: new Date().toISOString(),
    })
    .eq('id', enc.id)
    .eq('estado', 'COTIZADO')
    .eq('cotizado_at', enc.cotizado_at)
    .select('id')
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: error.code === CODIGO_SIN_CUPO
        ? `${MSG_SIN_CUPO} Escríbenos por WhatsApp para elegir otro día.`
        : 'No se pudo confirmar tu encargo. Intenta de nuevo.',
    };
  }
  if (!confirmado) {
    const actual = await getEncargoPublicoPorToken(input.token, input.restaurantId);
    if (actual?.estado === 'CONFIRMADO' || actual?.estado === 'ENTREGADO') return { ok: true };
    return { ok: false, error: MSG_PROPUESTA_NUEVA };
  }
  updateTag(`encargos:${input.restaurantId}`);
  return { ok: true };
}
