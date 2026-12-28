/* ============================================================
   LOS CARTELES QUE NACEN DE SU CARTA (maqueta aprobada, 2026-12-27)
   ------------------------------------------------------------
   Reglas puras, sin navegador. Trece diseños para un platillo, un premio o
   la primera vez, con la letra, los colores y las fotos de la carta de cada
   restaurante, igual que los de «Pide en línea». El dibujo está en
   `lib/documents/carta-art.ts`.

     · Su color nunca llena el fondo: va en la mitad de la frase y en lo que
       hay que mirar.
     · Solo se ofrece el que se le va a ver bien y dice algo cierto: «Lo que
       trae» sale si la descripción del platillo enumera lo que lleva, y
       «Mucho gusto», si se sabe de qué platillo es la foto.
     · La hora de «Ya es hora» es una a la que ese día está abierto.
   ============================================================ */

import { BORROSA, type EstiloCarta, type Hueco } from '@/lib/en-linea-atrae';
import type { DeCartaId, FormatoId } from '@/lib/formato-ids';
import type { FormatoAtrae } from '@/lib/formatos-atrae';
import { articuloDe, esDeAntojo, frasesDe, nombreCorto, type Momento, type TipoPlatillo } from '@/lib/frases-atrae';

/* ── Cuáles son ───────────────────────────────────────────── */

export interface DisenoDeCarta extends FormatoAtrae {
  id: DeCartaId;
  de: 'platillo' | 'premio' | 'bienvenida';
  /** No lleva foto: le sirve también a quien no la tiene. */
  sinFoto?: true;
}

export const DE_CARTA_ATRAE: readonly DisenoDeCarta[] = [
  { id: 'pelicula', de: 'platillo', nombre: 'De película', para: 'Tu platillo como estreno de cine', frase: { renglones: 1, max: 26 }, aSuGusto: true },
  { id: 'trae', de: 'platillo', nombre: 'Lo que trae', para: 'Sus ingredientes, uno por uno', frase: { renglones: 1, max: 16 }, aSuGusto: true },
  { id: 'cruce', de: 'platillo', nombre: 'El cruce', para: 'El nombre pasa del papel a la foto', aSuGusto: true },
  { id: 'reloj', de: 'platillo', nombre: 'Ya es hora', para: 'La hora del antojo, en grande', frase: { renglones: 1, max: 28 }, aSuGusto: true },
  { id: 'grito', de: 'platillo', nombre: 'Dos palabras', para: 'La foto manda y un grito la remata', frase: { renglones: 2, max: 24 }, aSuGusto: true },
  { id: 'tomas', de: 'platillo', nombre: 'Tres tomas', para: 'La misma foto, cada vez más cerca', frase: { renglones: 3, max: 40 }, aSuGusto: true },
  { id: 'galeria', de: 'platillo', nombre: 'De galería', para: 'Enmarcado, con su ficha', frase: { renglones: 2, max: 28 }, aSuGusto: true },
  { id: 'casa', de: 'premio', nombre: 'La casa invita', para: 'El precio tachado y en cero', frase: { renglones: 2, max: 34 } },
  { id: 'puntos', de: 'premio', nombre: 'Ya vas aquí', para: 'Cuánto se acercan con un pedido' },
  { id: 'campana', de: 'premio', nombre: 'Se destapa', para: 'El premio, bajo la campana', sinFoto: true },
  { id: 'lugar', de: 'bienvenida', nombre: 'Tu lugar', para: 'La mesa puesta y su tarjeta', frase: { renglones: 2, max: 30 }, sinFoto: true },
  { id: 'gusto', de: 'bienvenida', nombre: 'Mucho gusto', para: 'El platillo se presenta solo' },
  { id: 'primera', de: 'bienvenida', nombre: 'Primera vez', para: 'Una frase y su regalo', frase: { renglones: 2, max: 34 } },
];

const POR_ID = new Map(DE_CARTA_ATRAE.map((d) => [d.id as FormatoId, d]));
export const esDeCarta = (id: FormatoId | null | undefined): id is DeCartaId => !!id && POR_ID.has(id);
export const disenoDeCarta = (id: DeCartaId): DisenoDeCarta => POR_ID.get(id)!;
/** Los de esa pieza, en su orden. */
export const deCartaPara = (de: string): readonly DisenoDeCarta[] => DE_CARTA_ATRAE.filter((d) => d.de === de);

