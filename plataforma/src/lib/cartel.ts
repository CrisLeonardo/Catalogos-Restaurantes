/* ============================================================
   EL CÓDIGO DE CADA CARTEL Y SU OFERTA (plan 2026-12-23, etapa 2)
   ------------------------------------------------------------
   Reglas puras, sin navegador ni base. Cada cartel que se comparte lleva
   un código en su enlace (`?c=k7m2xp`): con él se sabe cuántos lo abrieron
   y qué pedidos trajo (migración 221).

   «La hora del antojo» puede además cobrarse sola. La oferta es de UN
   platillo, en unas horas de un día, y solo para quien entra por ese
   cartel. El precio lo pone siempre el servidor (`precioConOferta`): el
   navegador manda el código, nunca cuánto cuesta.
   ============================================================ */

/** Sin 0, 1, i, l ni o: se puede dictar por teléfono sin confundirse. */
const LETRAS = '23456789abcdefghjkmnpqrstuvwxyz';
const CODIGO = /^[2-9a-hjkmnp-z]{6}$/;

export function esCodigo(x: unknown): x is string {
  return typeof x === 'string' && CODIGO.test(x);
}

/** Un código nuevo; `azar` entrega un entero menor que el que recibe. */
export function nuevoCodigo(azar: (menorQue: number) => number): string {
  let c = '';
  for (let i = 0; i < 6; i++) c += LETRAS[azar(LETRAS.length)];
  return c;
}

/**
 * El mismo texto con el código del cartel en su enlace. Reemplaza a
 * `o=estado` (un código ya dice que vino de un estado) y deja `platillo=`:
 * si el código no llegó a guardarse, el enlace abre ese platillo igual.
 */
export function conCodigo(texto: string, codigo: string | null): string {
  return codigo ? texto.replace(/([?&])o=estado(?=[&#\s]|$)/, `$1c=${codigo}`) : texto;
}

/* ── La oferta ─────────────────────────────────────────────── */

/** Lo que la carta necesita saber de una oferta. Las horas, en ISO. */
export interface OfertaCartel {
  productId: string;
  precio: number;
  desde: string;
  hasta: string;
}

export type EstadoOferta = 'antes' | 'activa' | 'terminada';

export function estadoOferta(o: Pick<OfertaCartel, 'desde' | 'hasta'>, ahora: number): EstadoOferta {
  if (ahora < Date.parse(o.desde)) return 'antes';
  return ahora < Date.parse(o.hasta) ? 'activa' : 'terminada';
}

/** Quien ya estaba pagando cuando dio la hora alcanza el precio que vio. */
export const GRACIA_MS = 10 * 60_000;


/** El precio base de un platillo con la oferta puesta. Nunca lo sube. */
export function precioConOferta(precio: number, productId: string, oferta: Pick<OfertaCartel, 'productId' | 'precio'> | null | undefined): number {
  if (!oferta || oferta.productId !== productId || !(oferta.precio > 0)) return precio;
  return Math.min(precio, oferta.precio);
}

/**
 * El precio base que cobra el servidor. Dentro de sus horas manda la oferta.
 * Hay dos casos en que solo se respeta si es el precio que la persona vio:
 * recién terminada (ya estaba pagando) y al pedir desde el QR de una mesa,
 * donde la carta enseña los precios normales.
 */
export function baseConCartel(x: {
  precio: number;
  /** Lo que suman las opciones elegidas. */
  delta: number;
  /** El precio, con opciones, que traía el carrito. */
  visto: number;
  productId: string;
  oferta: OfertaCartel | null | undefined;
  ahora: number;
  enMesa?: boolean;
  graciaMs?: number;
}): number {
  const { precio, oferta } = x;
  if (!oferta || x.ahora < Date.parse(oferta.desde) || x.ahora >= Date.parse(oferta.hasta) + (x.graciaMs ?? GRACIA_MS)) return precio;
  const rebajado = precioConOferta(precio, x.productId, oferta);
  if (rebajado === precio) return precio;
  if (!x.enMesa && x.ahora < Date.parse(oferta.hasta)) return rebajado;
  return Math.abs(x.visto - (rebajado + x.delta)) < 0.005 ? rebajado : precio;
}

/** La oferta guardada en el aparato o que llega del servidor, limpia; null si no se entiende. */
export function leerOferta(x: unknown): OfertaCartel | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.productId !== 'string' || typeof o.desde !== 'string' || typeof o.hasta !== 'string') return null;
  const precio = Number(o.precio);
  if (!(precio > 0) || Number.isNaN(Date.parse(o.desde)) || Number.isNaN(Date.parse(o.hasta))) return null;
  return { productId: o.productId, precio, desde: o.desde, hasta: o.hasta };
}

/** «5 p. m.», «5:30 p. m.» en la hora del restaurante. */
export function horaDe(iso: string, zona: string): string {
  const p = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: zona }).formatToParts(new Date(iso));
  const de = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${de('hour')}${de('minute') === '00' ? '' : `:${de('minute')}`} ${de('dayPeriod').toUpperCase() === 'AM' ? 'a. m.' : 'p. m.'}`;
}

/* ── Qué trajo cada cartel ─────────────────────────────────── */

export interface ResultadoCartel {
  codigo: string;
  tipo: string;
  /** Uno de los formatos (también los que ya no se ofrecen) o «clasico». */
  formato: string;
  productId: string | null;
  nombre: string;
  /** ISO. */
  creado: string;
  visitas: number;
  pedidos: number;
  /** null = esta persona no ve el dinero. */
  ventas: number | null;
  /** Las horas de su oferta, si la lleva. */
  oferta: { desde: string; hasta: string } | null;
}

/** Con menos pedidos que estos, un formato «ganador» sería casualidad. */
const MINIMO_PARA_GANAR = 3;

/** El formato que más pedidos trajo; null si aún no se puede decir o hay empate. */
export function mejorFormato(rs: readonly Pick<ResultadoCartel, 'formato' | 'pedidos'>[]): string | null {
  const suma = new Map<string, number>();
  for (const r of rs) if (r.formato !== 'clasico') suma.set(r.formato, (suma.get(r.formato) ?? 0) + r.pedidos);
  const [a, b] = [...suma.entries()].sort((x, y) => y[1] - x[1]);
  return a && a[1] >= MINIMO_PARA_GANAR && a[1] > (b?.[1] ?? 0) ? a[0] : null;
}

/** «41 lo abrieron», «1 lo abrió», «Nadie lo ha abierto». */
export function fraseDeVisitas(n: number): string {
  if (n <= 0) return 'Nadie lo ha abierto';
  return n === 1 ? '1 lo abrió' : `${n} lo abrieron`;
}
