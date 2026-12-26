/* ============================================================
   DE QUÉ COLOR SALE CADA CARTEL (auditoría 2026-12-25, etapa 1)
   ------------------------------------------------------------
   Reglas puras. Cada cartel trae cinco colores ya probados y, si el dueño
   no escoge, sale con el que mejor le va a su foto: un caldo rojo no lleva
   el mismo fondo que un capuchino. El 0 es el color de su marca, ajustado
   hasta que la letra se lea.

   El fondo no se inventa del tono exacto de la foto: con un huevo o un queso
   salía un verde oliva que quita el hambre. Se escoge entre los probados.
   ============================================================ */

import type { FormatoId } from '@/lib/formato-ids';
import { esDeAntojo, type TipoPlatillo } from '@/lib/frases-atrae';

/** Lo que se sabe de una foto: el tono que más pesa (0 a 360) y qué tan clara es (0 a 255). */
export interface TonoFoto { tono: number; luz: number }

export interface Colores {
  fondo: string;
  tinta: string;
  /** El precio, el título de «Ya está» o la etiqueta de «La mordida». */
  acento: string;
  /** La franja de abajo y lo que se escribe encima, si el cartel la tiene. */
  franja: string;
  enFranja: string;
}

export type ConColor = Extract<FormatoId, 'redondo' | 'yaesta' | 'palabras' | 'mordida'>;

const c = (fondo: string, tinta: string, acento: string, franja = fondo, enFranja = tinta): Colores => ({ fondo, tinta, acento, franja, enFranja });

const HECHOS: Record<ConColor, readonly Colores[]> = {
  redondo: [
    c('#3A1A0E', '#FBEBD9', '#F0AE6B'),
    c('#5E1220', '#FFE9DD', '#FFB38A'),
    c('#7A1B08', '#FFEBCB', '#FFB636'),
    c('#12382C', '#FFF3D6', '#FFCB4D'),
    c('#4A1230', '#FFEBDD', '#FFC857'),
  ],
  yaesta: [
    c('#F4B41C', '#3B1206', '#B3240E', '#B3240E', '#FFFFFF'),
    c('#F6E8CF', '#2C160C', '#A8321A', '#2C160C', '#F6E8CF'),
    c('#CFE2B0', '#16301F', '#1C5A38', '#1C5A38', '#FFFFFF'),
    c('#4A1024', '#FFE9D2', '#FFC247', '#FFC247', '#4A1024'),
    c('#0E3B4F', '#EAF6F4', '#FFC94A', '#FFC94A', '#0E3B4F'),
  ],
  palabras: [
    c('#0C0603', '#FFF1DE', '#FF7A2F'),
    c('#0C0603', '#FFF1DE', '#FFC61A'),
    c('#07100B', '#F4FBEF', '#B9E24A'),
    c('#12060C', '#FFEFF2', '#FF8FA8'),
    c('#050B12', '#F1F7FF', '#7FD0F5'),
  ],
  mordida: [
    c('#FFC61A', '#1C0F07', '#D62718', '#1C0F07', '#FFC61A'),
    c('#FF7A33', '#220B02', '#A3130B', '#220B02', '#FF9A5E'),
    c('#FF8FA3', '#2B0710', '#A80F33', '#2B0710', '#FF9FB1'),
    c('#A9D64B', '#12210A', '#A8260F', '#12210A', '#B8E15F'),
    c('#7CC8EA', '#061B2B', '#B3200E', '#061B2B', '#8FD4F2'),
  ],
};

export const conColor = (id: FormatoId): id is ConColor => Object.hasOwn(HECHOS, id);

/** Cuántos colores propios tiene ese cartel, sin contar el de la marca. */
export const cuantosColores = (id: ConColor): number => HECHOS[id].length;

const REDONDO: Partial<Record<TipoPlatillo, number>> = { cafe: 1, carne: 1, pan: 1, desayuno: 4, marisco: 4, ensalada: 4, sopa: 3, antojito: 3, pizza: 2, asiatico: 2, postre: 5 };

