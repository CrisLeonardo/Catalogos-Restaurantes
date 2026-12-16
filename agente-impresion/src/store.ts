// Almacén local del hub (Fase 2 offline): snapshot del menú + cola de
// pedidos tomados sin conexión. Un archivo JSON en disco — no SQLite: el
// volumen de datos es mínimo (el menú de un restaurante, unos pocos
// pedidos pendientes a la vez) y evita el riesgo de empaquetar un módulo
// nativo (better-sqlite3) o depender de una flag experimental (node:sqlite)
// dentro del .exe armado con Node SEA (ver build-exe.mjs).

import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { installDir } from './setup.ts';
import { logger } from './logger.ts';

export interface MenuCategory {
  id: string;
  name: string;
  icon: string | null;
  sort_order: number;
  /** Estación donde se prepara (M-07). Ausente en nubes anteriores. */
  station_id?: string | null;
}

/** Dónde se hace la comida: Cocina, Barra, Parrilla (M-07, migración 130).
    Ausente en nubes anteriores y donde la migración no ha corrido — y en
    ese caso todo sale por `kitchenTarget`, como toda la vida. */
export interface MenuStation {
  id: string;
  name: string;
  target: string | null;
  sort_order: number;
  is_default: boolean;
}

// Mismo shape que PUBLIC_PRODUCT_COLUMNS en plataforma/src/lib/db/menu.ts.
export interface MenuProduct {
  id: string;
  category_id: string;
  name: string;
  price: number;
  is_available: boolean;
  options: unknown;
  /** Anulación por producto, por encima de la de su categoría (M-07). */
  station_id?: string | null;
}

export type PendingOrderStatus = 'pending' | 'failed' | 'synced';

/** Datos ya resueltos (nombres y opciones legibles) para mostrar el pedido en
    el KDS local — se calculan al aceptar el pedido (order-intake.ts), cuando
    el snapshot de menú con el que se validó sigue a mano. */
export interface KdsDisplay {
  customerName: string;
  orderType: string;
  address: string | null;
  notes: string | null;
  total: number;
  items: { name: string; quantity: number; options: string[] }[];
}

export interface PendingOrder {
  /** UUID estable — el mismo que se manda a place_order (idempotente). */
  clientId: string;
  /** Payload completo, con la misma forma que createOrderSchema. */
  payload: unknown;
  orderNumber: string;
  status: PendingOrderStatus;
  error?: string;
  createdAt: string;
  /** Número real de la nube (ORD-…) una vez sincronizado. */
  syncedOrderNumber?: string;
  /** Marcado "listo" en el KDS local — solo presentación, no afecta el sync. */
  kdsDoneAt?: string;
  display?: KdsDisplay;
}

export interface MenuSnapshot {
  categories: MenuCategory[];
  products: MenuProduct[];
  restaurantName: string;
  /** Destino de cocina de siempre. Desde la migración 130 es el ESPEJO del
      de la estación principal, así que sigue siendo la respuesta correcta
      cuando no se puede repartir. */
  kitchenTarget: string | null;
  /** M-07. Opcional a propósito: sin ellas se imprime como siempre. */
  stations?: MenuStation[];
}

/** PIN de operador cacheado (login sin conexión, ver PLAN_LOGIN_STAFF_PIN.md).
    hash+salt únicamente — nunca el PIN en claro, ni en la nube ni aquí. */
export interface CachedStaffPin {
  profileId: string;
  fullName: string | null;
  permissions: string[] | null;
  pinHash: string;
  pinSalt: string;
}

/** Certificado wildcard + hostname propio para el HTTPS del hub
    (migración 064, ARQUITECTURA_OFFLINE.md §8.1). Lo entrega la nube por
    /api/agent/hub-cert cuando el poll anuncia un certSha256 distinto. */
export interface HubTls {
  hostname: string;
  port: number;
  certPem: string;
  keyPem: string;
  expiresAt: string;
  certSha256: string;
}

