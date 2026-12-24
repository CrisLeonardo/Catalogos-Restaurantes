/* ============================================================
   PEDIDO ENTRE AMIGOS (plan 2026-12-23, etapa 4 · migración 223)
   ------------------------------------------------------------
   Reglas puras, sin navegador ni base. Quien abre el pedido manda un
   enlace (`?g=k7m2xp4a`), cada quien pone lo suyo desde su teléfono y al
   restaurante le llega UN pedido separado por nombre. Quien lo abrió le
   paga todo al restaurante; aquí se calcula cuánto le debe cada quien.
   ============================================================ */

import type { CartItem, CartItemOption, OrderStatus } from '@/types';

/** Cuántas letras de un nombre caben en la comanda y en el papel. */
export const PERSONA_MAX = 24;
/** Platillos distintos que puede poner una persona. */
export const LINEAS_POR_PERSONA = 30;

const CODIGO = /^[2-9a-hjkmnp-z]{8}$/;
const LETRAS = '23456789abcdefghjkmnpqrstuvwxyz';

export function esCodigoGrupo(x: unknown): x is string {
  return typeof x === 'string' && CODIGO.test(x);
}

/** Un código nuevo; `azar` entrega un entero menor que el que recibe. */
export function nuevoCodigoGrupo(azar: (menorQue: number) => number): string {
  let c = '';
  for (let i = 0; i < 8; i++) c += LETRAS[azar(LETRAS.length)];
  return c;
}

/** «  Ana   Lucía » → «Ana Lucía», con el largo que cabe en el papel. */
export function limpiarPersona(x: string): string {
  return x.replace(/\s+/g, ' ').trim().slice(0, PERSONA_MAX).trim();
}

/** Con qué nombre sale quien paga: el primero que escribió. */
export function primerNombre(nombre: string): string {
  return limpiarPersona(limpiarPersona(nombre).split(' ')[0] ?? '');
}

const igual = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;

/** El nombre tal cual, o «Beto 2» si ya hay alguien que se llama así. */
export function personaLibre(nombre: string, ocupados: readonly string[]): string {
  const libre = (n: string) => !ocupados.some((o) => igual(o, n));
  if (libre(nombre)) return nombre;
  for (let i = 2; ; i++) {
    const n = `${nombre.slice(0, PERSONA_MAX - 3).trim()} ${i}`;
    if (libre(n)) return n;
  }
}

/* ── La hora ───────────────────────────────────────────────── */

function partes(iso: string, zona: string): { h: string; m: string } {
  const p = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: zona }).formatToParts(new Date(iso));
  const de = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { h: de('hour'), m: de('minute') };
}

/** «12:30», «1:00» en la hora del restaurante. */
export function horaCorta(iso: string, zona: string): string {
  const { h, m } = partes(iso, zona);
  return `${h}:${m}`;
}

/** «las 12:30», «la 1:00»: para decir «hasta las 12:30». */
export function conArticulo(iso: string, zona: string): string {
  const { h, m } = partes(iso, zona);
  return `${h === '1' ? 'la' : 'las'} ${h}:${m}`;
}

const CINCO = 5 * 60_000;

/** Las tres horas que se ofrecen: dentro de unos 15 minutos, 30 y una hora,
    siempre en múltiplos de cinco («12:20», no «12:18»). */
export function horasParaCerrar(ahora: number): string[] {
  return [15, 30, 60].map((min) => new Date(Math.ceil((ahora + min * 60_000) / CINCO) * CINCO).toISOString());
}

/* ── Lo que ve cada teléfono ───────────────────────────────── */

export type EstadoGrupo = 'abierto' | 'enviando' | 'enviado' | 'cancelado';

/** Un platillo del pedido, con lo que la pantalla necesita para pintarlo. */
export interface LineaGrupo {
  lineId: string;
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image_url: string | null;
  options?: CartItemOption[];
  note?: string;
}

export interface ParteGrupo {
  id: string;
  persona: string;
  esAnfitrion: boolean;
  items: LineaGrupo[];
}

export interface VistaGrupo {
  codigo: string;
  /** Quién lo abrió, con el nombre que ve el grupo. */
  anfitrion: string;
  soyAnfitrion: boolean;
  cierraAt: string;
  /** Ya pasó la hora, con el reloj del servidor. */
  vencido: boolean;
  estado: EstadoGrupo;
  version: number;
  /** Lo de este teléfono; null si todavía no ha puesto nada. */
  mia: { persona: string; rev: number; items: LineaGrupo[] } | null;
  /** Lo de todos. Solo lo recibe quien paga. */
  partes: ParteGrupo[];
  /** Cómo va el pedido, cuando ya se envió. `mio` solo lo recibe quien paga:
      es su pedido, con el enlace para seguirlo. */
  pedido: { estado: OrderStatus; conEnvio: boolean; mio?: { token: string; orderNumber: string; total: number; createdAt: string } } | null;
}

