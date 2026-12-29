/**
 * LEER EL TURNO DE CAJA DESDE LA BASE
 * ------------------------------------------------------------
 * Migración 145. Todo lo que la pantalla de Caja, el cierre y las
 * correcciones necesitan saber del turno abierto, en un solo sitio:
 *
 *   · el turno abierto (si lo hay) y el último cierre;
 *   · desde cuándo cuenta el cuadre (`inicioDelPeriodo`);
 *   · el libro de cobros de ese periodo (`cuadrarPeriodo`);
 *   · los cobros pedido por pedido, para poder corregirlos;
 *   · gastos y propinas del periodo;
 *   · lo que queda sin cobrar (mesas abiertas, domicilios, para llevar).
 *
 * Sin `'use server'`: nada de aquí es una acción. Lo llaman las acciones
 * de `lib/actions/finanzas.ts` y `lib/actions/caja-correcciones.ts`
 * después de validar quién pregunta.
 */

import type { createServiceClient } from '@/lib/supabase/service';
import { faltaLaColumna, faltaLaMigracion, faltaLaFuncion } from '@/lib/db/migracion-ausente';
import { porBloques } from '@/lib/db/por-bloques';
import { etiquetaDeMesa, mesaDeFila } from '@/lib/mesa';
import { diaDeNegocio } from './dia';
import {
  cuadrarPeriodo, inicioDelPeriodo, netoPorMetodo,
  type CuadreDelPeriodo, type Movimiento, type PedidoSinFilas, type ClaseMovimiento,
  propinaQueQueda,
} from './libro';

type Db = ReturnType<typeof createServiceClient>;

const cent = (n: number) => Math.round(n * 100) / 100;

/** El turno abierto (o el cierre a medias de antes de la 145). */
export interface TurnoAbierto {
  id: string;
  openedAt: string | null;
  openedByName: string | null;
  openingFloat: number;
  shiftLabel: string | null;
  /** Lo que se dejó contado con «Guardar y seguir después». */
  draft: {
    counts: Record<string, number>;
    notes: string | null;
    tips: unknown;
    savedAt: string;
  } | null;
}

export interface UltimoCierre {
  id: string;
  closedAt: string;
  cashierName: string | null;
  shiftLabel: string | null;
}

/** Un pedido cobrado en el turno, para la lista de «Cobros de este turno». */
export interface CobroDelTurno {
  orderId: string;
  orderNumber: string;
  /** «Mesa 4», «Para llevar · Ana», «Domicilio · Calle 5». */
  label: string;
  orderType: string;
  tableNumber: number | null;
  /** Cuándo entró el dinero (el primer cobro del periodo). */
  at: string;
  total: number;
  /** Neto por método de TODO el pedido, con sus correcciones. */
  neto: Record<string, number>;
  devuelto: number;
  /** Se le cambió el método de pago. */
  corregido: boolean;
  /** La mesa se reabrió: su cobro se compensó y volvió al salón. */
  reabierta: boolean;
  /** Se puede reabrir: mesa cerrada en este turno y la mesa sigue libre. */
  reabrible: boolean;
  /** Mesa liberada sin cobrar (no hay dinero que corregir). */
  sinCobrar: boolean;
}

/** Un pedido en línea por cobrar: en curso, o ya entregado sin cobro registrado. */
export interface PedidoPorCobrar {
  orderId: string;
  orderNumber: string;
  /** El saldo que falta cobrar. */
  total: number;
  status: string;
  /** El método que indicó el cliente: el que se propone al cobrar. */
  metodo: string;
  /** Ya se entregó: el dinero está en la mano de alguien, no en el cajón. */
  entregado: boolean;
}

export interface Pendientes {
  mesas: { tableNumber: number; label: string; pedidos: number; porCobrar: number }[];
  domicilios: PedidoPorCobrar[];
  paraLlevar: PedidoPorCobrar[];
  total: number;
}

export interface PropinaPorPersona {
  profileId: string | null;
  name: string;
  tables: number;
  amount: number;
}