interface StoreData {
  menu: MenuSnapshot | null;
  menuSyncedAt: string | null;
  pendingOrders: PendingOrder[];
  /** Token propio del hub para autenticar POST /orders (migración 063).
      Se genera una sola vez y se persiste — así sobrevive a reinicios. */
  hubOrderToken: string | null;
  tls: HubTls | null;
  /** Cache de PINs de operador (login sin conexión), sincronizado igual que
      `menu` desde /api/agent/staff-pins. */
  staffPins: CachedStaffPin[];
}

function empty(): StoreData {
  return { menu: null, menuSyncedAt: null, pendingOrders: [], hubOrderToken: null, tls: null, staffPins: [] };
}

/** El almacén no se pudo leer o escribir. Se LANZA en vez de callarse:
    tratar un fallo de lectura como «archivo vacío» hacía que la siguiente
    escritura (refrescar la carta, generar el token) guardara una cola
    vacía y se perdieran en bloque los pedidos pendientes (auditoría
    externa H84, 2026-12-16); y tragarse un fallo de escritura hacía que
    el hub confirmara un pedido que no había guardado (H1). Quien recibe
    este error responde «no se pudo» y el navegador conserva su copia. */
export class StoreUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoreUnavailableError';
  }
}

/** En Windows el antivirus o un respaldo pueden tener el archivo ocupado
    unos milisegundos (EBUSY/EPERM): se reintenta antes de rendirse. */
const READ_ATTEMPTS = 4;
const READ_RETRY_MS = 50;

function pauseSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function storeDir(): string {
  const dir = installDir();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

function storePath(): string {
  return join(storeDir(), 'hub-store.json');
}

function parse(raw: string): StoreData {
  const parsed = JSON.parse(raw) as Partial<StoreData>;
  return {
    menu: parsed.menu ?? null,
    menuSyncedAt: parsed.menuSyncedAt ?? null,
    pendingOrders: Array.isArray(parsed.pendingOrders) ? parsed.pendingOrders : [],
    hubOrderToken: parsed.hubOrderToken ?? null,
    tls: parsed.tls ?? null,
    staffPins: Array.isArray(parsed.staffPins) ? parsed.staffPins : [],
  };
}

/** Solo «el archivo no existe» equivale a un almacén vacío (primera vez).
    Un archivo ocupado o ilegible NO: se reintenta y, si sigue, se lanza
    StoreUnavailableError para que nadie escriba encima una cola vacía. */
function load(): StoreData {
  const path = storePath();
  let lastError: unknown = null;
  let raw: string | null = null;
  for (let attempt = 0; attempt < READ_ATTEMPTS; attempt++) {
    if (attempt > 0) pauseSync(READ_RETRY_MS);
    try {
      raw = readFileSync(path, 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return empty();
      lastError = e;
      continue;
    }
    try {
      return parse(raw);
    } catch (e) {
      // Puede ser una lectura cruzada con el reemplazo del archivo:
      // se vuelve a leer antes de darlo por dañado.
      lastError = e;
    }
  }

  if (raw === null) {
    const motivo = (lastError as Error | null)?.message ?? 'error desconocido';
    logger.warn('No se pudo leer el almacén del hub:', motivo);
    throw new StoreUnavailableError(`No se pudo leer el almacén del hub: ${motivo}`);
  }

  // El archivo se lee pero no es JSON válido (disco dañado o editado a
  // mano). Bloquear el hub para siempre sería peor: se aparta una copia
  // íntegra para recuperarla a mano y se arranca de cero. Si ni siquiera
  // la copia se puede hacer, se lanza: no se pisa nada sin respaldo.
  const copia = `${path}.danado-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  try {
    copyFileSync(path, copia);
  } catch (e) {
    throw new StoreUnavailableError(`Almacén del hub dañado y sin copia posible: ${(e as Error).message}`);
  }
  logger.error(`El almacén del hub estaba dañado; copia apartada en ${copia}. Se empieza de cero.`);
  // Se deja ya un almacén limpio: si no, cada lectura (la cocina de respaldo
  // consulta cada pocos segundos) apartaría otra copia del mismo archivo.
  const limpio = empty();
  save(limpio);
  return limpio;
}

/** Los pedidos sincronizados/fallidos se conservan un tiempo para el KDS
    local y para inspección; después se podan (los 'pending' nunca — deben
    sincronizar sí o sí). */
const RETAIN_MS = 48 * 60 * 60 * 1000;

function prune(orders: PendingOrder[]): PendingOrder[] {
  const cutoff = Date.now() - RETAIN_MS;
  return orders.filter((o) => {
    if (o.status === 'pending') return true;
    const ref = new Date(o.kdsDoneAt ?? o.createdAt).getTime();
    return !Number.isFinite(ref) || ref > cutoff;
  });
}

/** Escritura atómica: a .tmp y luego rename — evita dejar el archivo a medias.
    Si falla, LANZA: quien llama decide (ver StoreUnavailableError). */
function save(data: StoreData): void {
  const path = storePath();
  const tmp = `${path}.tmp`;
  try {
    data.pendingOrders = prune(data.pendingOrders);
    writeFileSync(tmp, JSON.stringify(data), 'utf8');
    renameSync(tmp, path);
  } catch (e) {
    const motivo = (e as Error).message;
    logger.warn('No se pudo guardar el store del hub:', motivo);
    throw new StoreUnavailableError(`No se pudo guardar el almacén del hub: ${motivo}`);
  }
}

export function getMenuSnapshot(): StoreData['menu'] {
  return load().menu;
}

export function saveMenuSnapshot(menu: StoreData['menu']): void {
  const data = load();
  data.menu = menu;
  data.menuSyncedAt = new Date().toISOString();
  save(data);
}

export function getStaffPins(): CachedStaffPin[] {
  return load().staffPins;
}

export function saveStaffPins(staffPins: CachedStaffPin[]): void {
  const data = load();
  data.staffPins = staffPins;
  save(data);
}

export function getPendingOrders(): PendingOrder[] {
  return load().pendingOrders;
}

export function enqueuePendingOrder(order: PendingOrder): void {
  const data = load();
  data.pendingOrders = [...data.pendingOrders.filter((o) => o.clientId !== order.clientId), order];
  save(data);
}

/** Sincronizado con la nube: se conserva (el KDS local lo sigue mostrando
    hasta que cocina lo marque listo), pero ya no se reenvía. */
export function markPendingOrderSynced(clientId: string, syncedOrderNumber?: string): void {
  const data = load();
  const order = data.pendingOrders.find((o) => o.clientId === clientId);
  if (order) {
    order.status = 'synced';
    if (syncedOrderNumber) order.syncedOrderNumber = syncedOrderNumber;
    save(data);
  }
}

/** Pedidos para el KDS local: los no marcados "listo", más viejos primero. */
export function getKdsOrders(): PendingOrder[] {
  return load()
    .pendingOrders.filter((o) => !o.kdsDoneAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function markOrderKdsDone(clientId: string): boolean {
  const data = load();
  const order = data.pendingOrders.find((o) => o.clientId === clientId);
  if (!order) return false;
  order.kdsDoneAt = new Date().toISOString();
  save(data);
  return true;
}

export function markPendingOrderFailed(clientId: string, error: string): void {
  const data = load();
  const order = data.pendingOrders.find((o) => o.clientId === clientId);
  if (order) {
    order.status = 'failed';
    order.error = error;
    save(data);
  }
}

export function getHubTls(): HubTls | null {
  return load().tls;
}

export function saveHubTls(tls: HubTls): void {
  const data = load();
  data.tls = tls;
  save(data);
}

/** Token que POST /orders exige (migración 063). Se genera al primer uso y
    queda fijo — se reporta al cloud en cada heartbeat (ver agent.ts) para
    que checkout/mesero lo reciban y lo manden de vuelta al hub. */
export function getHubOrderToken(): string {
  const data = load();
  if (data.hubOrderToken) return data.hubOrderToken;
  const token = randomBytes(24).toString('hex');
  data.hubOrderToken = token;
  save(data);
  return token;
}
