/* ============================================================
   LOS CARTELES DE ATRAE CLIENTES: QUÉ SON Y QUÉ DICEN
   (plan 2026-12-23; auditoría 2026-12-25, etapa 1)
   ------------------------------------------------------------
   Reglas puras, sin navegador. El dibujo está en
   `lib/documents/formatos-art.ts` y `publicaciones-art.ts`; lo usan el
   panel (Atrae clientes y «Hoy toca») y la página pública /antojo.

   Cuál toca hoy depende del platillo: a un capuchino no le sale el cartel
   de unas alitas (`lib/frases-atrae.ts` dice de qué tipo es cada uno).

   Lo que un cartel promete tiene que ser cierto:
     · unos salen solos con foto, nombre y precio (`LISTOS`);
     · los otros piden un dato (`pide`) y sin él no se comparten: cuántas
       porciones quedan, la oferta y sus horas, lo que escribió un cliente,
       el rival del duelo o los otros platillos del menú.
   Nada se rellena con un número inventado.
   ============================================================ */

import { conOrigen, enFrase, LLAMADA, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import { comidaDe, conArticulo, enUnRenglon, esDeAntojo, frasesDe, momentoDe, tipoDePlatillo, type Comida, type Momento, type TipoPlatillo } from '@/lib/frases-atrae';
import { esFormato, nombreRetirado, type FormatoId } from '@/lib/formato-ids';
import { slugPlatillo } from '@/lib/menu/enlace-platillo';

export { esFormato, type FormatoId };

/** El dato que falta para que la pieza diga la verdad. */
export type DatoExtra = 'rival' | 'menu' | 'quedan' | 'oferta' | 'resena';

export interface FormatoAtrae {
  id: FormatoId;
  nombre: string;
  /** Qué logra, en pocas palabras (debajo del nombre). */
  para: string;
  pide?: DatoExtra;
  /** Lleva una frase que se puede cambiar: en cuántos renglones y de qué largo. */
  frase?: { renglones: number; max: number };
  /** Cambia de color, puede esconder el precio y lleva el logo. */
  aSuGusto?: true;
}

export const FORMATOS_ATRAE: readonly FormatoAtrae[] = [
  { id: 'redondo', nombre: 'En redondo', para: 'La foto al centro y su frase alrededor', frase: { renglones: 2, max: 52 }, aSuGusto: true },
  { id: 'yaesta', nombre: 'Ya está', para: 'El menú de esta hora, con precios', pide: 'menu', frase: { renglones: 2, max: 30 }, aSuGusto: true },
  { id: 'palabras', nombre: 'Dos palabras', para: 'La foto manda y un grito la remata', frase: { renglones: 2, max: 24 }, aSuGusto: true },
  { id: 'mordida', nombre: 'La mordida', para: 'Precio al frente, para pedir ya', frase: { renglones: 3, max: 36 }, aSuGusto: true },
  { id: 'rotulo', nombre: 'El rótulo', para: 'El letrero pintado del comedor', frase: { renglones: 1, max: 24 } },
  { id: 'loteria', nombre: 'La lotería', para: 'Tu carta hecha cartas', frase: { renglones: 1, max: 48 } },
  { id: 'quees', nombre: '¿Qué es?', para: 'Que adivinen y te escriban' },
  { id: 'revista', nombre: 'La portada', para: 'Tu platillo en la portada', frase: { renglones: 1, max: 46 } },
  { id: 'lucha', nombre: 'El duelo', para: 'Dos platillos, un voto', pide: 'rival', frase: { renglones: 1, max: 22 } },
  { id: 'pizarra', nombre: 'La pizarra del día', para: 'El menú escrito con tiza', pide: 'menu', frase: { renglones: 1, max: 22 } },
  { id: 'quedan', nombre: 'Quedan pocas', para: 'Lo que de verdad te queda', pide: 'quedan', frase: { renglones: 1, max: 40 } },
  { id: 'hora', nombre: 'La hora del antojo', para: 'Oferta en tu hora floja', pide: 'oferta' },
  { id: 'servilleta', nombre: 'La servilleta', para: 'Lo que dijo un cliente', pide: 'resena' },
];

/** Cuántos son, escrito: lo dice /antojo. Una prueba avisa si cambia la lista. */
export const CUANTOS_CARTELES = 'trece';

export function formatoPorId(id: FormatoId): FormatoAtrae {
  return FORMATOS_ATRAE.find((f) => f.id === id)!;
}

/** El nombre de un cartel ya compartido, aunque ese formato ya no se ofrezca; null = el clásico u otro. */
export const nombreDeFormato = (id: string): string | null => (esFormato(id) ? formatoPorId(id).nombre : nombreRetirado(id));

/** Los que salen sin preguntar nada. */
export const LISTOS: readonly FormatoId[] = FORMATOS_ATRAE.filter((f) => !f.pide).map((f) => f.id);

function numeroDe(t: string): number {
  let n = 0;
  for (const c of t) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return n;
}

/* ── Cuál le va a cada platillo ───────────────────────────── */

/* Con estos rota la pieza de cada día. «¿Qué es?» no está: acercar la foto a
   propósito solo sirve si el dueño sabe que el platillo no es obvio. */
const LE_VAN: Record<TipoPlatillo, readonly FormatoId[]> = {
  cafe: ['redondo', 'palabras', 'revista'],
  desayuno: ['redondo', 'palabras', 'loteria', 'mordida'],
  sopa: ['redondo', 'palabras', 'rotulo'],
  carne: ['palabras', 'redondo', 'revista'],
  pizza: ['palabras', 'mordida', 'redondo', 'revista'],
  marisco: ['redondo', 'palabras', 'revista', 'loteria'],
  hamburguesa: ['mordida', 'palabras', 'revista'],
  alitas: ['mordida', 'palabras', 'redondo'],
  antojito: ['mordida', 'loteria', 'palabras', 'rotulo'],
  pasta: ['redondo', 'palabras', 'revista'],
  ensalada: ['redondo', 'mordida', 'revista'],
  asiatico: ['palabras', 'redondo', 'mordida'],
  postre: ['redondo', 'mordida', 'palabras', 'revista'],
  pan: ['redondo', 'palabras', 'mordida'],
  bebida: ['palabras', 'mordida', 'revista'],
  general: ['redondo', 'palabras', 'mordida', 'revista'],
};

/** Los que le quedan bien a un platillo sin pedirle nada al dueño. */
export const formatosQueLeVan = (tipo: TipoPlatillo): readonly FormatoId[] => LE_VAN[tipo];

/** Todos, con los que mejor le van delante: así salen en la tira. */
export function enOrdenPara(tipo: TipoPlatillo, formatos: readonly FormatoAtrae[]): FormatoAtrae[] {
  const van = [...LE_VAN[tipo]];
  if (!esDeAntojo(tipo)) van.splice(1, 0, 'yaesta');
  const lugar = (f: FormatoAtrae) => { const i = van.indexOf(f.id); return i < 0 ? van.length : i; };
  return [...formatos].sort((a, b) => lugar(a) - lugar(b));
}

const diaCorrido = (f: Date): number => Math.floor(Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) / 86_400_000);

