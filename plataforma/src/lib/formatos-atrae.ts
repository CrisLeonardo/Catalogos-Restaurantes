/* ============================================================
   LOS CARTELES DE ATRAE CLIENTES: QUÉ SON Y QUÉ DICEN
   (plan 2026-12-23; auditoría 2026-12-25, etapas 1 y 2)
   ------------------------------------------------------------
   Reglas puras, sin navegador. El dibujo está en `lib/documents/`:
   `formatos-art.ts`, `publicaciones-art.ts`, `motivos-art.ts` y
   `avisos-art.ts`; lo usan el panel (Atrae clientes y «Hoy toca») y la
   página pública /antojo. Lo que dicen los avisos está en
   `avisos-atrae.ts`; los de «Pide en línea», en `en-linea-atrae.ts`, y las
   cuentas de «El combo», en `combo-atrae.ts`.

   Cuál toca hoy depende del platillo: a un capuchino no le sale el cartel
   de un ceviche (`lib/frases-atrae.ts` dice de qué tipo es cada uno).

   Lo que un cartel promete tiene que ser cierto:
     · unos salen solos con foto, nombre y precio (`LISTOS`);
     · los otros piden un dato (`pide`) y sin él no se comparten: cuántas
       porciones quedan, la oferta y sus horas, a qué hora sale del horno, lo
       que escribió un cliente, el precio del combo o los otros platillos que
       lo acompañan.
   Nada se rellena con un número inventado.
   ============================================================ */

