/* ============================================================
   «PIDE EN LÍNEA»: LOS CARTELES HECHOS CON SU CARTA
   (idea del dueño, 2026-12-26; maqueta aprobada ese día)
   ------------------------------------------------------------
   Reglas puras, sin navegador. Ocho diseños que anuncian que ya se puede
   pedir, armados solos con la letra, los colores, las fotos y los precios
   de la carta de cada restaurante. El dibujo está en
   `lib/documents/en-linea-art.ts`.

     · Nadie copia una dirección escrita en una foto: el cartel dice cómo
       llegar según dónde se publica («Escríbenos MENÚ», «El enlace está en
       nuestro perfil», «Toca el enlace de esta publicación»).
     · Su color de marca nunca llena el fondo: va en la mitad de la frase y
       en el botón.
     · Solo se ofrecen los que se le van a ver bien, y «En camino» solo a
       quien lleva a domicilio.
     · Frase, foto, color y dónde se publica valen para los ocho: cambiar de
       diseño no los borra.
   ============================================================ */

import { contrasteEntre, hacia, hastaQueSeLea, hexDe, rgbDe, type Rgb } from '@/lib/colores-atrae';
import type { FormatoId, Red, EnLineaId } from '@/lib/formato-ids';
import type { FormatoAtrae } from '@/lib/formatos-atrae';

/* ── Cuáles son ───────────────────────────────────────────── */

export interface DisenoEnLinea extends FormatoAtrae {
  id: EnLineaId;
  /** La foto que lleva se puede cambiar y acomodar. */
  foto?: true;
}

/** En el orden en que salen en la tira. */
export const EN_LINEA_ATRAE: readonly DisenoEnLinea[] = [
  { id: 'mesa', nombre: 'Sobre la mesa', para: 'Tu platillo y tu carta en el teléfono', foto: true },
  { id: 'todafoto', nombre: 'A toda foto', para: 'La foto manda', foto: true },
  { id: 'ventana', nombre: 'La ventana', para: 'Lo ven y lo piden', foto: true, aSuGusto: true },
  { id: 'camino', nombre: 'En camino', para: 'Que sepan que llevas a domicilio', foto: true },
  { id: 'entera', nombre: 'La carta entera', para: 'Todos tus platillos juntos' },
  { id: 'mensaje', nombre: 'Un mensaje', para: 'Escriben y reciben tu carta', foto: true },
  { id: 'mano', nombre: 'En la mano', para: 'Cómo se ve un platillo en tu carta' },
  { id: 'antojos', nombre: 'Los antojos', para: 'Cuatro platillos y tu carta' },
];

/** Los que se imprimen: en los otros el código taparía la comida o el teléfono. */
export const PARA_IMPRIMIR: readonly EnLineaId[] = ['mesa', 'todafoto', 'mano', 'antojos', 'entera'];

/** Cuánto mide el código en el cartel, de 1080 de ancho. */
export const LADO_CODIGO = 236;

export const esEnLinea = (id: FormatoId | null | undefined): id is EnLineaId => EN_LINEA_ATRAE.some((d) => d.id === id);

export const MAX_FRASE = 44;

/** Lo que dice cada uno: con pedidos en línea y, sin ellos, solo de la carta. Vacía = sin pedidos no se ofrece. */
const FRASE: Record<EnLineaId, readonly [string, string]> = {
  mesa: ['Pide en línea, sin descargar nada.', 'Nuestra carta, con fotos y precios.'],
  todafoto: ['Pídelo desde tu casa.', 'Míralo antes de venir.'],
  ventana: ['Lo ves. Lo pides.', ''],
  camino: ['De la cocina a tu puerta.', ''],
  entera: ['Toda la carta, en tu teléfono.', 'Toda la carta, en tu teléfono.'],
  mensaje: ['Un mensaje y a comer.', 'Un mensaje y ves la carta.'],
  mano: ['Nuestra carta cabe en tu mano.', 'Nuestra carta cabe en tu mano.'],
  antojos: ['¿Qué se te antoja? Pídelo en línea.', '¿Qué se te antoja? Míralo en la carta.'],
};
const SIRVEN = [
  ['Ya se pide en línea.', 'Pide en línea, sin descargar nada.', 'Pide sin llamar, desde tu teléfono.'],
  ['Mira nuestra carta en línea.', 'Nuestra carta, con fotos y precios.', 'Escoge antes de venir.'],
] as const;

/** Las frases listas: la del diseño y dos que le sirven a cualquiera. */
export function frasesEnLinea(id: EnLineaId, enLinea: boolean): string[] {
  const n = enLinea ? 0 : 1;
  return [...new Set([FRASE[id][n], ...SIRVEN[n]])].filter(Boolean).slice(0, 3);
}