/* ── A quién se le ofrece ─────────────────────────────────── */

/** Dónde va la foto en cada diseño, en el cartel de 1080 × 1350; `z` = lo más cerca que llega. */
export const HUECOS_CARTA: Record<DeCartaId, Hueco> = {
  pelicula: { x: -90, y: 0, w: 1260, h: 1080, z: 1 },
  trae: { x: -70, y: 0, w: 1350, h: 1350, z: 1 },
  cruce: { x: 360, y: 0, w: 720, h: 986, z: 1 },
  reloj: { x: -60, y: 330, w: 1200, h: 840, z: 1 },
  grito: { x: -60, y: 0, w: 1200, h: 1130, z: 1 },
  tomas: { x: 0, y: 0, w: 1080, h: 420, z: 1 },
  galeria: { x: 202, y: 146, w: 676, h: 676, z: 1 },
  casa: { x: 0, y: 262, w: 1080, h: 1080, z: 1 },
  puntos: { x: 190, y: 396, w: 700, h: 700, z: 1.04 },
  campana: { x: 0, y: 0, w: 1080, h: 1350, z: 1 },
  lugar: { x: 0, y: 0, w: 1080, h: 1350, z: 1 },
  gusto: { x: 0, y: 280, w: 1080, h: 950, z: 1 },
  primera: { x: -60, y: 0, w: 1200, h: 1130, z: 1 },
};

/** Cuánto se acerca cada una de las tres tomas. */
export const ACERCA = [1, 1.5, 2.1] as const;

/** Con menos de tres no hay nada que enumerar. */
export const MINIMO_TRAE = 3;

export interface TieneParaCarta {
  /** Cuántas cosas enumera su descripción. */
  trae: number;
  /** Se sabe de qué platillo es la foto. */
  conNombre: boolean;
  /** Hay un platillo que lo acerca al premio sin darlo entero. */
  conEjemplo: boolean;
  /** El tamaño de su foto; null = todavía no se sabe. */
  foto: readonly [number, number] | null;
}

/** Se le va a ver bien, y lo que dice es cierto. */
export function seOfreceDeCarta(id: DeCartaId, x: TieneParaCarta): boolean {
  if ((id === 'trae' && x.trae < MINIMO_TRAE) || (id === 'gusto' && !x.conNombre) || (id === 'puntos' && !x.conEjemplo)) return false;
  // En el marco va más chica que en ningún otro: ahí cabe hasta la foto que no alcanza para los demás.
  if (!x.foto || id === 'galeria' || POR_ID.get(id)!.sinFoto) return true;
  const h = HUECOS_CARTA[id], z = id === 'tomas' ? ACERCA[2] : h.z;
  return Math.max(h.w / x.foto[0], h.h / x.foto[1]) * z <= BORROSA;
}

/* ── El nombre y lo que trae ──────────────────────────────── */

const GENERICO = /^(especialidad|combo|orden|plato|porción|porcion|menú|menu|promo|promoción)$/i;

/** El que cabe en grande. «Especialidad de loroco» no se queda en «Especialidad»: solo no dice nada. */
export function nombreDeCartel(nombre: string, max = 17): string {
  const corto = nombreCorto(nombre, max);
  return GENERICO.test(corto) ? nombre.trim() : corto;
}

const DE_MAS = /^(?:acompañad[oa]s?|servid[oa]s?|bañad[oa]s?|cubiert[oa]s?|rellen[oa]s?|incluye|con|de|más|un toque de|un poco de)\s+(?:(?:con|de|en)\s+)?/i;

/**
 * Lo que lleva un platillo, uno por uno, sacado de su descripción: lo que va
 * después de «con» o «de», separado por comas. Vacío si no lo enumera.
 */
