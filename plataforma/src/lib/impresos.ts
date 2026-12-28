/* ============================================================
   CÓDIGOS QR EN PAPEL (maqueta 2026-12-28)
   ------------------------------------------------------------
   Reglas puras, sin navegador. Todo lo que lleva un código y se
   imprime sale de un solo lugar, Atrae clientes › Códigos QR:
     · LUGARES ........... dónde va: mesas, mostrador, bolsa o suelto;
     · TAMANOS ........... cuánto mide cada pieza, cuánto su código y
                           cuántas caben en la hoja carta;
     · piezasEnHoja ...... en qué punto de la hoja va cada una;
     · frasesImpresas .... lo que puede decir sin prometer lo apagado;
     · mesas escogidas ... de la dirección, y dichas en palabras.
   Los diseños son los de «Pide en línea» (`lib/en-linea-atrae.ts`). El
   dibujo está en `lib/documents/impreso-art.ts` y la hoja, en
   `lib/documents/hoja-impresa.ts`.
   ============================================================ */

import { MAX_FRASE, PARA_IMPRIMIR } from '@/lib/en-linea-atrae';
import type { EnLineaId } from '@/lib/formato-ids';

export type Lugar = 'mesas' | 'mostrador' | 'bolsa' | 'codigo';
/** Cómo se pone en la mesa. */
export type Montaje = 'pie' | 'acrilico' | 'pegado';
/** «tinta» = fondo blanco, para gastar poco o si no hay fotos. */
export type DisenoImpreso = EnLineaId | 'tinta';

export interface Tamano {
  id: string;
  nombre: string;
  /** Lo que mide la pieza, en milímetros. */
  w: number;
  h: number;
  /** El lado del código, en milímetros. */
  codigo: number;
  columnas: number;
  filas: number;
  /** La hoja va acostada. */
  apaisada?: true;
  /** Dos caras y una pestaña: se dobla y se para sola. */
  doble?: true;
  /** La hoja (o su mitad) es la pieza: lleva una orilla blanca, porque casi ninguna impresora llega al borde. */
  orilla?: number;
  /** Lo que se dice de la medida, si no es la de la pieza. */
  medida?: string;
}

export const HOJA = { w: 215.9, h: 279.4 } as const;
/** La pestaña que se pega por debajo. */
export const PESTANA = 20;
const ORILLA = 6;

const MEDIA: Tamano = { id: 'media', nombre: 'Media carta', medida: '14 × 21.5 cm', w: HOJA.h / 2 - 2 * ORILLA, h: HOJA.w - 2 * ORILLA, codigo: 50, columnas: 2, filas: 1, apaisada: true, orilla: ORILLA };
const CARTA: Tamano = { id: 'carta', nombre: 'Carta', medida: '21.5 × 28 cm', w: HOJA.w - 2 * ORILLA, h: HOJA.h - 2 * ORILLA, codigo: 70, columnas: 1, filas: 1, orilla: ORILLA };

export const TAMANOS: Record<Montaje | 'mostrador' | 'bolsa', readonly Tamano[]> = {
  pie: [
    { id: 'normal', nombre: 'Normal', w: 100, h: 120, codigo: 36, columnas: 2, filas: 1, doble: true },
    { id: 'angosto', nombre: 'Angosto', w: 65, h: 120, codigo: 34, columnas: 3, filas: 1, doble: true },
  ],
  acrilico: [
    { id: 'foto', nombre: '10 × 15', w: 100, h: 150, codigo: 40, columnas: 2, filas: 1 },
    MEDIA,
    CARTA,
  ],
  pegado: [
    { id: 'chico', nombre: 'Chico', w: 65, h: 65, codigo: 34, columnas: 3, filas: 4 },
    { id: 'grande', nombre: 'Grande', w: 100, h: 100, codigo: 50, columnas: 2, filas: 2 },
  ],
  mostrador: [CARTA, MEDIA],
  bolsa: [{ id: 'bolsa', nombre: 'Tarjetita', w: 95, h: 60, codigo: 30, columnas: 2, filas: 4 }],
};

export const MONTAJES: readonly { id: Montaje; nombre: string }[] = [
  { id: 'pie', nombre: 'De pie' },
  { id: 'acrilico', nombre: 'En acrílico' },
  { id: 'pegado', nombre: 'Pegado' },
];

