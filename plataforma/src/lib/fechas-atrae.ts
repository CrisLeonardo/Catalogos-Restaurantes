/* ============================================================
   LAS FECHAS DE AQUÍ, PARA «LAS FECHAS» (auditoría 2026-12-25, etapa 2)
   ------------------------------------------------------------
   Reglas puras. Las fechas en que en Guatemala se sale a comer o se
   encarga la comida, cuál se acerca y qué se dice de cada una.

   Las frases van en dos renglones (`\n`): el primero abre y el segundo
   remata, en grande. Ninguna ofrece un descuento ni un menú especial: eso
   solo lo sabe el dueño, que puede cambiarlas.
   ============================================================ */

export type FechaId = 'carino' | 'madre' | 'padre' | 'independencia' | 'nino' | 'santos' | 'nochebuena' | 'finDeAno' | 'quincena';

export interface FechaCerca {
  id: FechaId;
  fecha: Date;
  /** Días que faltan; 0 = es hoy. */
  faltan: number;
  /** Como se dice: «el Día de la Madre», «quincena». */
  nombre: string;
}

const FIJAS: Record<string, { id: Exclude<FechaId, 'quincena'>; nombre: string }> = {
  '2-14': { id: 'carino', nombre: 'el Día del Cariño' },
  '5-10': { id: 'madre', nombre: 'el Día de la Madre' },
  '6-17': { id: 'padre', nombre: 'el Día del Padre' },
  '9-15': { id: 'independencia', nombre: 'el Día de la Independencia' },
  '10-1': { id: 'nino', nombre: 'el Día del Niño' },
  '11-1': { id: 'santos', nombre: 'el Día de Todos los Santos' },
  '12-24': { id: 'nochebuena', nombre: 'Nochebuena' },
  '12-31': { id: 'finDeAno', nombre: 'fin de año' },
};

/** «el Día del Niño» viaja en el enlace como `nino`. */
export const esFecha = (x: unknown): x is FechaId => x === 'quincena' || Object.values(FIJAS).some((f) => f.id === x);

export const masDias = (f: Date, n: number) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n);

const especial = (hoy: Date, i: number): FechaCerca | null => {
  const fecha = masDias(hoy, i), x = FIJAS[`${fecha.getMonth() + 1}-${fecha.getDate()}`];
  return x ? { ...x, fecha, faltan: i } : null;
};
const quincena = (hoy: Date, i: number): FechaCerca | null => {
  const fecha = masDias(hoy, i);
  return fecha.getDate() === 15 || masDias(fecha, 1).getDate() === 1 ? { id: 'quincena', nombre: 'quincena', fecha, faltan: i } : null;
};

/** Las que vienen, en orden: las de los próximos dos meses y la quincena que sigue. Nunca está vacía. */
export function proximasFechas(hoy: Date): FechaCerca[] {
  const out: FechaCerca[] = [];
  let hayQuincena = false;
  for (let i = 0; i <= 60; i++) {
    const e = especial(hoy, i);
    if (e) out.push(e);
    // Fin de año también es quincena: van las dos y el dueño escoge de cuál habla.
    const q = hayQuincena ? null : quincena(hoy, i);
    if (q) { hayQuincena = true; out.push(q); }
  }
  return out;
}

/** Con cuántos días se empieza a hablar de una fecha: para apartar con tiempo, sin cansar. */
const CON_TIEMPO = 14;

/** La que toca si el dueño no escoge: una especial que ya se acerca o, si no hay, la quincena. */
export function fechaQueToca(hoy: Date): FechaCerca {
  const xs = proximasFechas(hoy);
  return xs.find((x) => x.id !== 'quincena' && x.faltan <= CON_TIEMPO) ?? xs.find((x) => x.id === 'quincena') ?? xs[0];
}

/** La que escogió el dueño, si todavía viene; si no, la que toca. */
export const fechaElegida = (hoy: Date, id?: FechaId): FechaCerca => proximasFechas(hoy).find((x) => x.id === id) ?? fechaQueToca(hoy);

/**
 * La fecha de la que ya se puede hablar ese día: una especial de la semana o
 * la quincena, si es hoy o mañana. null = ninguna.
 */
