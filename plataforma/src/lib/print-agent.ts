// Lógica de servidor del agente de impresión propio (reemplazo de QZ Tray).
// Maneja tokens del agente y el encolado de trabajos en la tabla print_jobs.
// Ver migración 033 y el proyecto agente-impresion/ en la raíz.

import crypto from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { getActiveHubCert, HUB_TLS_PORT } from '@/lib/hub-tls';
import {
  buildKitchenEscPos, buildReceiptEscPos, buildSplitBillEscPos,
  DEFAULT_TICKET_FORMAT,
  type EscPosCurrency, type SplitTicketLine, type TicketFormat, type FelTicket,
} from '@/lib/escpos';
import { getFelDocumentForOrder } from '@/lib/db/fel';
import { urlVerificacion } from '@/lib/fel/verificacion';
import { resolveTheme, type ThemeRow } from '@/lib/theme/resolve';
import type { OrderWithItems } from '@/lib/db/orders';
import { getPrintStations, getStationMap, type PrintStation } from '@/lib/db/print-stations';
import { repartirPorEstacion, etiquetaDeParte, estacionesConPapel } from '@/lib/print-routing';
import { leerPieDeRecibo } from '@/lib/db/pie-recibo';
import { PLAN_ORDER, PLANS } from '@/lib/plans';
import { ANULADO, lineasEnPie } from '@/lib/pedido-cantidades';

const PLANES_CON_IMPRESION = PLAN_ORDER.filter((plan) => PLANS[plan].hasPrinting);

export type PrintJobRole = 'kitchen' | 'receipt';

/** Token del agente en claro (se muestra una sola vez al crearlo). */
export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** sha256 hex — lo que se guarda en la base (nunca el token en claro). */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export interface AgentIdentity {
  agentId: string;
  restaurantId: string;
}

/**
 * Resultado detallado de autenticar al agente.
 *
 * La diferencia entre 'revoked' y 'unavailable' no es cosmética: el agente
 * APAGA su hub local cuando la nube le dice que ya no es la PC principal (ver
 * agente-impresion/src/agent.ts). Si un fallo de base de datos se contara como
 * "token inválido", una caída de Supabase apagaría los hubs de todos los
 * restaurantes a la vez — justo cuando más falta hacen.
 */
export type AgentAuthResult =
  | { status: 'ok'; identity: AgentIdentity }
  /** El token no existe, o la PC principal está apagada / la reemplazó otra. */
  | { status: 'revoked' }
  /** No se pudo comprobar (base caída, red): no afirma nada sobre el token. */
  | { status: 'unavailable' };

export async function authenticateAgentResult(req: Request): Promise<AgentAuthResult> {
  const header = req.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return { status: 'revoked' };
  const token = match[1].trim();
  if (!token) return { status: 'revoked' };

  const db = createServiceClient();
  const { data, error } = await db
    .from('print_agents')
    .select('id, restaurant_id, restaurants!inner(plan_actual)')
    .eq('token_hash', hashToken(token))
    .in('restaurants.plan_actual', PLANES_CON_IMPRESION)
    // Interruptor de "PC principal" (migración 094): apagada la PC en el
    // panel, su agente deja de autenticar y se detiene solo — así apagar
    // funciona desde el celular del dueño, sin ir a desinstalar nada.
    .eq('is_active', true)
    .maybeSingle();

  if (error) return { status: 'unavailable' };
  if (!data) return { status: 'revoked' };
  return {
    status: 'ok',
    identity: { agentId: data.id as string, restaurantId: data.restaurant_id as string },
  };
}

/** Valida el header Authorization: Bearer <token> contra print_agents. */
export async function authenticateAgent(req: Request): Promise<AgentIdentity | null> {
  const res = await authenticateAgentResult(req);
  return res.status === 'ok' ? res.identity : null;
}

export interface AgentHubInfo {
  hubUrl: string | null;
  hubToken: string | null;
}