/** El platillo de una pieza, para saber de qué tipo es. */
export interface QuePlatillo { ref: string; nombre: string; categoria?: string | null }

/**
 * El formato que toca hoy para un platillo: uno de los que le van, distinto
 * cada día y de un platillo a otro. (Ninguna lista tiene siete: el mismo día
 * de la semana siguiente tampoco repite.)
 */
export function formatoDelDia(p: QuePlatillo, fecha: Date): FormatoId {
  const van = LE_VAN[tipoDePlatillo(p.nombre, p.categoria)];
  return van[(diaCorrido(fecha) + numeroDe(p.ref)) % van.length];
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
  return formatoDelDia({ ref: p.ref ?? p.clave, nombre: p.nombre, categoria: p.categoria }, fecha);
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

/* ── La frase de cada cartel ──────────────────────────────── */

/** Las frases listas de un formato para ese platillo; vacío = ese cartel no lleva. */
export function frasesListas(id: FormatoId, x: { tipo: TipoPlatillo; momento: Momento | null; linea?: string; uno?: boolean }): string[] {
  const enLinea = () => frasesDe(x.tipo, 'vuelta', x.momento).map(enUnRenglon);
  switch (id) {
    case 'redondo': return frasesDe(x.tipo, 'vuelta', x.momento);
    case 'palabras': return frasesDe(x.tipo, 'grito', x.momento);
    case 'mordida': return frasesDe(x.tipo, 'bocado', x.momento);
    case 'loteria': return enLinea();
    case 'yaesta': {
      const c = comidaDe(x.tipo, x.momento);
      return [`Ya está\n${conArticulo(c)}`, 'Pasen\na la mesa', ...(c === 'almuerzo' || c === 'cena' ? [`Ya está\n${conArticulo(c === 'cena' ? 'almuerzo' : 'cena')}`] : [])];
    }
    case 'pizarra': { const c = comidaDe(x.tipo, x.momento); return [`${c.charAt(0).toUpperCase()}${c.slice(1)} de hoy`, 'El menú de hoy', 'Hoy cocinamos']; }
    case 'rotulo': return ['¡Pase adelante!', '¡Aquí le servimos!', '¡Hay lugar!'];
    case 'revista': return [...(x.linea ? [x.linea] : []), ...enLinea()];
    case 'lucha': return ['Hoy · Gran duelo', '¿Cuál gana hoy?', 'Tú decides'];
    case 'quedan': return [x.uno ? 'Cuando se acaba, se acabó.' : 'Cuando se acaban, se acaban.', 'Aparta la tuya.', 'Mañana quién sabe.'];
    default: return [];
  }
}

/* ── Lo que recibe el dibujante ───────────────────────────── */

export interface PlatoFormato {
  nombre: string;
  /** Hasta 20 letras: cabe en dos renglones grandes. */
  corto: string;
  /** Hasta 13: la lotería y las boletas del duelo, en un renglón. */
  mini: string;
  articulo: string;
  precio: string;
}

export interface DatosFormato {
  restaurante: string;
  /** El renglón del pie: la dirección de la carta o cómo pedir. */
  pie: string;
  /** Lo que se le pide a quien ve el estado («Responde MENÚ…»); vacío = va el pie. */
  llamada: string;
  /** «A domicilio o para llevar»; vacío = no se dice. */
  entrega: string;
  /** «Hoy, de 11 a. m. a 9 p. m.», para «Ya está». */
  cuando: string;
  /** De qué tipo es el platillo: escoge el color cuando el dueño no lo escogió. */
  tipo: TipoPlatillo;
  comida: Comida;
  /** El color que escogió el dueño: 0 = el de su marca, 1… = los del formato. Sin él, el que le va a la foto. */
  tono?: number;
  /** El color de su marca. */
  marca?: string;
  /** Solo en /antojo: dónde se hacen gratis. En el panel firma «hecho con leogin». */
  gratisEn?: string;
  plato: PlatoFormato;
  /** El rival del duelo, los otros del menú o las cartas de atrás. */
  otros: PlatoFormato[];
  /** La que lleva ese formato (`frasesListas`) o la que escribió el dueño; vacía = no se escribe. */
  frase: string;
  /** La nota debajo de la pizarra; vacía = no se escribe. */
  nota: string;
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
    case 'menu': return otros >= 2 ? null : 'Elige los otros dos platillos del menú.';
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
  id: FormatoId;
  /** De qué platillo es: con el día, escoge la frase de hoy. Sin él sale siempre la primera. */
  ref?: string;
  /** Su tipo, si ya se sabe: el dueño puede cambiarle el nombre en el cartel y sigue siendo un caldo. */
  tipo?: TipoPlatillo;
  restaurante: string;
  pie: string;
  gratisEn?: string;
  plato: { nombre: string; precio: string; categoria?: string | null };
  otros: { nombre: string; precio: string }[];
  respuestas: RespuestasFormato;
  /** La frase que escribió o escogió el dueño; si no, una de las listas. */
  frase?: string;
  /** El primer renglón de la descripción, para La portada. */
  linea?: string;
  nota?: string;
  numero?: number;
  /** El día y la hora en que se publica: cambia la frase de un día a otro y la comida del menú. */
  fecha?: Date | null;
  /** Cómo entrega («a domicilio o para llevar»); vacío = no entrega. */
  entrega?: string;
  /** Tiene carta que mandar: el estado pide que respondan MENÚ. */
  conCarta?: boolean;
  /** El horario de ese día («De 11 a. m. a 9 p. m.»). */
  horario?: string | null;
  tono?: number;
  marca?: string;
  sinPrecio?: boolean;
}

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Junta lo que se sabe del platillo con lo que contestó el dueño. Lo que falta sale de muestra: quien llama no deja compartir (`faltaEnFormato`). */
export function armarDatosFormato(x: EntradaFormato): DatosFormato {
  const formato = formatoPorId(x.id);
  const plato = platoFormato(x.plato.nombre, x.sinPrecio && formato.aSuGusto ? '' : x.plato.precio);
  const r = x.respuestas;
  const normal = numeroDelPrecio(x.plato.precio);
  const tipo = x.tipo ?? tipoDePlatillo(x.plato.nombre, x.plato.categoria), momento = momentoDe(x.fecha);
  const listas = frasesListas(x.id, { tipo, momento, linea: x.linea?.trim(), uno: r.quedan === 1 });
  // Las que hablan del platillo cambian cada día; en las demás la primera es la buena.
  const rota = x.id === 'redondo' || x.id === 'palabras' || x.id === 'mordida' || x.id === 'loteria';
  const lista = listas[rota && x.ref ? (numeroDe(x.ref) + (x.fecha ? diaCorrido(x.fecha) : 0)) % listas.length : 0] ?? '';
  return {
    restaurante: x.restaurante.trim(),
    pie: x.pie,
    llamada: x.conCarta ? LLAMADA : '',
    entrega: x.entrega ? conMayuscula(x.entrega) : '',
    cuando: x.horario ? `Hoy, ${x.horario.charAt(0).toLowerCase()}${x.horario.slice(1)}` : '',
    tipo,
    comida: comidaDe(tipo, momento),
    tono: x.tono,
    marca: x.marca,
    gratisEn: x.gratisEn,
    plato,
    otros: x.otros.map((o) => platoFormato(o.nombre, x.sinPrecio && formato.aSuGusto ? '' : o.precio)),
    frase: x.frase?.trim() || (x.id === 'revista' && !x.linea?.trim() ? '' : lista),
    nota: x.nota?.trim() ?? '',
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
 * Los platillos con los que se arma un menú con este: primero los de la misma
 * comida, para que «Ya está el almuerzo» no salga con un flan y una cerveza.
 */
export function paraElMenu(todos: readonly PlatilloAtrae[], ref: string | undefined): PlatilloAtrae[] {
  const de = (p: PlatilloAtrae) => comidaDe(tipoDePlatillo(p.nombre, p.categoria), null);
  const este = todos.find((p) => p.id === ref);
  if (!este) return [...todos];
  const comida = de(este);
  return [...todos.filter((p) => de(p) === comida), ...todos.filter((p) => de(p) !== comida)];
}

/**
 * Los otros platillos que acompañan a uno: los que eligió el dueño y, si no,
 * los más pedidos. El duelo y la lotería enseñan su foto; «Ya está» y la
 * pizarra solo los nombran y les sirve cualquiera.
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

/** «Un cafecito y hablamos» → con su punto, si no trae ya un signo. */
const oracion = (frase: string): string => { const f = enUnRenglon(frase); return !f || /[.!?…]$/.test(f) ? f : `${f}.`; };

/** Lo que acompaña a la imagen. Con `enlace` vacío (página pública) termina sin él. */
export function textoDeFormato(id: FormatoId, d: DatosFormato, enlace: string): string {
  const p = d.plato, bajo = enFrase(p.nombre);
  const pide = enlace ? ` 👉 ${enlace}` : '';
  switch (id) {
    case 'redondo':
    case 'palabras':
    case 'mordida': return `${oracion(d.frase)} ${p.nombre}${p.precio ? `, ${p.precio}` : ''}.${pide}`.trim();
    case 'yaesta': return `${enUnRenglon(d.frase).replace(/[.:]$/, '')}: ${[p, ...d.otros.slice(0, 2)].map((x) => (x.precio ? `${x.corto} ${x.precio}` : x.corto)).join(', ')}.${pide}`;
    case 'rotulo': return `Hoy hay ${bajo}, a ${p.precio}. ${d.frase}${pide}`;
    case 'loteria': return `¡Corre y se va! ${p.articulo} ${enFrase(p.corto)}. ¿Ya te tocó?${pide}`;
    case 'quees': return '¿Qué es? 👀 Responde con tu apuesta y te decimos.';
    case 'revista': return `${p.nombre}, ${p.precio}.${pide}`;
    case 'lucha': return `¿1 ${p.corto} o 2 ${d.otros[0]?.corto ?? ''}? Responde 1 o 2 🔥`;
    case 'pizarra': return `${d.frase.replace(/[.:]$/, '')}: ${[p, ...d.otros.slice(0, 2)].map((x) => x.corto).join(', ')}.${pide}`;
    case 'quedan': return d.quedan === 1 ? `Queda 1 porción de ${bajo}.${pide}` : `Quedan ${d.quedan} porciones de ${bajo}.${pide}`;
    // Con enlace solo si la oferta quedó puesta en la carta: ahí sale ya con ese precio.
    case 'hora': return `Solo de ${horaCorta(d.oferta.desde)} a ${horaCorta(d.oferta.hasta)}: ${bajo} a ${d.oferta.precio} (antes ${p.precio}) ⏰ ${enlace ? `Pídelo aquí, ya con ese precio 👉 ${enlace}` : 'Responde y te lo apartamos.'}`;
    case 'servilleta': return `«${d.resena.texto}» ¡Gracias! 🙌${pide}`;
  }
}
