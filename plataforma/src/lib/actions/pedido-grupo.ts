'use server';

import { randomInt } from 'node:crypto';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/service';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { getRestaurantByIdCached } from '@/lib/db/restaurants';
import { faltaLaFuncion, faltaLaTabla } from '@/lib/db/migracion-ausente';
import { createOrder, type CreateOrderResult } from '@/lib/actions/orders';
import {
  esCodigoGrupo, limpiarPersona, LINEAS_POR_PERSONA, nuevoCodigoGrupo, PERSONA_MAX, personaLibre, primerNombre,
  type EstadoGrupo, type LineaGrupo, type VistaGrupo,
} from '@/lib/pedido-grupo';
import type { OrderStatus } from '@/types';

/* ============================================================
   PEDIDO ENTRE AMIGOS (migración 223)
   ------------------------------------------------------------
   Quien lo abre manda un enlace y cada quien pone lo suyo, sin cuenta. No
   hay sesión: el código del enlace deja agregar, y el id anónimo del
   teléfono (`visitorId`) dice de quién es cada parte. Ese id nunca sale de
   aquí hacia otro teléfono: con él se puede enviar o cancelar el pedido.

   Al restaurante no le llega nada hasta que quien paga envía. Entonces se
   crea UN pedido normal con createOrder (precios, reparto, horario y
   propina los decide el mismo camino de siempre), con el id del grupo como
   clientId: dos «Enviar» a la vez dan un solo pedido.
   ============================================================ */

const NO_ESTA = 'El pedido entre amigos todavía no está disponible aquí.';
const NO_SE_PUDO = 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.';
const DEMASIADO = 'Demasiados intentos. Espera un momento.';

const lineaSchema = z.object({
  lineId: z.string().min(1).max(4000),
  productId: z.string().guid(),
  name: z.string().min(1).max(200),
  price: z.number().positive().max(100_000),
  quantity: z.number().int().min(1).max(99),
  image_url: z.string().max(600).nullable().catch(null),
  options: z.array(z.object({
    groupId: z.string().min(1).max(60), groupName: z.string().max(120),
    choiceId: z.string().min(1).max(60), choiceName: z.string().max(120),
    priceDelta: z.number().min(-100_000).max(100_000),
    variantId: z.string().min(1).max(60).optional(), variantName: z.string().max(120).optional(),
  })).max(30).optional(),
  note: z.string().max(140).optional(),
});
const itemsSchema = z.array(lineaSchema).max(LINEAS_POR_PERSONA, `Máximo ${LINEAS_POR_PERSONA} platillos distintos por persona.`);

const refSchema = z.object({
  restaurantId: z.string().guid(),
  codigo: z.string().refine(esCodigoGrupo),
  visitorId: z.string().guid(),
});
type Ref = z.infer<typeof refSchema>;

type Db = ReturnType<typeof createServiceClient>;
interface FilaGrupo {
  id: string; codigo: string; anfitrion: string; anfitrion_id: string; cierra_at: string;
  estado: EstadoGrupo; version: number; order_id: string | null;
}
interface FilaParte { id: string; visitor_id: string; persona: string; items: LineaGrupo[]; rev: number }

async function permitido(que: string, max: number, ventanaMs: number): Promise<boolean> {
  const ip = clientIp(await headers());
  return rateLimit(`grupo-${que}:${ip}`, max, ventanaMs);
}

async function leerGrupo(db: Db, ref: Ref): Promise<{ grupo: FilaGrupo; partes: FilaParte[] } | null> {
  const { data, error } = await db
    .from('pedidos_grupo')
    .select('id, codigo, anfitrion, anfitrion_id, cierra_at, estado, version, order_id, partes:pedido_grupo_partes(id, visitor_id, persona, items, rev, created_at)')
    .eq('restaurant_id', ref.restaurantId).eq('codigo', ref.codigo)
    .order('created_at', { referencedTable: 'pedido_grupo_partes' })
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { partes, ...grupo } = data as unknown as FilaGrupo & { partes: FilaParte[] };
  return { grupo, partes: partes ?? [] };
}