/**
 * URL del hub local del restaurante (Fase 2 offline) + el token que ese
 * hub exige en POST /orders (migración 063), si tiene un agente vinculado y
 * ya reportó ambos en el heartbeat. Checkout y el panel de mesero lo usan
 * como fallback cuando la nube no responde (ver lib/hub-fallback.ts).
 *
 * Con el HTTPS del hub activo (migración 064) se prefiere
 * `https://<hostname>:47443` — la única forma en que una página HTTPS de
 * producción puede hablarle al hub (mixed content). El hostname resuelve a
 * la IP LAN vía DNS público (patrón Plex, ARQUITECTURA_OFFLINE.md §8.1).
 * Sin certificado vigente se cae al `http://IP:47100` de siempre (útil en
 * dev local; en prod ese camino lo bloquea el navegador y el pedido termina
 * en la cola del dispositivo, como hasta ahora).
 */
export async function getAgentHubInfo(restaurantId: string): Promise<AgentHubInfo> {
  const db = createServiceClient();
  const { data } = await db
    .from('print_agents')
    .select('hub_url, hub_order_token, hub_hostname, restaurants!inner(plan_actual)')
    .eq('restaurant_id', restaurantId)
    .in('restaurants.plan_actual', PLANES_CON_IMPRESION)
    .single();

  let hubUrl = (data?.hub_url as string | null) ?? null;
  const hostname = (data?.hub_hostname as string | null) ?? null;
  if (hostname) {
    const cert = await getActiveHubCert(db).catch(() => null);
    if (cert) hubUrl = `https://${hostname}:${HUB_TLS_PORT}`;
  }

  return {
    hubUrl,
    hubToken: (data?.hub_order_token as string | null) ?? null,
  };
}

export type EnqueueResult = { id: string } | { error: string };

/**
 * Encola un trabajo de impresión. Resuelve el destino:
 *   - targetOverride si se provee (útil para pruebas, ej. "preview:")
 *   - si no, el destino asignado al rol en print_agents (kitchen/receipt_target)
 */
export async function enqueuePrintJob(opts: {
  restaurantId: string;
  role: PrintJobRole;
  bytes: Uint8Array;
  orderId?: string | null;
  targetOverride?: string | null;
  /** Por qué estación salió este papel (migración 130). Es lo que permite
      que el candado anti-duplicado razone por estación en vez de por
      pedido, y que «reintentar la barra» no reimprima la cocina. */
  stationId?: string | null;
}): Promise<EnqueueResult> {
  const db = createServiceClient();

  let target = opts.targetOverride?.trim() || null;
  if (!target) {
    const { data: agent } = await db
      .from('print_agents')
      .select('kitchen_target, receipt_target, is_active')
      .eq('restaurant_id', opts.restaurantId)
      .single();
    // PC principal apagada (migración 094): encolar sería mentirle a quien
    // pulsó "Imprimir" — nadie va a recoger el trabajo hasta que la enciendan.
    if (agent && (agent.is_active as boolean | null) === false) {
      return { error: 'La PC principal del local está apagada: enciéndela en «Mi PC del local» para poder imprimir.' };
    }
    target = (opts.role === 'kitchen' ? agent?.kitchen_target : agent?.receipt_target) ?? null;
  }
  if (!target) {
    return { error: `No hay impresora asignada para "${opts.role}" en este restaurante.` };
  }

  const payload_b64 = Buffer.from(opts.bytes).toString('base64');
  const { data, error } = await db
    .from('print_jobs')
    .insert({
      restaurant_id: opts.restaurantId,
      role: opts.role,
      target,
      payload_b64,
      status: 'pending',
      order_id: opts.orderId ?? null,
      /* La columna solo se NOMBRA cuando hay estación que escribir. Donde
         la migración 130 todavía no corrió, `print_jobs.station_id` no
         existe y mencionarla tumbaría el insert entero: el local se
         quedaría sin comanda, que es infinitamente peor que quedarse sin
         estaciones. Y sin estaciones nadie pasa `stationId`, así que este
         camino es exactamente el de antes de la 130. */
      ...(opts.stationId ? { station_id: opts.stationId } : {}),
    })
    .select('id')
    .single();

  if (error || !data) return { error: error?.message ?? 'No se pudo encolar el trabajo.' };
  return { id: data.id as string };
}