export interface LecturaDelTurno {
  /** Revisión y corte previo de la lectura protegida; null sin la 166. */
  controlCaja: { revision: number; ultimoCierreId: string | null } | null;
  /** Día de negocio del turno (YYYY-MM-DD). */
  dia: string;
  desde: string;
  hasta: string;
  abierto: TurnoAbierto | null;
  ultimoCierre: UltimoCierre | null;
  cuadre: CuadreDelPeriodo;
  cobros: CobroDelTurno[];
  gastos: { id: string; concept: string; amount: number; paid_by: string | null; receipt_url: string | null; notes: string | null; created_at: string }[];
  gastosTotal: number;
  propinas: PropinaPorPersona[];
  propinasTotal: number;
  /** Propina ya cobrada en mesas que nadie ha liberado: se reparte en el
      turno en que se liberen, así que el cierre tiene que decirlo. */
  propinasEnMesas: number;
  pendientes: Pendientes;
  /** La 145 no ha corrido en esta base: no hay turnos ni correcciones. */
  sinMigracion: boolean;
}

/** El turno abierto. Lee también los DRAFT de antes de la 145. */
export async function turnoAbierto(db: Db, restaurantId: string): Promise<{ turno: TurnoAbierto | null; sinMigracion: boolean }> {
  const { data, error } = await db
    .from('cash_counts')
    .select('id, status, opened_at, opened_by_name, opening_float, shift_label, denomination_breakdown, notes, tips_distribution, draft_saved_at, created_at')
    .eq('restaurant_id', restaurantId)
    .in('status', ['OPEN', 'DRAFT'])
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) return { turno: null, sinMigracion: faltaLaMigracion(error) };
  const r = (data ?? [])[0] as Record<string, unknown> | undefined;
  if (!r) return { turno: null, sinMigracion: false };
  const guardado = (r.draft_saved_at as string | null) ?? (r.status === 'DRAFT' ? (r.created_at as string) : null);
  return {
    sinMigracion: false,
    turno: {
      id: r.id as string,
      openedAt: (r.opened_at as string | null) ?? null,
      openedByName: (r.opened_by_name as string | null) ?? null,
      openingFloat: Number(r.opening_float ?? 0),
      shiftLabel: (r.shift_label as string | null) ?? null,
      draft: guardado
        ? {
            counts: (r.denomination_breakdown as Record<string, number> | null) ?? {},
            notes: (r.notes as string | null) ?? null,
            tips: r.tips_distribution ?? null,
            savedAt: guardado,
          }
        : null,
    },
  };
}

/** El último corte cerrado (no anulado). */
export async function ultimoCierre(db: Db, restaurantId: string): Promise<UltimoCierre | null> {
  const { data, error } = await db
    .from('cash_counts')
    .select('id, closed_at, created_at, cashier_name, shift_label')
    .eq('restaurant_id', restaurantId)
    .eq('status', 'CLOSED')
    .order('closed_at', { ascending: false, nullsFirst: false })
    .limit(1);
  if (error) return null;
  const r = (data ?? [])[0] as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: r.id as string,
    closedAt: ((r.closed_at as string | null) ?? (r.created_at as string)),
    cashierName: (r.cashier_name as string | null) ?? null,
    shiftLabel: (r.shift_label as string | null) ?? null,
  };
}

type FilaPago = { id: string; order_id: string; method: string; amount: number | string; kind?: string | null; created_at: string; caja_registrado_en?: string | null };

/** Una lista de pedidos por trozos que caben en una dirección (los ids viajan en
    ella: con 250 el gateway local ya la rechaza), de cuatro en cuatro. */
async function porTrozos<T>(ids: string[], pedir: (trozo: string[]) => Promise<T[]>): Promise<T[]> {
  const trozos = Array.from({ length: Math.ceil(ids.length / 150) }, (_, i) => ids.slice(i * 150, (i + 1) * 150));
  const out: T[] = [];
  for (let i = 0; i < trozos.length; i += 4) out.push(...(await Promise.all(trozos.slice(i, i + 4).map(pedir))).flat());
  return out;
}