async function vistaDe(db: Db, ref: Ref): Promise<VistaGrupo | null> {
  const leido = await leerGrupo(db, ref);
  if (!leido) return null;
  const { grupo, partes } = leido;
  const soyAnfitrion = grupo.anfitrion_id === ref.visitorId;

  // Se busca por el id del grupo: si se perdió la respuesta al enviar, el
  // pedido existe aunque el grupo todavía diga «enviando».
  let pedido: VistaGrupo['pedido'] = null;
  if (grupo.estado === 'enviado' || grupo.estado === 'enviando') {
    const { data } = await db.from('orders').select('status, public_token, order_number, total, delivery_fee, created_at')
      .eq('restaurant_id', ref.restaurantId).eq('client_id', grupo.id).maybeSingle();
    const o = data as { status: OrderStatus; public_token: string; order_number: string; total: number | string; delivery_fee: number | string | null; created_at: string } | null;
    if (o) {
      pedido = {
        estado: o.status,
        conEnvio: Number(o.delivery_fee) > 0,
        ...(soyAnfitrion ? { mio: { token: o.public_token, orderNumber: o.order_number, total: Number(o.total), createdAt: o.created_at } } : {}),
      };
    }
  }

  const mia = partes.find((p) => p.visitor_id === ref.visitorId);
  // Primero quien paga; después, en el orden en que fueron poniendo.
  const enOrden = [...partes].sort((a, b) => Number(b.visitor_id === grupo.anfitrion_id) - Number(a.visitor_id === grupo.anfitrion_id));
  return {
    codigo: grupo.codigo,
    anfitrion: grupo.anfitrion,
    soyAnfitrion,
    cierraAt: grupo.cierra_at,
    vencido: Date.parse(grupo.cierra_at) < Date.now(),
    estado: pedido ? 'enviado' : grupo.estado,
    version: grupo.version,
    mia: mia ? { persona: mia.persona, rev: mia.rev, items: mia.items } : null,
    partes: soyAnfitrion
      ? enOrden.filter((p) => p.items.length > 0).map((p) => ({
          id: p.id, persona: p.persona, esAnfitrion: p.visitor_id === grupo.anfitrion_id,
          items: p.items.map((i) => ({ ...i, image_url: null })),
        }))
      : [],
    pedido,
  };
}

/** Lo que dice la base cuando una parte no se pudo guardar. */
function porQueNo(motivo: string | undefined, anfitrion?: string): string {
  switch (motivo) {
    case 'cerrado': return 'Ya cerró la hora para agregar.';
    case 'enviado': return `${anfitrion ?? 'Quien lo abrió'} ya mandó el pedido.`;
    case 'enviando': return 'El pedido se está enviando.';
    case 'cancelado': return 'Este pedido ya no está abierto.';
    case 'lleno': return 'Ya hay 40 personas en este pedido.';
    case 'nombre': return 'Escribe tu nombre.';
    default: return 'No encontramos este pedido.';
  }
}

export interface RespuestaGrupo { vista?: VistaGrupo; error?: string }