/** Carga un pedido con sus ítems y el nombre del mesero. */
async function loadOrderWithItems(
  db: ReturnType<typeof createServiceClient>,
  restaurantId: string,
  orderId: string,
): Promise<OrderWithItems | null> {
  const { data: row } = await db
    .from('orders')
    .select(`*, items:order_items(*), ${ANULADO}, waiter:profiles!orders_waiter_id_fkey(full_name)` as '*')
    .eq('id', orderId)
    .eq('restaurant_id', restaurantId)
    .single();
  if (!row) return null;
  const { waiter, voids, ...order } = row as unknown as OrderWithItems & { waiter?: { full_name: string | null } | null };
  return { ...order, items: lineasEnPie(order.items, voids), waiter_name: waiter?.full_name ?? null } as OrderWithItems;
}

/** Nombre + formato de fecha/hora del ticket, en UNA consulta.
 *  La zona horaria es imprescindible: este código corre en el servidor (UTC) y
 *  sin ella el ticket sale con la hora equivocada (ver escpos.ts). */
async function ticketHeader(
  db: ReturnType<typeof createServiceClient>,
  restaurantId: string,
): Promise<{ name: string; format: TicketFormat }> {
  const { data } = await db
    .from('restaurants')
    .select('name, timezone')
    .eq('id', restaurantId)
    .single();
  const tz = (data?.timezone as string | null)?.trim();
  return {
    name: (data?.name as string) ?? 'Restaurante',
    format: {
      timezone: tz || DEFAULT_TICKET_FORMAT.timezone,
      locale: DEFAULT_TICKET_FORMAT.locale,
    },
  };
}

/**
 * ¿Por qué estaciones de este pedido YA salió papel (o está por salir)?
 *
 * Es el candado central contra la DOBLE COMANDA: un mismo pedido pasa por
 * aquí hasta tres veces —al crearlo el mesero, al confirmarlo en el panel y
 * al pulsar "Comenzar" en la pantalla de cocina— y sin candado la cocina
 * recibía dos o tres papeles del mismo plato.
 *
 * Antes preguntaba por PEDIDO. Con estaciones esa pregunta está mal en las
 * dos direcciones: si la barra falló y la cocina salió, reintentar tiene que
 * reenviar SOLO la de la barra.
 *
 * Los trabajos FALLIDOS no cuentan: si la impresora se quedó sin papel, ese
 * ticket nunca salió y hay que reintentarlo.
 *
 * La regla de los trabajos SIN estación —los de antes de la migración 130—
 * vive en `estacionesConPapel`, que es pura y está probada: es la que evita
 * que aplicar la 130 reimprima la comanda de cada pedido abierto del local.
 */
async function estacionesYaImpresas(
  db: ReturnType<typeof createServiceClient>,
  restaurantId: string,
  orderId: string,
  porDefectoId: string | null,
): Promise<Set<string>> {
  const { data } = await db
    .from('print_jobs')
    .select('station_id')
    .eq('restaurant_id', restaurantId)
    .eq('order_id', orderId)
    .eq('role', 'kitchen')
    .in('status', ['pending', 'printing', 'done']);

  return estacionesConPapel(
    (data ?? []) as { station_id?: string | null }[],
    porDefectoId,
  );
}

/** El mismo candado, para el camino de un solo papel (sin estaciones). */
async function comandaYaEncolada(
  db: ReturnType<typeof createServiceClient>,
  restaurantId: string,
  orderId: string,
): Promise<boolean> {
  const { data } = await db
    .from('print_jobs')
    .select('id')
    .eq('restaurant_id', restaurantId)
    .eq('order_id', orderId)
    .eq('role', 'kitchen')
    .in('status', ['pending', 'printing', 'done'])
    .limit(1);
  return (data?.length ?? 0) > 0;
}

