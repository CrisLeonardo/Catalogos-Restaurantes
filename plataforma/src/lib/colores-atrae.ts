/* ============================================================
   DE QUÉ COLOR SALE CADA CARTEL (auditoría 2026-12-25, etapas 1 y 2)
   ------------------------------------------------------------
   Reglas puras. Cada cartel trae cinco colores ya probados y, si el dueño
   no escoge, sale con el que mejor le va a su foto: un caldo rojo no lleva
   el mismo fondo que un capuchino. El 0 es el color de su marca, ajustado
   hasta que la letra se lea.

   El fondo no se inventa del tono exacto de la foto: con un huevo o un queso
   salía un verde oliva que quita el hambre. Se escoge entre los probados.
   ============================================================ */

import type { EnLineaId, FormatoId } from '@/lib/formato-ids';
import { esDeAntojo, type TipoPlatillo } from '@/lib/frases-atrae';

/** Lo que se sabe de una foto: el tono que más pesa (0 a 360) y qué tan clara es (0 a 255). */
export interface TonoFoto { tono: number; luz: number }

export interface Colores {
  fondo: string;
  tinta: string;
  /** El precio, el título de «Ya está», la etiqueta de «La mordida» o la bebida de «Viernes». */
  acento: string;
  /** La franja de abajo y lo que se escribe encima, si el cartel la tiene. En «Viernes», el fondo del vaso; en los avisos, la etiqueta, el letrero o la burbuja. */
  franja: string;
  enFranja: string;
}

/** «Las fechas» no está: su color es el de cada fecha. Tampoco los que imitan un objeto (lotería, rótulo) ni los de «Pide en línea», que salen con los colores de la carta. */
export type ConColor = Exclude<FormatoId, 'fechas' | 'loteria' | 'revista' | 'rotulo' | 'quees' | EnLineaId>;

const c = (fondo: string, tinta: string, acento: string, franja = fondo, enFranja = tinta): Colores => ({ fondo, tinta, acento, franja, enFranja });

const PALABRAS = [
  c('#0C0603', '#FFF1DE', '#FF7A2F'),
  c('#0C0603', '#FFF1DE', '#FFC61A'),
  c('#07100B', '#F4FBEF', '#B9E24A'),
  c('#12060C', '#FFEFF2', '#FF8FA8'),
  c('#050B12', '#F1F7FF', '#7FD0F5'),
] as const;
const MORDIDA = [
  c('#FFC61A', '#1C0F07', '#D62718', '#1C0F07', '#FFC61A'),
  c('#FF7A33', '#220B02', '#A3130B', '#220B02', '#FF9A5E'),
  c('#FF8FA3', '#2B0710', '#A80F33', '#2B0710', '#FF9FB1'),
  c('#A9D64B', '#12210A', '#A8260F', '#12210A', '#B8E15F'),
  c('#7CC8EA', '#061B2B', '#B3200E', '#061B2B', '#8FD4F2'),
] as const;

