/* ============================================================
   DIBUJAR CON LA CARTA DE CADA RESTAURANTE (SOLO CLIENTE)
   ------------------------------------------------------------
   Lo que comparten los carteles que salen con la letra, los colores y el
   logo de su carta: «Pide en línea» (`en-linea-art.ts`), los
   que se imprimen con su código (`impreso-art.ts`), los de un platillo,
   un premio o la primera vez (`carta-art.ts`) y los que llevan un dato del
   dueño (`dato-art.ts`).
   ============================================================ */

import {
  ALTO, ANCHO, caja, degradado, salida, tamano, tramo,
  type C, type Imagen, type Letra, type Lienzo,
} from '@/lib/documents/formatos-pincel';
import { anchoHecho, dibujarHecho } from '@/lib/documents/marca-art';
import { esOscuro, medidaDe, pinturaDe, titularDe, type EstiloCarta, type LetraDeCarta, type MedidaLetra, type Pintura, type Tinta, type Trozo } from '@/lib/en-linea-atrae';

/* ── La letra de la carta ─────────────────────────────────── */

const RESPALDO = 'Helvetica, Arial, sans-serif';

/** La familia como la conoce el navegador: la nuestra vive en una variable de <html>. */
export function familiaDe(l: LetraDeCarta): string {
  const nuestra = l.variable ? getComputedStyle(document.documentElement).getPropertyValue(l.variable).trim() : '';
  return nuestra || (l.nombre ? `'${l.nombre.replace(/['"\\]/g, '')}', ${RESPALDO}` : RESPALDO);
}

export const letraDe = (familia: string, peso: number, cursiva = false): Letra => (z) => `${cursiva ? 'italic ' : ''}${peso} ${z}px ${familia}`;

/** Espera las letras de su carta. Si una no llega, sale con la de respaldo. */
export async function cargarLetrasDeCarta(e: EstiloCarta): Promise<void> {
  const m = medidaDe(e.letra.nombre), dis = familiaDe(e.letra), cue = familiaDe(e.cuerpo);
  const van = [letraDe(dis, m.peso), letraDe(dis, 700), ...(m.cursiva ? [letraDe(dis, m.peso, true)] : []), ...[500, 600, 700, 800].map((p) => letraDe(cue, p))];
  await Promise.allSettled(van.map((f) => document.fonts.load(f(60), 'AaÑñ¿¡Q0')));
}

export const CARTA_BASE: EstiloCarta = {
  letra: { nombre: 'Geist', variable: '--font-geist-sans' }, cuerpo: { nombre: 'Geist', variable: '--font-geist-sans' },
  fondo: '#FFFFFF', fondo2: '#F4F2EE', texto: '#17161A', acento: '#C2542F', sobreAcento: '#FFFFFF', lema: '',
};

/** Un cartel a medio pintar, con todo lo de su carta a la mano. */
export interface EscenaDeCarta extends Lienzo {
  carta: EstiloCarta;
  p: Pintura;
  m: MedidaLetra;
  /** La de los nombres, en su peso. */
  dis: Letra;
  disi: Letra;
  /** La de los nombres, sin pasar de negrita. */
  dis7: Letra;
  cue5: Letra;
  cue6: Letra;
  cue7: Letra;
  cue8: Letra;
}

export function escenaDe(l: Lienzo, carta: EstiloCarta, color: number): EscenaDeCarta {
  const m = medidaDe(carta.letra.nombre), dis = familiaDe(carta.letra), cue = familiaDe(carta.cuerpo);
  return {
    ...l, carta, m, p: pinturaDe(carta, color),
    dis: letraDe(dis, m.peso), disi: letraDe(dis, m.peso, m.cursiva), dis7: letraDe(dis, Math.min(700, m.peso)),
    cue5: letraDe(cue, 500), cue6: letraDe(cue, 600), cue7: letraDe(cue, 700), cue8: letraDe(cue, 800),
  };
}

/* ── El movimiento ────────────────────────────────────────── */

/** Lo que dura; desde ahí es la imagen que se publica. */
export const DURA = 4.5;
export const enMovimiento = (s: Pick<Lienzo, 't'>) => s.t < DURA;

/** La foto llega un poco más cerca y se acomoda. */
export const cerca = (s: Pick<Lienzo, 't'>, cuanto = 0.12): number => 1 + cuanto * (1 - salida(tramo(s.t, 0, DURA)));

