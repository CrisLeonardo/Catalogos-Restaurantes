/* ============================================================
   EL PINCEL DE LOS CARTELES (SOLO CLIENTE)
   ------------------------------------------------------------
   Lo que comparten todos los formatos de Atrae clientes: las letras, el
   texto que se ajusta a su ancho, las formas, la foto y el movimiento.
   Los carteles están en `formatos-art.ts`, `publicaciones-art.ts`,
   `motivos-art.ts`, `avisos-art.ts`, `en-linea-art.ts`, `carta-art.ts` y
   `dato-art.ts`.
   ============================================================ */

import type { Encuadre } from '@/lib/atrae-clientes';
import { coloresDe, type Colores, type ConColor } from '@/lib/colores-atrae';
import { tonoDe } from '@/lib/documents/foto-luz';
import { anchoHecho, dibujarHecho } from '@/lib/documents/marca-art';
import { FAMILIAS, type NombreFamilia } from '@/lib/documents/formatos-letras';
import { tamano, type Imagen } from '@/lib/documents/foto-lienzo';
import type { DatosFormato } from '@/lib/formatos-atrae';

export { tamano, type Imagen };

export type C = CanvasRenderingContext2D;
export type Letra = (size: number) => string;

export const ANCHO = 1080;
/** El de todos, en imagen y en video. */
export const ALTO = 1350;

export interface FotosFormato {
  plato: Imagen;
  otros: (Imagen | null)[];
  /** El del restaurante; null = no tiene o el formato no lo lleva. */
  logo?: Imagen | null;
  /** Cómo acomodó el dueño la foto del platillo. */
  encuadre?: Encuadre;
  /** El código, solo en el cartel de «Pide en línea» que se imprime. */
  qr?: Imagen | null;
}

export interface Lienzo {
  c: C;
  d: DatosFormato;
  f: FotosFormato;
  /** Segundo de la animación. */
  t: number;
  alto: number;
}

/** Dónde va la foto del platillo y cuánto la acerca el formato. */
export interface Marco { x: number; y: number; w: number; h: number; z: number; redondo?: true }

export interface FormatoArt {
  /** El segundo que se guarda como imagen. */
  poster: number;
  /** Cuánto dura la animación. */
  dura: number;
  letras: readonly NombreFamilia[];
  /** El marco de la foto en su lugar final: con él se mueve arrastrando. */
  marco: Marco;
  /** Si cambia con lo que dice o las fotos que lleva: «Quedan pocas» la repite por porción. */
  marcoDe?: (d: DatosFormato, f: Pick<FotosFormato, 'otros'>) => Marco;
  draw: (l: Lienzo) => void;
}

/* ── Movimiento ───────────────────────────────────────────── */

export const limitar = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const tramo = (t: number, a: number, b: number) => limitar((t - a) / (b - a));
export const salida = (x: number) => 1 - Math.pow(1 - x, 3);
export const rebote = (x: number) => {
  const k = 1.7;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2);
};

/* ── Letras ───────────────────────────────────────────────── */

const letra = (familia: NombreFamilia, peso: number, cursiva = false): Letra =>
  (s) => `${cursiva ? 'italic ' : ''}${peso} ${s}px ${FAMILIAS[familia]()}`;

export const L = {
  bowlby: letra('bowlby', 400),
  shri: letra('shrikhand', 400),
  anton: letra('anton', 400),
  slab: letra('slab', 400),
  old: letra('imprenta', 700),
  oldn: letra('imprenta', 400),
  oldi: letra('imprentaCursiva', 400, true),
  bodo: letra('bodoni', 700),
  bodon: letra('bodoni', 500),
  /** Los números de una hora en grande. */
  bodo8: letra('bodoni', 800),
  bodoi: letra('bodoni', 500, true),
  bri: letra('bricolage', 800),
  brim: letra('bricolage', 600),
  frau: letra('fraunces', 600),
  fraui: letra('fraunces', 600, true),
  play: letra('playfair', 900, true),
  // Un poco más ancha que la de siempre: la palabra llena el renglón.
  archi: (s) => `900 semi-expanded ${s}px ${FAMILIAS.archivo()}`,
  /** La más ancha: para los números de una letra ancha que no los trae parejos. */
  archia: (s) => `900 expanded ${s}px ${FAMILIAS.archivo()}`,
  league: letra('league', 400),
  // Más angosta todavía, como los créditos de una película.
  creditos: (s) => `400 condensed ${s}px ${FAMILIAS.league()}`,
  bagel: letra('bagel', 400),
  capra: letra('caprasimo', 400),
  dela: letra('dela', 400),
  geist: letra('geist', 500),
  geistb: letra('geist', 700),
} satisfies Record<string, Letra>;

