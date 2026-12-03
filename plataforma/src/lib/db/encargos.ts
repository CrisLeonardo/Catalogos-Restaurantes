import 'server-only';
import { unstable_cache } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
import { faltaLaMigracion } from '@/lib/db/migracion-ausente';
import {
  AJUSTES_ENCARGOS_DEFAULT,
  type AjustesEncargos,
  type DatosEncargosCarta,
  type EstadoEncargo,
  type OrigenEncargo,
  type TipoEntregaEncargo,
  type TipoPrecioTrabajo,
  type TrabajoGaleria,
} from '@/lib/encargos/fechas';

/* ============================================================
   ENCARGOS Y GALERÍA · lectura desde PostgreSQL (mig. 211)
   ------------------------------------------------------------
   · Carta pública: en caché con etiqueta `encargos:<restaurantId>`.
     Sin la migración 211 o con error de lectura → desactivado y sin
     detener nunca la carga del menú.
   · Panel: lectura fresca con las solicitudes y el catálogo de
     trabajos realizados.
   · Seguimiento público (`/encargo/[token]`): devuelve solo lo que
     el cliente necesita ver, sin exponer su teléfono ni dirección.
   ============================================================ */

export interface EncargoPanelItem {
  id: string;
  token: string;
  folio: number;
  origen: OrigenEncargo;
  trabajoId: string | null;
  productoId: string | null;
  tituloReferencia: string;
  imagenReferencia: string | null;
  clienteNombre: string;
  clienteTelefono: string;
  tipoEntrega: TipoEntregaEncargo;
  direccionEntrega: string | null;
  fechaEntrega: string;
  horaEntrega: string | null;
  porciones: string | null;
  detallesCliente: string | null;
  fotosReferencia: string[];
  estado: EstadoEncargo;
  precioSugerido: number | null;
  precioAcordado: number | null;
  notaRestaurante: string | null;
  anticipoRecibido: boolean;
  cotizadoAt: string | null;
  confirmadoAt: string | null;
  entregadoAt: string | null;
  publicadoGaleriaId: string | null;
  createdAt: string;
}

export interface EncargoPublico {
  folio: number;
  origen: OrigenEncargo;
  tituloReferencia: string;
  imagenReferencia: string | null;
  clienteNombre: string;
  tipoEntrega: TipoEntregaEncargo;
  fechaEntrega: string;
  horaEntrega: string | null;
  porciones: string | null;
  detallesCliente: string | null;
  fotosReferencia: string[];
  estado: EstadoEncargo;
  precioSugerido: number | null;
  precioAcordado: number | null;
  notaRestaurante: string | null;
  anticipoRecibido: boolean;
  cotizadoAt: string | null;
  confirmadoAt: string | null;
  entregadoAt: string | null;
  createdAt: string;
}

function mapAjustes(row: Record<string, unknown> | null): AjustesEncargos {
  if (!row) return { ...AJUSTES_ENCARGOS_DEFAULT };
  return {
    activo: row.activo === true,
    soloEncargo: row.solo_encargo === true,
    anticipacionHoras: typeof row.anticipacion_horas === 'number' ? row.anticipacion_horas : 48,
    maxDiasAdelante: typeof row.max_dias_adelante === 'number' ? row.max_dias_adelante : 90,
    cupoDiario: typeof row.cupo_diario === 'number' ? row.cupo_diario : null,
    fechasBloqueadas: Array.isArray(row.fechas_bloqueadas) ? (row.fechas_bloqueadas as string[]) : [],
    condicionHabitual: typeof row.condicion_habitual === 'string' && row.condicion_habitual.trim()
      ? row.condicion_habitual
      : AJUSTES_ENCARGOS_DEFAULT.condicionHabitual,
  };
}