export const tamanosDe = (lugar: Exclude<Lugar, 'codigo'>, montaje: Montaje): readonly Tamano[] => TAMANOS[lugar === 'mesas' ? montaje : lugar];

const cm = (mm: number) => String(Math.round(mm) / 10);
export const medidaDeTamano = (t: Tamano): string => t.medida ?? `${cm(t.w)} × ${cm(t.h)} cm`;

/** El lado del código en ese diseño: sin fotos que cuidar, va más grande. */
export const codigoDe = (t: Pick<Tamano, 'w' | 'h' | 'codigo'>, diseno: DisenoImpreso): number => (diseno === 'tinta' && t.h > t.w ? Math.round(Math.min(t.w * 0.56, t.h * 0.38)) : t.codigo);

/** A cuántos centímetros se lee: unas diez veces su lado. */
export const leeA = (codigoMm: number): number => Math.floor(codigoMm / 5) * 5;

/* ── La hoja ──────────────────────────────────────────────── */

export const porHoja = (t: Tamano): number => t.columnas * t.filas;
export const cuantasHojas = (piezas: number, t: Tamano): number => Math.max(1, Math.ceil(piezas / porHoja(t)));
export const hojaDe = (t: Tamano): { w: number; h: number } => (t.apaisada ? { w: HOJA.h, h: HOJA.w } : { ...HOJA });

export interface Puesto { x: number; y: number; w: number; h: number }

/** Lo que ocupa cada pieza en el papel, con sus dos caras y su pestaña si se para sola. */
export function piezasEnHoja(t: Tamano): Puesto[] {
  const hoja = hojaDe(t), o = t.orilla ?? 0, w = t.w + 2 * o, h = (t.doble ? 2 * t.h + PESTANA : t.h) + 2 * o;
  const x0 = (hoja.w - w * t.columnas) / 2, alto = h * t.filas;
  // Lo que se recorta va un poco arriba: abajo queda lugar para decir cómo.
  const y0 = o ? 0 : Math.min(12, (hoja.h - alto) / 2);
  return Array.from({ length: porHoja(t) }, (_, i) => ({ x: x0 + (i % t.columnas) * w, y: y0 + Math.floor(i / t.columnas) * h, w, h }));
}

/** Lo que va en cada hoja: el número de la mesa o null si todas dicen lo mismo. Las que no son de una mesa llenan la hoja. */
export function repartir(mesas: readonly number[] | null, t: Tamano): (number | null)[][] {
  const n = porHoja(t);
  if (!mesas) return [Array.from({ length: n }, () => null)];
  return Array.from({ length: cuantasHojas(mesas.length, t) }, (_, i) => mesas.slice(i * n, (i + 1) * n));
}

/** Qué se hace al salir de la impresora. */
export function consejoDe(lugar: Lugar, t: Tamano): string {
  if (lugar === 'bolsa') return 'Corta y engrapa una a cada bolsa: la próxima vez piden directo. Algunas apps de reparto no permiten meter publicidad propia: revisa tu contrato.';
  if (t.doble) return 'Corta, dobla por las líneas y pega la pestaña: se para solo y se lee de los dos lados.';
  if (t.id === 'carta') return 'La hoja entera va en el acrílico o el marco.';
  if (t.id === 'media') return 'Corta la hoja a la mitad y mete cada parte en su acrílico.';
  if (t.id === 'foto') return 'Corta por la línea y mételo en un acrílico de 10 × 15 cm.';
  return 'Imprímelo en papel adhesivo, o pégalo con plástico transparente encima.';
}

/* ── Los diseños ──────────────────────────────────────────── */

/** En una pieza cuadrada o acostada, el teléfono no cabe junto al código. */
export const esCompacto = (t: Pick<Tamano, 'w' | 'h'>): boolean => t.h <= t.w;
const COMPACTOS: readonly DisenoImpreso[] = ['todafoto', 'entera', 'tinta'];
export const disenosPara = (t: Pick<Tamano, 'w' | 'h'>): readonly DisenoImpreso[] => (esCompacto(t) ? COMPACTOS : [...PARA_IMPRIMIR, 'tinta']);

/* ── Lo que dicen ─────────────────────────────────────────── */