interface Capas { f: Lienzo['f']; ancho: number; hechas: Map<string, HTMLCanvasElement> }
/* Las de cada video: se sueltan solas con sus datos. */
const capas = new WeakMap<Lienzo['d'], Capas>();

/** Pinta algo una sola vez, en un lienzo aparte del mismo tamaño. */
export function capa<S extends EscenaDeCarta>(s: S, cual: string, pinta: (l: S) => void): HTMLCanvasElement {
  const { width, height } = s.c.canvas;
  let suyas = capas.get(s.d);
  if (!suyas || suyas.f !== s.f || suyas.ancho !== width) capas.set(s.d, suyas = { f: s.f, ancho: width, hechas: new Map() });
  let k = suyas.hechas.get(cual);
  if (!k) {
    k = document.createElement('canvas');
    k.width = width;
    k.height = height;
    const c = k.getContext('2d');
    if (c) { c.scale(width / ANCHO, height / ALTO); pinta({ ...s, c }); }
    suyas.hechas.set(cual, k);
  }
  return k;
}

/** Entra entre los segundos `a` y `b`, desde `dy` más abajo. `firme` = sin aclararse; `viva` = ya adentro se sigue pintando, porque cambia. */
export function entra<S extends EscenaDeCarta>(s: S, cual: string, a: number, b: number, dy: number, pinta: (l: S) => void, o: { firme?: true; viva?: true } = {}) {
  const p = tramo(s.t, a, b);
  if (!enMovimiento(s) || (o.viva && p === 1)) { pinta(s); return; }
  if (!p) return;
  s.c.save();
  if (!o.firme) s.c.globalAlpha = p;
  s.c.drawImage(capa(s, cual, pinta), 0, dy * (1 - salida(p)), ANCHO, ALTO);
  s.c.restore();
}

/** El titular, un renglón tras otro. `ya` = está desde el primer cuadro, que es la portada del video. */
export function entraTitular(s: EscenaDeCarta, dice: Titular, ya = false) {
  const desde = ya ? -2 : 0.1;
  for (let i = 0; i < dice.filas; i++) entra(s, `titular${i}`, desde + i * 0.28, desde + 0.55 + i * 0.28, 46, (l) => dice.pinta(l, i));
}

/* ── Texto ────────────────────────────────────────────────── */

/** El espacio entre letras y entre palabras, donde el navegador lo sabe hacer. */
export function aire(c: C, px: number, palabra = 0) {
  if ('letterSpacing' in c) c.letterSpacing = `${px}px`;
  if (palabra && 'wordSpacing' in c) c.wordSpacing = `${palabra}px`;
}

export function mide(c: C, s: string, f: Letra, z: number, em = 0, palabra = 0): number {
  c.save();
  c.font = f(z);
  aire(c, em * z, palabra * z);
  const { width } = c.measureText(s);
  c.restore();
  return width;
}

export interface Pon { z: number; color: string; em?: number; /** Lo que se suma entre palabras, en partes del tamaño. */ palabra?: number; align?: CanvasTextAlign; /** Se achica hasta caber. */ w?: number }

/** Escribe apoyado en la línea `y`. Devuelve cuánto ocupó a lo ancho. */
export function pon(c: C, s: string, x: number, y: number, f: Letra, o: Pon): number {
  let w = mide(c, s, f, o.z, o.em, o.palabra), z = o.z;
  if (o.w && w > o.w) { z *= o.w / w; w = o.w; }
  c.save();
  c.font = f(z);
  aire(c, (o.em ?? 0) * z, (o.palabra ?? 0) * z);
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = o.color;
  c.fillText(s, x, y);
  c.restore();
  return w;
}

/** De la orilla de arriba de un renglón a su línea base, con las medidas de esa letra. */
export function baseEn(c: C, f: Letra, z: number, lh: number): number {
  c.save();
  c.font = f(z);
  const m = c.measureText('H'), a = m.fontBoundingBoxAscent || z * 0.95, b = m.fontBoundingBoxDescent || z * 0.25;
  c.restore();
  return (lh * z - (a + b)) / 2 + a;
}

