/* ============================================================
   COLA LOCAL DE PEDIDOS PENDIENTES (Fase 1 — offline/mala señal)
   ------------------------------------------------------------
   Cuando el checkout no logra hablarle al servidor (sin conexión o la
   llamada falla a nivel de red), el pedido se guarda aquí con su
   `clientId` estable en vez de perderse. checkout-form.tsx reintenta
   enviarlo (evento 'online' + temporizador de respaldo) usando el MISMO
   clientId — el servidor (ver migración 061 y `createOrder`) es
   idempotente por ese id, así que reintentar nunca duplica el pedido.
   Igual que customer-local.ts: tolerante a fallos, nunca rompe si
   localStorage no existe.

   PERO no promete lo que no logró (auditoría 2026-11-03, ficha 0.11 /
   T02). `saveQueuedOrder` antes se tragaba el fallo: con el
   almacenamiento lleno o bloqueado, la pantalla decía «tu pedido se
   guardó» y el pedido solo vivía en memoria. Ahora devuelve si de verdad
   quedó escrito (y lo comprueba leyéndolo de vuelta), para que quien lo
   llama diga «No se guardó en este aparato» y ofrezca qué hacer.
   ============================================================ */

export interface QueuedOrder {
  clientId: string;
  /** El mismo objeto que checkout-form arma para `createOrder` (sin parsear). */
  payload: unknown;
  queuedAt: string; // ISO
  /** Total del pedido — solo para mostrarlo en "Mis pedidos" si se confirma en background. */
  total?: number;
  /** Resumen congelado del checkout (`PendingSnapshot`). Con él, quien
      vuelve ve su pedido en espera en pantalla en vez de que se reintente
      a escondidas (auditoría de lanzamiento 2026-11-23, LZ-02). */
  snapshot?: unknown;
}

/* ── Un pedido guardado sin señal caduca ─────────────────────────────
   Quien se quedó sin señal, cerró y comió en otro lado abría la carta al
   día siguiente y el pedido de ayer entraba solo a cocina. Pasado este
   tiempo ya no se manda: vuelve a la pantalla para confirmarlo otra vez.
   Lo decide el servidor, que primero mira si ese mismo pedido ya había
   entrado. Al mesero se le da el turno entero: sus comandas hay que
   cobrarlas aunque la señal tarde horas. */
export const ESPERA_MAXIMA_COMENSAL_MIN = 30;
export const ESPERA_MAXIMA_MESERO_MIN = 12 * 60;

/** El pedido con los minutos que lleva esperando, para reenviarlo. */
export function conEspera(payload: unknown, desde: string | null, ahora = Date.now()): unknown {
  const inicio = desde ? Date.parse(desde) : NaN;
  if (!Number.isFinite(inicio) || !payload || typeof payload !== 'object') return payload;
  return { ...payload, minutosEnEspera: Math.max(0, Math.round((ahora - inicio) / 60_000)) };
}

/** ¿Pasó la media hora en la que un pedido guardado todavía sale solo? Uno
    programado trae su hora: ese no caduca aquí. */
export function pasoLaEspera(order: QueuedOrder, ahora = Date.now()): boolean {
  if ((order.payload as { programadoPara?: unknown } | null)?.programadoPara) return false;
  const desde = Date.parse(order.queuedAt);
  return Number.isFinite(desde) && ahora - desde > ESPERA_MAXIMA_COMENSAL_MIN * 60_000;
}

/** El pedido en espera que se retoma en pantalla al volver: el más reciente
    que trae su resumen. Los de antes (sin resumen) siguen el camino viejo. */
export function pedidoParaRetomar(list: QueuedOrder[]): QueuedOrder | null {
  const conResumen = list.filter((o) => o.snapshot && typeof o.snapshot === 'object');
  if (conResumen.length === 0) return null;
  return conResumen.reduce((a, b) => (Date.parse(b.queuedAt) > Date.parse(a.queuedAt) ? b : a));
}

/* ── ¿El pedido en espera es el carrito que sigue en el aparato? (H113) ──
   En el kiosko el pedido en espera no se retomaba en pantalla («el aparato
   es de todos»): se reenviaba a escondidas y, si entraba, el carrito
   seguía lleno, listo para confirmarlo OTRA vez con otra clave (dos
   pedidos por Q80 de una sola sopa). Si el carrito guardado es justo el
   de ese pedido, es de la misma persona: se retoma como en la carta. */
interface LineaComparable {
  productId?: unknown;
  quantity?: unknown;
  options?: unknown;
  note?: unknown;
  rewardId?: unknown;
}

/** Qué platillo es, sin contar cuántos. */
function firmaDePlatillo(l: LineaComparable): string {
  const opciones = (Array.isArray(l.options) ? l.options : [])
    .map((o: { groupId?: unknown; choiceId?: unknown; variantId?: unknown } | null) =>
      `${String(o?.groupId ?? '')}:${String(o?.choiceId ?? '')}:${String(o?.variantId ?? '')}`)
    .sort()
    .join('|');
  const nota = typeof l.note === 'string' ? l.note.trim().slice(0, 140) : '';
  return `${String(l.productId ?? '')}#${opciones}#${nota}`;
}