const PESOS: Record<NombreFamilia, readonly Letra[]> = {
  bowlby: [L.bowlby], shrikhand: [L.shri], anton: [L.anton], slab: [L.slab],
  imprenta: [L.old, L.oldn], imprentaCursiva: [L.oldi], bodoni: [L.bodo, L.bodon, L.bodo8, L.bodoi],
  bricolage: [L.bri, L.brim], league: [L.league, L.creditos], bagel: [L.bagel],
  archivo: [L.archi, L.archia], playfair: [L.play], fraunces: [L.frau, L.fraui], caprasimo: [L.capra], dela: [L.dela], geist: [L.geist, L.geistb],
};

/** Espera las letras de un formato. Si una no llega, sale con la de respaldo: el cartel no se cae por la letra. */
export async function cargarLetras(familias: readonly NombreFamilia[]): Promise<void> {
  const fuentes = [...new Set<NombreFamilia>([...familias, 'bricolage'])].flatMap((x) => PESOS[x]);
  await Promise.allSettled(fuentes.map((x) => document.fonts.load(x(60), 'AaÑñ¿¡Q0')));
}

/* ── Texto ────────────────────────────────────────────────── */

export interface OpcionesTexto {
  align?: CanvasTextAlign;
  /** Se achica hasta caber en este ancho. */
  w?: number;
  borde?: [string, number];
  /** Color y desplazamiento de una sombra dura, como la del rótulo pintado. */
  sombra?: [string, number, number];
}

/** El mayor tamaño (hasta `max`) con el que `s` cabe en `w`. */
export function talla(c: C, s: string, f: Letra, w: number, max: number): number {
  c.font = f(200);
  const m = c.measureText(s).width;
  return m > 0 ? Math.min(max, (200 * w) / m) : max;
}

export function txt(c: C, s: string, x: number, y: number, f: Letra, size: number, color: string, o: OpcionesTexto = {}): number {
  c.save();
  const z = o.w ? talla(c, s, f, o.w, size) : size;
  c.font = f(z);
  c.textAlign = o.align ?? 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  if (o.sombra) {
    const [cs, dx, dy] = o.sombra;
    c.fillStyle = cs;
    c.fillText(s, x + dx, y + dy);
    if (o.borde) { c.strokeStyle = cs; c.lineWidth = o.borde[1]; c.strokeText(s, x + dx, y + dy); }
  }
  if (o.borde) { c.strokeStyle = o.borde[0]; c.lineWidth = o.borde[1]; c.strokeText(s, x, y); }
  c.fillStyle = color;
  c.fillText(s, x, y);
  c.restore();
  return z;
}

export function partir(c: C, s: string, f: Letra, size: number, w: number): string[] {
  c.font = f(size);
  const out: string[] = [];
  let a = '';
  for (const p of s.split(/\s+/).filter(Boolean)) {
    const q = a ? `${a} ${p}` : p;
    if (c.measureText(q).width <= w || !a) a = q;
    else { out.push(a); a = p; }
  }
  if (a) out.push(a);
  return out;
}

export interface Nombre { ls: string[]; z: number; alto: number; lh: number; cap: number }

/** Un nombre en una o dos líneas: gana la que quede más grande dentro de `w` × `h`. */
export function nombreEn(c: C, s: string, f: Letra, w: number, h: number, lh = 0.92, cap = 0.74): Nombre {
  const ps = s.split(' ');
  const candidatos = [[s], ...ps.slice(1).map((_, i) => [ps.slice(0, i + 1).join(' '), ps.slice(i + 1).join(' ')])];
  let mejor = { ls: [s], z: 0, holgura: 0 };
  for (const ls of candidatos) {
    // Si dos cortes dan el mismo tamaño, gana el más parejo.
    const holgura = Math.min(...ls.map((l) => talla(c, l, f, w, 9999))), z = Math.min(holgura, h / ((ls.length - 1) * lh + cap));
    if (z > mejor.z || (z === mejor.z && holgura > mejor.holgura)) mejor = { ls, z, holgura };
  }
  return { ls: mejor.ls, z: mejor.z, alto: ((mejor.ls.length - 1) * lh + cap) * mejor.z, lh, cap };
}