/** En `n` renglones como mucho; lo que no cabe se corta con puntos. */
export function renglones(c: C, s: string, f: Letra, z: number, w: number, n: number): string[] {
  const out: string[] = [], ps = s.split(/\s+/).filter(Boolean);
  let a = '';
  while (ps.length) {
    const q = a ? `${a} ${ps[0]}` : ps[0];
    if (!a || mide(c, q, f, z) <= w) { a = q; ps.shift(); continue; }
    if (out.length === n - 1) break;
    out.push(a);
    a = '';
  }
  const falta = ps.length > 0;
  while (a.length > 1 && mide(c, falta ? `${a}…` : a, f, z) > w) a = a.slice(0, -1).trimEnd();
  if (a) out.push(falta ? `${a.replace(/[,.;:]$/, '')}…` : a);
  return out;
}

export interface Titular { y: number; filas: number; pinta: (l: EscenaDeCarta, fila: number) => void }

export interface Bloque {
  /** El tamaño de la letra antes de la escala de su carta. */
  z: number;
  /** Lo más ancho que puede quedar: si no cabe, se achica. */
  w: number;
  lh?: number;
  /** La orilla izquierda; sin ella, al centro. */
  x?: number;
  top?: number;
  /** Del borde de abajo. */
  bottom?: number;
  /** Crece hasta llenar `w`, sin pasar de este alto. */
  llena?: number;
  /** Lo que se suma entre palabras, en partes del tamaño. */
  palabra?: number;
}

/** Un titular con sus renglones ya partidos. Dice dónde empieza, para acomodar lo demás antes de pintarlo. */
export function bloque(s: EscenaDeCarta, tinta: Pick<Tinta, 'texto' | 'acento'>, filas: readonly (readonly Trozo[])[], o: Bloque): Titular & { z: number; alto: number } {
  const { c, m } = s, f = (suyo: boolean) => (suyo ? s.disi : s.dis), lh = o.lh ?? m.renglon ?? 0.98;
  const largo = (r: readonly Trozo[], z: number) => r.reduce((n, t) => n + mide(c, t.t, f(t.suyo), z, m.aire, o.palabra), 0);
  let z = o.z * m.escala;
  const w = Math.max(1, ...filas.map((r) => largo(r, z)));
  if (w > o.w || o.llena) z *= o.w / w;
  if (o.llena) z = Math.min(z, o.llena / (filas.length * lh));
  const alto = filas.length * lh * z, y = o.top ?? ALTO - (o.bottom ?? 0) - alto, base = baseEn(c, s.dis, z, lh);
  return {
    y, z, alto, filas: filas.length,
    pinta: (l, i) => {
      let x = o.x ?? (ANCHO - largo(filas[i], z)) / 2;
      for (const t of filas[i]) x += pon(l.c, t.t, x, y + i * lh * z + base, f(t.suyo), { z, em: m.aire, palabra: o.palabra, color: t.suyo ? tinta.acento : tinta.texto });
    },
  };
}

/** El titular de una frase, con la segunda mitad en el color de la carta. */
export function titular(s: EscenaDeCarta, tinta: Tinta, o: { max: number; tres?: number; uno?: number; x?: number; w: number; top?: number; bottom?: number }): Titular & { z: number; alto: number } {
  const ancha = !!s.m.ancha && !!o.tres, frase = s.d.frase, filas = titularDe(frase, o.uno && frase.length <= 18 ? 1 : ancha ? 3 : 2);
  return bloque(s, tinta, filas, { ...o, z: filas.length === 1 && o.uno ? o.uno : ancha ? o.tres! : o.max });
}

/* ── El logo y el nombre ──────────────────────────────────── */

interface Logo {
  /** La luz de cada parte. */
  luces: number[];
  /** Trae su propio fondo, de orilla a orilla. */
  lleno: boolean;
}
/** null = no se deja leer. */
const leidos = new WeakMap<Imagen, Logo | null>();
function leerLogo(im: Imagen) {
  const ya = leidos.get(im);
  if (ya !== undefined) return ya;
  let r: Logo | null = null;
  try {
    const k = document.createElement('canvas'), n = 40;
    k.width = k.height = n;
    const c = k.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(im, 0, 0, n, n);
    const d = c.getImageData(0, 0, n, n).data, luces: number[] = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) luces.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
    const hay = (x: number, y: number) => d[(y * n + x) * 4 + 3] > 200;
    r = { luces, lleno: hay(1, 1) && hay(n - 2, 1) && hay(1, n - 2) && hay(n - 2, n - 2) };
  } catch { /* de otro sitio: se dibuja tal cual */ }
  leidos.set(im, r);
  return r;
}