function firmaDeLineas(lineas: readonly LineaComparable[]): string {
  return JSON.stringify(lineas.map((l) => `${firmaDePlatillo(l)}#${Number(l.quantity) || 0}`).sort());
}

/** Lo que queda en el carrito sin lo que ya va en ese pedido. Quien agregó
    algo mientras esperaba la señal conserva solo eso: vaciarlo todo se lo
    perdía, y dejarlo entero permitía pedir dos veces lo mismo. */
export function sinLoPedido<T extends LineaComparable & { quantity: number }>(carrito: readonly T[], payload: unknown): T[] {
  const p = (payload ?? {}) as { items?: unknown; rewardLines?: unknown };
  const pedidas = new Map<string, number>();
  for (const l of (Array.isArray(p.items) ? p.items : []) as LineaComparable[]) {
    const firma = firmaDePlatillo(l);
    pedidas.set(firma, (pedidas.get(firma) ?? 0) + (Number(l.quantity) || 0));
  }
  const premios = new Set(((Array.isArray(p.rewardLines) ? p.rewardLines : []) as LineaComparable[]).map((l) => l.rewardId));
  return carrito.flatMap((l) => {
    if (l.rewardId) return premios.has(l.rewardId) ? [] : [l];
    const firma = firmaDePlatillo(l);
    const quitar = Math.min(l.quantity, pedidas.get(firma) ?? 0);
    if (quitar > 0) pedidas.set(firma, pedidas.get(firma)! - quitar);
    return l.quantity > quitar ? [{ ...l, quantity: l.quantity - quitar }] : [];
  });
}

/** ¿Las líneas del pedido en espera son las mismas que las del carrito?
    Solo cuentan los platillos (las recompensas viajan aparte). */
export function esElMismoCarrito(payload: unknown, carrito: readonly LineaComparable[]): boolean {
  const lineas = (payload as { items?: unknown } | null)?.items;
  if (!Array.isArray(lineas) || lineas.length === 0) return false;
  const propios = carrito.filter((l) => !l.rewardId);
  if (propios.length === 0) return false;
  return firmaDeLineas(lineas as LineaComparable[]) === firmaDeLineas(propios);
}

/** 'waiter' usa una clave de localStorage separada de 'customer' — el panel
    de mesero vive en el mismo origen que el catálogo (mismo subdominio), así
    que sin esto su cola podría chocar con la del comensal en un dispositivo
    que usara ambos. */
type QueueScope = 'customer' | 'waiter';

const queueKey = (restaurantId: string, scope: QueueScope) =>
  scope === 'waiter' ? `waiter-order-queue-${restaurantId}` : `order-queue-${restaurantId}`;

export function getQueuedOrders(restaurantId: string, scope: QueueScope = 'customer'): QueuedOrder[] {
  try {
    const raw = localStorage.getItem(queueKey(restaurantId, scope));
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return (list as Partial<QueuedOrder>[]).filter(
      (o) => typeof o?.clientId === 'string' && o.payload !== undefined,
    ) as QueuedOrder[];
  } catch {
    return [];
  }
}

/** Por qué no se pudo guardar: lleno (cuota) o bloqueado (modo privado,
    permisos, sin almacenamiento). Cambia lo que se le dice a la persona. */
export type MotivoNoGuardado = 'lleno' | 'bloqueado';

export type GuardadoEnCola = { ok: true } | { ok: false; motivo: MotivoNoGuardado };

function motivoDelFallo(e: unknown): MotivoNoGuardado {
  const { name, code } = (e ?? {}) as { name?: string; code?: number };
  // Chrome/Safari: QuotaExceededError (código 22); Firefox antiguo: 1014.
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014) {
    return 'lleno';
  }
  return 'bloqueado';
}

/**
 * Guarda (o reemplaza, por `clientId`) el pedido en la cola del aparato.
 * `ok: true` solo si al leerla de vuelta el pedido está ahí.
 */
export function saveQueuedOrder(restaurantId: string, order: QueuedOrder, scope: QueueScope = 'customer'): GuardadoEnCola {
  try {
    const list = [
      order,
      ...getQueuedOrders(restaurantId, scope).filter((o) => o.clientId !== order.clientId),
    ];
    localStorage.setItem(queueKey(restaurantId, scope), JSON.stringify(list));
    const quedo = getQueuedOrders(restaurantId, scope).some((o) => o.clientId === order.clientId);
    return quedo ? { ok: true } : { ok: false, motivo: 'bloqueado' };
  } catch (e) {
    return { ok: false, motivo: motivoDelFallo(e) };
  }
}

/** La causa, dicha para quien la lee (comensal o mesero). */
export function causaNoGuardado(motivo: MotivoNoGuardado): string {
  return motivo === 'lleno'
    ? 'la memoria del navegador está llena'
    : 'este navegador no deja guardar datos (modo privado o permisos)';
}

export function removeQueuedOrder(restaurantId: string, clientId: string, scope: QueueScope = 'customer'): void {
  try {
    const list = getQueuedOrders(restaurantId, scope).filter((o) => o.clientId !== clientId);
    if (list.length > 0) {
      localStorage.setItem(queueKey(restaurantId, scope), JSON.stringify(list));
    } else {
      localStorage.removeItem(queueKey(restaurantId, scope));
    }
  } catch {}
}