export function pintarNombre(c: C, n: Nombre, x: number, y: number, f: Letra, color: string, o: OpcionesTexto = {}) {
  n.ls.forEach((l, i) => txt(c, l, x, y + n.cap * n.z + i * n.lh * n.z, f, n.z, color, o));
}

/* ── Formas y foto ────────────────────────────────────────── */

/** Rectángulo redondeado (`arcTo`: sirve también donde no hay `roundRect`). */
export function caja(c: C, x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number]) {
  const [a, b, e, g] = typeof r === 'number' ? [r, r, r, r] : r;
  c.beginPath();
  c.moveTo(x + a, y);
  c.arcTo(x + w, y, x + w, y + h, b);
  c.arcTo(x + w, y + h, x, y + h, e);
  c.arcTo(x, y + h, x, y, g);
  c.arcTo(x, y, x + w, y, a);
  c.closePath();
}

/** La foto llena el marco sin deformarse; `z` acerca y `fx`, `fy` dicen a qué punto. */
export function cubrir(c: C, im: Imagen, x: number, y: number, w: number, h: number, z = 1, fx = 0.5, fy = 0.5) {
  const [iw, ih] = tamano(im);
  const k = Math.max(w / iw, h / ih) * z, sw = w / k, sh = h / k;
  c.drawImage(im, limitar(fx * iw - sw / 2, 0, iw - sw), limitar(fy * ih - sh / 2, 0, ih - sh), sw, sh, x, y, w, h);
}

/** El encuadre del dueño sobre el del formato: su acercamiento se suma y su centro manda. */
const conEncuadre = (f: FotosFormato, z: number): [number, number, number] => (f.encuadre ? [z * f.encuadre.z, f.encuadre.x, f.encuadre.y] : [z, 0.5, 0.5]);

/** La foto del platillo en su marco, como la acomodó el dueño. */
export function plato({ c, f }: Pick<Lienzo, 'c' | 'f'>, m: Marco, alto = m.h) {
  const [z, x, y] = conEncuadre(f, m.z);
  // `alto` menor que el marco = se ve solo una parte, sin que la foto cambie de tamaño.
  if (alto !== m.h) { c.save(); c.beginPath(); c.rect(m.x, m.y, m.w, alto); c.clip(); }
  cubrir(c, f.plato, m.x, m.y, m.w, m.h, z, x, y);
  if (alto !== m.h) c.restore();
}

/** Lo mismo, en un plato redondo. */
export function platoRedondo(l: Pick<Lienzo, 'c' | 'f'>, x: number, y: number, r: number, z: number) {
  l.c.save();
  l.c.beginPath();
  l.c.arc(x, y, r, 0, 7);
  l.c.clip();
  plato(l, { x: x - r, y: y - r, w: 2 * r, h: 2 * r, z });
  l.c.restore();
}

export function disco(c: C, im: Imagen, x: number, y: number, r: number, z: number) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.clip();
  cubrir(c, im, x - r, y - r, 2 * r, 2 * r, z);
  c.restore();
}