/** Lo que se guarda de un carrito: sin recompensas, que son de una cuenta. */
export function lineasParaGrupo(items: readonly CartItem[]): LineaGrupo[] {
  return items.filter((i) => !i.rewardId).slice(0, LINEAS_POR_PERSONA).map((i) => ({
    lineId: i.lineId, productId: i.productId, name: i.name, price: i.price, quantity: i.quantity, image_url: i.image_url,
    ...(i.options?.length ? { options: i.options } : {}),
    ...(i.note?.trim() ? { note: i.note.trim().slice(0, 140) } : {}),
  }));
}

export const sumaDe = (items: readonly { price: number; quantity: number }[]) =>
  Math.round(items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;

/** «Beto», «Beto y Ana», «Beto, Ana y Luis». */
export function juntarNombres(nombres: readonly string[]): string {
  if (nombres.length < 2) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/* ── El pedido ya enviado: en Pedidos, cocina, papel y cuentas ── */

export interface GrupoDePersona<T> { persona: string | null; items: T[] }

/**
 * Los platillos separados por quien los pidió, en el orden en que llegaron.
 * null si el pedido no es de un grupo: se pinta como siempre.
 */
export function porPersona<T>(items: readonly T[], personaDe: (item: T) => string | null | undefined): GrupoDePersona<T>[] | null {
  const grupos = new Map<string | null, T[]>();
  for (const it of items) {
    const p = personaDe(it)?.trim() || null;
    const lista = grupos.get(p);
    if (lista) lista.push(it); else grupos.set(p, [it]);
  }
  if (![...grupos.keys()].some((p) => p !== null)) return null;
  return [...grupos].map(([persona, lista]) => ({ persona, items: lista }));
}

/** Los mismos renglones con los de cada persona seguidos: para el papel. */
export function ordenarPorPersona<T extends { persona?: string | null }>(items: readonly T[]): T[] {
  return porPersona(items, (i) => i.persona)?.flatMap((g) => g.items) ?? [...items];
}

/** «Marcos y 2 más»: el nombre de quien pide y cuánta gente va con él. */
export function nombreConGrupo(cliente: string, items: readonly { persona?: string | null }[] | null | undefined): string {
  const quien = primerNombre(cliente);
  const otros = new Set((items ?? []).flatMap((i) => (i.persona && !igual(i.persona, quien) ? [i.persona] : [])));
  return otros.size ? `${cliente} y ${otros.size} más` : cliente;
}

export interface CuentaDelGrupo {
  personas: { persona: string; debe: number }[];
  /** Envío, propina y descuento: lo que no es de nadie en particular. */
  aparte: { nombre: 'Envío' | 'Propina' | 'Descuento'; monto: number }[];
}

/** Lo que cada quien le debe a quien pagó. null si no es de un grupo o nadie más pidió. */
export function cuentasDelGrupo(pedido: {
  cliente: string;
  items: readonly { persona?: string | null; subtotal: number }[];
  envio?: number;
  propina?: number;
  descuento?: number;
}): CuentaDelGrupo | null {
  const quien = primerNombre(pedido.cliente);
  const personas = (porPersona(pedido.items, (i) => i.persona) ?? [])
    .filter((g): g is { persona: string; items: { subtotal: number }[] } => g.persona !== null && !igual(g.persona, quien))
    .map((g) => ({ persona: g.persona, debe: Math.round(g.items.reduce((s, i) => s + Number(i.subtotal), 0) * 100) / 100 }));
  if (!personas.length) return null;
  const aparte: CuentaDelGrupo['aparte'] = [];
  if ((pedido.envio ?? 0) > 0) aparte.push({ nombre: 'Envío', monto: pedido.envio! });
  if ((pedido.propina ?? 0) > 0) aparte.push({ nombre: 'Propina', monto: pedido.propina! });
  if ((pedido.descuento ?? 0) > 0) aparte.push({ nombre: 'Descuento', monto: -pedido.descuento! });
  return { personas, aparte };
}

/* ── Los mensajes que se mandan al grupo ───────────────────── */

export function mensajeInvitacion(restaurante: string, hasta: string, enlace: string): string {
  return `Voy a pedir en ${restaurante}. Pon lo tuyo antes de ${hasta}:\n${enlace}`;
}

export function mensajeCuenta(restaurante: string, cuenta: CuentaDelGrupo, precio: (n: number) => string): string {
  return [
    `Lo de ${restaurante}:`,
    ...cuenta.personas.map((p) => `${p.persona}: ${precio(p.debe)}`),
    ...cuenta.aparte.map((a) => `${a.nombre}, entre todos: ${a.monto < 0 ? `−${precio(-a.monto)}` : precio(a.monto)}`),
  ].join('\n');
}
