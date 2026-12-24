/* ============================================================
   LOS DOCE FORMATOS DE ATRAE CLIENTES: QUÉ SON Y QUÉ DICEN
   (plan 2026-12-23, etapa 1)
   ------------------------------------------------------------
   Reglas puras, sin navegador. Cada formato es una cosa que la gente de
   aquí reconoce (el rótulo del comedor, la camioneta, la lotería…) y no
   una plantilla con otro color. El dibujo está en
   `lib/documents/formatos-art.ts`; lo usan el panel (Atrae clientes y
   «Hoy toca») y la página pública /antojo.

   Lo que un formato promete tiene que ser cierto:
     · siete salen solos con foto, nombre y precio (`LISTOS`);
     · los otros cinco piden un dato (`pide`) y sin él no se comparten:
       cuántas porciones quedan, la oferta y sus horas, lo que escribió un
       cliente, el rival del duelo o los otros platillos del almuerzo.
   Nada se rellena con un número inventado.
   ============================================================ */

import { conOrigen, enFrase, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import { slugPlatillo } from '@/lib/menu/enlace-platillo';

export type FormatoId =
  | 'rotulo' | 'camioneta' | 'loteria' | 'recibo' | 'quees' | 'periodico' | 'revista'
  | 'lucha' | 'pizarra' | 'quedan' | 'hora' | 'servilleta';

/** El dato que falta para que la pieza diga la verdad. */
export type DatoExtra = 'rival' | 'menu' | 'quedan' | 'oferta' | 'resena';

export interface FormatoAtrae {
  id: FormatoId;
  nombre: string;
  /** Qué logra, en pocas palabras (debajo del nombre). */
  para: string;
  pide?: DatoExtra;
}

export const FORMATOS_ATRAE: readonly FormatoAtrae[] = [
  { id: 'rotulo', nombre: 'El rótulo', para: 'El letrero pintado del comedor' },
  { id: 'camioneta', nombre: 'La camioneta', para: 'Tu platillo va de pasajero' },
  { id: 'loteria', nombre: 'La lotería', para: 'Tu carta hecha cartas' },
  { id: 'recibo', nombre: 'El recibo', para: 'Q0 por no lavar ollas' },
  { id: 'quees', nombre: '¿Qué es?', para: 'Que adivinen y te escriban' },
  { id: 'periodico', nombre: 'La noticia', para: 'En primera plana' },
  { id: 'revista', nombre: 'La portada', para: 'La foto manda' },
  { id: 'lucha', nombre: 'El duelo', para: 'Dos platillos, un voto', pide: 'rival' },
  { id: 'pizarra', nombre: 'La pizarra del día', para: 'El almuerzo de hoy', pide: 'menu' },
  { id: 'quedan', nombre: 'Quedan pocas', para: 'Lo que de verdad te queda', pide: 'quedan' },
  { id: 'hora', nombre: 'La hora del antojo', para: 'Oferta en tu hora floja', pide: 'oferta' },
  { id: 'servilleta', nombre: 'La servilleta', para: 'Lo que dijo un cliente', pide: 'resena' },
];

const IDS = new Set<string>(FORMATOS_ATRAE.map((f) => f.id));

export function esFormato(x: unknown): x is FormatoId {
  return typeof x === 'string' && IDS.has(x);
}

export function formatoPorId(id: FormatoId): FormatoAtrae {
  return FORMATOS_ATRAE.find((f) => f.id === id)!;
}

/** Los que salen sin preguntar nada: con ellos rota la pieza de cada día. */
export const LISTOS: readonly FormatoId[] = FORMATOS_ATRAE.filter((f) => !f.pide).map((f) => f.id);

function numeroDe(t: string): number {
  let n = 0;
  for (const c of t) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return n;
}

/**
 * El formato que toca hoy para un platillo. Cambia cada día y también de un
 * platillo a otro; el salto semanal evita que cada jueves toque el mismo
 * (los platillos se sugieren siempre los mismos días de la semana).
 */
export function formatoDelDia(ref: string, fecha: Date): FormatoId {
  const dia = Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 86_400_000);
  return LISTOS[(dia + Math.floor(dia / 7) + numeroDe(ref)) % LISTOS.length];
}

/**
 * Con qué formato sale una pieza; null = el diseño clásico (los premios, los
 * avisos y los platillos sin foto). Gana lo que el dueño eligió. Quien ya
 * había editado la suya con el editor clásico la conserva como la dejó.
 */