const EN_LA_MESA: Partial<Record<DisenoImpreso, readonly [string, string]>> = {
  mesa: ['Pide desde tu mesa, sin descargar nada.', 'Nuestra carta, con fotos y precios.'],
  todafoto: ['Se te antojó. Pídelo aquí.', 'Míralo antes de pedir.'],
  mano: ['Nuestra carta cabe en tu mano.', 'Nuestra carta cabe en tu mano.'],
  antojos: ['¿Qué se te antoja? Pídelo aquí.', '¿Qué se te antoja? Míralo en la carta.'],
  entera: ['Toda la carta, en tu teléfono.', 'Toda la carta, en tu teléfono.'],
};
const SIRVEN = [['Escanea y pide desde tu mesa.', 'Pide desde tu mesa, sin descargar nada.'], ['Mira la carta en tu teléfono.', 'Nuestra carta, con fotos y precios.']] as const;
const EN_EL_MOSTRADOR = [
  ['Pide en línea, sin descargar nada.', 'La próxima, pide sin llamar.', 'Toda la carta, en tu teléfono.'],
  ['Nuestra carta, con fotos y precios.', 'Mira la carta en tu teléfono.', 'Toda la carta, en tu teléfono.'],
] as const;
const EN_LA_BOLSA = [
  ['Tu próximo pedido, directo con nosotros.', 'La próxima, pídenos directo.', 'Pide sin llamar, desde tu teléfono.'],
  ['Nuestra carta, siempre a mano.', 'Mira nuestra carta en línea.'],
] as const;

/** Las frases listas, la del diseño primero. `pide` = desde ahí se puede pedir. */
export function frasesImpresas(lugar: Exclude<Lugar, 'codigo'>, diseno: DisenoImpreso, pide: boolean): string[] {
  const n = pide ? 0 : 1;
  if (lugar === 'bolsa') return [...EN_LA_BOLSA[n]];
  // En el mostrador ya están aquí: ni «desde tu casa» ni «antes de venir».
  if (lugar === 'mostrador') return [...new Set([(diseno === 'mesa' ? null : EN_LA_MESA[diseno]?.[n]) ?? EN_EL_MOSTRADOR[n][0], ...EN_EL_MOSTRADOR[n]])].slice(0, 3);
  return [...new Set([EN_LA_MESA[diseno]?.[n], ...SIRVEN[n]])].filter((x): x is string => !!x).slice(0, 3);
}

/* Guardada cuando se podía pedir; si se apagó, prometería lo que ya no hay. */
const PROMETE = new Set<string>([...SIRVEN[0], ...EN_LA_BOLSA[0], ...EN_EL_MOSTRADOR[0].slice(0, 2), ...Object.values(EN_LA_MESA).filter(([con, sin]) => con !== sin).map(([con]) => con)]);

export function fraseImpresa(lugar: Exclude<Lugar, 'codigo'>, diseno: DisenoImpreso, pide: boolean, suya?: string): string {
  const f = suya?.trim().slice(0, MAX_FRASE);
  return f && (pide || !PROMETE.has(f)) ? f : frasesImpresas(lugar, diseno, pide)[0];
}

/** El renglón de abajo que el dueño puede agregar: el Wi-Fi, un horario. */
export const MAX_NOTA = 44;

/* ── Las mesas escogidas ──────────────────────────────────── */

/** «13,14» de la dirección → las que existen, en orden y sin repetir; null si no pide ninguna. */
export function mesasDeLaUrl(x: unknown, total: number): number[] | null {
  if (typeof x !== 'string' || x.length > 400) return null;
  const van = [...new Set(x.split(',').map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= total).sort((a, b) => a - b);
  return van.length ? van : null;
}

/** [1, 2, 3, 7] → «1 a 3 y 7». */
export function mesasEnPalabras(mesas: readonly number[]): string {
  const tramos: string[] = [];
  for (let i = 0; i < mesas.length; i++) {
    const desde = mesas[i];
    while (mesas[i + 1] === mesas[i] + 1) i++;
    if (mesas[i] === desde) tramos.push(String(desde));
    else if (mesas[i] === desde + 1) tramos.push(String(desde), String(mesas[i]));
    else tramos.push(`${desde} a ${mesas[i]}`);
  }
  return tramos.length < 2 ? tramos.join('') : `${tramos.slice(0, -1).join(', ')} y ${tramos[tramos.length - 1]}`;
}