function mapTrabajo(r: Record<string, unknown>): TrabajoGaleria {
  return {
    id: String(r.id),
    titulo: String(r.titulo ?? ''),
    ocasion: String(r.ocasion ?? 'Especiales'),
    descripcion: typeof r.descripcion === 'string' && r.descripcion.trim() ? r.descripcion : null,
    porciones: typeof r.porciones === 'string' && r.porciones.trim() ? r.porciones : null,
    anticipacionHoras: typeof r.anticipacion_horas === 'number' ? r.anticipacion_horas : null,
    imagenUrl: String(r.imagen_url ?? ''),
    tipoPrecio: (r.tipo_precio as TipoPrecioTrabajo) ?? 'DESDE',
    precio: r.precio != null ? Number(r.precio) : null,
    visible: r.visible !== false,
    orden: typeof r.orden === 'number' ? r.orden : 0,
    createdAt: String(r.created_at ?? ''),
  };
}

function mapSolicitud(r: Record<string, unknown>): EncargoPanelItem {
  return {
    id: String(r.id),
    token: String(r.token),
    folio: Number(r.folio ?? 1),
    origen: (r.origen as OrigenEncargo) ?? 'TRABAJO',
    trabajoId: r.trabajo_id ? String(r.trabajo_id) : null,
    productoId: r.producto_id ? String(r.producto_id) : null,
    tituloReferencia: String(r.titulo_referencia ?? ''),
    imagenReferencia: typeof r.imagen_referencia === 'string' ? r.imagen_referencia : null,
    clienteNombre: String(r.cliente_nombre ?? ''),
    clienteTelefono: String(r.cliente_telefono ?? ''),
    tipoEntrega: (r.tipo_entrega as TipoEntregaEncargo) ?? 'PICKUP',
    direccionEntrega: typeof r.direccion_entrega === 'string' ? r.direccion_entrega : null,
    fechaEntrega: String(r.fecha_entrega ?? ''),
    horaEntrega: typeof r.hora_entrega === 'string' ? r.hora_entrega : null,
    porciones: typeof r.porciones === 'string' ? r.porciones : null,
    detallesCliente: typeof r.detalles_cliente === 'string' ? r.detalles_cliente : null,
    fotosReferencia: Array.isArray(r.fotos_referencia) ? (r.fotos_referencia as string[]) : [],
    estado: (r.estado as EstadoEncargo) ?? 'POR_COTIZAR',
    precioSugerido: r.precio_sugerido != null ? Number(r.precio_sugerido) : null,
    precioAcordado: r.precio_acordado != null ? Number(r.precio_acordado) : null,
    notaRestaurante: typeof r.nota_restaurante === 'string' ? r.nota_restaurante : null,
    anticipoRecibido: r.anticipo_recibido === true,
    cotizadoAt: typeof r.cotizado_at === 'string' ? r.cotizado_at : null,
    confirmadoAt: typeof r.confirmado_at === 'string' ? r.confirmado_at : null,
    entregadoAt: typeof r.entregado_at === 'string' ? r.entregado_at : null,
    publicadoGaleriaId: r.publicado_galeria_id ? String(r.publicado_galeria_id) : null,
    createdAt: String(r.created_at ?? ''),
  };
}