export function formatoDePieza(p: Pieza, hayFoto: boolean, e: Edicion | undefined, fecha: Date): FormatoId | null {
  if (p.tipo !== 'platillo' || !hayFoto || e?.formato === 'clasico') return null;
  if (e?.formato) return e.formato;
  if (e && (e.antetitulo || e.titulo || e.estilo || e.color || e.verPrecio === false || e.verPuntos === false)) return null;
  return formatoDelDia(p.ref ?? p.clave, fecha);
}

/* ── Las palabras ─────────────────────────────────────────── */

const CORTES = new Set(['a', 'al', 'con', 'de', 'del', 'en', 'sin', 'estilo', 'para', 'y']);

/**
 * El nombre que cabe en grande: entero si cabe y, si no, hasta la última
 * preposición que quepa («Caldo de res con verduras» → «Caldo de res»).
 * Nunca corta una palabra.
 */
export function nombreCorto(nombre: string, max = 20): string {
  const limpio = nombre.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || nombre.trim();
  if (limpio.length <= max) return limpio;
  const ps = limpio.split(' ');
  const cortes = ps.flatMap((p, i) => (i > 0 && CORTES.has(p.toLowerCase()) ? [i] : []));
  const corte = cortes.filter((i) => ps.slice(0, i).join(' ').length <= max).at(-1) ?? cortes[0];
  const cabeza = corte ? ps.slice(0, corte) : ps;
  while (cabeza.length > 1 && cabeza.join(' ').length > max) cabeza.pop();
  return cabeza.join(' ');
}

const FEMENINAS = new Set(['carne', 'sal', 'miel', 'leche', 'nieve', 'coliflor', 'torre']);
const MASCULINAS = new Set(['agua']);

/** El, La, Los o Las, por la primera palabra: para «LA PIZZA» de la lotería. */
export function articuloDe(nombre: string): 'El' | 'La' | 'Los' | 'Las' {
  const p = (nombre.trim().split(/\s+/)[0] ?? '').toLowerCase();
  if (MASCULINAS.has(p)) return 'El';
  if (FEMENINAS.has(p)) return 'La';
  if (/as$/.test(p) || /iones$/.test(p)) return 'Las';
  if (/s$/.test(p)) return 'Los';
  if (/(a|ión|dad)$/.test(p)) return 'La';
  return 'El';
}

/** El mismo formato de precio con otro número: («Q95», 0) → «Q0». */
export function conMoneda(precioTexto: string, n: number): string {
  const num = Number.isInteger(n) ? String(n) : n.toFixed(2);
  return /\d/.test(precioTexto) ? precioTexto.replace(/\d[\d.,]*/, num) : num;
}

/** El número de un precio escrito («Q1,250.50» → 1250.5); null si no hay. */
export function numeroDelPrecio(precioTexto: string): number | null {
  const m = precioTexto.match(/\d[\d.,]*/)?.[0];
  if (!m) return null;
  // La última coma o el último punto con uno o dos dígitos detrás es el decimal.
  const dec = m.match(/[.,](\d{1,2})$/);
  const entero = (dec ? m.slice(0, -dec[0].length) : m).replace(/[.,]/g, '');
  const n = Number(dec ? `${entero}.${dec[1]}` : entero);
  return Number.isFinite(n) ? n : null;
}

/** 15 → «3». En el cartel se dice «De 3 a 5», como se habla. */
export const horaCorta = (h: number): string => String(h % 12 === 0 ? 12 : h % 12);

/** Lo que se dice de cualquier platillo sin prometer nada que no se sepa. */
export const FRASES: readonly string[] = [
  'Quien lo prueba, repite',
  'El que llega tarde, lo ve pasar',
  'Se come con los ojos primero',
  'No grita, pero todos voltean',
  'Se acaba antes que la plática',
  'Hoy se cena aquí y sin discutir',
  'Una probada y ya no hay vuelta',
];

/* ── Lo que recibe el dibujante ───────────────────────────── */

export interface PlatoFormato {
  nombre: string;
  /** Hasta 20 letras: cabe en dos renglones grandes. */
  corto: string;
  /** Hasta 13: el rótulo de la camioneta y la lotería, en un renglón. */
  mini: string;
  articulo: string;
  precio: string;
}