/** Las filas de `order_payments` de unos pedidos, cualquiera sea su fecha. */
export async function filasDePedidos(db: Db, restaurantId: string, orderIds: string[]): Promise<FilaPago[]> {
  if (orderIds.length === 0) return [];
  return porTrozos(orderIds, async (trozo) => {
    const out: FilaPago[] = [];
    for (let desde = 0; ; desde += 500) {
      let res = await db.from('order_payments').select('id, order_id, method, amount, kind, created_at')
        .eq('restaurant_id', restaurantId).in('order_id', trozo).order('id').range(desde, desde + 499);
      if (res.error && faltaLaColumna(res.error)) {
        res = await db.from('order_payments').select('id, order_id, method, amount, created_at')
          .eq('restaurant_id', restaurantId).in('order_id', trozo).order('id').range(desde, desde + 499) as typeof res;
      }
      if (res.error) throw new Error('No se pudo leer el libro de cobros: ' + res.error.message);
      const filas = (res.data ?? []) as FilaPago[];
      out.push(...filas);
      if (filas.length < 500) return out;
    }
  });
}

const aMovimiento = (f: FilaPago): Movimiento => ({
  id: f.id,
  orderId: f.order_id,
  method: f.method,
  amount: Number(f.amount),
  kind: ((f.kind as ClaseMovimiento | null) ?? 'PAYMENT'),
  at: f.caja_registrado_en ?? f.created_at,
});

type FilaPedido = {
  id: string; order_number: string | null; order_type: string; status: string;
  payment_method: string | null; total: number | string; tip: number | string | null;
  delivered_at: string | null; created_at: string; address: string | null;
  table_number?: number | null; customer_name: string | null; waiter_id: string | null;
  waiter?: { full_name: string | null } | null;
  caja_registrado_en?: string | null;
  /** Pedido de prueba del dueño (183): no queda por cobrar. */
  es_prueba?: boolean;
};

const COLS_PEDIDO = 'id, order_number, order_type, status, payment_method, total, tip, delivered_at, created_at, address, table_number, customer_name, waiter_id, waiter:profiles!orders_waiter_id_fkey(full_name), caja_registrado_en, es_prueba';

async function pedidos(db: Db, q: (cols: string) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>): Promise<FilaPedido[]> {
  let cols = COLS_PEDIDO;
  let res = await q(cols);
  if (res.error && faltaLaColumna(res.error)) { cols = cols.replace(', es_prueba', ''); res = await q(cols); }
  if (res.error && faltaLaColumna(res.error)) { cols = cols.replace(', caja_registrado_en', ''); res = await q(cols); }
  if (res.error && faltaLaColumna(res.error)) res = await q(cols.replace(', table_number', ''));
  if (res.error) throw new Error('No se pudieron leer los pedidos de caja: ' + (res.error.message ?? 'consulta fallida'));
  return ((res.data ?? []) as FilaPedido[]);
}

function etiqueta(o: FilaPedido): string {
  if (o.order_type === 'DINE_IN') return etiquetaDeMesa(o);
  const nombre = o.customer_name?.trim();
  if (o.order_type === 'DELIVERY') return nombre ? `A domicilio · ${nombre}` : 'A domicilio';
  return nombre ? `Para llevar · ${nombre}` : 'Para llevar';
}

/**
 * Todo el turno, leído de la base.
 *
 * `hasta` es ahora: el cierre fija `closed_at` a este mismo instante, así
 * que lo que se cobre un segundo después ya es del turno siguiente.
 */