/** El que le va: primero por el platillo (un ceviche no sale en naranja) y, si no dice nada, por el tono de su foto. */
export function elQueLeVa(id: ConColor, foto: TonoFoto, tipo: TipoPlatillo = 'general', deNoche = false): number {
  const { tono, luz } = foto;
  switch (id) {
    case 'yaesta': return tipo === 'marisco' ? 5 : deNoche ? 4 : esDeAntojo(tipo) ? 2 : 1;
    case 'palabras': return tipo === 'postre' ? 4 : tipo === 'marisco' ? 5 : tipo === 'ensalada' ? 3 : tono >= 28 && tono < 75 ? 2 : 1;
    case 'mordida': return tipo === 'postre' ? 3 : tipo === 'marisco' || tipo === 'bebida' ? 5 : tipo === 'ensalada' ? 4 : tono < 20 ? 2 : 1;
    case 'redondo':
      if (REDONDO[tipo]) return REDONDO[tipo];
      // El plato rojo va en vino y el dorado en café; el amarillo, en verde oscuro o en uva; el verde, en teja.
      return tono < 15 || tono >= 330 ? 2 : tono < 30 ? 1 : tono < 75 ? (luz < 125 ? 4 : 5) : 3;
  }
}

/* ── Con el color de la marca ─────────────────────────────── */

type Rgb = readonly [number, number, number];

function rgbDe(hex: string): Rgb | null {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  if (!/^[0-9a-f]{6}/i.test(h)) return null;
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hexDe = (r: Rgb) => `#${r.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
const hacia = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function luminancia([r, g, b]: Rgb): number {
  const f = (x: number) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Contraste entre dos colores hex, de 1 a 21; 1 si alguno no se entiende. */
export function contrasteEntre(a: string, b: string): number {
  const x = rgbDe(a), y = rgbDe(b);
  if (!x || !y) return 1;
  const [hi, lo] = [luminancia(x), luminancia(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

/** El color, llevado hacia `meta` lo justo para que contraste con `contra`. */
function hastaQueSeLea(color: Rgb, meta: Rgb, contra: string, minimo: number): string {
  for (let t = 0; t < 1; t += 0.06) {
    const h = hexDe(hacia(color, meta, t));
    if (contrasteEntre(h, contra) >= minimo) return h;
  }
  return hexDe(meta);
}

const NEGRO: Rgb = [14, 9, 6], BLANCO: Rgb = [255, 250, 242];

function deLaMarca(id: ConColor, marca: string): Colores | null {
  const m = rgbDe(marca);
  if (!m) return null;
  const claro = hexDe(BLANCO), oscuro = hexDe(hacia(m, NEGRO, 0.9));
  if (id === 'palabras') { const fondo = hexDe(hacia(m, NEGRO, 0.93)); return c(fondo, claro, hastaQueSeLea(m, BLANCO, fondo, 6)); }
  if (id === 'yaesta') {
    const fondo = hexDe(hacia(m, BLANCO, 0.84)), franja = hastaQueSeLea(m, NEGRO, claro, 5);
    return c(fondo, hastaQueSeLea(hacia(m, NEGRO, 0.7), NEGRO, fondo, 9), hastaQueSeLea(m, NEGRO, fondo, 4.5), franja, claro);
  }
  // La letra que mejor se lea sobre su color; la marca solo se mueve lo que haga falta.
  const tinta = contrasteEntre(marca, claro) > contrasteEntre(marca, oscuro) ? claro : oscuro;
  if (id === 'mordida') {
    // La etiqueta va sobre la franja oscura y con letra blanca: la marca, oscurecida solo si hace falta.
    return c(hastaQueSeLea(m, tinta === claro ? NEGRO : BLANCO, tinta, 4.5), tinta, hastaQueSeLea(m, NEGRO, '#FFFFFF', 4.5), oscuro, hastaQueSeLea(m, BLANCO, oscuro, 6));
  }
  const meta = tinta === claro ? BLANCO : NEGRO, fondo = hastaQueSeLea(m, tinta === claro ? NEGRO : BLANCO, tinta, 5);
  return c(fondo, tinta, hastaQueSeLea(hacia(m, meta, 0.45), meta, fondo, 4.5));
}

/** Los colores de un cartel: el que escogió el dueño (0 = su marca) o el que le va a la foto. */
export function coloresDe(id: ConColor, x: { tono?: number; marca?: string; foto: TonoFoto; tipo?: TipoPlatillo; deNoche?: boolean }): Colores {
  const hechos = HECHOS[id];
  if (x.tono === 0 && x.marca) { const m = deLaMarca(id, x.marca); if (m) return m; }
  const n = x.tono && x.tono >= 1 && x.tono <= hechos.length ? x.tono : elQueLeVa(id, x.foto, x.tipo, x.deNoche);
  return hechos[n - 1];
}

/** El color con que se enseña cada opción en el editor. */
export function muestraDe(id: ConColor, tono: number, marca?: string): string {
  if (tono === 0) return marca ?? '#17161A';
  const x = HECHOS[id][tono - 1];
  return id === 'palabras' ? x.acento : x.fondo;
}