export interface DatosFormato {
  restaurante: string;
  /** El renglón del pie: la dirección de la carta o cómo pedir. */
  pie: string;
  /** Solo en /antojo: dónde se hacen gratis. En el panel firma «hecho con leogin». */
  gratisEn?: string;
  plato: PlatoFormato;
  /** El rival del duelo, los otros del almuerzo o las cartas de atrás. */
  otros: PlatoFormato[];
  frase: string;
  /** La nota debajo del almuerzo; vacía = no se escribe. */
  nota: string;
  /** Bajo el nombre en La portada; vacía = no se escribe. */
  linea: string;
  /** El número de la carta de la lotería. */
  numero: number;
  quedan: number;
  oferta: { desde: number; hasta: number; precio: string };
  resena: { texto: string; quien: string };
}

/** Lo que el dueño contesta para los formatos que piden un dato. No se guarda: mañana será otro. */
export interface RespuestasFormato {
  quedan?: number;
  precioOferta?: number;
  desde?: number;
  hasta?: number;
  resena?: string;
  /** El nombre de quien lo escribió, solo si el dueño decide ponerlo. */
  quien?: string;
}

export function platoFormato(nombre: string, precio: string): PlatoFormato {
  const corto = nombreCorto(nombre, 20);
  return { nombre: nombre.trim(), corto, mini: nombreCorto(corto, 13), articulo: articuloDe(corto), precio };
}

const MAX_RESENA = 110;

export const DE_MUESTRA = { quedan: 8, desde: 15, hasta: 17, resena: 'Lo que te escribió un cliente' } as const;

/** Qué le falta contestar para compartir este formato; null = nada. */
export function faltaEnFormato(id: FormatoId, r: RespuestasFormato, otros: number, precioTexto: string): string | null {
  switch (formatoPorId(id).pide) {
    case 'rival': return otros >= 1 ? null : 'Elige contra quién compite.';
    case 'menu': return otros >= 2 ? null : 'Elige los otros dos platillos del almuerzo.';
    case 'quedan': return r.quedan && r.quedan > 0 ? null : 'Escribe cuántas porciones te quedan.';
    case 'oferta': {
      if (!r.precioOferta || r.precioOferta <= 0) return 'Escribe el precio de la oferta.';
      const normal = numeroDelPrecio(precioTexto);
      if (normal !== null && r.precioOferta >= normal) return `La oferta tiene que ser menos que ${precioTexto}.`;
      return (r.hasta ?? DE_MUESTRA.hasta) > (r.desde ?? DE_MUESTRA.desde) ? null : 'La oferta tiene que terminar después de empezar.';
    }
    case 'resena': return r.resena?.trim() ? null : 'Escribe lo que te dijo tu cliente.';
    default: return null;
  }
}

export interface EntradaFormato {
  restaurante: string;
  pie: string;
  gratisEn?: string;
  plato: { nombre: string; precio: string };
  otros: { nombre: string; precio: string }[];
  respuestas: RespuestasFormato;
  /** La frase que escribió el dueño; si no, una de `FRASES`. */
  frase?: string;
  linea?: string;
  nota?: string;
  numero?: number;
}

/** Junta lo que se sabe del platillo con lo que contestó el dueño. Lo que falta sale de muestra: quien llama no deja compartir (`faltaEnFormato`). */
export function armarDatosFormato(x: EntradaFormato): DatosFormato {
  const plato = platoFormato(x.plato.nombre, x.plato.precio);
  const r = x.respuestas;
  const normal = numeroDelPrecio(x.plato.precio);
  return {
    restaurante: x.restaurante.trim(),
    pie: x.pie,
    gratisEn: x.gratisEn,
    plato,
    otros: x.otros.map((o) => platoFormato(o.nombre, o.precio)),
    frase: x.frase?.trim() || FRASES[numeroDe(plato.nombre) % FRASES.length],
    nota: x.nota?.trim() ?? '',
    linea: x.linea?.trim() ?? '',
    numero: x.numero && x.numero > 0 ? x.numero : 1 + (numeroDe(plato.nombre) % 54),
    quedan: r.quedan && r.quedan > 0 ? Math.min(999, Math.floor(r.quedan)) : DE_MUESTRA.quedan,
    oferta: {
      desde: r.desde ?? DE_MUESTRA.desde,
      hasta: r.hasta ?? DE_MUESTRA.hasta,
      precio: conMoneda(x.plato.precio, r.precioOferta && r.precioOferta > 0 ? r.precioOferta : Math.max(1, Math.round((normal ?? 50) * 0.85))),
    },
    resena: { texto: (r.resena?.trim() || DE_MUESTRA.resena).slice(0, MAX_RESENA), quien: r.quien?.trim().slice(0, 24) || 'un cliente' },
  };
}