export type KitchenEnqueueOutcome =
  /** `papeles` = cuántos salieron, uno por estación con líneas. */
  | { queued: true; papeles: number }
  /** No se encoló, con el motivo — quien lo pidió a mano merece saberlo. */
  | {
      queued: false;
      reason: 'already-printed' | 'no-printer' | 'pc-off' | 'not-found' | 'sin-lineas' | 'error';
      message?: string;
    };

/**
 * Encola la comanda de cocina de un pedido al agente del restaurante,
 * partida en un papel por estación con líneas (migración 130, M-07).
 *
 * No-op si el restaurante no tiene a dónde imprimir (así convive con la
 * impresión por USB del navegador) y —salvo `force`— si esa estación YA
 * tiene su papel encolado. Best-effort: nunca debe romper el cambio de
 * estado del pedido.
 *
 * @param opts.force      Reimpresión pedida a mano: salta el candado y marca
 *                        el papel como COPIA para que la cocina no lo prepare
 *                        dos veces.
 * @param opts.stationId  Solo esa estación. Es lo que hace que «la barra no
 *                        imprimió · Reintentar» no vuelva a sacar la comanda
 *                        entera por la cocina.
 */
export async function enqueueKitchenForOrder(
  restaurantId: string,
  orderId: string,
  opts: { force?: boolean; stationId?: string; copyReason?: string } = {},
): Promise<KitchenEnqueueOutcome> {
  const db = createServiceClient();

  const [{ data: agent }, estaciones] = await Promise.all([
    db.from('print_agents').select('kitchen_target, is_active').eq('restaurant_id', restaurantId).single(),
    getPrintStations(restaurantId),
  ]);

  // Sin agente ni estaciones con impresora no se encola: acumular comandas
  // viejas que nadie va a imprimir es peor que no imprimir.
  const destinoDeSiempre = (agent?.kitchen_target as string | null) ?? null;
  if (!destinoDeSiempre && !estaciones.some((e) => e.target)) {
    return { queued: false, reason: 'no-printer' };
  }
  // PC principal apagada a propósito (migración 094).
  if ((agent?.is_active as boolean | null) === false) return { queued: false, reason: 'pc-off' };

  const order = await loadOrderWithItems(db, restaurantId, orderId);
  if (!order) return { queued: false, reason: 'not-found' };

  const mapa = await getStationMap(restaurantId, order.items.map((i) => i.product_id));
  const partes = mapa ? repartirPorEstacion(order.items, mapa) : [];
  const { name, format } = await ticketHeader(db, restaurantId);

  /* ── Camino de siempre: un papel, al destino de print_agents ──
     Es lo que pasa donde la 130 no ha corrido, donde el local no ha
     configurado ninguna estación, y —ojo— donde el pedido no tiene ni una
     línea. Bit a bit el mismo ticket que antes de esta fase. */
  if (partes.length === 0) {
    if (!destinoDeSiempre) return { queued: false, reason: 'no-printer' };
    if (!opts.force && await comandaYaEncolada(db, restaurantId, orderId)) {
      return { queued: false, reason: 'already-printed' };
    }
    const bytes = buildKitchenEscPos(order, name, { format, reprint: !!opts.force, copyReason: opts.copyReason });
    const res = await enqueuePrintJob({
      restaurantId, role: 'kitchen', bytes, orderId, targetOverride: destinoDeSiempre,
    });
    if ('error' in res) return { queued: false, reason: 'error', message: res.error };
    return { queued: true, papeles: 1 };
  }

  // ── Por estación ─────────────────────────────────────────────
  const elegidas = opts.stationId
    ? partes.filter((p) => p.estacion.id === opts.stationId)
    : partes;
  if (elegidas.length === 0) return { queued: false, reason: 'sin-lineas' };

  const yaImpresas = opts.force
    ? new Set<string>()
    : await estacionesYaImpresas(db, restaurantId, orderId, mapa?.porDefecto?.id ?? null);
  const pendientes = elegidas.filter((p) => !yaImpresas.has(p.estacion.id));
  if (pendientes.length === 0) return { queued: false, reason: 'already-printed' };

  /* La coletilla «Parte 2 de 3» cuenta sobre TODOS los papeles de la
     comanda, no sobre los que se reenvían ahora: si el cantinero recibe una
     copia suelta, «Parte 2 de 3» le dice la verdad de lo que se pidió. Con
     «Parte 1 de 1» le estaría diciendo que no había más. */
  const total = partes.length;
  let encolados = 0;
  let ultimoError: string | null = null;

  for (const parte of pendientes) {
    const station: PrintStation = parte.estacion;
    const bytes = buildKitchenEscPos(
      { ...order, items: parte.items },
      name,
      {
        format,
        reprint: !!opts.force,
        copyReason: opts.copyReason,
        station: {
          name: station.name,
          parte: etiquetaDeParte(partes.indexOf(parte), total),
        },
      },
    );
    const res = await enqueuePrintJob({
      restaurantId,
      role: 'kitchen',
      bytes,
      orderId,
      /* El destino de la estación, y si aún no tiene impresora el de
         siempre: `repartirPorEstacion` ya movió las líneas de una estación
         sin impresora al refugio, así que llegar aquí sin `target` solo
         pasa cuando el refugio TAMPOCO tenía. */
      targetOverride: station.target ?? destinoDeSiempre,
      stationId: station.id,
    });
    if ('error' in res) ultimoError = res.error;
    else encolados += 1;
  }

  if (encolados === 0) {
    return { queued: false, reason: 'error', message: ultimoError ?? 'No se pudo encolar ningún papel.' };
  }
  return { queued: true, papeles: encolados };
}

