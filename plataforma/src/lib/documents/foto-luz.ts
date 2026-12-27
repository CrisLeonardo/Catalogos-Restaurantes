/* ============================================================
   LA LUZ Y EL COLOR DE UNA FOTO (SOLO CLIENTE)
   Auditoría 2026-12-25, etapa 1.
   ------------------------------------------------------------
   La mayoría de las fotos de una carta salen de un teléfono, de noche y bajo
   un foco amarillo. `corregirLuz` abre los oscuros, quita parte del amarillo
   y le devuelve un poco de color. No agrega ni quita nada del plato, y corrige
   solo en la medida en que hace falta: una foto que ya está bien sale igual.

   `tonoDe` dice qué color domina, para escoger el fondo del cartel.

   Se mide en una copia chica y se aplica con tablas. Todo pasa en el
   aparato: la foto no sale de él.
   ============================================================ */

import type { TonoFoto } from '@/lib/colores-atrae';
import { tamano, type Imagen } from '@/lib/documents/foto-lienzo';

const LADO = 96;
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** El centro de la foto, en chico; null si el navegador no deja leerla. */
function muestra(im: Imagen): Uint8ClampedArray | null {
  try {
    const k = document.createElement('canvas');
    k.width = k.height = LADO;
    const c = k.getContext('2d', { willReadFrequently: true });
    if (!c) return null;
    const [w, h] = tamano(im), s = Math.min(w, h);
    c.drawImage(im, (w - s) / 2, (h - s) / 2, s, s, 0, 0, LADO, LADO);
    return c.getImageData(0, 0, LADO, LADO).data;
  } catch {
    return null;
  }
}

const TONOS = 24;
const conocidos = new WeakMap<Imagen, TonoFoto>();

/** El tono que más pesa entre los píxeles con color, y qué tan clara es la foto. */
export function tonoDe(im: Imagen): TonoFoto {
  const ya = conocidos.get(im);
  if (ya) return ya;
  const d = muestra(im);
  let r: TonoFoto = { tono: 20, luz: 110 };
  if (d) {
    const pesos = new Array<number>(TONOS).fill(0);
    let suma = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [a, b, e] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
      suma += (d[i] + d[i + 1] + d[i + 2]) / 3;
      const M = Math.max(a, b, e), croma = M - Math.min(a, b, e);
      if (croma < 0.12) continue;
      const h = M === a ? ((b - e) / croma + 6) % 6 : M === b ? (e - a) / croma + 2 : (a - b) / croma + 4;
      pesos[Math.floor((h * TONOS) / 6) % TONOS] += croma * M;
    }
    const mayor = Math.max(...pesos);
    r = { tono: mayor > 0 ? (pesos.indexOf(mayor) + 0.5) * (360 / TONOS) : 20, luz: suma / (d.length / 4) };
  }
  conocidos.set(im, r);
  return r;
}

/** De 0 a 1 según qué tan lejos va `x` de `nada` hacia `todo`. */
const falta = (x: number, nada: number, todo: number) => entre((x - nada) / (todo - nada), 0, 1);

/** Lo que le falta a una foto, de 0 (nada) a 1. */
export interface FaltaDeLuz { luz: number; color: number }

/**
 * Cuánta corrección pide una foto. Se midió con fotos de carta buenas y con las
 * mismas echadas a perder a propósito (27-dic): las buenas tienen brillos
 * (183 o más), negros de verdad (51 o menos) y algo sin tinte. Que una pizza
 * sea dorada no es un foco amarillo: con el foco, ni el plato queda blanco.
 */
export function loQueLeFalta(d: Uint8ClampedArray): FaltaDeLuz {
  const n = d.length / 4, cuenta = new Array<number>(256).fill(0), tinte: number[] = [];
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    cuenta[Math.round(l)]++;
    if (l >= 60) tinte.push(1 - d[i + 2] / Math.max(1, d[i]));
  }
  const hasta = (parte: number) => { let s = 0; for (let j = 0; j < 256; j++) { s += cuenta[j]; if (s >= parte * n) return j; } return 255; };
  tinte.sort((a, b) => a - b);
  return {
    luz: Math.max(falta(hasta(0.985), 178, 130), falta(hasta(0.01), 55, 90), falta(hasta(0.5), 50, 25)),
    color: tinte.length > n * 0.02 ? falta(tinte[Math.floor(tinte.length * 0.05)], 0.3, 0.42) : 0,
  };
}

/** Una copia de la foto con la luz corregida; la misma foto si ya está bien o no se puede leer. */
export function corregirLuz(im: Imagen): Imagen {
  const d = muestra(im);
  if (!d) return im;
  const f = loQueLeFalta(d);
  if (f.luz < 0.05 && f.color < 0.05) return im;
  const n = d.length / 4, cuenta = new Array<number>(256).fill(0), media = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    cuenta[Math.round(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2])]++;
    for (let q = 0; q < 3; q++) media[q] += d[i + q] / n;
  }
  const hasta = (parte: number) => { let s = 0; for (let j = 0; j < 256; j++) { s += cuenta[j]; if (s >= parte * n) return j; } return 255; };
  const lo = Math.min(hasta(0.01), 40), hi = Math.max(hasta(0.985), 170);
  const medio = entre((hasta(0.5) - lo) / (hi - lo), 0.05, 0.95);
  const gama = entre(Math.log(0.46) / Math.log(medio), 0.72, 1.15);
  const gris = (media[0] + media[1] + media[2]) / 3;
  const tablas = media.map((m) => {
    // Solo un tercio del camino hacia el gris: la comida dorada tiene que seguir dorada.
    const blanco = 1 + (gris / Math.max(1, m) - 1) * 0.3 * f.color;
    return Float32Array.from({ length: 256 }, (_, v) => {
      const y = entre((v * blanco - lo) / (hi - lo), 0, 1) ** gama;
      return f.luz * (y + (y * y * (3 - 2 * y) - y) * 0.35) + (1 - f.luz) * Math.min(1, (v * blanco) / 255);
    });
  });
  const vivo = 1 + 0.16 * f.luz;
  try {
    const [w, h] = tamano(im), k = document.createElement('canvas');
    k.width = w;
    k.height = h;
    const c = k.getContext('2d', { willReadFrequently: true });
    if (!c) return im;
    c.drawImage(im, 0, 0);
    const px = c.getImageData(0, 0, w, h), p = px.data, [tr, tg, tb] = tablas;
    for (let i = 0; i < p.length; i += 4) {
      const r = tr[p[i]], g = tg[p[i + 1]], b = tb[p[i + 2]], l = 0.3 * r + 0.59 * g + 0.11 * b;
      // Uint8ClampedArray recorta solo lo que se pasa de 0 a 255.
      p[i] = 255 * (l + (r - l) * vivo);
      p[i + 1] = 255 * (l + (g - l) * vivo);
      p[i + 2] = 255 * (l + (b - l) * vivo);
    }
    c.putImageData(px, 0, 0);
    return k;
  } catch {
    return im;
  }
}