const HECHOS: Record<ConColor, readonly Colores[]> = {
  redondo: [
    c('#3A1A0E', '#FBEBD9', '#F0AE6B'),
    c('#5E1220', '#FFE9DD', '#FFB38A'),
    c('#7A1B08', '#FFEBCB', '#FFB636'),
    c('#12382C', '#FFF3D6', '#FFCB4D'),
    c('#4A1230', '#FFEBDD', '#FFC857'),
  ],
  yaesta: [
    c('#F4B41C', '#3B1206', '#B3240E', '#B3240E', '#FFFFFF'),
    c('#F6E8CF', '#2C160C', '#A8321A', '#2C160C', '#F6E8CF'),
    c('#CFE2B0', '#16301F', '#1C5A38', '#1C5A38', '#FFFFFF'),
    c('#4A1024', '#FFE9D2', '#FFC247', '#FFC247', '#4A1024'),
    c('#0E3B4F', '#EAF6F4', '#FFC94A', '#FFC94A', '#0E3B4F'),
  ],
  // «Quedan pocas» y «La hora del antojo» son un grito y una mordida: llevan sus colores.
  palabras: PALABRAS,
  quedan: PALABRAS,
  mordida: MORDIDA,
  hora: MORDIDA,
  mitades: [
    c('#A81C0C', '#FFF3DC', '#FFD27A'),
    c('#12382C', '#FFF3D6', '#FFCB4D'),
    c('#4A1024', '#FFE9D2', '#FFC247'),
    c('#0E3B4F', '#EAF6F4', '#FFC94A'),
    c('#F4B41C', '#3B1206', '#8F1B0A'),
  ],
  cual: [
    c('#0F4C3A', '#FFF6DF', '#FFD84A'),
    c('#5E1220', '#FFE9DD', '#FFC7A3'),
    c('#0E3B4F', '#EAF6F4', '#9BE0F2'),
    c('#3A1A0E', '#FBEBD9', '#FFC26B'),
    c('#15110F', '#FFF6EA', '#FF9A4D'),
  ],
  limon: [
    c('#063B57', '#FFFFFF', '#8ED6EA', '#061E2C', '#D6F05A'),
    c('#0B4A3A', '#FFFFFF', '#A5E4C0', '#06261D', '#D6F05A'),
    c('#8E1F0F', '#FFFFFF', '#FFC9A3', '#2E0A04', '#FFE14D'),
    c('#FFD23F', '#1B2A08', '#7A3B00', '#1A2208', '#D6F05A'),
    c('#3B1B4F', '#FFFFFF', '#E3BFF5', '#1B0C26', '#D6F05A'),
  ],
  postre: [
    c('#FBD3DC', '#B0193F', '#B0193F', '#B0193F', '#FFFFFF'),
    c('#4B2010', '#FFE4C4', '#FFC98A', '#2E1208', '#FFE4C4'),
    c('#FFE3A3', '#8A3200', '#8A3200', '#7A2C00', '#FFF3D6'),
    c('#CDEBDC', '#0F5239', '#0F5239', '#0F4A34', '#FFFFFF'),
    c('#E4D6F5', '#4E2483', '#4E2483', '#46207A', '#FFFFFF'),
  ],
  viernes: [
    c('#160603', '#FFE9D6', '#FF6A2B', '#D8290F', '#FFFFFF'),
    c('#140C02', '#FFF1CF', '#FFC533', '#C67A00', '#140C02'),
    c('#12040F', '#FFE6F5', '#FF6FAE', '#A0125E', '#FFFFFF'),
    c('#03120C', '#EFFBEF', '#A5E552', '#17803F', '#FFFFFF'),
    c('#020C16', '#EAF6FF', '#64CDF7', '#0A62A6', '#FFFFFF'),
  ],
  horno: [
    c('#CFA06A', '#451D0A', '#451D0A'),
    c('#EFE6D6', '#7A1B08', '#7A1B08'),
    c('#F4BAC5', '#6B1030', '#6B1030'),
    c('#D9E3DC', '#123F33', '#123F33'),
    c('#F2C94C', '#3B1206', '#3B1206'),
  ],
  resena: [
    c('#1F3B34', '#FFF6EA', '#F5B73B'),
    c('#4A1024', '#FFE9E2', '#FFB38A'),
    c('#12324A', '#EFF6FA', '#FFC94A'),
    c('#3A1F12', '#FBEBD9', '#F0AE6B'),
    c('#F6E8CF', '#2C160C', '#B3240E'),
  ],
  suma: [
    c('#FFD02B', '#1A0E07', '#D3201F'),
    c('#C81E1E', '#FFF4E2', '#FFD02B'),
    c('#123C2F', '#F7F2E2', '#FF9A3C'),
    c('#F3E9DA', '#231610', '#1E5B4A'),
    c('#17233F', '#F2F4FF', '#FFC83A'),
  ],
  etiqueta: [
    c('#A8123A', '#FFF3E6', '#FFF3E6', '#FFD21F', '#1B0D08'),
    c('#0F4A3C', '#F6F1DF', '#F6F1DF', '#FFC928', '#14211C'),
    c('#1F2A6B', '#F3F1FF', '#F3F1FF', '#FFD84A', '#14163A'),
    c('#F2B705', '#22130A', '#22130A', '#FFFFFF', '#B3121D'),
    c('#2A1510', '#FFEBDD', '#FFEBDD', '#FF8A3D', '#2A1510'),
  ],
  hola: [
    c('#FFC61A', '#A30F15', '#A30F15'),
    c('#F7D3DA', '#A3123C', '#A3123C'),
    c('#0E5A4A', '#FBE9C6', '#FBE9C6'),
    c('#F3E6CF', '#1D3F8F', '#1D3F8F'),
    c('#B93212', '#FFF0DC', '#FFF0DC'),
  ],
  letrero: [
    c('#0F5E57', '#FFF6E3', '#FFF6E3', '#C8201E', '#FFF6E3'),
    c('#E9B949', '#23140B', '#23140B', '#14532D', '#FFF8E6'),
    c('#8C1C13', '#FFF1DE', '#FFF1DE', '#F4C542', '#3A0F0A'),
    c('#F1E4CE', '#26180F', '#26180F', '#1F3F8B', '#FFF9EC'),
    c('#27303F', '#F5F1E8', '#F5F1E8', '#C23F18', '#FFF7EE'),
  ],
  llamada: [
    c('#14100D', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#17120E'),
    c('#0B1A2B', '#FFFFFF', '#FFFFFF', '#FFD84A', '#14202E'),
    c('#1E0F0A', '#FFFFFF', '#FFFFFF', '#FF7A45', '#1E0F0A'),
  ],
};

export const conColor = (id: FormatoId): id is ConColor => Object.hasOwn(HECHOS, id);

/** Cuántos colores propios tiene ese cartel, sin contar el de la marca. */
export const cuantosColores = (id: ConColor): number => HECHOS[id].length;

const MITADES: Partial<Record<TipoPlatillo, number>> = { pizza: 1, antojito: 2, sopa: 2, carne: 3, postre: 3, cafe: 3, pan: 3, marisco: 4, bebida: 4, ensalada: 5, hamburguesa: 5, alitas: 5 };
const REDONDO: Partial<Record<TipoPlatillo, number>> = { cafe: 1, carne: 1, pan: 1, desayuno: 4, marisco: 4, ensalada: 4, sopa: 3, antojito: 3, pizza: 2, asiatico: 2, postre: 5 };

/** El que le va: primero por el platillo (un ceviche no sale en naranja) y, si no dice nada, por el tono de su foto. */
export function elQueLeVa(id: ConColor, foto: TonoFoto, tipo: TipoPlatillo = 'general', deNoche = false): number {
  const { tono, luz } = foto;
  switch (id) {
    case 'yaesta': return tipo === 'marisco' ? 5 : deNoche ? 4 : esDeAntojo(tipo) ? 2 : 1;
    case 'quedan':
    case 'palabras': return tipo === 'postre' ? 4 : tipo === 'marisco' ? 5 : tipo === 'ensalada' ? 3 : tono >= 28 && tono < 75 ? 2 : 1;
    case 'hora':
    case 'mordida': return tipo === 'postre' ? 3 : tipo === 'marisco' || tipo === 'bebida' ? 5 : tipo === 'ensalada' ? 4 : tono < 20 ? 2 : 1;
    case 'mitades': return MITADES[tipo] ?? 1;
    case 'cual': return tipo === 'postre' || tipo === 'pan' ? 2 : tipo === 'marisco' || tipo === 'bebida' ? 3 : tipo === 'cafe' ? 4 : 1;
    case 'limon': return tipo === 'antojito' || tipo === 'bebida' ? 2 : tipo === 'sopa' ? 3 : 1;
    // La fresa chorrea rosado; lo dorado, vainilla; lo café, chocolate.
    case 'postre': return tono < 13 ? 1 : tono < 36 ? (luz < 105 ? 2 : 3) : tono < 75 ? 2 : tono < 180 ? 4 : 1;
    case 'viernes': return tipo === 'marisco' ? 5 : tipo === 'bebida' && tono >= 75 && tono < 180 ? 4 : tono >= 32 && tono < 75 ? 2 : tono >= 300 ? 3 : 1;
    case 'horno': return tipo === 'postre' ? 3 : tipo === 'pizza' || tipo === 'pasta' ? 2 : 1;
    case 'resena': return tipo === 'postre' || tipo === 'pan' ? 2 : tipo === 'marisco' ? 3 : tipo === 'cafe' ? 4 : 1;
    case 'suma': return tipo === 'pizza' || tipo === 'pasta' ? 2 : tipo === 'marisco' || tipo === 'asiatico' ? 5 : tipo === 'ensalada' || tipo === 'sopa' ? 3 : esDeAntojo(tipo) ? 4 : 1;
    // La etiqueta pega más sobre lo contrario: lo dorado va en vino y lo rojo, en azul.
    case 'etiqueta': return tipo === 'cafe' || tipo === 'ensalada' ? 2 : tipo === 'desayuno' ? 5 : tipo === 'marisco' || tipo === 'alitas' ? 3 : tono < 20 && !esDeAntojo(tipo) ? 3 : 1;
    case 'hola': return tipo === 'postre' || tipo === 'pan' ? 2 : tipo === 'cafe' || tipo === 'ensalada' ? 3 : tipo === 'marisco' || tipo === 'bebida' ? 4 : 1;
    case 'letrero': return tipo === 'carne' ? 3 : esDeAntojo(tipo) ? 4 : tipo === 'hamburguesa' || tipo === 'alitas' ? 5 : tipo === 'marisco' || tipo === 'ensalada' ? 2 : 1;
    case 'llamada': return tipo === 'marisco' || tipo === 'bebida' ? 2 : tipo === 'desayuno' || tipo === 'carne' ? 3 : 1;
    case 'redondo':
      if (REDONDO[tipo]) return REDONDO[tipo];
      // El plato rojo va en vino y el dorado en café; el amarillo, en verde oscuro o en uva; el verde, en teja.
      return tono < 15 || tono >= 330 ? 2 : tono < 30 ? 1 : tono < 75 ? (luz < 125 ? 4 : 5) : 3;
  }
}

/* ── Con el color de la marca ─────────────────────────────── */

export type Rgb = readonly [number, number, number];

export function rgbDe(hex: string): Rgb | null {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  if (!/^[0-9a-f]{6}/i.test(h)) return null;
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const hexDe = (r: Rgb) => `#${r.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
export const hacia = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function luminancia([r, g, b]: Rgb): number {
  const f = (x: number) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Contraste entre dos colores hex, de 1 a 21; 1 si alguno no se entiende. */
export function contrasteEntre(a: string, b: string): number {
  const x = rgbDe(a), y = rgbDe(b);
  if (!x || !y) return 1;
  const [hi, lo] = [luminancia(x), luminancia(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

/** El color, llevado hacia `meta` lo justo para que contraste con `contra`. */
export function hastaQueSeLea(color: Rgb, meta: Rgb, contra: string, minimo: number): string {
  for (let t = 0; t < 1; t += 0.06) {
    const h = hexDe(hacia(color, meta, t));
    if (contrasteEntre(h, contra) >= minimo) return h;
  }
  return hexDe(meta);
}

const NEGRO: Rgb = [14, 9, 6], BLANCO: Rgb = [255, 250, 242];

function deLaMarca(id: ConColor, marca: string): Colores | null {
  const m = rgbDe(marca);
  if (!m) return null;
  const claro = hexDe(BLANCO), oscuro = hexDe(hacia(m, NEGRO, 0.9));
  if (id === 'palabras' || id === 'quedan') { const fondo = hexDe(hacia(m, NEGRO, 0.93)); return c(fondo, claro, hastaQueSeLea(m, BLANCO, fondo, 6)); }
  if (id === 'yaesta') {
    const fondo = hexDe(hacia(m, BLANCO, 0.84)), franja = hastaQueSeLea(m, NEGRO, claro, 5);
    return c(fondo, hastaQueSeLea(hacia(m, NEGRO, 0.7), NEGRO, fondo, 9), hastaQueSeLea(m, NEGRO, fondo, 4.5), franja, claro);
  }
  if (id === 'viernes') {
    const fondo = hexDe(hacia(m, NEGRO, 0.93)), bebida = hastaQueSeLea(m, BLANCO, fondo, 4);
    const abajo = hexDe(hacia(rgbDe(bebida)!, NEGRO, 0.4));
    return c(fondo, claro, bebida, abajo, contrasteEntre(abajo, claro) >= 4.5 ? claro : hexDe(NEGRO));
  }
  if (id === 'postre') {
    const fondo = hexDe(hacia(m, BLANCO, 0.8)), franja = hastaQueSeLea(m, NEGRO, claro, 5);
    const tinta = hastaQueSeLea(m, NEGRO, fondo, 4.5);
    return c(fondo, tinta, tinta, franja, claro);
  }
  if (id === 'horno') { const papel = '#EADFCB', sello = hastaQueSeLea(m, NEGRO, papel, 6); return c(papel, sello, sello); }
  // La letra que mejor se lea sobre su color; la marca solo se mueve lo que haga falta.
  const tinta = contrasteEntre(marca, claro) > contrasteEntre(marca, oscuro) ? claro : oscuro;
  if (id === 'mordida' || id === 'hora') {
    // La etiqueta va sobre la franja oscura y con letra blanca: la marca, oscurecida solo si hace falta.
    return c(hastaQueSeLea(m, tinta === claro ? NEGRO : BLANCO, tinta, 4.5), tinta, hastaQueSeLea(m, NEGRO, '#FFFFFF', 4.5), oscuro, hastaQueSeLea(m, BLANCO, oscuro, 6));
  }
  // La burbuja lleva la marca; el fondo casi negro la deja ver.
  if (id === 'llamada') {
    const fondo = hexDe(hacia(m, NEGRO, 0.93)), sinColor = Math.max(...m) - Math.min(...m) < 28;
    return c(fondo, '#FFFFFF', '#FFFFFF', sinColor ? '#FFFFFF' : hastaQueSeLea(m, BLANCO, fondo, 7), fondo);
  }
  const meta = tinta === claro ? BLANCO : NEGRO, fondo = hastaQueSeLea(m, tinta === claro ? NEGRO : BLANCO, tinta, 5);
  if (id === 'hola') return c(fondo, tinta, tinta);
  // La etiqueta y el letrero tienen que saltar del fondo, sea cual sea la marca.
  if (id === 'etiqueta') {
    if (contrasteEntre('#FFD21F', fondo) >= 1.9) return c(fondo, tinta, tinta, '#FFD21F', '#1B0D08');
    return contrasteEntre('#FFFFFF', fondo) >= 1.25 ? c(fondo, tinta, tinta, '#FFFFFF', '#A8123A') : c(fondo, tinta, tinta, '#A8123A', '#FFFFFF');
  }
  if (id === 'letrero') return contrasteEntre('#1C120C', fondo) >= 1.9 ? c(fondo, tinta, tinta, '#1C120C', '#FFF6E3') : c(fondo, tinta, tinta, '#F4C542', '#2A160A');
  // El precio del combo es lo que más se ve: amarillo o rojo de oferta, y si no saltan, el de la letra.
  if (id === 'suma') { const precio = tinta === claro ? '#FFD21F' : '#B3121D'; return c(fondo, tinta, contrasteEntre(precio, fondo) >= 3.2 ? precio : tinta); }
  const acento = hastaQueSeLea(hacia(m, meta, 0.45), meta, fondo, 4.5);
  // Abajo la foto se oscurece con su mismo color; el precio va en verde limón.
  if (id === 'limon') return c(fondo, tinta, acento, hexDe(hacia(m, NEGRO, 0.86)), '#D6F05A');
  return c(fondo, tinta, acento);
}

/** Los colores de un cartel: el que escogió el dueño (0 = su marca) o el que le va a la foto. */
export function coloresDe(id: ConColor, x: { tono?: number; marca?: string; foto: TonoFoto; tipo?: TipoPlatillo; deNoche?: boolean }): Colores {
  const hechos = HECHOS[id];
  if (x.tono === 0 && x.marca) { const m = deLaMarca(id, x.marca); if (m) return m; }
  const n = x.tono && x.tono >= 1 && x.tono <= hechos.length ? x.tono : elQueLeVa(id, x.foto, x.tipo, x.deNoche);
  return hechos[n - 1];
}

/** El color con que se enseña cada opción en el editor. */
export function muestraDe(id: ConColor, tono: number, marca?: string): string {
  if (tono === 0) return marca ?? '#17161A';
  const x = HECHOS[id][tono - 1];
  return id === 'palabras' || id === 'quedan' || id === 'viernes' ? x.acento : id === 'llamada' ? x.franja : x.fondo;
}