import { conOrigen, enFrase, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import { avisoDe, type DatosAviso } from '@/lib/avisos-atrae';
import { EN_LINEA_ATRAE, esEnLinea, fraseEnLinea, frasesEnLinea, type DatosEnLinea } from '@/lib/en-linea-atrae';
import { accionDeFecha, fechaElegida, frasesDeFecha, type FechaId } from '@/lib/fechas-atrae';
import { comidaDe, conArticulo, enUnRenglon, esDeAntojo, frasesDe, hablaDe, momentoDe, tipoDePlatillo, type Comida, type Momento, type TipoPlatillo } from '@/lib/frases-atrae';
import { esFormato, nombreRetirado, type AvisoId, type FormatoId } from '@/lib/formato-ids';
import { slugPlatillo } from '@/lib/menu/enlace-platillo';

export { esFormato, type FormatoId };

/** El dato que falta para que la pieza diga la verdad. Los otros platillos y la fecha se escogen solos; lo demás solo lo sabe el dueño. */
export type DatoExtra = 'rival' | 'menu' | 'cuatro' | 'fecha' | 'quedan' | 'oferta' | 'resena' | 'hornada' | 'combo';

const SE_ESCOGE_SOLO: ReadonlySet<DatoExtra> = new Set(['rival', 'menu', 'cuatro', 'fecha']);

export interface FormatoAtrae {
  id: FormatoId;
  nombre: string;
  /** Qué logra, en pocas palabras (debajo del nombre). */
  para: string;
  pide?: DatoExtra;
  /** Lleva una frase que se puede cambiar: en cuántos renglones y de qué largo. */
  frase?: { renglones: number; max: number };
  /** El precio se puede esconder. */
  aSuGusto?: true;
}

export const FORMATOS_ATRAE: readonly FormatoAtrae[] = [
  { id: 'redondo', nombre: 'En redondo', para: 'La foto al centro y su frase alrededor', frase: { renglones: 2, max: 52 }, aSuGusto: true },
  { id: 'yaesta', nombre: 'Ya está', para: 'El menú de esta hora, con precios', pide: 'menu', frase: { renglones: 2, max: 30 }, aSuGusto: true },
  { id: 'palabras', nombre: 'Dos palabras', para: 'La foto manda y un grito la remata', frase: { renglones: 2, max: 24 }, aSuGusto: true },
  { id: 'mordida', nombre: 'La mordida', para: 'Precio al frente, para pedir ya', frase: { renglones: 3, max: 36 }, aSuGusto: true },
  { id: 'mitades', nombre: 'Mitad y mitad', para: 'Dos platillos, para que pidan los dos', pide: 'rival', frase: { renglones: 2, max: 34 }, aSuGusto: true },
  { id: 'cual', nombre: '¿Cuál va hoy?', para: 'Cuatro platillos con su precio', pide: 'cuatro', frase: { renglones: 1, max: 22 }, aSuGusto: true },
  { id: 'limon', nombre: 'Con limón', para: 'Lo fresco, con su limón', frase: { renglones: 2, max: 32 }, aSuGusto: true },
  { id: 'postre', nombre: 'Primero el postre', para: 'El gusto de media tarde', frase: { renglones: 2, max: 28 }, aSuGusto: true },
  { id: 'viernes', nombre: 'Viernes', para: 'Para llenar la noche', frase: { renglones: 1, max: 12 }, aSuGusto: true },
  { id: 'horno', nombre: 'Sale del horno', para: 'Avisa a qué hora está listo', pide: 'hornada', frase: { renglones: 1, max: 20 }, aSuGusto: true },
  { id: 'fechas', nombre: 'Las fechas', para: 'Que aparten con tiempo', pide: 'fecha', frase: { renglones: 2, max: 52 }, aSuGusto: true },
  { id: 'resena', nombre: 'Lo dijo un cliente', para: 'Su reseña y tu foto en grande', pide: 'resena', aSuGusto: true },
  { id: 'quedan', nombre: 'Quedan pocas', para: 'Lo que de verdad te queda', pide: 'quedan', frase: { renglones: 1, max: 40 }, aSuGusto: true },
  { id: 'hora', nombre: 'La hora del antojo', para: 'Oferta en tu hora floja', pide: 'oferta', frase: { renglones: 2, max: 18 } },
  { id: 'loteria', nombre: 'La lotería', para: 'Tu carta hecha cartas', frase: { renglones: 1, max: 48 } },
  { id: 'revista', nombre: 'La portada', para: 'Tu platillo en la portada', frase: { renglones: 1, max: 46 }, aSuGusto: true },
  { id: 'rotulo', nombre: 'El rótulo', para: 'El letrero pintado del comedor', frase: { renglones: 1, max: 24 } },
  { id: 'quees', nombre: '¿Qué es?', para: 'Que adivinen y te escriban' },
  { id: 'suma', nombre: 'El combo', para: 'Todo lo que trae y un solo precio', pide: 'combo', frase: { renglones: 2, max: 24 } },
];

/** Los de los avisos: uno por pieza, y no se ofrecen a los platillos. */
export const AVISOS_ATRAE: readonly (FormatoAtrae & { id: AvisoId })[] = [
  { id: 'etiqueta', nombre: 'La etiqueta', para: 'El premio, a cero' },
  { id: 'hola', nombre: 'Hola', para: 'Para quien pide por primera vez' },
  { id: 'letrero', nombre: 'El letrero', para: 'A qué hora encontrarte', frase: { renglones: 1, max: 18 } },
  { id: 'llamada', nombre: '¿Aló?', para: 'Que pidan sin llamar', frase: { renglones: 2, max: 34 } },
];

export const esAviso = (id: FormatoId): id is AvisoId => AVISOS_ATRAE.some((f) => f.id === id);

/** Se le pueden poner a un platillo cualquiera: ni los de un aviso ni los de «Pide en línea». */
export const esDePlatillo = (id: FormatoId): boolean => FORMATOS_ATRAE.some((f) => f.id === id);

/** Los de la página pública: «¿Cuál va hoy?» pide la foto de cuatro platillos, y ahí se sube una; «El combo» vive en la carta. */
export const SIN_CUENTA: readonly FormatoAtrae[] = FORMATOS_ATRAE.filter((f) => f.pide !== 'cuatro' && f.pide !== 'combo');

/** Lo que dice /antojo: a cualquier platillo le salen más de diez, sin contar los que no le quedan. Una prueba lo vigila. */
export const CUANTOS_CARTELES = 'más de diez';

export function formatoPorId(id: FormatoId): FormatoAtrae {
  return [...FORMATOS_ATRAE, ...AVISOS_ATRAE, ...EN_LINEA_ATRAE].find((f) => f.id === id)!;
}

/** El nombre de un cartel ya compartido, aunque ese formato ya no se ofrezca; null = el clásico u otro. */
export const nombreDeFormato = (id: string): string | null => (esFormato(id) ? formatoPorId(id).nombre : nombreRetirado(id));

/** Ese dato solo lo sabe el dueño, y es de hoy: sin él no se propone ni se comparte. */
export const pideRespuesta = (id: FormatoId): boolean => { const { pide } = formatoPorId(id); return !!pide && !SE_ESCOGE_SOLO.has(pide); };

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
  sopa: ['redondo', 'palabras', 'loteria', 'rotulo'],
  carne: ['palabras', 'redondo', 'revista'],
  pizza: ['palabras', 'mordida', 'redondo', 'revista'],
  marisco: ['limon', 'redondo', 'palabras', 'revista'],
  hamburguesa: ['mordida', 'palabras', 'revista'],
  alitas: ['mordida', 'palabras', 'redondo'],
  antojito: ['mordida', 'loteria', 'palabras', 'rotulo'],
  pasta: ['redondo', 'palabras', 'revista'],
  ensalada: ['redondo', 'mordida', 'revista'],
  asiatico: ['palabras', 'redondo', 'mordida'],
  postre: ['postre', 'redondo', 'mordida', 'palabras', 'revista'],
  pan: ['redondo', 'postre', 'palabras', 'mordida'],
  bebida: ['palabras', 'mordida', 'revista'],
  general: ['redondo', 'palabras', 'mordida', 'revista'],
};