/* Guardada cuando se podía pedir; si los pedidos se apagaron, prometería lo que ya no hay. */
const PROMETE = new Set<string>([...SIRVEN[0], ...Object.values(FRASE).filter(([con, sin]) => con !== sin).map(([con]) => con)]);

/** La que lleva: la del dueño, si sigue siendo cierta, o la del diseño. */
export function fraseEnLinea(id: EnLineaId, enLinea: boolean, suya?: string): string {
  const f = suya?.trim();
  return f && (enLinea || !PROMETE.has(f)) ? f : FRASE[id][enLinea ? 0 : 1];
}

/* ── A quién se le ofrece ─────────────────────────────────── */

export interface Hueco { x: number; y: number; w: number; h: number; z: number }

/** Dónde va la foto en cada diseño, en el cartel de 1080 × 1350. */
export const HUECOS: Record<EnLineaId, Hueco> = {
  mesa: { x: -60, y: 250, w: 1200, h: 1160, z: 1 },
  todafoto: { x: 0, y: 0, w: 1080, h: 1240, z: 1.07 },
  ventana: { x: -30, y: 130, w: 1140, h: 1140, z: 1 },
  camino: { x: 0, y: 326, w: 1080, h: 810, z: 1.03 },
  entera: { x: 0, y: 0, w: 392, h: 392, z: 1 },
  mensaje: { x: 80, y: 644, w: 808, h: 332, z: 1 },
  mano: { x: 0, y: 0, w: 450, h: 270, z: 1 },
  antojos: { x: 0, y: 0, w: 500, h: 400, z: 1 },
};

/** Desde aquí, cada píxel de la foto se estira tanto que se nota. */
export const BORROSA = 2.6;

/** Cuántos platillos con foto necesita para no repetirse a la vista. */
const FOTOS: Partial<Record<EnLineaId, number>> = { entera: 4, antojos: 4 };

/** Cuántos platillos más enseña cada uno, además del suyo. */
export const ACOMPANAN: Partial<Record<EnLineaId, number>> = { mesa: 2, antojos: 3, entera: 6 };

/** Se le va a ver bien, y lo que dice es cierto. `foto` = el tamaño de la suya; null = todavía no se sabe. */
export function seOfreceEnLinea(id: EnLineaId, x: { enLinea: boolean; domicilio: boolean; conFoto: number; foto: readonly [number, number] | null }): boolean {
  if (!FRASE[id][x.enLinea ? 0 : 1] || (id === 'camino' && !x.domicilio) || x.conFoto < (FOTOS[id] ?? 1)) return false;
  const h = HUECOS[id];
  return !x.foto || Math.max(h.w / x.foto[0], h.h / x.foto[1]) * h.z <= BORROSA;
}

/* ── Cómo llegar a la carta ───────────────────────────────── */

