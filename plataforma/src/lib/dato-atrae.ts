/* ============================================================
   LOS QUE LLEVAN UN DATO DEL DUEÑO, CON SU CARTA (maqueta aprobada, 2026-12-27)
   ------------------------------------------------------------
   Reglas puras, sin navegador. Diez diseños que dicen algo de hoy: el menú,
   cuántas porciones quedan, la oferta y sus horas, a qué hora sale del
   horno, la fecha que viene, lo que escribió un cliente, el combo o el
   horario. En el panel salen con la letra, los colores y las fotos de la
   carta de cada restaurante; el dibujo está en `lib/documents/dato-art.ts`.

   En /antojo no hay una carta de la cual tomarlos: ahí siete de ellos
   conservan su dibujo general.
   ============================================================ */

import { nombreDeCartel } from '@/lib/carta-atrae';
import { enDos, type Hueco } from '@/lib/en-linea-atrae';
import type { ConDatoId, FormatoId } from '@/lib/formato-ids';
import { enUnRenglon, renglones } from '@/lib/frases-atrae';

/**
 * Dónde va la foto en cada diseño, en el cartel de 1080 × 1350. En «Ya está»
 * y «Quedan pocas» depende de lo que digan: esta es la medida de siempre.
 */
export const HUECOS_DATO: Record<ConDatoId, Hueco> = {
  yaesta: { x: 64, y: 500, w: 420, h: 130, z: 1 },
  mitades: { x: 0, y: 0, w: 1080, h: 606, z: 1 },
  cual: { x: 0, y: 232, w: 535, h: 462, z: 1 },
  horno: { x: -60, y: 500, w: 1200, h: 1200, z: 1 },
  fechas: { x: -260, y: -150, w: 1600, h: 1600, z: 1 },
  resena: { x: 366, y: 488, w: 960, h: 960, z: 1.06 },
  quedan: { x: 0, y: 366, w: 1080, h: 780, z: 1 },
  hora: { x: -135, y: 0, w: 1350, h: 1350, z: 1 },
  suma: { x: 24, y: 322, w: 620, h: 846, z: 1 },
  letrero: { x: 348, y: 146, w: 384, h: 536, z: 1 },
};

export const esConDato = (id: FormatoId | null | undefined): id is ConDatoId => !!id && Object.hasOwn(HUECOS_DATO, id);

/* ── «Ya está»: las fotos entre las palabras ──────────────── */

export interface FilaDelMuro {
  t: string;
  /** De qué platillo es: 0 = el del cartel, 1 y 2 = los otros. -1 = la frase. */
  de: number;
  /** Aquí va su precio. */
  precio: boolean;
  /** Aquí va su foto, antes o después de la palabra. */
  foto?: 'antes' | 'despues';
}

/**
 * La frase y, detrás, cada platillo en uno o dos renglones. La foto llena lo
 * que sobra del renglón más corto, y cambia de lado de un platillo a otro.
 */
export function filasDelMuro(frase: string, nombres: readonly string[]): FilaDelMuro[] {
  const filas: FilaDelMuro[] = renglones(frase, 2).map((t) => ({ t, de: -1, precio: false })), ultima = filas.at(-1);
  if (ultima) ultima.t = /[!?]$/.test(ultima.t) ? ultima.t : `${ultima.t.replace(/[.,;:…]+$/, '')}:`;
  nombres.forEach((nombre, de) => {
    const corto = nombreDeCartel(nombre, 24), [a, b] = corto.length > 10 ? enDos(corto) : [corto, ''];
    const foto = de % 2 ? 'despues' as const : 'antes' as const;
    if (!b) filas.push({ t: a, de, precio: true, foto });
    else if (a.length <= b.length) filas.push({ t: a, de, precio: false, foto }, { t: b, de, precio: true });
    else filas.push({ t: a, de, precio: false }, { t: b, de, precio: true, foto: 'despues' });
  });
  return filas;
}

/* ── «Sale del horno»: tres renglones parejos ─────────────── */

/** La frase en tres renglones, los más parejos que se pueda; con menos palabras, en los que alcancen. */
export function enTres(frase: string): string[] {
  const ps = enUnRenglon(frase).split(/\s+/).filter(Boolean);
  if (ps.length < 4) return ps;
  let mejor: [number, number, string[]] = [Infinity, Infinity, ps];
  for (let i = 1; i < ps.length - 1; i++) for (let j = i + 1; j < ps.length; j++) {
    const ls = [ps.slice(0, i), ps.slice(i, j), ps.slice(j)].map((x) => x.join(' '));
    const largo = Math.max(...ls.map((x) => x.length)), suma = ls.reduce((n, x) => n + x.length ** 2, 0);
    if (largo < mejor[0] || (largo === mejor[0] && suma < mejor[1])) mejor = [largo, suma, ls];
  }
  return mejor[2];
}

/* ── «Quedan pocas»: una foto por porción ─────────────────── */

const FILAS: Record<number, readonly number[]> = {
  1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 3], 6: [3, 3], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3], 10: [3, 4, 3], 11: [4, 3, 4], 12: [4, 4, 4],
};
/** Más fotos que estas ya no se distinguen: la última dice cuántas faltan. */
export const MAX_PORCIONES = 48;

/** Cuántas fotos van en cada fila, de arriba abajo. */
export function filasDePorciones(cuantas: number): readonly number[] {
  const n = Math.max(1, Math.min(MAX_PORCIONES, Math.floor(cuantas)));
  if (FILAS[n]) return FILAS[n];
  const filas = Math.round(Math.sqrt(n * 0.72));
  return Array.from({ length: filas }, (_, i) => Math.floor((n * (i + 1)) / filas) - Math.floor((n * i) / filas));
}

/* ── «La hora del antojo»: la regla del día ───────────────── */

export interface MarcaDeHora { x: number; alta: boolean; /** La hora que se lee debajo: «6». */ dice?: string }

/**
 * Las rayitas de las horas alrededor de la oferta, que va de `x1` a `x2`. En
 * una oferta de todo el día las horas se apretarían: van solo las que caben.
 */
export function reglaDelDia(desde: number, hasta: number, x1: number, x2: number, ancho = 1080): MarcaDeHora[] {
  const px = (x2 - x1) / Math.max(1, hasta - desde), paso = [0.25, 0.5, 1].find((p) => p * px >= 14) ?? 1, cada = [1, 2, 3, 4, 6].find((n) => n * px >= 92) ?? 6;
  const out: MarcaDeHora[] = [];
  for (let k = Math.ceil((-4 - x1) / px / paso); x1 + k * paso * px <= ancho + 4; k++) {
    const horas = k * paso, x = x1 + horas * px, alta = Number.isInteger(horas), hora = desde + horas;
    const fuera = x < x1 - 1 || x > x2 + 1;
    // Las de antes se cuentan hacia atrás desde que empieza y las de después, desde que termina.
    const seLee = alta && fuera && (x < x1 ? -horas : hora - hasta) % cada === 0;
    out.push({ x, alta, ...(seLee ? { dice: String((((hora % 12) + 12) % 12) || 12) } : {}) });
  }
  return out;
}

/* ── «El letrero»: el horario ─────────────────────────────── */

/** «Hoy, de 11 a. m. a 9 p. m.»; con dos turnos, uno por renglón. */
export const horasDichas = (horas: readonly string[]): string[] => horas.map((h, i) => {
  const suya = h.replace(/^y /, ''), de = /^las /.test(suya) ? suya : `de ${suya}`;
  return i ? `${i === horas.length - 1 ? 'y ' : ''}${de}` : `Hoy, ${de}`;
});