/* Los que solo tienen sentido con ciertos platillos: un capuchino no lleva
   limón ni un ceviche sale del horno. Los que no están le sirven a cualquiera. */
const SOLO_PARA: Partial<Record<FormatoId, readonly TipoPlatillo[]>> = {
  limon: ['marisco', 'antojito', 'sopa', 'bebida', 'ensalada'],
  postre: ['postre', 'pan'],
  viernes: ['bebida', 'alitas', 'pizza', 'hamburguesa', 'carne', 'antojito', 'marisco', 'asiatico'],
  horno: ['pan', 'postre', 'pizza', 'pasta', 'sopa', 'antojito', 'carne'],
  loteria: ['antojito', 'desayuno', 'sopa', 'carne', 'alitas', 'marisco', 'pan', 'bebida', 'cafe', 'general'],
  rotulo: ['antojito', 'desayuno', 'sopa', 'carne', 'alitas', 'marisco', 'pan', 'hamburguesa', 'pizza', 'bebida', 'general'],
  // Una pizza se reconoce de cerca y de lejos: ahí no hay nada que adivinar.
  quees: ['antojito', 'desayuno', 'sopa', 'carne', 'marisco', 'pasta', 'asiatico', 'postre', 'pan', 'general'],
};

/** Le queda a ese tipo de platillo. */
export const leQueda = (id: FormatoId, tipo: TipoPlatillo): boolean => SOLO_PARA[id]?.includes(tipo) ?? true;

/** Se ofrece para escogerlo: los que le quedan y, si no se sabe qué platillo es, todos. */
export const seOfrece = (id: FormatoId, tipo: TipoPlatillo): boolean => tipo === 'general' || leQueda(id, tipo);

/** Los que le quedan bien a un platillo sin pedirle nada al dueño. */
export const formatosQueLeVan = (tipo: TipoPlatillo): readonly FormatoId[] => LE_VAN[tipo];

/** De jueves a domingo se sale: ahí toca «Viernes». */
const esFinDeSemana = (f: Date): boolean => f.getDay() === 0 || f.getDay() >= 4;