/** Cuánto del logo resalta sobre ese fondo, de 0 a 1. */
function resalta(im: Imagen, fondo: string): number {
  const l = leerLogo(im);
  if (!l || l.lleno || !l.luces.length) return 1;
  const n = parseInt(fondo.slice(1), 16), luz = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  return l.luces.filter((x) => Math.abs(x - luz) > 90).length / l.luces.length;
}

/** Entero dentro de `w` × `h`, desde la izquierda y centrado a lo alto. Devuelve su ancho. */
export function logoEn(c: C, im: Imagen, x: number, cy: number, w: number, h: number, fondo: string): number {
  const [iw, ih] = tamano(im), k = Math.min(w / iw, h / ih), lw = iw * k, lh = ih * k;
  c.save();
  // Un logo que se pierde en el fondo (oscuro sobre oscuro, o de trazos claros sobre claro) va en su propia placa, del tono contrario.
  if (resalta(im, fondo) < 1 / 3) {
    c.fillStyle = esOscuro(fondo) ? '#ffffff' : '#17161a';
    const p = h * 0.12;
    caja(c, x, cy - h / 2, lw + 2 * p, h, h * 0.24);
    c.fill();
    c.drawImage(im, x + p, cy - (lh * 0.76) / 2, lw, lh * 0.76);
    c.restore();
    return lw + 2 * p;
  }
  if (leerLogo(im)?.lleno) { caja(c, x, cy - lh / 2, lw, lh, Math.min(lw, lh) * 0.2); c.clip(); }
  c.drawImage(im, x, cy - lh / 2, lw, lh);
  c.restore();
  return lw;
}

/** Quién invita: el logo y el nombre. Sin `x`, al centro. `max` = lo más ancho que puede quedar. */
export function marca(s: EscenaDeCarta, tinta: Tinta, top: number, x?: number, abajo = false, max = 952) {
  const { c, d, f } = s, im = f.logo ?? null;
  const [iw, ih] = im ? tamano(im) : [0, 1], solo = iw / ih > 1.9;
  const alto = im ? (solo ? 88 : 80) : 40, cy = abajo ? top - alto / 2 : top + alto / 2;
  const wl = im ? (solo ? Math.min(230, (88 * iw) / ih) : Math.min(140, (80 * iw) / ih)) : 0, hueco = im ? 18 : 0;
  const z = 33 * Math.max(0.86, s.m.escala), wn = solo ? 0 : Math.min(max - wl - hueco, mide(c, d.restaurante, s.dis7, z, -0.01));
  let px = x ?? (ANCHO - wl - (wn ? hueco + wn : 0)) / 2;
  if (im) px += logoEn(c, im, px, cy, solo ? 230 : 140, alto, tinta.fondo) + hueco;
  if (wn) pon(c, d.restaurante, px, cy - z * 0.6 + baseEn(c, s.dis7, z, 1.2), s.dis7, { z, em: -0.01, color: tinta.texto, w: max - wl - hueco });
}

/** «hecho con leogin», chico. Sin `x`, al centro. */
export function firmaEn(s: EscenaDeCarta, color: string, base: number, x?: number) {
  const { c } = s, fam = familiaDe(s.carta.cuerpo), w = anchoHecho(c, 21, fam);
  c.save();
  c.globalAlpha *= 0.66;
  dibujarHecho(c, x === undefined ? ANCHO / 2 : x + w / 2, base, 21, color, fam);
  c.restore();
}

/* ── Fondos ───────────────────────────────────────────────── */

export type Paso = readonly [number, string];
/** Un velo de arriba abajo; las paradas, en partes de cien. */
export const velo = (c: C, pasos: readonly Paso[]) => degradado(c, 0, ALTO, pasos.map(([p, col]) => [p / 100, col]));

export function lleno(c: C, color: string) {
  c.fillStyle = color;
  c.fillRect(0, 0, ANCHO, ALTO);
}

export function redondo(c: C, x: number, y: number, rx: number, ry: number, pasos: readonly Paso[]) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  pasos.forEach(([p, col]) => g.addColorStop(p / 100, col));
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  c.fillStyle = g;
  c.fillRect(-x / rx, -y / ry, ANCHO / rx, ALTO / ry);
  c.restore();
}