export function fechaDeEsosDias(hoy: Date): FechaCerca | null {
  for (let i = 0; i < 3; i++) { const e = especial(hoy, i); if (e) return e; }
  for (let i = 0; i < 2; i++) { const q = quincena(hoy, i); if (q) return q; }
  for (let i = 3; i <= 7; i++) { const e = especial(hoy, i); if (e) return e; }
  return null;
}

/** «Día de la Madre, 10 de mayo»: para escogerla de una lista. */
export function nombreYDia(x: FechaCerca): string {
  const n = x.nombre.replace(/^el /, '');
  return `${n.charAt(0).toUpperCase()}${n.slice(1)}, ${new Intl.DateTimeFormat('es-GT', { day: 'numeric', month: 'long' }).format(x.fecha)}`;
}

/** «diciembre». */
export const mesDe = (f: Date): string => new Intl.DateTimeFormat('es-GT', { month: 'long' }).format(f);

const diaDicho = (f: Date) => new Intl.DateTimeFormat('es-GT', { weekday: 'long' }).format(f);

/**
 * Cómo se dice que se acerca; null si no hay ninguna. Vista desde otro día (la
 * semana), «mañana» confundiría: ahí se dice el nombre del día.
 */
export function fechaCercana(hoy: Date, esHoy = true): string | null {
  const x = fechaDeEsosDias(hoy);
  if (!x) return null;
  if (!esHoy) return x.faltan ? `El ${diaDicho(x.fecha)} es ${x.nombre}` : `Es ${x.nombre}`;
  return x.faltan < 3 ? `${['Hoy es', 'Mañana es', 'Pasado mañana es'][x.faltan]} ${x.nombre}` : `Faltan ${x.faltan} días para ${x.nombre}`;
}

/** Lo que se le pide a quien lo ve. */
export function accionDeFecha(x: FechaCerca): string {
  if (x.id === 'quincena') return x.faltan ? `El ${diaDicho(x.fecha)} es quincena` : 'Hoy es quincena';
  return x.faltan ? `Aparta con tiempo para el ${x.fecha.getDate()}` : 'Hoy es el día';
}

const FRASES: Record<Exclude<FechaId, 'quincena'>, readonly string[]> = {
  carino: ['Flores, tal vez.\nCena, seguro.', 'Con cariño\ny con hambre.', 'Mesa para dos.\nPostre para uno.'],
  madre: ['Mamá no cocina\nel 10 de mayo.', 'Hoy pide ella.\nTú pagas.', 'Le tocó cocinar siempre.\nEse día, no.'],
  padre: ['Papá dice que no quiere nada.\nSí quiere.', 'Menos corbatas.\nMás comida.', 'Él escoge.\nTú invitas.'],
  independencia: ['Primero las antorchas.\nDespués, esto.', 'Quince de septiembre.\nMesa larga.', 'Se canta el himno.\nY se come.'],
  nino: ['Hoy mandan ellos.\nY piden esto.', 'Su día,\nsu antojo.', 'Que escojan ellos.\nY que repitan.'],
  santos: ['Primero los barriletes.\nDespués, la mesa.', 'Se vuela,\nse visita, se come.', 'Uno de noviembre.\nTodos a la mesa.'],
  nochebuena: ['El abrazo, a las doce.\nLa cena, antes.', 'Que esta vez\ncocine otro.', 'Tú pon la mesa.\nNosotros, la cena.'],
  finDeAno: ['A las doce, las uvas.\nA las ocho, esto.', 'El año se acaba.\nEl hambre, no.', 'Doce uvas\nno llenan.'],
};

/** Las frases listas de una fecha, en dos renglones. */
export function frasesDeFecha(x: FechaCerca): readonly string[] {
  if (x.id !== 'quincena') return FRASES[x.id];
  return x.faltan
    ? ['Ya casi es quincena.\nVe escogiendo.', 'Aguanta tantito.\nYa casi.', 'Se acerca la quincena\ny el antojo.']
    : ['Cayó la quincena.\nDate el gusto.', 'Hoy sí\nalcanza.', 'Primero lo primero:\ncomer rico.'];
}