/** Todos, con los que mejor le van delante: así salen en la tira. Lo que toca por la fecha va de segundo. */
export function enOrdenPara(tipo: TipoPlatillo, formatos: readonly FormatoAtrae[], hoy?: Date | null): FormatoAtrae[] {
  const van = [...LE_VAN[tipo]];
  if (!esDeAntojo(tipo)) van.splice(1, 0, 'yaesta');
  if (hoy && esFinDeSemana(hoy) && leQueda('viernes', tipo)) van.splice(1, 0, 'viernes');
  if (hoy && fechaElegida(hoy).id !== 'quincena') van.splice(1, 0, 'fechas');
  // Después, los que se hicieron para platillos como ese; el menú de la hora, al final si es un café o un postre.
  for (const x of ['limon', 'horno'] as const) if (!van.includes(x) && leQueda(x, tipo)) van.push(x);
  const lugar = (f: FormatoAtrae) => { const i = van.indexOf(f.id); return i >= 0 ? i : van.length + (f.id === 'yaesta' ? 1 : 0); };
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
 * Con qué formato sale una pieza; null = el diseño clásico (lo que no tiene
 * foto). Cada aviso tiene el suyo; en un platillo gana lo que el dueño
 * eligió. Quien ya había editado la suya con el editor clásico la conserva
 * como la dejó.
 *
 * «Pide en línea» escoge entre los suyos y «¿Aló?»: el que eligió el dueño si
 * se le puede ofrecer (`puede`) y, si no, el primero que sí.
 */
export function formatoDePieza(p: Pieza, hayFoto: boolean, e: Edicion | undefined, fecha: Date, puede: (id: FormatoId) => boolean = () => true): FormatoId | null {
  if (!hayFoto) return null;
  if (p.tipo === 'sin-llamar') {
    const van = [...EN_LINEA_ATRAE.map((d) => d.id).filter(puede), 'llamada' as const];
    return van.find((id) => id === e?.formato) ?? van[0];
  }
  if (e?.formato === 'clasico') return null;
  const aviso = avisoDe(p.tipo);
  if (e?.formato && (aviso ? e.formato === aviso : esDePlatillo(e.formato))) return e.formato;
  if (e && (e.antetitulo || e.titulo || e.estilo || e.color || e.verPrecio === false || e.verPuntos === false)) return null;
  return aviso ?? formatoDelDia({ ref: p.ref ?? p.clave, nombre: p.nombre, categoria: p.categoria }, fecha);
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
  // «Alitas BBQ 8 unidades» queda en «Alitas BBQ»: un número solo no dice nada.
  while (cabeza.length > 1 && (cabeza.join(' ').length > max || /^\d+$/.test(cabeza[cabeza.length - 1]))) cabeza.pop();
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

const EN_LETRAS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince'];

/** 16 → «a las cuatro»; 13 → «a la una»; 12 → «al mediodía». */
export function aLas(h: number): string {
  if (h === 12) return 'al mediodía';
  if (h === 0) return 'a medianoche';
  return h % 12 === 1 ? 'a la una' : `a las ${EN_LETRAS[h % 12]}`;
}

/** 6 → «Quedan seis»; 1 → «Queda una». Después de quince, con el número. */
export const loQueQueda = (n: number): string => (n === 1 ? 'Queda una' : `Quedan ${EN_LETRAS[n] ?? n}`);

/* ── La frase de cada cartel ──────────────────────────────── */

export interface ParaLaFrase {
  tipo: TipoPlatillo;
  momento: Momento | null;
  /** El primer renglón de la descripción, para «La portada». */
  linea?: string;
  /** Queda una sola porción. */
  uno?: boolean;
  /** Cómo se llama: «Sale» o «Salen». */
  nombre?: string;
  hoy?: Date | null;
  fecha?: FechaId;
  /** Se le puede pedir por la carta: cambia lo que dice «¿Aló?». */
  enLinea?: boolean;
}

const DIAS_DE_SALIR = ['Domingo', 'Viernes', 'Viernes', 'Viernes', 'Jueves', 'Viernes', 'Sábado'] as const;

/** De dónde sale cada cosa: el pan, del horno; el caldo, de la olla. */
const DE_DONDE: Partial<Record<TipoPlatillo, string>> = { sopa: 'de la olla', carne: 'del fuego', antojito: 'del fuego' };

/** Las frases listas de un formato para ese platillo; vacío = ese cartel no lleva. */
export function frasesListas(id: FormatoId, x: ParaLaFrase): string[] {
  if (esEnLinea(id)) return frasesEnLinea(id, x.enLinea !== false);
  const deCorrido = () => frasesDe(x.tipo, 'vuelta', x.momento).map(enUnRenglon);
  switch (id) {
    case 'redondo': return frasesDe(x.tipo, 'vuelta', x.momento);
    case 'palabras': return frasesDe(x.tipo, 'grito', x.momento);
    case 'mordida': return frasesDe(x.tipo, 'bocado', x.momento);
    case 'loteria': return deCorrido();
    case 'yaesta': {
      const c = comidaDe(x.tipo, x.momento);
      return [`Ya está\n${conArticulo(c)}`, 'Pasen\na la mesa', ...(c === 'almuerzo' || c === 'cena' ? [`Ya está\n${conArticulo(c === 'cena' ? 'almuerzo' : 'cena')}`] : [])];
    }
    case 'mitades': return ['Mitad tuya,\nmitad mía.', 'Pide dos\ny no hay pleito.', '¿Para qué escoger?\nPide dos.'];
    case 'cual': return ['¿Cuál va hoy?', '¿Qué se te antoja?', '¿Por cuál empiezas?'];
    case 'limon': return ['Con limón\ny sin prisa.', 'Con limón\ny con hambre.', 'Más limón,\npor favor.'];
    case 'postre': return ['Primero\nel postre', 'Siempre queda\nun huequito', 'Algo dulce,\npor favor'];
    case 'viernes': { const d = DIAS_DE_SALIR[x.hoy?.getDay() ?? 5]; return [d, ...['Viernes', 'Sábado', 'Domingo'].filter((y) => y !== d)]; }
    case 'horno': {
      const sale = /^L[oa]s$/.test(articuloDe(x.nombre ?? '')) ? 'Salen' : 'Sale';
      return [`${sale} ${DE_DONDE[x.tipo] ?? 'del horno'}`, 'Te esperamos', 'Ven con hambre'];
    }
    case 'fechas': return [...frasesDeFecha(fechaElegida(x.hoy ?? new Date(), x.fecha))];
    case 'hora': return ['cuesta\nmenos', 'te sale\nmejor', 'hay\noferta'];
    case 'rotulo': return ['¡Pase adelante!', '¡Aquí le servimos!', '¡Hay lugar!'];
    case 'revista': return [...(x.linea ? [x.linea] : []), ...deCorrido()];
    case 'quedan': return [x.uno ? 'Cuando se acaba, se acabó.' : 'Cuando se acaban, se acaban.', 'Aparta la tuya.', 'Mañana quién sabe.'];
    case 'suma': return [
      ...(esDeAntojo(x.tipo) ? ['La\npausa'] : x.momento === 'noche' ? ['La noche\nresuelta'] : []),
      'Todo\njunto', 'Para\ntodos', 'Ven con\nhambre',
    ];
    case 'letrero': return ['Abierto hoy', 'Te esperamos', 'Aquí estamos'];
    case 'llamada': return x.enLinea === false
      ? ['Todo está\nen la carta.', 'Mírala antes\nde venir.', 'Pregúntale\na la carta.']
      : ['Pide sin\nllamar.', 'Sin esperar\nen la línea.', 'Pide desde\ndonde estés.'];
    default: return [];
  }
}

/* ── Lo que recibe el dibujante ───────────────────────────── */

export interface PlatoFormato {
  nombre: string;
  /** Hasta 20 letras: cabe en dos renglones grandes. */
  corto: string;
  /** Hasta 13: la carta de la lotería, en un renglón. */
  mini: string;
  articulo: string;
  precio: string;
}

export interface DatosFormato {
  restaurante: string;
  /** El renglón del pie: cómo pedir («Pide en línea») o, en /antojo, el contacto que escribió. */
  pie: string;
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
  /** La otra mitad, los otros del menú, los tres de «¿Cuál va hoy?» o las cartas de atrás. */
  otros: PlatoFormato[];
  /** La que lleva ese formato (`frasesListas`) o la que escribió el dueño; vacía = no se escribe. */
  frase: string;
  /** El número de la carta de la lotería. */
  numero: number;
  quedan: number;
  oferta: { desde: number; hasta: number; precio: string };
  /** A qué hora sale del horno, de 0 a 23. */
  sale: number;
  /** De qué fecha habla «Las fechas» y qué se le pide a quien lo ve. */
  fecha: { id: FechaId; accion: string };
  /** `estrellas` = la dejó en la encuesta con cinco; si la escribió el dueño, no se dibujan. */
  resena: { texto: string; quien: string; estrellas: boolean };
  /** Solo en los avisos. */
  aviso?: DatosAviso;
  /** Solo en «El combo»: un renglón por parte. `separado` vacío = no se sabe o no sale más barato. */
  combo?: { partes: string[]; precio: string; separado: string };
  /** Solo en los de «Pide en línea»: su carta y dónde se publica. */
  enLinea?: DatosEnLinea;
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
  /** A qué hora sale del horno, de 0 a 23. */
  sale?: number;
  fecha?: FechaId;
  /** «El combo»: los platillos que lo acompañan (sus ids) y su precio. */
  con?: string[];
  precioCombo?: number;
}

export function platoFormato(nombre: string, precio: string): PlatoFormato {
  const corto = nombreCorto(nombre, 20);
  return { nombre: nombre.trim(), corto, mini: nombreCorto(corto, 13), articulo: articuloDe(corto), precio };
}

const MAX_RESENA = 110;
/** Lo que no cabe se corta entre palabras y se nota que sigue. */
function hasta(texto: string, max: number): string {
  const s = texto.replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).replace(/[\s,;:.]+\S*$/, '')}…`;
}

export const DE_MUESTRA = { quedan: 8, desde: 15, hasta: 17, sale: 16, resena: 'Lo que te escribió un cliente' } as const;

/** Qué le falta contestar para compartir este formato; null = nada. */
export function faltaEnFormato(id: FormatoId, r: RespuestasFormato, otros: number, precioTexto: string): string | null {
  switch (formatoPorId(id).pide) {
    case 'rival': return otros >= 1 ? null : 'Elige la otra mitad.';
    case 'cuatro': return otros >= 3 ? null : 'Elige los otros tres platillos.';
    case 'hornada': return r.sale === undefined ? 'Elige a qué hora sale.' : null;
    case 'menu': return otros >= 2 ? null : 'Elige los otros dos platillos del menú.';
    case 'quedan': return r.quedan && r.quedan > 0 ? null : 'Escribe cuántas porciones te quedan.';
    case 'oferta': {
      if (!r.precioOferta || r.precioOferta <= 0) return 'Escribe el precio de la oferta.';
      const normal = numeroDelPrecio(precioTexto);
      if (normal !== null && r.precioOferta >= normal) return `La oferta tiene que ser menos que ${precioTexto}.`;
      return (r.hasta ?? DE_MUESTRA.hasta) > (r.desde ?? DE_MUESTRA.desde) ? null : 'La oferta tiene que terminar después de empezar.';
    }
    case 'resena': return r.resena?.trim() ? null : 'Escribe lo que te dijo tu cliente.';
    // Si ya está en la carta no falta nada: eso lo sabe `faltaEnCombo`.
    case 'combo': return otros < 1 ? 'Elige con qué va.' : r.precioCombo && r.precioCombo > 0 ? null : 'Escribe el precio del combo.';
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
  /** Esa reseña viene de la encuesta, con cinco estrellas. */
  estrellas?: boolean;
  numero?: number;
  /** El día y la hora en que se publica: cambia la frase de un día a otro y la comida del menú. */
  fecha?: Date | null;
  /** Cómo entrega («a domicilio o para llevar»); vacío = no entrega. */
  entrega?: string;
  /** El horario de ese día («De 11 a. m. a 9 p. m.»). */
  horario?: string | null;
  tono?: number;
  marca?: string;
  sinPrecio?: boolean;
  enLinea?: boolean;
  aviso?: DatosAviso;
  combo?: DatosFormato['combo'];
  carta?: DatosEnLinea;
}

const ROTAN: ReadonlySet<FormatoId> = new Set(['redondo', 'palabras', 'mordida', 'loteria', 'limon', 'postre', 'fechas']);

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Junta lo que se sabe del platillo con lo que contestó el dueño. Lo que falta sale de muestra: quien llama no deja compartir (`faltaEnFormato`). */
export function armarDatosFormato(x: EntradaFormato): DatosFormato {
  const formato = formatoPorId(x.id);
  const plato = platoFormato(x.plato.nombre, x.sinPrecio && formato.aSuGusto ? '' : x.plato.precio);
  const r = x.respuestas;
  const normal = numeroDelPrecio(x.plato.precio);
  const tipo = x.tipo ?? tipoDePlatillo(x.plato.nombre, x.plato.categoria), momento = momentoDe(x.fecha);
  const listas = frasesListas(x.id, { tipo, momento, linea: x.linea?.trim(), uno: r.quedan === 1, nombre: x.plato.nombre, hoy: x.fecha, fecha: r.fecha, enLinea: x.enLinea });
  // Las que hablan del platillo o de la fecha cambian cada día; en las demás la primera es la buena.
  const rota = ROTAN.has(x.id);
  const fecha = fechaElegida(x.fecha ?? new Date(), r.fecha);
  const lista = listas[rota && x.ref ? (numeroDe(x.ref) + (x.fecha ? diaCorrido(x.fecha) : 0)) % listas.length : 0] ?? '';
  return {
    restaurante: x.restaurante.trim(),
    pie: x.pie,
    entrega: x.entrega ? conMayuscula(x.entrega) : '',
    cuando: x.horario ? `Hoy, ${x.horario.charAt(0).toLowerCase()}${x.horario.slice(1)}` : '',
    tipo,
    comida: comidaDe(tipo, momento),
    tono: x.tono,
    marca: x.marca,
    gratisEn: x.gratisEn,
    plato,
    otros: x.otros.map((o) => platoFormato(o.nombre, x.sinPrecio && formato.aSuGusto ? '' : o.precio)),
    frase: esEnLinea(x.id) ? fraseEnLinea(x.id, x.enLinea !== false, x.frase) : x.frase?.trim() || lista,
    numero: x.numero && x.numero > 0 ? x.numero : 1 + (numeroDe(plato.nombre) % 54),
    quedan: r.quedan && r.quedan > 0 ? Math.min(999, Math.floor(r.quedan)) : DE_MUESTRA.quedan,
    oferta: {
      desde: r.desde ?? DE_MUESTRA.desde,
      hasta: r.hasta ?? DE_MUESTRA.hasta,
      precio: conMoneda(x.plato.precio, r.precioOferta && r.precioOferta > 0 ? r.precioOferta : Math.max(1, Math.round((normal ?? 50) * 0.85))),
    },
    sale: r.sale ?? DE_MUESTRA.sale,
    fecha: { id: fecha.id, accion: accionDeFecha(fecha) },
    resena: { texto: hasta(r.resena?.trim() || DE_MUESTRA.resena, MAX_RESENA), quien: r.quien?.trim().slice(0, 24) || 'Un cliente', estrellas: !!x.estrellas },
    ...(x.aviso ? { aviso: x.aviso } : {}),
    ...(x.carta ? { enLinea: x.carta } : {}),
    // Mientras no escriba el precio sale uno de muestra, menor que la suma.
    ...(x.combo ? { combo: { ...x.combo, precio: x.combo.precio || conMoneda(x.plato.precio, Math.max(1, Math.round((numeroDelPrecio(x.combo.separado) ?? normal ?? 50) * 0.88))) } } : {}),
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

/** La otra mitad, de lo mismo: con una pizza, otra pizza. Si no hay, de su sección de la carta. */
export function paraLaMitad(todos: readonly PlatilloAtrae[], ref: string | undefined): PlatilloAtrae[] {
  const este = todos.find((p) => p.id === ref);
  if (!este) return [...todos];
  const tipo = tipoDePlatillo(este.nombre, este.categoria);
  const cerca = (p: PlatilloAtrae) => (tipo !== 'general' && tipoDePlatillo(p.nombre, p.categoria) === tipo ? 0 : este.categoria && p.categoria === este.categoria ? 1 : 2);
  return [...todos].sort((a, b) => cerca(a) - cerca(b));
}

/** La reseña que le va a un platillo: la que habla de él o, si no, una que no hable de otro. */
export function resenaPara<R extends { texto: string }>(resenas: readonly R[] | undefined, p: { nombre: string; categoria?: string | null }): R | undefined {
  const xs = (resenas ?? []).map((r) => ({ r, n: hablaDe(r.texto, p.nombre, p.categoria) })).filter((x) => x.n >= 0);
  return xs.sort((a, b) => b.n - a.n)[0]?.r;
}

/**
 * Los otros platillos que acompañan a uno: los que eligió el dueño y, si no,
 * los más pedidos. Casi todos enseñan su foto; «Ya está» solo los nombra y le
 * sirve cualquiera.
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
  // El de los que tienen sus propias palabras: `textoParaAcompanar` y `textoEnLinea`.
  if (esEnLinea(id)) return `${oracion(d.frase)}${pide}`.trim();
  const conPrecio = (x: PlatoFormato, nombre = x.nombre) => (x.precio ? `${nombre}, ${x.precio}` : nombre);
  switch (id) {
    case 'redondo':
    case 'palabras':
    case 'mordida':
    case 'limon':
    case 'postre': return `${oracion(d.frase)} ${conPrecio(p)}.${pide}`.trim();
    case 'revista': return `${conPrecio(p)}.${pide}`;
    case 'yaesta': return `${enUnRenglon(d.frase).replace(/[.:]$/, '')}: ${[p, ...d.otros.slice(0, 2)].map((x) => (x.precio ? `${x.corto} ${x.precio}` : x.corto)).join(', ')}.${pide}`;
    case 'mitades': return `${oracion(d.frase)} ${conPrecio(p)}${d.otros[0] ? ` y ${conPrecio(d.otros[0], enFrase(d.otros[0].nombre))}` : ''}.${pide}`;
    case 'cual': return `${enUnRenglon(d.frase)} ${[p, ...d.otros.slice(0, 3)].map((x, i) => `${i + 1}. ${x.precio ? `${x.corto} ${x.precio}` : x.corto}`).join('  ')}  Responde con el número.${pide}`;
    // «Viernes de alitas», como se dice; con otra palabra, la frase va aparte.
    case 'viernes': return `${/^(lunes|martes|miércoles|jueves|viernes|sábado|domingo)$/i.test(d.frase.trim()) ? `${d.frase.trim()} de ${bajo}` : `${oracion(d.frase)} ${p.nombre}`}${p.precio ? `, ${p.precio}` : ''}.${pide}`;
    case 'horno': return `${enUnRenglon(d.frase)} hoy ${aLas(d.sale)}${d.sale % 12 ? (d.sale < 12 ? ' de la mañana' : d.sale < 19 ? ' de la tarde' : ' de la noche') : ''}: ${conPrecio(p, bajo)}.${pide}`;
    case 'fechas': return `${oracion(d.frase)} ${conPrecio(p)}. ${oracion(d.fecha.accion)}${pide}`;
    case 'rotulo': return `Hoy hay ${bajo}, a ${p.precio}. ${d.frase}${pide}`;
    case 'loteria': return `¡Corre y se va! ${p.articulo} ${enFrase(p.corto)}. ¿Ya te tocó?${pide}`;
    case 'quees': return '¿Qué es? 👀 Responde con tu apuesta y te decimos.';
    case 'quedan': return d.quedan === 1 ? `Queda 1 porción de ${bajo}.${pide}` : `Quedan ${d.quedan} porciones de ${bajo}.${pide}`;
    // Con enlace solo si la oferta quedó puesta en la carta: ahí sale ya con ese precio.
    case 'hora': return `Solo de ${horaCorta(d.oferta.desde)} a ${horaCorta(d.oferta.hasta)}: ${bajo} a ${d.oferta.precio} (antes ${p.precio}) ⏰ ${enlace ? `Pídelo aquí, ya con ese precio 👉 ${enlace}` : 'Responde y te lo apartamos.'}`;
    case 'resena': return `«${d.resena.texto}» ¡Gracias! 🙌 ${conPrecio(p)}.${pide}`;
    case 'suma': {
      if (!d.combo) return `${conPrecio(p)}.${pide}`;
      const [primera, ...resto] = d.combo.partes;
      return `${[primera, ...resto.map(enFrase)].join(' + ')} por ${d.combo.precio}.${d.combo.separado ? ` Por separado son ${d.combo.separado}.` : ''}${pide}`;
    }
    // El texto de los avisos no depende del cartel: está en `textoParaAcompanar`.
    case 'etiqueta':
    case 'hola':
    case 'letrero':
    case 'llamada': return `${oracion(d.frase)}${pide}`.trim();
  }
}