export async function getEncargosCarta(restaurantId: string): Promise<DatosEncargosCarta> {
  const db = createServiceClient();
  const hoyIso = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  const [ajRes, trRes, ocRes] = await Promise.all([
    db.from('encargo_ajustes').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
    db
      .from('galeria_trabajos')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('visible', true)
      .order('orden', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(120),
    db
      .from('encargo_pedidos')
      .select('fecha_entrega')
      .eq('restaurant_id', restaurantId)
      .in('estado', ['CONFIRMADO', 'ENTREGADO'])
      .gte('fecha_entrega', hoyIso),
  ]);

  if (ajRes.error || trRes.error) {
    return {
      ...AJUSTES_ENCARGOS_DEFAULT,
      activo: false,
      ocupacionPorFecha: {},
      trabajos: [],
    };
  }

  const ajustes = mapAjustes(ajRes.data as Record<string, unknown> | null);
  const trabajos = (trRes.data ?? []).map((r) => mapTrabajo(r as Record<string, unknown>));
  const ocupacionPorFecha: Record<string, number> = {};
  for (const r of ocRes.data ?? []) {
    const f = String((r as { fecha_entrega?: string }).fecha_entrega ?? '');
    if (f) ocupacionPorFecha[f] = (ocupacionPorFecha[f] ?? 0) + 1;
  }

  return {
    ...ajustes,
    ocupacionPorFecha,
    trabajos,
  };
}

export function getEncargosCartaCached(restaurantId: string): Promise<DatosEncargosCarta> {
  return unstable_cache(
    () => getEncargosCarta(restaurantId),
    ['encargos-carta', restaurantId],
    { revalidate: 60, tags: [`encargos:${restaurantId}`] },
  )();
}

export async function getEncargosPanel(restaurantId: string): Promise<{
  faltaTabla: boolean;
  ajustes: AjustesEncargos;
  trabajos: TrabajoGaleria[];
  solicitudes: EncargoPanelItem[];
}> {
  const db = createServiceClient();
  const [ajRes, trRes, solRes] = await Promise.all([
    db.from('encargo_ajustes').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
    db
      .from('galeria_trabajos')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('orden', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(200),
    db
      .from('encargo_pedidos')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  const err = ajRes.error || trRes.error || solRes.error;
  if (err && faltaLaMigracion(err)) {
    return { faltaTabla: true, ajustes: { ...AJUSTES_ENCARGOS_DEFAULT }, trabajos: [], solicitudes: [] };
  }

  return {
    faltaTabla: false,
    ajustes: mapAjustes(ajRes.data as Record<string, unknown> | null),
    trabajos: (trRes.data ?? []).map((r) => mapTrabajo(r as Record<string, unknown>)),
    solicitudes: (solRes.data ?? []).map((r) => mapSolicitud(r as Record<string, unknown>)),
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getEncargoPublicoPorToken(
  token: string,
  restaurantId: string,
): Promise<EncargoPublico | null> {
  if (!UUID_RE.test(token)) return null;
  const db = createServiceClient();
  const { data, error } = await db
    .from('encargo_pedidos')
    .select(
      'folio, origen, titulo_referencia, imagen_referencia, cliente_nombre, tipo_entrega, fecha_entrega, hora_entrega, porciones, detalles_cliente, fotos_referencia, estado, precio_sugerido, precio_acordado, nota_restaurante, anticipo_recibido, cotizado_at, confirmado_at, entregado_at, created_at',
    )
    .eq('token', token)
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  return {
    folio: Number(r.folio ?? 1),
    origen: (r.origen as OrigenEncargo) ?? 'TRABAJO',
    tituloReferencia: String(r.titulo_referencia ?? ''),
    imagenReferencia: typeof r.imagen_referencia === 'string' ? r.imagen_referencia : null,
    clienteNombre: String(r.cliente_nombre ?? ''),
    tipoEntrega: (r.tipo_entrega as TipoEntregaEncargo) ?? 'PICKUP',
    fechaEntrega: String(r.fecha_entrega ?? ''),
    horaEntrega: typeof r.hora_entrega === 'string' ? r.hora_entrega : null,
    porciones: typeof r.porciones === 'string' ? r.porciones : null,
    detallesCliente: typeof r.detalles_cliente === 'string' ? r.detalles_cliente : null,
    fotosReferencia: Array.isArray(r.fotos_referencia) ? (r.fotos_referencia as string[]) : [],
    estado: (r.estado as EstadoEncargo) ?? 'POR_COTIZAR',
    precioSugerido: r.precio_sugerido != null ? Number(r.precio_sugerido) : null,
    precioAcordado: r.precio_acordado != null ? Number(r.precio_acordado) : null,
    notaRestaurante: typeof r.nota_restaurante === 'string' ? r.nota_restaurante : null,
    anticipoRecibido: r.anticipo_recibido === true,
    cotizadoAt: typeof r.cotizado_at === 'string' ? r.cotizado_at : null,
    confirmadoAt: typeof r.confirmado_at === 'string' ? r.confirmado_at : null,
    entregadoAt: typeof r.entregado_at === 'string' ? r.entregado_at : null,
    createdAt: String(r.created_at ?? ''),
  };
}