export const REDES: readonly (readonly [Red, string])[] = [['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['facebook', 'Facebook']];

/** «Un mensaje» es una conversación: ahí siempre se pide escribiendo. */
export const comoSePide = (id: EnLineaId, red: Red): Red => (id === 'mensaje' ? 'whatsapp' : red);

/** El texto que acompaña. En Instagram los enlaces del texto no se tocan: manda al perfil. */
export function textoEnLinea(id: EnLineaId, red: Red, frase: string, enlace: string): string {
  const f = frase.trim().replace(/[.\s]+$/, ''), cierra = /[!?…]$/.test(f);
  if (red === 'instagram') return `${f}${cierra ? '' : '.'} ${id === 'mensaje' ? 'Escríbenos MENÚ y te mandamos el enlace.' : 'El enlace está en nuestro perfil.'}`;
  return `${f}${cierra ? '' : ':'} ${enlace}`;
}

/** Lo único que falta hacer para que el cartel funcione en esa red. */
export function ayudaEnLinea(id: EnLineaId, red: Red): { dice: string; copia: 'enlace' | 'texto' } {
  const como = comoSePide(id, red);
  if (como === 'whatsapp') return { dice: 'Cuando te escriban MENÚ, responde con tu enlace.', copia: 'enlace' };
  if (como === 'instagram') return { dice: 'Pon tu enlace en tu perfil una sola vez: sirve para todas.', copia: 'enlace' };
  return { dice: 'Al publicar, pega también el texto: ahí va tu enlace.', copia: 'texto' };
}

/* ── La frase en dos colores ──────────────────────────────── */

const SIGUE = new Set('desde de del a al la el los las tu tus en y sin con un una se que ya lo por para nuestra nuestro su'.split(' '));

/** En dos partes parejas, sin dejar un «de» o un «tu» colgando. */
export function enDos(frase: string): [string, string] {
  const ps = frase.trim().split(/\s+/);
  let mejor: [number, string, string] = [Infinity, frase.trim(), ''];
  for (let i = 1; i < ps.length; i++) {
    const a = ps.slice(0, i).join(' '), b = ps.slice(i).join(' ');
    const n = Math.max(a.length, b.length) + (SIGUE.has(ps[i - 1].toLowerCase()) ? 9 : 0);
    if (n < mejor[0]) mejor = [n, a, b];
  }
  return [mejor[1], mejor[2]];
}

/** «Pide en línea, | sin descargar nada.»: donde la frase respira y, si no, a la mitad. */
export function partesDeFrase(frase: string): [string, string] {
  const m = frase.trim().match(/^(.{4,}?[,.!?:])\s+(.{4,})$/);
  return m ? [m[1], m[2]] : enDos(frase);
}

export interface Trozo { t: string; suyo: boolean }

/** Los renglones del titular; `suyo` = va en el color de la carta. `renglones`: 1, 2 o, con letras muy anchas, 3. */
export function titularDe(frase: string, renglones: 1 | 2 | 3): Trozo[][] {
  const [a, b] = partesDeFrase(frase);
  const de = (suyo: boolean) => (t: string): Trozo[] => [{ t, suyo }];
  if (!b) return [de(true)(a)];
  if (renglones === 1) return [[{ t: `${a} `, suyo: false }, { t: b, suyo: true }]];
  let as = [a], bs = [b];
  if (renglones === 3) {
    if (b.length >= a.length && b.includes(' ')) bs = enDos(b);
    else if (a.includes(' ')) as = enDos(a);
  }
  return [...as.map(de(false)), ...bs.map(de(true))];
}

/* ── La letra de su carta ─────────────────────────────────── */

/** Una letra de la carta: su nombre y la variable CSS donde la dejó la app (vacía = no es de las nuestras). */
export interface LetraDeCarta { nombre: string; variable: string }

/** Lo que hace que un cartel se parezca a su carta. */
export interface EstiloCarta {
  /** La de los nombres. */
  letra: LetraDeCarta;
  /** La de todo lo demás. */
  cuerpo: LetraDeCarta;
  fondo: string;
  fondo2: string;
  texto: string;
  acento: string;
  sobreAcento: string;
  /** Lo que va debajo de su nombre; vacío = no tiene. */
  lema: string;
}

export interface MedidaLetra {
  peso: number;
  /** Espacio entre letras, en partes del tamaño. */
  aire: number;
  /** Para que todas llenen lo mismo: una Unbounded es mucho más ancha que una Bebas. */
  escala: number;
  /** Tan ancha que la frase va en tres renglones. */
  ancha?: true;
  /** Tiene una cursiva bonita: la lleva la parte de color. */
  cursiva?: true;
  /** El alto del renglón, si las letras se tocan con el de siempre. */
  renglon?: number;
}

const MEDIDAS: Record<string, MedidaLetra> = {
  'Playfair Display': { peso: 800, aire: -0.028, escala: 1, cursiva: true },
  Fraunces: { peso: 700, aire: -0.035, escala: 1.02, cursiva: true },
  'Cormorant Garamond': { peso: 700, aire: -0.03, escala: 1.14, cursiva: true },
  'Instrument Serif': { peso: 400, aire: -0.02, escala: 1.14, cursiva: true },
  Poppins: { peso: 700, aire: -0.045, escala: 0.93 },
  'Space Grotesk': { peso: 700, aire: -0.045, escala: 0.98 },
  Syne: { peso: 800, aire: -0.035, escala: 0.84, ancha: true },
  Unbounded: { peso: 700, aire: -0.05, escala: 0.74, ancha: true },
  // Estas tres solo tienen un peso.
  'Archivo Black': { peso: 400, aire: -0.035, escala: 0.86 },
  Anton: { peso: 400, aire: 0, escala: 1.02, renglon: 1.12 },
  'Bebas Neue': { peso: 400, aire: 0.005, escala: 1.24 },
};

export const medidaDe = (letra: string): MedidaLetra => MEDIDAS[letra] ?? { peso: 700, aire: -0.04, escala: 0.95 };

/* ── Los colores de su carta ──────────────────────────────── */

const NEGRO: Rgb = [0, 0, 0], BLANCO: Rgb = [255, 255, 255];
const rgb = (hex: string): Rgb => rgbDe(hex) ?? [23, 22, 26];
export const mezcla = (a: string, b: string, t: number): string => hexDe(hacia(rgb(a), rgb(b), t));
export const conAlfa = (hex: string, a: number): string => `rgba(${rgb(hex).join(',')},${a})`;

export const esOscuro = (hex: string): boolean => { const [r, g, b] = rgb(hex); return 0.3 * r + 0.59 * g + 0.11 * b < 110; };

/** Los que se ofrecen además del de su carta: claros si es oscura, hondos si es clara. */
const EXTRA = {
  oscura: ['#F2C14E', '#7CC4A0', '#8FB4FF', '#FF9B8A'],
  clara: ['#1F6F5C', '#2F3A8F', '#8E2C48', '#17161A'],
} as const;

/** El primero es el de su carta. */
export const coloresEnLinea = (e: EstiloCarta): string[] => [e.acento, ...(esOscuro(e.fondo) ? EXTRA.oscura : EXTRA.clara)];

/** El mismo color, encendido, para leerse sobre una foto oscurecida; uno sin color se queda en claro. */
function encendido(hex: string, claro: string): string {
  const [r, g, b] = rgb(hex).map((x) => x / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
  if (d < 0.08) return claro;
  const l = (M + m) / 2, tono = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const L = 0.64, sat = Math.max(d / (1 - Math.abs(2 * l - 1)), 0.8), cr = (1 - Math.abs(2 * L - 1)) * Math.min(1, sat), x = cr * (1 - Math.abs((tono % 2) - 1)), k = L - cr / 2;
  const [i, j, n] = [[cr, x, 0], [x, cr, 0], [0, cr, x], [0, x, cr], [x, 0, cr], [cr, 0, x]][Math.floor(tono)];
  return hexDe([(i + k) * 255, (j + k) * 255, (n + k) * 255]);
}

/** Movido lo justo para que se lea sobre ese fondo. */
export const queSeLea = (color: string, fondo: string, minimo = 3): string =>
  (contrasteEntre(color, fondo) >= minimo ? color : hastaQueSeLea(rgb(color), esOscuro(fondo) ? BLANCO : NEGRO, fondo, minimo));

/** Con qué se escribe sobre un fondo: el velo que lo cubre, el texto, la mitad de color y la cajita de «MENÚ». */
export interface Tinta { fondo: string; texto: string; acento: string; clara: boolean; caja: string; enCaja: string }

export interface Pintura {
  oscura: boolean;
  acento: string;
  sobreAcento: string;
  /** Encima de una foto: oscura casi siempre; clara si la carta y la foto lo son. */
  sobreFoto: (luz: number) => Tinta;
  /** Encima del fondo de su carta. */
  propia: Tinta;
}

/** Los colores con que sale: los de su carta, con el acento que escogió el dueño (0 o nada = el suyo). */
export function pinturaDe(e: EstiloCarta, color = 0): Pintura {
  const oscura = esOscuro(e.fondo), suyos = coloresEnLinea(e), n = color > 0 && color < suyos.length ? color : 0, acento = suyos[n];
  const sobreAcento = n ? (contrasteEntre('#ffffff', acento) >= 3.4 ? '#ffffff' : '#17161a') : e.sobreAcento;
  const hondo = oscura ? mezcla(e.fondo, '#000000', 0.25) : mezcla(e.texto, '#000000', 0.45);
  const claro = oscura ? e.texto : mezcla(e.fondo, '#ffffff', 0.35);
  const propia: Tinta = { fondo: e.fondo, texto: e.texto, acento: queSeLea(acento, e.fondo), clara: !oscura, caja: oscura ? claro : e.texto, enCaja: oscura ? hondo : e.fondo };
  const deNoche: Tinta = { fondo: hondo, texto: claro, acento: queSeLea(oscura ? acento : encendido(acento, claro), hondo, 4), clara: false, caja: claro, enCaja: hondo };
  return { oscura, acento, sobreAcento, propia, sobreFoto: (luz) => (!oscura && luz > 112 ? propia : deNoche) };
}

/* ── Lo que recibe el dibujante ───────────────────────────── */

export interface PlatoDeCarta {
  /** Vacío = la foto salió del teléfono y no se sabe de qué platillo es. */
  nombre: string;
  precio: string;
  /** El primer renglón de su descripción. */
  linea: string;
}

export interface DatosEnLinea {
  /** `qr` = para imprimir. */
  red: Red | 'qr';
  carta: EstiloCarta;
  /** 0 = el de su carta. */
  color: number;
  enLinea: boolean;
  /** «A domicilio» o «Para llevar», como sale en su carta; vacío = no se pide en línea. */
  entrega: string;
  /** El título de lo que se ve en el teléfono. */
  titulo: string;
  /** Las secciones de su carta, las primeras. */
  secciones: string[];
  /** En el orden de las fotos: primero el del cartel. */
  platos: PlatoDeCarta[];
}