export function loQueTrae(descripcion: string | null | undefined): string[] {
  let t = (descripcion ?? '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().split(/[.;:!?](?:\s|$)/)[0].trim();
  const i = t.indexOf(','), cabeza = t.slice(0, i);
  if (i < 0) return [];
  if (cabeza.length > 24 || / con /.test(cabeza)) {
    const m = cabeza.match(/^.* con (.+)$/) ?? cabeza.match(/^.* de (.+)$/);
    if (!m) return [];
    t = m[1] + t.slice(i);
  }
  const partes = t.split(/,\s*(?:y\s+)?|\s+y\s+/).map((p) => p.trim().replace(DE_MAS, '').replace(/ (?:de la casa|a elección|al gusto|a tu gusto)$/, '')).filter(Boolean);
  // Si una parte es toda una explicación, no era una lista: mejor no sacarla de contexto.
  if (partes.some((p) => p.length > 24 || /\b(elige|escoge|elegir|escoger|opcional|o)\b/i.test(p))) return [];
  return [...new Set(partes.map((p) => p.charAt(0).toLocaleUpperCase('es') + p.slice(1)))].slice(0, 6);
}

/** La descripción que cabe en un cartel: entera, hasta su primer punto o hasta la última coma. */
export function descripcionDeCartel(descripcion: string | null | undefined, max = 120): string {
  const t = (descripcion ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const frase = t.split(/(?<=[.;!?])\s/)[0].trim();
  if (frase.length >= 12 && frase.length <= max) return frase.replace(/;$/, '.');
  const cabe = t.slice(0, max), coma = cabe.lastIndexOf(',');
  return coma >= 40 ? `${cabe.slice(0, coma)}.` : `${cabe.slice(0, max - 1).replace(/[\s,;:.]+\S*$/, '')}…`;
}

/** «una parrillada», «unos nachos»: para decir qué pedir. */
export const unoDe = (nombre: string): string => ({ El: 'un', La: 'una', Los: 'unos', Las: 'unas' })[articuloDe(nombre)];

/** «soy la», «somos los»: cómo se presenta. */
export const sePresenta = (nombre: string): string => { const a = articuloDe(nombre).toLowerCase(); return `${a.endsWith('s') ? 'somos' : 'soy'} ${a}`; };

/* ── Las frases ───────────────────────────────────────────── */

interface Reloj { dice: string; hora: string; /** La misma, de 0 a 24. */ a: number }
const RELOJ = {
  desayuno: { dice: 'Hora de desayunar.', hora: '7:30', a: 7.5 },
  almuerzo: { dice: 'Hora de almorzar.', hora: '12:45', a: 12.75 },
  sed: { dice: 'Hora de refrescarse.', hora: '2:30', a: 14.5 },
  dulce: { dice: 'Hora de algo dulce.', hora: '3:45', a: 15.75 },
  cafe: { dice: 'Hora de un cafecito.', hora: '3:45', a: 15.75 },
  refaccion: { dice: 'Hora de refaccionar.', hora: '4:15', a: 16.25 },
  pizza: { dice: 'Hora de pizza.', hora: '7:15', a: 19.25 },
  cena: { dice: 'Hora de cenar.', hora: '7:30', a: 19.5 },
} as const satisfies Record<string, Reloj>;

const SUS_HORAS: Partial<Record<TipoPlatillo, readonly (keyof typeof RELOJ)[]>> = {
  desayuno: ['desayuno', 'refaccion'], cafe: ['cafe', 'refaccion', 'desayuno'], postre: ['dulce', 'refaccion'], pan: ['refaccion', 'dulce', 'desayuno'],
  bebida: ['sed', 'almuerzo', 'cena'], pizza: ['pizza', 'almuerzo', 'cena'],
};

/** Las horas de ese platillo: primero las de cuando está abierto y, por la tarde, la cena antes que el almuerzo. */
function relojesDe(tipo: TipoPlatillo, momento: Momento | null, abre?: (hora: number) => boolean): Reloj[] {
  const deNoche = momento === 'tarde' || momento === 'noche';
  const van = (SUS_HORAS[tipo] ?? (deNoche ? ['cena', 'almuerzo'] : ['almuerzo', 'cena'])).map((x) => RELOJ[x as keyof typeof RELOJ]);
  return abre ? [...van.filter((r) => abre(r.a)), ...van.filter((r) => !abre(r.a))] : van;
}

/** La hora que va con esa frase: la de la lista o, si la escribió el dueño, la de la comida que nombra. */
export function horaDe(frase: string, tipo: TipoPlatillo, momento: Momento | null, abre?: (hora: number) => boolean): string {
  const de = (Object.values(RELOJ) as Reloj[]).find((r) => r.dice === frase.trim());
  if (de) return de.hora;
  const f = frase.toLowerCase();
  const suya = /desayun/.test(f) ? RELOJ.desayuno : /almorz|almuerzo/.test(f) ? RELOJ.almuerzo : /\bcen(ar|a|emos)\b/.test(f) ? RELOJ.cena : /refacci/.test(f) ? RELOJ.refaccion : null;
  return (suya ?? relojesDe(tipo, momento, abre)[0]).hora;
}

/** Lo que se dice de unos nachos o de una limonada no sirve para toda su familia. */
const GRITOS_PROPIOS: readonly [RegExp, string][] = [
  [/\bnachos\b/i, 'No son\npara uno.'],
  [/\b(jugo|limonada|naranjada|horchata|jamaica|tamarindo|gaseosa|soda|té frío|fresco|maracuyá)\b/i, 'Con mucho\nhielo.'],
];

/** El grito que ya le queda a ese platillo por su nombre: gana sobre los que se turnan. */
export const gritoPropio = (nombre: string): string | undefined => GRITOS_PROPIOS.find(([re]) => re.test(nombre))?.[1];

/** De jueves a domingo se sale: el viernes y el sábado, el grito es el día. */
const DE_SALIR: Partial<Record<number, string>> = { 5: 'Ya es\nviernes.', 6: 'Ya es\nsábado.' };

/** Nombra un día: guardada, otro día mentiría. */
export const nombraUnDia = (frase: string): boolean => /\b(lunes|martes|miércoles|jueves|viernes|sábado|domingo|hoy es)\b/i.test(frase);

const conPunto = (f: string): string => (/[.!?…]$/.test(f) ? f : `${f}.`);

export interface ParaSuFrase {
  tipo: TipoPlatillo;
  momento: Momento | null;
  nombre?: string;
  hoy?: Date | null;
  /** Se pide al salir: unas alitas sí, un capuchino no. */
  deSalir?: boolean;
  abre?: (hora: number) => boolean;
}

/** Las frases listas de un diseño; vacío = la suya se arma sola con sus datos. */
export function frasesDeCarta(id: DeCartaId, x: ParaSuFrase): string[] {
  switch (id) {
    case 'pelicula': return ['Hoy, en tu mesa', 'Hoy, en cartelera', ...(x.momento === 'tarde' || x.momento === 'noche' ? ['Esta noche, en tu mesa'] : [])];
    case 'trae': return ['Y tú.', 'Y hambre.', 'Y ya.'];
    case 'reloj': return relojesDe(x.tipo, x.momento, x.abre).map((r) => r.dice);
    case 'grito': {
      const propio = gritoPropio(x.nombre ?? ''), dia = x.deSalir && x.hoy ? DE_SALIR[x.hoy.getDay()] : undefined;
      return [...new Set([dia, propio, ...frasesDe(x.tipo, 'grito', x.momento).map(conPunto)].filter((f): f is string => !!f))];
    }
    case 'tomas': return esDeAntojo(x.tipo) ? ['Míralo.\nHuélelo.\nPídelo.', 'Cerca.\nMás cerca.\nTuyo.'] : ['Míralo.\nHuélelo.\nPídelo.', 'Se mira.\nSe huele.\nSe acaba.', 'Cerca.\nMás cerca.\nTuyo.'];
    case 'galeria': return ['Obra\nde la casa.', 'Se mira\ny se come.', 'Esta sí\nse toca.'];
    case 'casa': return ['Este lo\ninvita la casa.', 'Va por cuenta\nde la casa.', 'Tus puntos\ninvitan.'];
    case 'lugar': return ['Te guardamos\nun lugar.', 'La mesa\nya está puesta.', 'Aquí cabe\nuno más.'];
    case 'primera': return ['Siempre hay\nuna primera vez.', 'Alguna vez\nhay que probar.', 'La primera\nnunca se olvida.'];
    default: return [];
  }
}

/* ── Lo que recibe el dibujante ───────────────────────────── */

export interface DatosDeCarta {
  carta: EstiloCarta;
  /** 0 = el de su carta. */
  color: number;
  descripcion: string;
  trae: string[];
  /** «12:45», para «Ya es hora». */
  hora: string;
}