/** Abre el pedido con lo que ya tenía en el carrito quien paga. */
export async function abrirGrupo(input: {
  restaurantId: string; visitorId: string; nombre: string; cierraAt: string; items: LineaGrupo[];
}): Promise<RespuestaGrupo> {
  const p = z.object({
    restaurantId: z.string().guid(), visitorId: z.string().guid(),
    nombre: z.string().max(200).transform(primerNombre).pipe(z.string().min(1, 'Escribe tu nombre.').max(PERSONA_MAX)),
    cierraAt: z.string().datetime(),
    items: itemsSchema,
  }).safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.path[0] === 'nombre' ? 'Escribe tu nombre.' : 'No se pudo abrir el pedido. Recarga la página.' };
  const { restaurantId, visitorId, nombre, items } = p.data;

  if (!(await permitido('abrir', 20, 10 * 60_000))) return { error: DEMASIADO };
  const data = await getRestaurantByIdCached(restaurantId).catch(() => null);
  if (!data || data.resolved.config.pedidoEntreAmigos === false) return { error: 'Este restaurante no tiene pedidos entre amigos.' };

  // Entre 5 minutos y 3 horas: lo que ofrece la pantalla cabe de sobra.
  const cierra = Math.min(Math.max(Date.parse(p.data.cierraAt), Date.now() + 5 * 60_000), Date.now() + 3 * 3_600_000);
  const db = createServiceClient();
  for (let intento = 0; intento < 3; intento++) {
    const codigo = nuevoCodigoGrupo((n) => randomInt(n));
    const { error } = await db.from('pedidos_grupo').insert({
      restaurant_id: restaurantId, codigo, anfitrion: nombre, anfitrion_id: visitorId, cierra_at: new Date(cierra).toISOString(),
    });
    if (error?.code === '23505') continue;
    if (error) return { error: faltaLaTabla(error) ? NO_ESTA : NO_SE_PUDO };
    const ref = { restaurantId, codigo, visitorId };
    const guardada = await guardarParte(db, ref, nombre, items, 0);
    if (guardada.error) return { error: guardada.error };
    const vista = await vistaDe(db, ref).catch(() => null);
    return vista ? { vista } : { error: NO_SE_PUDO };
  }
  return { error: NO_SE_PUDO };
}

/** Cómo va el pedido. La carta lo pregunta cada pocos segundos. */
export async function verGrupo(input: Ref): Promise<{ vista: VistaGrupo | null }> {
  const p = refSchema.safeParse(input);
  if (!p.success) return { vista: null };
  // Un tropiezo de red no es «ya no existe»: se lanza y la carta reintenta.
  return { vista: await vistaDe(createServiceClient(), p.data) };
}

async function guardarParte(db: Db, ref: Ref, persona: string, items: LineaGrupo[], rev: number): Promise<{
  error?: string; motivo?: string; rev?: number; items?: LineaGrupo[]; persona?: string; version?: number;
}> {
  const { data, error } = await db.rpc('leogin_grupo_guardar_parte', {
    p_restaurant_id: ref.restaurantId, p_codigo: ref.codigo, p_visitor_id: ref.visitorId,
    p_persona: persona, p_items: items, p_rev: rev,
  });
  if (error) return { error: faltaLaFuncion(error) || faltaLaTabla(error) ? NO_ESTA : NO_SE_PUDO };
  const r = data as { ok?: boolean; motivo?: string; rev?: number; items?: LineaGrupo[]; persona?: string; version?: number };
  return r.ok ? r : { error: porQueNo(r.motivo), motivo: r.motivo };
}

export interface ParteGuardada {
  error?: string;
  /** Por qué no: 'cerrado', 'enviado'… Sin motivo fue la red: se reintenta. */
  motivo?: string;
  rev?: number;
  /** Lo que quedó guardado: puede faltar algo que quien paga quitó. */
  items?: LineaGrupo[];
  /** Con qué nombre quedó («Ana 2» si ya había una Ana). */
  persona?: string;
}

/** Guarda la lista entera de este teléfono: repetirlo no duplica nada. */
export async function guardarMiParte(input: Ref & { persona: string; items: LineaGrupo[]; rev: number }): Promise<ParteGuardada> {
  const p = refSchema.extend({
    persona: z.string().max(200).transform(limpiarPersona),
    items: itemsSchema,
    rev: z.number().int().min(0),
  }).safeParse(input);
  if (!p.success) {
    const largo = p.error.issues.find((i) => i.code === 'too_big' && i.path[0] === 'items' && i.path.length === 1);
    return { error: largo?.message ?? 'No se pudo guardar. Recarga la página.', motivo: 'datos' };
  }
  if (!(await permitido('guardar', 240, 5 * 60_000))) return { error: DEMASIADO };
  const r = await guardarParte(createServiceClient(), p.data, p.data.persona, p.data.items, p.data.rev);
  return r.error ? { error: r.error, motivo: r.motivo } : { rev: r.rev, items: r.items, persona: r.persona };
}