export function circulo(c: C, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

export function estrella(c: C, x: number, y: number, r1: number, r2: number, n: number, giro = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = giro + (Math.PI * i) / n, r = i % 2 ? r2 : r1;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

export function sombra(c: C, color: string, blur: number, dy = 0) {
  // El desenfoque no sigue la escala del lienzo: se ajusta a mano para que la miniatura se parezca.
  const k = c.getTransform().a || 1;
  c.shadowColor = color;
  c.shadowBlur = blur * Math.abs(k);
  c.shadowOffsetY = dy * Math.abs(k);
}
export const sinSombra = (c: C) => { c.shadowColor = 'transparent'; };

let grano: HTMLCanvasElement | null = null;
/** Grano de papel impreso, apenas visible. */
export function papel(c: C, alto: number, a = 0.08) {
  if (!grano) {
    grano = document.createElement('canvas');
    grano.width = grano.height = 256;
    const g = grano.getContext('2d')!;
    const im = g.createImageData(256, 256);
    let s = 7;
    for (let i = 0; i < im.data.length; i += 4) {
      s = (s * 16807) % 2147483647;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = s % 255;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  const patron = c.createPattern(grano, 'repeat');
  if (!patron) return;
  c.save();
  c.globalAlpha = a;
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = patron;
  c.fillRect(0, 0, ANCHO, alto);
  c.restore();
}

export function degradado(c: C, y0: number, y1: number, pasos: readonly [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  pasos.forEach(([p, col]) => g.addColorStop(p, col));
  c.fillStyle = g;
  c.fillRect(0, y0, ANCHO, y1 - y0);
}

/** Cómo pedir y quién lo hizo, siempre abajo. */
export function pie({ c, d }: Lienzo, color: string, y: number) {
  const texto = d.pie;
  if (texto) txt(c, texto, 540, y, L.brim, 40, color, { w: 940 });
  const base = y + (texto ? 52 : 20);
  c.save();
  c.globalAlpha *= 0.8;
  if (d.gratisEn) txt(c, `hecho gratis en ${d.gratisEn}`, 540, base, L.brim, 32, color, { w: 900 });
  else dibujarHecho(c, 540, base, 28, color, FAMILIAS.bricolage());
  c.restore();
}

export const may = (s: string) => s.toLocaleUpperCase('es');

/* ── Lo que repiten los que llevan la foto en grande ──────── */

/** Los colores con que sale: los que escogió el dueño o los que le van a la foto. */
export const colores = (id: ConColor, { d, f }: Pick<Lienzo, 'd' | 'f'>): Colores =>
  coloresDe(id, { tono: d.tono, marca: d.marca, foto: tonoDe(f.plato), tipo: d.tipo, deNoche: d.comida === 'cena' });

/** «hecho con leogin» apoyado a la derecha; en /antojo dice dónde se hacen gratis. Devuelve dónde empieza. */
export function firma({ c, d }: Lienzo, x: number, base: number, color: string): number {
  const texto = d.gratisEn ? `hecho gratis en ${d.gratisEn}` : '';
  c.save();
  c.globalAlpha *= 0.72;
  let ancho: number;
  if (texto) {
    c.font = L.geist(26);
    ancho = c.measureText(texto).width;
    txt(c, texto, x, base, L.geist, 26, color, { align: 'right' });
  } else {
    ancho = anchoHecho(c, 25, FAMILIAS.geist());
    dibujarHecho(c, x - ancho / 2, base, 25, color, FAMILIAS.geist());
  }
  c.restore();
  return x - ancho;
}

/** El logo en un círculo blanco. Devuelve cuánto corre lo que va al lado; 0 si no hay. */
export function logo({ c, f }: Lienzo, x: number, y: number, d: number): number {
  if (!f.logo) return 0;
  const [w, h] = tamano(f.logo), r = w / h || 1, lado = d * 0.76;
  c.save();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(x + d / 2, y + d / 2, d / 2, 0, 7);
  c.fill();
  c.clip();
  const lw = r >= 1 ? lado : lado * r, lh = r >= 1 ? lado / r : lado;
  c.drawImage(f.logo, x + (d - lw) / 2, y + (d - lh) / 2, lw, lh);
  c.restore();
  return d + 20;
}

/** Cómo pedir en un renglón, y cómo se entrega. */
export const pedir = ({ d }: Pick<Lienzo, 'd'>): string => (d.entrega && d.pie ? `${d.pie} · ${d.entrega.toLocaleLowerCase('es')}` : d.pie);

/** Un nombre en uno o dos renglones, apoyado en `y`: si no cabe, crece hacia arriba antes que achicarse. */
export function nombreAbajo(c: C, s: string, f: Letra, x: number, y: number, w: number, size: number, color: string, align: 'left' | 'right' = 'left'): void {
  const uno = talla(c, s, f, w, size);
  if (uno >= size * 0.72 || !s.includes(' ')) { txt(c, s, x, y, f, uno, color, { align }); return; }
  const n = nombreEn(c, s, f, w, size * 1.5, 1.06), z = Math.min(n.z, size * 0.74);
  n.ls.forEach((t, i) => txt(c, t, x, y - (n.ls.length - 1 - i) * z * 1.06, f, z, color, { align }));
}

/** El grado mayor (hasta `max`) con el que todos los renglones caben en su ancho. */
export const tallaDe = (c: C, ls: readonly string[], f: Letra, w: (i: number) => number, max: number): number =>
  Math.min(max, ...ls.map((x, i) => talla(c, x, f, w(i), max)));
