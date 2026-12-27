/* ============================================================
   LOS CUATRO AVISOS CON FOTO: QUÉ DICEN (auditoría 2026-12-25, etapa 3)
   ------------------------------------------------------------
   Reglas puras. El premio, la primera vez, el horario y «pide sin llamar»
   salen con la foto en grande, como los platillos. Cada uno tiene su propio
   cartel, y todo lo que dice sale de lo que el restaurante tiene encendido.
   El dibujo está en `lib/documents/avisos-art.ts`.
   ============================================================ */

import { hayPuntos, hora12, modosDeEntrega, premioGratis, tramosDelDia, type DatosAtrae, type Pieza, type PlatilloAtrae, type TipoPieza } from '@/lib/atrae-clientes';
import type { AvisoId } from '@/lib/formato-ids';
import { tipoDePlatillo } from '@/lib/frases-atrae';

type TipoAviso = Exclude<TipoPieza, 'platillo'>;

/** El cartel de cada aviso. «Pide en línea» tiene además los suyos (`en-linea-atrae.ts`): «¿Aló?» es uno más. */
const DE_CADA_UNO: Record<TipoAviso, AvisoId> = { premio: 'etiqueta', bienvenida: 'hola', horario: 'letrero', 'sin-llamar': 'llamada' };

/** El que le toca a esa pieza; null si es un platillo. */
export const avisoDe = (tipo: TipoPieza): AvisoId | null => (tipo === 'platillo' ? null : DE_CADA_UNO[tipo]);

export type DatosAviso =
  /** `antes` = lo que cuesta ese platillo en la carta; vacío si el premio no es un platillo con precio. */
  | { id: 'etiqueta'; titulo: string; puntos: number; cero: string; antes: string; regla: string }
  | { id: 'hola'; grande: string; resto: string[] }
  /** Un renglón por turno. */
  | { id: 'letrero'; horas: string[] }
  | { id: 'llamada'; burbujas: [string, string, string]; apoyo: string };

const puntos = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'punto' : 'puntos'}`;

/** El mismo formato de precio con un cero: «Q10» → «Q0». */
const enCero = (precio: string): string => (/\d/.test(precio) ? precio.replace(/\d[\d.,]*/, '0') : '0');

/** «12:00» y «15:00» → «12 a 3 p. m.»; «07:00» y «15:00» → «7 a. m. a 3 p. m.»; el día entero, «las 24 horas». */
export function turno([abre, cierra]: readonly [string, string]): string {
  if (abre === cierra || (abre === '00:00' && (cierra === '23:59' || cierra === '24:00'))) return 'las 24 horas';
  const a = hora12(abre), c = hora12(cierra), mitad = (t: string) => t.slice(-5);
  return `${mitad(a) === mitad(c) ? a.slice(0, -6) : a} a ${c}`;
}

/** Lo que dice el aviso de esa pieza; null si es un platillo o ya no hay qué prometer. */
export function datosDeAviso(p: Pieza, d: DatosAtrae, fecha: Date): DatosAviso | null {
  if (p.tipo === 'premio') {
    const premio = hayPuntos(d) ? d.premios.find((x) => x.id === p.ref) : undefined;
    if (!premio || !d.lealtad) return null;
    const { puntosPorMonto, montoTexto } = d.lealtad;
    return {
      id: 'etiqueta', titulo: premioGratis(premio.titulo), puntos: premio.puntos, cero: enCero(montoTexto), antes: premio.antes ?? '',
      regla: `Cada ${montoTexto} que pides en línea te da ${puntos(puntosPorMonto)}.`,
    };
  }
  if (p.tipo === 'bienvenida') {
    if (!hayPuntos(d)) return null;
    const n = d.lealtad.bienvenida;
    return n > 0
      ? { id: 'hola', grande: puntos(n), resto: ['de regalo en tu', 'primer pedido'] }
      : { id: 'hola', grande: 'El doble', resto: ['de puntos en tu', 'primer pedido'] };
  }
  if (p.tipo === 'horario') {
    const horas = tramosDelDia(d.horario, fecha).map(turno);
    return horas.length ? { id: 'letrero', horas: horas.map((h, i) => (i && i === horas.length - 1 ? `y ${h}` : h)) } : null;
  }
  if (p.tipo === 'sin-llamar') {
    return d.enLinea
      ? { id: 'llamada', burbujas: ['¿Aló?', '¿Me oye?', '¿Aló?'], apoyo: d.domicilio ? 'Escoges, pides y ves por dónde va.' : 'Escoges, pides y ves cuándo está.' }
      : { id: 'llamada', burbujas: ['¿Qué hay hoy?', '¿Y a cómo?', '¿Tiene fotos?'], apoyo: 'Platillos, fotos y precios, al día.' };
  }
  return null;
}

/* En los mosaicos salen juntos: cada uno toma un platillo distinto de los que
   más se piden. El premio no está: la etiqueta de «gratis» sobre otro plato
   prometería lo que no es. */
const LUGAR: Partial<Record<TipoPieza, number>> = { 'sin-llamar': 0, bienvenida: 1, horario: 2 };

/** De qué platillo es la foto de un aviso que no trae la suya; null = no hay, y sale el diseño clásico. */
export function platilloDelAviso(tipo: TipoPieza, d: DatosAtrae): PlatilloAtrae | null {
  const lugar = LUGAR[tipo];
  if (lugar === undefined) return null;
  const conFoto = d.platillos.filter((p) => p.foto);
  // Una gaseosa suele estar entre lo más pedido, pero no antoja: solo si no hay comida.
  const comida = conFoto.filter((p) => tipoDePlatillo(p.nombre, p.categoria) !== 'bebida');
  const xs = comida.length ? comida : conFoto;
  return xs.length ? xs[lugar % xs.length] : null;
}

/** Los platillos de un cartel de «Pide en línea»: el suyo y otros con foto, los que más se piden primero y las bebidas al final. */
export function platosEnLinea(d: DatosAtrae, suyo: PlatilloAtrae | null, cuantos = 6): PlatilloAtrae[] {
  const otros = d.platillos.filter((p) => p.foto && p.id !== suyo?.id), esBebida = (p: PlatilloAtrae) => tipoDePlatillo(p.nombre, p.categoria) === 'bebida';
  return [...otros.filter((p) => !esBebida(p)), ...otros.filter(esBebida)].slice(0, cuantos);
}

/** Cómo pedir, para el pie de los carteles. Nadie copia una dirección de una foto: el enlace va en el texto que la acompaña. */
export const comoPedir = (d: DatosAtrae): string => (d.enLinea ? 'Pide en línea' : 'Pide la carta por mensaje');

/** Cómo se entrega, para el pie; vacío = no se piden en línea. */
export const entregaDe = (d: DatosAtrae): string => (d.enLinea ? modosDeEntrega(d) : '');