/** Quien paga quita un platillo de otra persona (se agotó, ya no viene…). */
export async function quitarDelGrupo(input: Ref & { parteId: string; lineId: string }): Promise<RespuestaGrupo> {
  const p = refSchema.extend({ parteId: z.string().guid(), lineId: z.string().min(1).max(4000) }).safeParse(input);
  if (!p.success) return { error: NO_SE_PUDO };
  const db = createServiceClient();
  const { error } = await db.rpc('leogin_grupo_quitar_linea', {
    p_restaurant_id: p.data.restaurantId, p_codigo: p.data.codigo, p_visitor_id: p.data.visitorId,
    p_parte_id: p.data.parteId, p_line_id: p.data.lineId,
  });
  if (error) return { error: NO_SE_PUDO };
  const vista = await vistaDe(db, p.data).catch(() => null);
  return vista ? { vista } : { error: NO_SE_PUDO };
}

/** «Dar 15 minutos más»: desde ahora, o desde la hora puesta si aún no llega. */
export async function darMasTiempo(input: Ref): Promise<RespuestaGrupo> {
  const p = refSchema.safeParse(input);
  if (!p.success) return { error: NO_SE_PUDO };
  const db = createServiceClient();
  const leido = await leerGrupo(db, p.data).catch(() => null);
  if (!leido || leido.grupo.anfitrion_id !== p.data.visitorId) return { error: porQueNo('no') };
  const hasta = Math.min(Math.max(Date.now(), Date.parse(leido.grupo.cierra_at)) + 15 * 60_000, Date.now() + 3 * 3_600_000);
  const { error } = await db.from('pedidos_grupo')
    .update({ cierra_at: new Date(hasta).toISOString() }).eq('id', leido.grupo.id).eq('estado', 'abierto');
  if (error) return { error: NO_SE_PUDO };
  const vista = await vistaDe(db, p.data).catch(() => null);
  return vista ? { vista } : { error: NO_SE_PUDO };
}

/** Quien lo abrió deja de pedir en grupo: el enlace ya no recibe nada. */
export async function cancelarGrupo(input: Ref): Promise<{ error?: string }> {
  const p = refSchema.safeParse(input);
  if (!p.success) return { error: NO_SE_PUDO };
  const { error } = await createServiceClient().from('pedidos_grupo')
    .update({ estado: 'cancelado' })
    .eq('restaurant_id', p.data.restaurantId).eq('codigo', p.data.codigo).eq('anfitrion_id', p.data.visitorId).eq('estado', 'abierto');
  return error ? { error: NO_SE_PUDO } : {};
}

export interface EnvioGrupo extends CreateOrderResult {
  /** Alguien agregó o quitó algo mientras se tocaba «Enviar»: hay que verlo antes. */
  cambio?: boolean;
}

/**
 * Envía el pedido de todos. `version` es la que quien paga tenía a la vista:
 * si cambió, no se envía y se le enseña. Los platillos salen de la base, no
 * del navegador; del navegador solo viene a dónde va y cómo se paga.
 */