/**
 * Encola el recibo de caja de un pedido al agente del restaurante.
 * La moneda se resuelve del tema del restaurante (server-side).
 *
 * A diferencia de la comanda, el recibo SÍ se puede repetir a voluntad (el
 * cliente pide otra copia) — aquí no hay candado anti-duplicado. Lo que sí
 * cambió: devuelve el motivo cuando no se pudo encolar, porque quien pulsó
 * "Imprimir recibo" se quedaba mirando una pantalla que no hacía nada.
 */
export async function enqueueReceiptForOrder(
  restaurantId: string,
  orderId: string,
): Promise<{ queued: true } | { queued: false; reason: 'no-printer' | 'pc-off' | 'not-found' | 'error'; message?: string }> {
  const db = createServiceClient();

  const { data: agent } = await db
    .from('print_agents')
    .select('receipt_target, is_active')
    .eq('restaurant_id', restaurantId)
    .single();
  if (!agent?.receipt_target) return { queued: false, reason: 'no-printer' };
  if ((agent.is_active as boolean | null) === false) return { queued: false, reason: 'pc-off' };

  const order = await loadOrderWithItems(db, restaurantId, orderId);
  if (!order) return { queued: false, reason: 'not-found' };

  const { data: themeRow } = await db
    .from('restaurant_themes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .single();
  const cfg = resolveTheme((themeRow as ThemeRow) ?? null).config;
  const currency: EscPosCurrency = {
    symbol: cfg.currencySymbol,
    position: cfg.currencyPosition,
    locale: cfg.locale,
  };

  const { name, format } = await ticketHeader(db, restaurantId);
  const fel = await felTicketForOrder(orderId);
  const pagosMesa = new Map<string, number>();
  if (order.order_type === 'DINE_IN') {
    const { data, error } = await db.from('order_payments').select('method,amount')
      .eq('restaurant_id', restaurantId).eq('order_id', orderId);
    if (error) return { queued: false, reason: 'error', message: error.message };
    for (const { method, amount } of data ?? []) {
      pagosMesa.set(method, (pagosMesa.get(method) ?? 0) + Math.round(Number(amount) * 100));
    }
  }
  // Pie de Atrae clientes: lo que habría ganado pidiendo en línea, o cuánto
  // suma si ya tiene cuenta. Si no aplica o falla, el recibo sale igual.
  const pie = await leerPieDeRecibo(restaurantId, order, cfg.orderTypes ?? []);
  const bytes = buildReceiptEscPos(
    order,
    currency,
    name,
    { ...format, locale: cfg.locale || format.locale },
    fel,
    Array.from(pagosMesa, ([method, centavos]) => ({ method, amount: centavos / 100 })),
    pie,
  );
  const res = await enqueuePrintJob({
    restaurantId,
    role: 'receipt',
    bytes,
    orderId,
    targetOverride: agent.receipt_target as string,
  });
  if ('error' in res) return { queued: false, reason: 'error', message: res.error };
  return { queued: true };
}

/** Moneda del restaurante para tickets ESC/POS (misma fuente que el recibo). */
export async function escPosCurrencyFor(restaurantId: string): Promise<EscPosCurrency> {
  const db = createServiceClient();
  const { data: themeRow } = await db
    .from('restaurant_themes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .single();
  const cfg = resolveTheme((themeRow as ThemeRow) ?? null).config;
  return { symbol: cfg.currencySymbol, position: cfg.currencyPosition, locale: cfg.locale };
}

/** Zona horaria + locale del restaurante para fechar tickets desde el servidor. */
export async function ticketFormatFor(restaurantId: string): Promise<TicketFormat> {
  const db = createServiceClient();
  const { format } = await ticketHeader(db, restaurantId);
  return format;
}

/**
 * Encola el ticket de la parte de un comensal (o de la mesa completa).
 * A diferencia del recibo, aquí SÍ devuelve el error: el mesero pulsó
 * "Imprimir" y tiene que enterarse si no hay impresora de caja asignada.
 */
export async function enqueueSplitBillTicket(input: {
  restaurantId: string;
  tableNumber: number;
  personLabel: string | null;
  positionLabel: string | null;
  lines: SplitTicketLine[];
  items: number;
  extras: number;
  total: number;
  extrasLabel: string;
}): Promise<EnqueueResult> {
  const db = createServiceClient();
  const { name, format } = await ticketHeader(db, input.restaurantId);
  const bytes = buildSplitBillEscPos({
    ...input,
    restaurantName: name,
    currency: await escPosCurrencyFor(input.restaurantId),
    format,
  });
  return enqueuePrintJob({ restaurantId: input.restaurantId, role: 'receipt', bytes });
}

/**
 * Datos del DTE del pedido para imprimirlos en el ticket, si los hay.
 *
 * Best-effort: un fallo aquí imprime el ticket sin bloque fiscal, que es
 * mucho mejor que no imprimir el ticket. La factura sigue existiendo en el
 * panel y el ticket se puede reimprimir.
 */
async function felTicketForOrder(orderId: string): Promise<FelTicket | null> {
  try {
    const doc = await getFelDocumentForOrder(orderId);
    if (!doc) return null;

    const db = createServiceClient();
    const { data: settings } = await db
      .from('fel_settings')
      .select('nit_emisor')
      .eq('restaurant_id', doc.restaurant_id)
      .maybeSingle();

    const autorizacion = doc.numero_autorizacion ?? doc.uuid_sat ?? '';

    return {
      estado: doc.estado,
      esFiscal: Boolean(doc.es_fiscal),
      serie: doc.serie,
      numero: doc.numero,
      numeroAutorizacion: autorizacion || null,
      fechaCertificacion: doc.fecha_certificacion,
      receptorId: doc.receptor_nit,
      receptorNombre: doc.receptor_nombre,
      montoIva: Number(doc.monto_iva ?? 0),
      urlVerificacion: doc.es_fiscal
        ? urlVerificacion({
            numeroAutorizacion: autorizacion,
            nitEmisor: (settings?.nit_emisor as string) ?? '',
            idReceptor: doc.receptor_nit,
            montoTotal: Number(doc.monto_total),
          })
        : null,
    };
  } catch {
    return null;
  }
}
