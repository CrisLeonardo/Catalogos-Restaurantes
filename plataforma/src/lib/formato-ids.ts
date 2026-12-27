/* Los nombres de los formatos de Atrae clientes, solos: los usan tanto
   `atrae-clientes.ts` (lo guardado en el aparato) como `formatos-atrae.ts`
   (qué son y qué dicen), y así ninguno de los dos importa al otro en círculo. */

/** Los de un aviso: cada uno es de una sola pieza (premio, primera vez, horario y «pide sin llamar»). */
export type AvisoId = 'etiqueta' | 'hola' | 'letrero' | 'llamada';

/** Los de «Pide en línea»: ocho diseños hechos con la letra, los colores y las fotos de su carta. */
export type EnLineaId = 'mesa' | 'todafoto' | 'ventana' | 'camino' | 'entera' | 'mensaje' | 'mano' | 'antojos';

export type FormatoId =
  | 'redondo' | 'yaesta' | 'palabras' | 'mordida'
  | 'mitades' | 'cual' | 'limon' | 'postre' | 'viernes' | 'horno' | 'fechas' | 'resena'
  | 'quedan' | 'hora' | 'loteria' | 'revista' | 'rotulo' | 'quees' | 'suma'
  | AvisoId | EnLineaId;

const IDS: Record<FormatoId, true> = {
  redondo: true, yaesta: true, palabras: true, mordida: true,
  mitades: true, cual: true, limon: true, postre: true, viernes: true, horno: true, fechas: true, resena: true,
  quedan: true, hora: true, loteria: true, revista: true, rotulo: true, quees: true, suma: true,
  etiqueta: true, hola: true, letrero: true, llamada: true,
  mesa: true, todafoto: true, ventana: true, camino: true, entera: true, mensaje: true, mano: true, antojos: true,
};

export function esFormato(x: unknown): x is FormatoId {
  return typeof x === 'string' && Object.hasOwn(IDS, x);
}

/** Dónde se publica un cartel de «Pide en línea»: cambia cómo pide que lo busquen. */
export type Red = 'whatsapp' | 'instagram' | 'facebook';

export const esRed = (x: unknown): x is Red => x === 'whatsapp' || x === 'instagram' || x === 'facebook';

/* Los que se quitaron el 2026-12-25: la foto casi no se veía y la broma no iba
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
};

/** El nombre de un formato que ya no se ofrece; null si no es de esos. */
export const nombreRetirado = (x: string): string | null => (Object.hasOwn(RETIRADOS, x) ? RETIRADOS[x].nombre : null);

/** El formato que alguien dejó guardado; el que ya no existe pasa a su reemplazo. */
export function formatoGuardado(x: unknown): FormatoId | null {
  if (esFormato(x)) return x;
  return typeof x === 'string' && Object.hasOwn(RETIRADOS, x) ? RETIRADOS[x].ahora : null;
}
