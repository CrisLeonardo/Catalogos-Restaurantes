/* Los nombres de los formatos de Atrae clientes, solos: los usan tanto
   `atrae-clientes.ts` (lo guardado en el aparato) como `formatos-atrae.ts`
   (qué son y qué dicen), y así ninguno de los dos importa al otro en círculo. */

/** Los de un aviso: el del horario y uno de «Pide en línea». */
export type AvisoId = 'letrero' | 'llamada';

/** Los de «Pide en línea»: ocho diseños hechos con la letra, los colores y las fotos de su carta. */
export type EnLineaId = 'mesa' | 'todafoto' | 'ventana' | 'camino' | 'entera' | 'mensaje' | 'mano' | 'antojos';

/** Los que nacen de su carta: siete de platillo, tres de premio y tres de la primera vez (`lib/carta-atrae.ts`). */
export type DeCartaId =
  | 'pelicula' | 'trae' | 'cruce' | 'reloj' | 'grito' | 'tomas' | 'galeria'
  | 'casa' | 'puntos' | 'campana'
  | 'lugar' | 'gusto' | 'primera';

/** Los que llevan un dato del dueño: en el panel también nacen de su carta (`lib/dato-atrae.ts`). */
export type ConDatoId = 'yaesta' | 'mitades' | 'cual' | 'horno' | 'fechas' | 'resena' | 'quedan' | 'hora' | 'suma' | 'letrero';

export type FormatoId =
  | 'redondo' | 'palabras' | 'mordida' | 'limon' | 'postre' | 'viernes' | 'loteria' | 'revista' | 'rotulo' | 'quees'
  | ConDatoId | AvisoId | EnLineaId | DeCartaId;

const IDS: Record<FormatoId, true> = {
  redondo: true, yaesta: true, palabras: true, mordida: true,
  mitades: true, cual: true, limon: true, postre: true, viernes: true, horno: true, fechas: true, resena: true,
  quedan: true, hora: true, loteria: true, revista: true, rotulo: true, quees: true, suma: true,
  letrero: true, llamada: true,
  mesa: true, todafoto: true, ventana: true, camino: true, entera: true, mensaje: true, mano: true, antojos: true,
  pelicula: true, trae: true, cruce: true, reloj: true, grito: true, tomas: true, galeria: true,
  casa: true, puntos: true, campana: true, lugar: true, gusto: true, primera: true,
};

export function esFormato(x: unknown): x is FormatoId {
  return typeof x === 'string' && Object.hasOwn(IDS, x);
}

/* Los primeros se quitaron el 2026-12-25: la foto casi no se veía y la broma no iba
   con el platillo (etapa 1), o se rehicieron con la foto en grande (etapa 2).
   Lo guardado con ellos pasa al que más se le parece, y los carteles ya
   compartidos conservan su nombre en «lo que trajo». */
export const RETIRADOS: Record<string, { nombre: string; ahora: FormatoId }> = {
  camioneta: { nombre: 'La camioneta', ahora: 'mordida' },
  recibo: { nombre: 'El recibo', ahora: 'redondo' },
  periodico: { nombre: 'La noticia', ahora: 'palabras' },
  pizarra: { nombre: 'La pizarra del día', ahora: 'yaesta' },
  lucha: { nombre: 'El duelo', ahora: 'cual' },
  servilleta: { nombre: 'La servilleta', ahora: 'resena' },
  // El 2026-12-27 el premio y la primera vez pasaron a los que nacen de su carta.
  etiqueta: { nombre: 'La etiqueta', ahora: 'casa' },
  hola: { nombre: 'Hola', ahora: 'primera' },
};

/** El nombre de un formato que ya no se ofrece; null si no es de esos. */
export const nombreRetirado = (x: string): string | null => (Object.hasOwn(RETIRADOS, x) ? RETIRADOS[x].nombre : null);

/* Los generales salieron del panel el 2026-12-27: su letra y sus colores eran
   los mismos para todos los restaurantes. Siguen en /antojo, donde no hay una
   carta de la cual tomarlos. */
const SU_REEMPLAZO: Partial<Record<FormatoId, DeCartaId>> = {
  redondo: 'galeria', palabras: 'grito', mordida: 'cruce', limon: 'grito', postre: 'grito', viernes: 'grito',
  loteria: 'galeria', revista: 'pelicula', rotulo: 'pelicula', quees: 'tomas',
};

/** El que sale en el panel en lugar de ese; los que siguen ahí se quedan como están. */
export const enElPanel = (id: FormatoId): FormatoId => SU_REEMPLAZO[id] ?? id;

/** El formato que alguien dejó guardado en el panel; el que ya no se ofrece ahí pasa a su reemplazo. */
export function formatoGuardado(x: unknown): FormatoId | null {
  if (esFormato(x)) return enElPanel(x);
  return typeof x === 'string' && Object.hasOwn(RETIRADOS, x) ? enElPanel(RETIRADOS[x].ahora) : null;
}