export async function leerTurno(db: Db, opts: {
  restaurantId: string;
  timezone: string;
  corteMin: number;
  ahora?: Date;
}): Promise<LecturaDelTurno> {
  const { restaurantId, timezone, corteMin } = opts;
  const contexto = await db.rpc('leogin_contexto_caja', { p_restaurant: restaurantId, p_cambio: false });
  if (contexto.error && !faltaLaFuncion(contexto.error)) throw new Error('No se pudo leer la revisión de caja: ' + contexto.error.message);
  const control = contexto.error ? null : contexto.data as {
    revision: number; hasta: string; ultimoCierreId: string | null; ultimoCierreEn: string | null;
  } | null;
  const ahora = opts.ahora ?? new Date(control?.hasta ?? Date.now());

  const [{ turno, sinMigracion }, cierre] = await Promise.all([
    turnoAbierto(db, restaurantId),
    ultimoCierre(db, restaurantId),
  ]);

  const desde = inicioDelPeriodo({
    ultimoCierre: cierre ? new Date(cierre.closedAt) : null,
    abiertoEn: turno?.openedAt ? new Date(turno.openedAt) : null,
    ahora,
    timezone,
    corteMin,
  });
  // El inicio del día se incluye; un cierre (incluso a las 05:00) ya
  // contabilizó su instante. Conserva los seis decimales del corte SQL.
  const incluirDesde = !cierre || new Date(cierre.closedAt).getTime() < desde.getTime();
  const desdeIso = incluirDesde ? desde.toISOString() : cierre!.closedAt;
  const hastaIso = !opts.ahora && control ? control.hasta : ahora.toISOString();
  const dia = diaDeNegocio(turno?.openedAt ? new Date(turno.openedAt) : ahora, timezone, corteMin);

  /* El registro gestionado usa la marca SQL en la misma ventana de negocio.
     El corte previo conserva sus microsegundos y es exclusivo; el inicio
     del día sin corte en esa frontera es inclusivo. */
  const desdeGestionado = control?.ultimoCierreEn && new Date(control.ultimoCierreEn).getTime() >= desde.getTime()
    ? control.ultimoCierreEn : desdeIso;
  let circuito: { pagos: FilaPago[]; entregados: string[]; gastos: LecturaDelTurno['gastos'] } | null = null;
  if (control) {
    const res = await db.rpc('leogin_leer_periodo_caja_limites', { p_restaurant: restaurantId,
      p_desde: desdeIso, p_gestion_desde: desdeGestionado, p_hasta: hastaIso, p_incluir_desde: incluirDesde });
    if (res.error || !res.data) throw new Error(faltaLaFuncion(res.error)
      ? 'Falta la migración 168 para leer los límites del periodo de caja.'
      : 'No se pudo leer el periodo de caja: ' + (res.error?.message ?? 'sin resultado'));
    circuito = res.data;
  }
  let filasDelPeriodo: FilaPago[];
  if (circuito) filasDelPeriodo = circuito.pagos;
  else {
    const res = await porBloques<FilaPago>((a, b) => db.from('order_payments').select('id, order_id, method, amount, kind, created_at')
      .eq('restaurant_id', restaurantId).filter('created_at', incluirDesde ? 'gte' : 'gt', desdeIso).lte('created_at', hastaIso)
      .order('created_at').order('id').range(a, b));
    if (res.error) throw new Error('No se pudo leer el periodo legado: ' + res.error.message);
    filasDelPeriodo = res.data ?? [];
  }
  const entregados: FilaPedido[] = [];
  if (circuito) {
    entregados.push(...await porTrozos(circuito.entregados, (trozo) => pedidos(db, (cols) => db.from('orders').select(cols)
      .eq('restaurant_id', restaurantId).in('id', trozo))));
  } else entregados.push(...await pedidos(db, (cols) => porBloques((a, b) => db.from('orders').select(cols)
    .eq('restaurant_id', restaurantId).eq('status', 'DELIVERED')
    .filter('delivered_at', incluirDesde ? 'gte' : 'gt', desdeIso).lte('delivered_at', hastaIso)
    .order('delivered_at').order('id').range(a, b))));
  // El pedido de prueba del dueño (183) nunca es dinero (desde la 207 ni siquiera se entrega).
  for (let i = entregados.length - 1; i >= 0; i--) if (entregados[i].es_prueba) entregados.splice(i, 1);

  /* Un pedido entregado usa sus filas si tiene ALGUNA, de cuando sea: un
     domicilio que se entregó hoy y se cobró por partes ayer no puede contar
     dos veces. */
  const filasDeEntregados = await filasDePedidos(db, restaurantId, entregados.map((o) => o.id));
  const conFilas = new Set(filasDeEntregados.map((f) => f.order_id));
  const sinFilas: PedidoSinFilas[] = entregados
    .filter((o) => !conFilas.has(o.id))
    .map((o) => ({
      orderId: o.id,
      orderType: o.order_type,
      method: o.payment_method ?? 'CASH',
      total: Number(o.total ?? 0),
      at: o.caja_registrado_en ?? o.delivered_at as string,
    }));

  const movimientos = filasDelPeriodo.map(aMovimiento);
  const cuadre = cuadrarPeriodo(movimientos, sinFilas);

  /* ── 3. Los cobros, pedido por pedido ── */
  const idsConMovimiento = [...new Set(movimientos.map((m) => m.orderId))];
  const faltanDatos = idsConMovimiento.filter((id) => !entregados.some((o) => o.id === id));
  const otros = await porTrozos(faltanDatos, (trozo) => pedidos(db, (cols) => db
    .from('orders').select(cols).eq('restaurant_id', restaurantId).in('id', trozo)));
  const porId = new Map<string, FilaPedido>([...entregados, ...otros].map((o) => [o.id, o]));

  const todasLasFilas = await filasDePedidos(db, restaurantId, idsConMovimiento);
  const filasPorPedido = new Map<string, Movimiento[]>();
  for (const f of todasLasFilas) {
    const lista = filasPorPedido.get(f.order_id) ?? [];
    lista.push(aMovimiento(f));
    filasPorPedido.set(f.order_id, lista);
  }

  /* ¿Qué mesas están ocupadas ahora? Una mesa cobrada por error no se puede
     reabrir encima de otra cuenta. */
  const vivos = await pedidos(db, (cols) => porBloques((a, b) => db
    .from('orders')
    .select(cols)
    .eq('restaurant_id', restaurantId)
    .not('status', 'in', '("DELIVERED","CANCEL")')
    .gte('created_at', new Date(ahora.getTime() - 48 * 3600_000).toISOString())
    .order('created_at').order('id').range(a, b)));
  const mesasOcupadas = new Set(
    vivos.filter((o) => o.order_type === 'DINE_IN').map((o) => mesaDeFila(o)).filter((n): n is number => n != null),
  );

  const cobros: CobroDelTurno[] = [];
  for (const id of idsConMovimiento) {
    const o = porId.get(id);
    if (!o) continue;
    const filas = filasPorPedido.get(id) ?? [];
    const delPeriodo = movimientos.filter((m) => m.orderId === id);
    // Una devolución de un pedido cobrado otro día también es un movimiento
    // de este turno, pero su «cuándo» es el de la devolución.
    const at = delPeriodo.map((m) => m.at).sort()[0] ?? o.delivered_at ?? o.created_at;
    const cerroAqui = entregados.some((entregado) => entregado.id === o.id);
    const reabierta = filas.some((f) => f.kind === 'REOPEN');
    const mesa = mesaDeFila(o);
    cobros.push({
      orderId: id,
      orderNumber: o.order_number ?? '',
      label: etiqueta(o),
      orderType: o.order_type,
      tableNumber: mesa,
      at,
      total: Number(o.total ?? 0),
      neto: netoPorMetodo(filas),
      devuelto: cent(-filas.filter((f) => f.kind === 'REFUND').reduce((s, f) => s + f.amount, 0)),
      corregido: filas.some((f) => f.kind === 'METHOD_FIX'),
      reabierta,
      reabrible: o.order_type === 'DINE_IN' && cerroAqui && !reabierta && mesa != null && !mesasOcupadas.has(mesa)
        && filas.some((f) => f.kind === 'TABLE_CLOSE' || f.kind === 'PAYMENT'),
      sinCobrar: false,
    });
  }
  /* Un pedido en línea entregado sin cobro no es un cobro de este turno:
     sale en «Sin cobrar todavía» (punto 6). Aquí solo quedan las mesas
     liberadas sin cobrar. */
  for (const p of sinFilas) {
    const o = porId.get(p.orderId);
    if (!o || o.order_type !== 'DINE_IN') continue;
    const mesa = mesaDeFila(o);
    cobros.push({
      orderId: o.id,
      orderNumber: o.order_number ?? '',
      label: etiqueta(o),
      orderType: o.order_type,
      tableNumber: mesa,
      at: p.at,
      total: Number(o.total ?? 0),
      neto: {},
      devuelto: 0,
      corregido: false,
      reabierta: false,
      reabrible: false,
      sinCobrar: true,
    });
  }
  cobros.sort((a, b) => (a.at < b.at ? 1 : -1));

  /* ── 4. Gastos del periodo, todavía sin atar a ningún corte ── */
  let gastos: LecturaDelTurno['gastos'] = [];
  if (circuito) gastos = circuito.gastos.map((g) => ({ ...g, amount: Number(g.amount) }));
  else {
    const { data, error } = await db.from('cash_expenses')
      .select('id, concept, amount, paid_by, receipt_url, notes, created_at')
      .eq('restaurant_id', restaurantId).is('cash_count_id', null).filter('created_at', incluirDesde ? 'gte' : 'gt', desdeIso)
      .lte('created_at', hastaIso).order('created_at');
    if (error) throw new Error('No se pudieron leer los gastos de caja: ' + error.message);
    gastos = (data ?? []).map((g) => ({ ...g, amount: Number(g.amount) })) as typeof gastos;
  }

  /* ── 5. Propinas de lo que se cerró en el periodo ──
     La propina va dentro del total del pedido, así que entra al cajón
     cuando se cobra el pedido: se reparte la de los pedidos cerrados en
     este turno. */
  const porMesero = new Map<string, { name: string; tables: Set<string>; amount: number }>();
  let propinasTotal = 0;
  const devueltoPorPedido = new Map<string, number>();
  for (const f of filasDeEntregados) {
    if (f.kind === 'REFUND') devueltoPorPedido.set(f.order_id, cent((devueltoPorPedido.get(f.order_id) ?? 0) - Number(f.amount)));
  }
  for (const o of entregados) {
    const monto = propinaQueQueda(Number(o.tip ?? 0), Number(o.total ?? 0), devueltoPorPedido.get(o.id) ?? 0);
    if (!(monto > 0)) continue;
    if (o.order_type === 'DINE_IN' && !conFilas.has(o.id)) continue; // liberada sin cobrar
    propinasTotal = cent(propinasTotal + monto);
    const key = o.waiter_id ?? '__casa__';
    const prev = porMesero.get(key) ?? {
      name: o.waiter?.full_name ?? (o.waiter_id ? 'Mesero' : 'Sin mesero (pedidos en línea)'),
      tables: new Set<string>(),
      amount: 0,
    };
    prev.amount = cent(prev.amount + monto);
    if (o.address) prev.tables.add(o.address);
    porMesero.set(key, prev);
  }
  const propinas: PropinaPorPersona[] = [...porMesero.entries()]
    .map(([key, v]) => ({ profileId: key === '__casa__' ? null : key, name: v.name, tables: v.tables.size, amount: v.amount }))
    .sort((a, b) => b.amount - a.amount);

  /* ── 6. Lo que queda sin cobrar ── */
  /* Se lee lo pagado de TODO lo vivo, no solo de las mesas: en mostrador se
     cobra antes de preparar, y un para llevar ya pagado que espera en cocina
     no es dinero pendiente. */
  /* Y los entregados sin cobro de la última semana (auditoría 26-nov):
     entregar ya no cobra, así que el dinero sigue pendiente hasta que
     alguien lo registre. Más atrás que una semana ya no es «del turno». */
  const entregadosRecientes = (await pedidos(db, (cols) => porBloques((a, b) => db.from('orders').select(cols)
    .eq('restaurant_id', restaurantId).eq('status', 'DELIVERED').neq('order_type', 'DINE_IN')
    .gte('delivered_at', new Date(ahora.getTime() - 7 * 24 * 3600_000).toISOString())
    .order('delivered_at').order('id').range(a, b)))).filter((o) => !o.es_prueba && Number(o.total ?? 0) > 0);
  const pagadoVivo = await filasDePedidos(db, restaurantId, [...vivos, ...entregadosRecientes].map((o) => o.id));
  const pagadoPorPedido = new Map<string, number>();
  for (const f of pagadoVivo) {
    if (f.kind === 'REFUND') continue;
    pagadoPorPedido.set(f.order_id, cent((pagadoPorPedido.get(f.order_id) ?? 0) + Number(f.amount)));
  }

  let propinasEnMesas = 0;
  for (const o of vivos) {
    const total = Number(o.total ?? 0);
    if (o.es_prueba || o.order_type !== 'DINE_IN' || !(total > 0)) continue;
    if (total - (pagadoPorPedido.get(o.id) ?? 0) > 0.004) continue;
    propinasEnMesas = cent(propinasEnMesas + Number(o.tip ?? 0));
  }

  const mesas = new Map<number, { tableNumber: number; label: string; pedidos: number; porCobrar: number }>();
  const domicilios: Pendientes['domicilios'] = [];
  const paraLlevar: Pendientes['paraLlevar'] = [];
  for (const o of [...vivos, ...entregadosRecientes]) {
    if (o.es_prueba) continue;
    const total = Number(o.total ?? 0);
    if (o.order_type === 'DINE_IN') {
      const n = mesaDeFila(o);
      if (n == null) continue;
      const m = mesas.get(n) ?? { tableNumber: n, label: etiquetaDeMesa(o), pedidos: 0, porCobrar: 0 };
      m.pedidos += 1;
      m.porCobrar = cent(m.porCobrar + Math.max(0, total - (pagadoPorPedido.get(o.id) ?? 0)));
      mesas.set(n, m);
    } else {
      const saldo = cent(Math.max(0, total - (pagadoPorPedido.get(o.id) ?? 0)));
      if (total > 0 && saldo <= 0.004) continue;
      if (o.status === 'DELIVERED' && saldo <= 0.004) continue;
      const fila: PedidoPorCobrar = {
        orderId: o.id, orderNumber: o.order_number ?? '', total: total > 0 ? saldo : total, status: o.status,
        metodo: (o.payment_method ?? 'CASH').toUpperCase(), entregado: o.status === 'DELIVERED',
      };
      if (o.order_type === 'DELIVERY') domicilios.push(fila);
      else paraLlevar.push(fila);
    }
  }
  /* Una mesa ya pagada que sigue ocupada (falta servir, limpiar o liberar)
     no es dinero pendiente: con saldo Q0.00 aparecía en «Sin cobrar
     todavía» y el cierre preguntaba por ella (CAJA-01). */
  const listaMesas = [...mesas.values()].filter((m) => m.porCobrar > 0.004).sort((a, b) => a.tableNumber - b.tableNumber);
  const pendientes: Pendientes = {
    mesas: listaMesas,
    domicilios,
    paraLlevar,
    total: cent(
      listaMesas.reduce((s, m) => s + m.porCobrar, 0)
      + domicilios.reduce((s, d) => s + d.total, 0)
      + paraLlevar.reduce((s, d) => s + d.total, 0),
    ),
  };

  return {
    controlCaja: control ? { revision: control.revision, ultimoCierreId: control.ultimoCierreId } : null,
    dia,
    desde: desdeIso,
    hasta: hastaIso,
    abierto: turno,
    ultimoCierre: cierre,
    cuadre,
    cobros,
    gastos,
    gastosTotal: cent(gastos.reduce((s, g) => s + g.amount, 0)),
    propinas,
    propinasTotal,
    propinasEnMesas,
    pendientes,
    sinMigracion,
  };
}

/** ¿Hay algo sin cobrar que el cierre deba avisar? */
export function hayPendientes(p: Pendientes): boolean {
  return p.mesas.length + p.domicilios.length + p.paraLlevar.length > 0;
}
