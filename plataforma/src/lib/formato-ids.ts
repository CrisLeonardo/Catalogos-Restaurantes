/* Los nombres de los formatos de Atrae clientes, solos: los usan tanto
   `atrae-clientes.ts` (lo guardado en el aparato) como `formatos-atrae.ts`
   (qué son y qué dicen), y así ninguno de los dos importa al otro en círculo. */

export type FormatoId =
  | 'redondo' | 'yaesta' | 'palabras' | 'mordida'
  | 'rotulo' | 'loteria' | 'quees' | 'revista' | 'lucha' | 'pizarra' | 'quedan' | 'hora' | 'servilleta';

const IDS: Record<FormatoId, true> = {
  redondo: true, yaesta: true, palabras: true, mordida: true,
  rotulo: true, loteria: true, quees: true, revista: true, lucha: true, pizarra: true, quedan: true, hora: true, servilleta: true,
};

export function esFormato(x: unknown): x is FormatoId {
  return typeof x === 'string' && Object.hasOwn(IDS, x);
}

/* Los que se quitaron el 2026-12-25 (la foto casi no se veía y la broma no
   iba con el platillo). Lo guardado con ellos pasa al que más se le parece, y
   los carteles ya compartidos conservan su nombre en «lo que trajo». */
export const RETIRADOS: Record<string, { nombre: string; ahora: FormatoId }> = {
  camioneta: { nombre: 'La camioneta', ahora: 'mordida' },
  recibo: { nombre: 'El recibo', ahora: 'redondo' },
  periodico: { nombre: 'La noticia', ahora: 'palabras' },
};

/** El nombre de un formato que ya no se ofrece; null si no es de esos. */
export const nombreRetirado = (x: string): string | null => (Object.hasOwn(RETIRADOS, x) ? RETIRADOS[x].nombre : null);

/** El formato que alguien dejó guardado; el que ya no existe pasa a su reemplazo. */
export function formatoGuardado(x: unknown): FormatoId | null {
  if (esFormato(x)) return x;
  return typeof x === 'string' && Object.hasOwn(RETIRADOS, x) ? RETIRADOS[x].ahora : null;
}