export async function enviarGrupo(input: Ref & { version: number; pedido: Record<string, unknown> }): Promise<EnvioGrupo> {
  const p = refSchema.extend({ version: z.number().int(), pedido: z.record(z.string(), z.unknown()) }).safeParse(input);
  if (!p.success) return { error: 'No se pudo enviar. Recarga la página.' };
  const { version, pedido } = p.data;
  const db = createServiceClient();

  const leido = await leerGrupo(db, p.data);
  if (!leido || leido.grupo.anfitrion_id !== p.data.visitorId) return { error: porQueNo('no') };
  const { grupo } = leido;
  if (grupo.estado === 'cancelado') return { error: porQueNo('cancelado') };

  if (grupo.estado !== 'enviado') {
    // Se aparta con la versión que se vio: desde aquí ya nadie agrega.
    const { data: apartado, error } = await db.from('pedidos_grupo')
      .update({ estado: 'enviando', enviando_desde: new Date().toISOString() })
      .eq('id', grupo.id).eq('version', version).in('estado', ['abierto', 'enviando'])
      .select('id');
    if (error) return { error: NO_SE_PUDO };
    if (!apartado?.length) return { cambio: true, error: 'Alguien acaba de cambiar algo. Revisa la lista y envía otra vez.' };
  }

  // Se leen de nuevo, ya apartado: es exactamente lo que se envía.
  const { partes } = (await leerGrupo(db, p.data))!;
  const customer = (pedido.customer ?? {}) as { name?: string; type?: string };
  const otros = partes.filter((x) => x.visitor_id !== grupo.anfitrion_id);
  // Quien paga sale con el nombre del pedido: así las cuentas saben que lo
  // suyo no se lo debe nadie. Si alguien del grupo se llama igual, es «Beto 2».
  const mio = primerNombre(customer.name ?? '') || grupo.anfitrion;
  const nombres = new Map([[grupo.anfitrion_id, mio]]);
  for (const x of otros) nombres.set(x.visitor_id, personaLibre(x.persona, [...nombres.values()]));
  const lineas = [...partes.filter((x) => x.visitor_id === grupo.anfitrion_id), ...otros]
    .flatMap((parte) => parte.items.map((item) => ({ parte, item })));

  const reabrir = async () => {
    await db.from('pedidos_grupo').update({ estado: 'abierto', enviando_desde: null }).eq('id', grupo.id).eq('estado', 'enviando');
  };
  if (customer.type !== 'DELIVERY' && customer.type !== 'PICKUP') {
    await reabrir();
    return { error: 'Un pedido entre amigos es a domicilio o para recoger.' };
  }

  const r = await createOrder({
    ...pedido,
    restaurantId: p.data.restaurantId,
    clientId: grupo.id,
    items: lineas.map(({ parte, item }) => ({
      productId: item.productId, name: item.name, price: item.price, quantity: item.quantity,
      options: item.options?.map((o) => ({ groupId: o.groupId, choiceId: o.choiceId, ...(o.variantId ? { variantId: o.variantId } : {}) })),
      ...(item.note ? { note: item.note } : {}),
      // Solo cuando de verdad hay más de una persona: quien termina pidiendo
      // solo manda un pedido como cualquiera.
      ...(otros.some((x) => x.items.length > 0) ? { persona: nombres.get(parte.visitor_id) } : {}),
    })),
  });

  if (r.error) {
    if (r.preciosActualizados) await ponerPrecios(db, grupo, lineas, r.preciosActualizados);
    await reabrir();
    return { ...r, error: r.error.replace(/\s*Actualiza tu carrito\.?$/, ' Quítalo de la lista para enviar.') };
  }
  // El pedido ya existe: si esta nota falla, la vista lo encuentra por su clientId.
  await db.from('pedidos_grupo')
    .update({ estado: 'enviado', enviado_at: new Date().toISOString(), enviando_desde: null, ...(r.orderId ? { order_id: r.orderId } : {}) })
    .eq('id', grupo.id);
  return r;
}

/** El restaurante cambió un precio mientras escogían: se guarda el vigente
    para que quien paga lo vea antes de volver a enviar. */
async function ponerPrecios(db: Db, grupo: FilaGrupo, lineas: { parte: FilaParte; item: LineaGrupo }[], precios: number[]) {
  const partes = new Map<string, FilaParte>();
  lineas.forEach(({ parte, item }, i) => {
    if (precios[i] == null || precios[i] === item.price) return;
    const p = partes.get(parte.id) ?? { ...parte, items: [...parte.items] };
    p.items = p.items.map((x) => (x.lineId === item.lineId ? { ...x, price: precios[i] } : x));
    partes.set(parte.id, p);
  });
  for (const p of partes.values()) {
    await db.from('pedido_grupo_partes').update({ items: p.items, rev: p.rev + 1 }).eq('id', p.id);
  }
  if (partes.size) await db.from('pedidos_grupo').update({ version: grupo.version + 1 }).eq('id', grupo.id);
}