/** «Rica descripción larga del menú» → el primer renglón que quepa bajo el nombre, sin cortar palabras. */
export function lineaDeDescripcion(descripcion: string | null | undefined, max = 46): string {
  const t = descripcion?.replace(/\s+/g, ' ').trim() ?? '';
  if (!t) return '';
  if (t.length <= max) return t.replace(/\.$/, '');
  const frase = t.split(/[.;:]/)[0].trim();
  if (frase.length <= max) return frase;
  const comas = t.split(',')[0].trim();
  return comas.length >= 12 && comas.length <= max ? comas : '';
}

/**
 * Los otros platillos que acompañan a uno: los que eligió el dueño y, si no,
 * los más pedidos. El duelo y la lotería enseñan su foto; la pizarra solo
 * los nombra y le sirve cualquiera.
 */
export function acompanantes(todos: readonly PlatilloAtrae[], ref: string | undefined, elegidos: readonly (string | undefined)[], cuantos: number, conFoto = true): PlatilloAtrae[] {
  const out: PlatilloAtrae[] = [];
  const libres = todos.filter((p) => p.id !== ref && (p.foto || !conFoto));
  for (let i = 0; i < cuantos; i++) {
    const elegido = libres.find((p) => p.id === elegidos[i] && !out.includes(p));
    const sig = elegido ?? libres.find((p) => !out.includes(p) && !elegidos.includes(p.id));
    if (sig) out.push(sig);
  }
  return out;
}

/** El enlace que abre ESE platillo en la carta, con su origen: `/?platillo=puyazo&o=estado`. */
export function enlaceDelPlatillo(enlace: string, p: { id: string; nombre: string }, todos: readonly { id: string; nombre: string }[]): string {
  const s = slugPlatillo(p.nombre);
  const repetido = !s || todos.some((o) => o.id !== p.id && slugPlatillo(o.nombre) === s);
  return conOrigen(`${enlace}/?platillo=${repetido ? p.id : s}`, 'estado');
}

/** Lo que acompaña a la imagen. Con `enlace` vacío (página pública) termina sin él. */
export function textoDeFormato(id: FormatoId, d: DatosFormato, enlace: string): string {
  const p = d.plato, bajo = enFrase(p.nombre);
  const pide = enlace ? ` 👉 ${enlace}` : '';
  switch (id) {
    case 'rotulo': return `Hoy hay ${bajo}, a ${p.precio}. ¡Pase adelante!${pide}`;
    case 'camioneta': return `Directo a tu mesa: ${bajo} a ${p.precio}. Súbase, hay lugar 🚌${pide}`;
    case 'loteria': return `¡Corre y se va! ${p.articulo} ${enFrase(p.corto)}. ¿Ya te tocó?${pide}`;
    case 'recibo': return `Gracias por no cocinar 🧾 ${p.nombre}, ${p.precio}.${pide}`;
    case 'quees': return '¿Qué es? 👀 Responde con tu apuesta y te decimos.';
    case 'periodico': return `ÚLTIMA HORA: vecinos dejan de cocinar, hoy hay ${bajo} 📰${pide}`;
    case 'revista': return `${p.nombre}, ${p.precio}.${pide}`;
    case 'lucha': return `¿1 ${p.corto} o 2 ${d.otros[0]?.corto ?? ''}? Responde 1 o 2 🔥`;
    case 'pizarra': return `Almuerzo de hoy: ${[p, ...d.otros.slice(0, 2)].map((x) => x.corto).join(', ')}.${pide}`;
    case 'quedan': return d.quedan === 1 ? `Queda 1 porción de ${bajo}.${pide}` : `Quedan ${d.quedan} porciones de ${bajo}.${pide}`;
    // Con enlace solo si la oferta quedó puesta en la carta: ahí sale ya con ese precio.
    case 'hora': return `Solo de ${horaCorta(d.oferta.desde)} a ${horaCorta(d.oferta.hasta)}: ${bajo} a ${d.oferta.precio} (antes ${p.precio}) ⏰ ${enlace ? `Pídelo aquí, ya con ese precio 👉 ${enlace}` : 'Responde y te lo apartamos.'}`;
    case 'servilleta': return `«${d.resena.texto}» ¡Gracias! 🙌${pide}`;
  }
}
