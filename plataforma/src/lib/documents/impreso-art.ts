/* ============================================================
   LOS CARTELES CON CÓDIGO, DIBUJADOS (SOLO CLIENTE)
   (maqueta 2026-12-28)
   ------------------------------------------------------------
   Los diseños de «Pide en línea», compuestos para papel: cada uno se
   acomoda al tamaño de la pieza, deja lugar al código y dice en grande de
   qué mesa es. Con «Poca tinta», que va en blanco y sale aunque no haya
   fotos.

   Se dibuja siempre en 1080 de ancho; `u` son las unidades que hacen un
   milímetro, así el código y la letra chica miden lo mismo en el papel sin
   importar el tamaño. Qué mide cada pieza está en `lib/impresos.ts`.
   ============================================================ */

import { aire, baseEn, bloque, cargarLetrasDeCarta, CARTA_BASE, familiaDe, marca, mide, pon, renglones, titular, type EscenaDeCarta } from '@/lib/documents/carta-pincel';
import { desenfoque, escena, fotoEn, laCarta, laFicha, telefono, type Escena } from '@/lib/documents/en-linea-art';
import { ANCHO, caja, cargarLetras, plato, sinSombra, sombra, type FotosFormato, type Imagen, type Lienzo, type Marco } from '@/lib/documents/formatos-pincel';
import { tonoDe } from '@/lib/documents/foto-luz';
import { dibujarHecho } from '@/lib/documents/marca-art';
import { conAlfa, mezcla, partesDeFrase, queSeLea, type Tinta } from '@/lib/en-linea-atrae';
import type { DatosFormato } from '@/lib/formatos-atrae';
import { codigoDe, esCompacto, type DisenoImpreso, type Tamano } from '@/lib/impresos';

export interface PiezaImpresa {
  diseno: DisenoImpreso;
  tamano: Pick<Tamano, 'w' | 'h' | 'codigo'>;
  datos: DatosFormato;
  fotos: FotosFormato;
  /** null mientras llega: queda su placa. */
  qr: Imagen | null;
  /** null = no es de una mesa. */
  mesa: number | null;
  /** Lo que se hace al apuntar: «y pide aquí» o «y mira la carta». */
  pide: boolean;
  /** El renglón que agregó el dueño; vacío = no lleva. */
  nota: string;
  /** Lo que explica la frase, en las tarjetitas. */
  detalle?: string;
}

interface Papel {
  p: PiezaImpresa;
  /** El alto, en las mismas unidades que los 1080 de ancho. */
  H: number;
  /** Unidades por milímetro. */
  u: number;
  /** El lado del código y el de su placa. */
  q: number;
  placa: number;
  /** Donde termina lo que se puede usar: abajo va la firma. */
  fin: number;
}

const ORILLA = 64;
/** Poco aire entre la placa y el código: la zona blanca que pide la cámara ya viene en la imagen. */
const AIRE = 14;

function papelDe(p: PiezaImpresa): Papel {
  const { w, h } = p.tamano, u = ANCHO / w, H = h * u, q = codigoDe(p.tamano, p.diseno) * u;
  return { p, H, u, q, placa: q + 2 * AIRE, fin: H - firmaDe(u).alto };
}

/* ── Piezas ───────────────────────────────────────────────── */

const firmaDe = (u: number) => { const z = Math.max(20, 1.75 * u), abajo = Math.max(38, 3.2 * u); return { z, abajo, alto: abajo + z + Math.max(18, 1.8 * u) }; };

function firma(s: EscenaDeCarta, k: Papel, color: string, cx = ANCHO / 2) {
  const { z, abajo } = firmaDe(k.u);
  s.c.save();
  s.c.globalAlpha = 0.7;
  dibujarHecho(s.c, cx, k.H - abajo, z, color, familiaDe(s.carta.cuerpo));
  s.c.restore();
}

/** Un velo de arriba abajo, en unidades del dibujo. */
function velar({ c }: EscenaDeCarta, H: number, pasos: readonly (readonly [number, string])[]) {
  const g = c.createLinearGradient(0, 0, 0, H);
  let antes = 0;
  for (const [y, col] of pasos) { antes = Math.min(1, Math.max(antes, y / H)); g.addColorStop(antes, col); }
  c.fillStyle = g;
  c.fillRect(0, 0, ANCHO, H);
}

function llenar({ c }: EscenaDeCarta, H: number, color: string) {
  c.fillStyle = color;
  c.fillRect(0, 0, ANCHO, H);
}

/** El código en su placa blanca. */
function codigo({ c }: EscenaDeCarta, k: Papel, x: number, y: number, conSombra = true) {
  c.save();
  if (conSombra) sombra(c, 'rgba(0,0,0,.24)', 34, 12);
  c.fillStyle = '#ffffff';
  caja(c, x, y, k.placa, k.placa, Math.max(20, 2 * k.u));
  c.fill();
  sinSombra(c);
  if (k.p.qr) {
    c.imageSmoothingQuality = 'high';
    c.drawImage(k.p.qr, x + AIRE, y + AIRE, k.q, k.q);
  }
  c.restore();
}

/** El renglón del dueño, justo encima de la firma. Devuelve lo que ocupa. */
const altoNota = (k: Papel) => (k.p.nota ? Math.max(48, 4.6 * k.u) : 0);
function nota(s: EscenaDeCarta, k: Papel, color: string, x = ANCHO / 2, align: CanvasTextAlign = 'center', w = ANCHO - 2 * ORILLA) {
  if (k.p.nota) pon(s.c, k.p.nota, x, k.fin - altoNota(k) * 0.2, s.cue6, { z: Math.max(32, 2.9 * k.u), color, align, w });
}

/** «Mesa 7» en un renglón, con el número en el color de la carta. `alto` = lo que puede medir. */
function mesaEn(s: EscenaDeCarta, t: Tinta, n: number, y: number, w: number, alto: number, x?: number) {
  const b = bloque(s, t, [[{ t: 'Mesa ', suyo: false }, { t: String(n), suyo: true }]], { z: 200, w, x, top: y, llena: alto, lh: 1 });
  return { ...b, y: y + (alto - b.alto) / 2, pinta: () => bloque(s, t, [[{ t: 'Mesa ', suyo: false }, { t: String(n), suyo: true }]], { z: 200, w, x, top: y + (alto - b.alto) / 2, llena: alto, lh: 1 }).pinta(s, 0) };
}

const apunta = (k: Papel): [string, string] => ['Apunta tu cámara', k.p.pide ? 'y pide aquí' : 'y mira la carta'];

/* ── El pie: el código, la mesa y qué hacer ───────────────── */

/** En lo angosto va todo al centro; en lo ancho, el código a la izquierda y lo demás a su lado. */
const angosta = (k: Papel) => k.placa > 520;
const NUMERO = 158;

const altoPie = (k: Papel): number => altoNota(k) + k.placa + (angosta(k) ? 74 + (k.p.mesa === null ? 0 : NUMERO + 14) : 0);

function pie(s: EscenaDeCarta, k: Papel, t: Tinta) {
  const { c } = s, { mesa } = k.p, y = k.fin - altoPie(k), dos = apunta(k);
  if (angosta(k)) {
    if (mesa !== null) mesaEn(s, t, mesa, y, 860, NUMERO).pinta();
    const yq = y + (mesa === null ? 0 : NUMERO + 14);
    codigo(s, k, (ANCHO - k.placa) / 2, yq);
    pon(c, dos.join(' '), ANCHO / 2, yq + k.placa + 22 + baseEn(c, s.cue7, 46, 1.1), s.cue7, { z: 46, em: -0.02, color: t.texto, align: 'center', w: 940 });
  } else {
    codigo(s, k, ORILLA, y);
    const x = ORILLA + k.placa + 44, w = ANCHO - ORILLA - x;
    if (mesa === null) {
      // Sin mesa, lo grande es qué hacer.
      const ls = ['Apunta', 'tu cámara', ...(k.p.pide ? ['y pide aquí'] : ['y mira', 'la carta'])], z = Math.min(104, k.placa / (ls.length * 1.08), ...ls.map((l) => (100 * w) / mide(c, l, s.cue7, 100, -0.03)));
      ls.forEach((l, i) => pon(c, l, x, y + (k.placa - ls.length * z * 1.08) / 2 + i * z * 1.08 + baseEn(c, s.cue7, z, 1.08), s.cue7, { z, em: -0.03, color: i >= 2 ? t.acento : t.texto }));
    } else {
      const z = Math.min(46, ...dos.map((l) => (46 * w) / mide(c, l, s.cue7, 46, -0.02))), abajo = 2 * z * 1.14, za = 62;
      pon(c, 'Mesa', x, y + za * 0.86, s.dis7, { z: za, em: -0.02, color: t.texto, w });
      // El número llena lo que queda: se ve desde la otra punta del salón.
      const alto = k.placa - za - abajo - 34, b = bloque(s, t, [[{ t: String(mesa), suyo: true }]], { z: 400, w, x, top: 0, llena: alto * 1.22, lh: 1 });
      pon(c, String(mesa), x - b.z * 0.02, y + za + 18 + (alto + b.z * alturaDeCifra(s, b.z)) / 2, s.disi, { z: b.z, em: s.m.aire, color: t.acento });
      dos.forEach((l, i) => pon(c, l, x, y + k.placa - abajo + i * z * 1.14 + baseEn(c, s.cue7, z, 1.14), s.cue7, { z, em: -0.02, color: t.texto }));
    }
  }
  nota(s, k, t.texto);
}

/** Cuánto sube una cifra, en partes del tamaño: cambia mucho de una letra a otra. */
function alturaDeCifra({ c, disi }: EscenaDeCarta, z: number): number {
  c.save();
  c.font = disi(z);
  aire(c, 0);
  const { actualBoundingBoxAscent: a } = c.measureText('8');
  c.restore();
  return (a || z * 0.72) / z;
}

/* ── De pie o en acrílico ─────────────────────────────────── */

/** El titular de arriba, achicado si le queda poco lugar. */
function arriba(s: Escena, t: Tinta, top: number, hasta: number, x?: number) {
  const o = { max: 136, tres: 128, x, w: x === undefined ? 930 : 952, top }, b = titular(s, t, o), cabe = hasta - top;
  if (b.alto <= cabe) return b;
  const f = cabe / b.alto;
  return titular(s, t, { ...o, max: o.max * f, tres: o.tres * f });
}

/** Dónde va la foto que se puede acomodar, en ese diseño y ese tamaño; null = no lleva una sola. */
export function marcoImpreso(p: Pick<PiezaImpresa, 'diseno' | 'tamano' | 'mesa' | 'nota'>): Marco | null {
  const k = papelDe({ ...p, datos: undefined!, fotos: undefined!, qr: null, pide: true });
  if (p.diseno === 'todafoto') {
    if (esCompacto(p.tamano)) return { x: 0, y: 0, w: ANCHO, h: k.H, z: 1 };
    return { x: 0, y: 0, w: ANCHO, h: Math.min(k.H, k.fin - altoPie(k) + 60), z: 1 };
  }
  if (p.diseno === 'mesa') return { x: 0, y: 230, w: ANCHO, h: k.H - 230, z: 1 };
  return null;
}

type Dibujo = (s: Escena, k: Papel) => void;

const VERTICAL: Record<Exclude<DisenoImpreso, 'tinta' | 'ventana' | 'camino' | 'mensaje'>, Dibujo> = {
  mesa(s, k) {
    const { p } = s, { H } = k, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x);
    llenar(s, H, h);
    plato(s, marcoImpreso(k.p)!);
    if (angosta(k)) {
      const y = k.fin - altoPie(k), dice = arriba(s, t, 168, y - 470, undefined), fin = dice.y + dice.alto;
      velar(s, H, [[0, h], [fin - 40, a(0.96)], [fin + 150, a(0.1)], [y - 190, a(0.1)], [y - 20, a(0.97)], [y + 40, h], [H, h]]);
      telefono(s, { x: 286, y: fin + 34, w: 508, giro: 4, fondo: s.e.carta.fondo }, () => laCarta(s));
      velar(s, H, [[0, a(0)], [y - 150, a(0)], [y - 24, a(0.97)], [y + 10, h], [H, h]]);
      marca(s, t, 56);
      for (let i = 0; i < dice.filas; i++) dice.pinta(s, i);
      pie(s, k, t);
    } else {
      // A la izquierda, todo lo que se lee; a la derecha, su carta en el teléfono.
      const { mesa } = k.p, z = 40, abajo = k.fin - altoNota(k), yl = abajo - 2 * z * 1.14, yq = yl - 20 - k.placa, alto = mesa === null ? 0 : Math.min(132, k.placa * 0.34), ym = yq - alto - (alto ? 14 : 0);
      const dice = arriba(s, t, 168, ym - 30, ORILLA), fin = dice.y + dice.alto, lado = ORILLA + k.placa;
      velar(s, H, [[0, h], [fin - 60, a(0.95)], [fin + 190, a(t.clara ? 0.3 : 0.12)], [H, a(0.25)]]);
      const g = s.c.createLinearGradient(0, 0, ANCHO, 0);
      ([[0, 0.97], [lado / ANCHO, 0.92], [Math.min(0.97, lado / ANCHO + 0.24), 0.3], [1, 0.05]] as const).forEach(([x, v]) => g.addColorStop(x, a(v)));
      s.c.fillStyle = g;
      s.c.fillRect(0, 0, ANCHO, H);
      telefono(s, { x: Math.max(574, lado + 74), y: fin + 46, w: 476, giro: 6, fondo: s.e.carta.fondo }, () => laCarta(s));
      velar(s, H, [[0, a(0)], [abajo - (k.p.nota ? 60 : 10), a(0)], [abajo + 30, a(0.95)], [H, h]]);
      marca(s, t, 56, ORILLA);
      for (let i = 0; i < dice.filas; i++) dice.pinta(s, i);
      if (mesa !== null) mesaEn(s, t, mesa, ym, k.placa, alto, ORILLA).pinta();
      codigo(s, k, ORILLA, yq);
      apunta(k).forEach((l, i) => pon(s.c, l, ORILLA, yl + i * z * 1.14 + baseEn(s.c, s.cue7, z, 1.14), s.cue7, { z, em: -0.02, color: t.texto, w: k.placa }));
      nota(s, k, t.texto, ORILLA, 'left');
    }
    firma(s, k, t.texto);
  },
  todafoto(s, k) {
    const { p } = s, { H } = k, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x);
    const y = k.fin - altoPie(k), m = marcoImpreso(k.p)!, al = angosta(k) ? undefined : ORILLA;
    llenar(s, H, h);
    plato(s, m);
    let max = 140, dice = titular(s, t, { max, tres: 136, x: al, w: 952, top: 0 });
    if (dice.alto > y * 0.42) { max *= (y * 0.42) / dice.alto; dice = titular(s, t, { max, tres: max, x: al, w: 952, top: 0 }); }
    const top = y - 40 - dice.alto;
    dice = titular(s, t, { max, tres: Math.min(136, max), x: al, w: 952, top });
    velar(s, H, [[0, a(0.74)], [150, a(0.2)], [260, a(0)], [Math.max(261, top - 190), a(0)], [top + 10, a(t.clara ? 0.88 : 0.78)], [top + dice.alto * 0.7, a(0.97)], [y, h], [H, h]]);
    marca(s, t, 56, al);
    for (let i = 0; i < dice.filas; i++) dice.pinta(s, i);
    pie(s, k, t);
    firma(s, k, t.texto);
  },
  mano(s, k) {
    const { p } = s, { H } = k, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x), y = k.fin - altoPie(k);
    llenar(s, H, h);
    desenfoque(s, H);
    const dice = arriba(s, t, 164, y - 330), fin = dice.y + dice.alto;
    velar(s, H, [[0, a(0.92)], [fin - 60, a(0.8)], [fin + 160, a(t.clara ? 0.42 : 0.34)], [H, a(0.5)]]);
    // Con poco lugar, más chico: lo que tiene que verse es el platillo.
    const w = Math.min(568, Math.max(420, (y - fin - 40) * 1.12));
    telefono(s, { x: (ANCHO - w) / 2, y: fin + 40, w, fondo: mezcla(s.e.carta.fondo, '#000000', 0.5) }, () => laFicha(s));
    velar(s, H, [[0, a(0)], [y - 130, a(0)], [y - 26, a(0.95)], [y + 6, h], [H, h]]);
    marca(s, t, 54);
    for (let i = 0; i < dice.filas; i++) dice.pinta(s, i);
    pie(s, k, t);
    firma(s, k, t.texto);
  },
  antojos(s, k) {
    const { c, e, p } = s, { H } = k, fondo = p.oscura ? e.carta.fondo : e.carta.fondo2, t = { ...p.propia, fondo, acento: queSeLea(p.acento, fondo) }, a = (x: number) => conAlfa(fondo, x), y = k.fin - altoPie(k);
    llenar(s, H, fondo);
    const dice = arriba(s, t, 164, y - 330), fin = dice.y + dice.alto + 40, filas = y - fin > 460 ? 2 : 1, alto = (y - fin + 40) / filas;
    // En dos filas o, si no queda alto, en una: aplastadas no antojan.
    [[-26, 0], [606, 0], [-26, 1], [606, 1]].slice(0, filas * 2).forEach(([x, f], i) => fotoEn(s, i, x, fin + f * (alto + 18), 500, alto, 34));
    telefono(s, { x: 312, y: fin - 14, w: 456, fondo: e.carta.fondo }, () => laCarta(s));
    velar(s, H, [[0, a(0)], [y - 130, a(0)], [y - 26, a(0.93)], [y + 2, fondo], [H, fondo]]);
    c.save();
    marca(s, t, 54);
    c.restore();
    for (let i = 0; i < dice.filas; i++) dice.pinta(s, i);
    pie(s, k, t);
    firma(s, k, t.texto);
  },
  entera(s, k) {
    const { p } = s, { H } = k, t = p.propia, a = (x: number) => conAlfa(t.fondo, x), y = k.fin - altoPie(k), al = angosta(k) ? undefined : ORILLA;
    llenar(s, H, t.fondo);
    mosaico(s, H);
    let dice = titular(s, t, { max: 130, tres: 126, x: al, w: 952, top: 0 });
    const f = Math.min(1, (y * 0.4) / dice.alto), top = y - 40 - dice.alto * f;
    dice = titular(s, t, { max: 130 * f, tres: 126 * f, x: al, w: 952, top });
    velar(s, H, [[0, a(0)], [Math.max(0, top - 330), a(0)], [top - 130, a(0.92)], [top - 30, t.fondo], [H, t.fondo]]);
    marca(s, t, top - 18, al, true);
    for (let i = 0; i < dice.filas; i++) dice.pinta(s, i);
    pie(s, k, t);
    firma(s, k, t.texto);
  },
};

/** Sus platillos en columnas inclinadas, sin dos iguales juntos. */
function mosaico(s: Escena, H: number) {
  const { c, p, platos } = s, n = platos.length, salto = n >= 6 ? 4 : 2, filas = Math.ceil(H / 414) + 2;
  c.save();
  c.translate(550, 370);
  c.rotate((-11 * Math.PI) / 180);
  c.translate(-700, -700);
  [[-20, 20], [394, -130], [808, 40], [1222, -60]].forEach(([x, y0], col) => {
    for (let r = 0; r < filas; r++) {
      const y = y0 + r * 414, i = (((r - 2 + (col - 1) * salto) % n) + n) % n;
      c.save();
      sombra(c, `rgba(0,0,0,${p.oscura ? 0.5 : 0.16})`, 40, 18);
      c.fillStyle = mezcla(p.propia.fondo, p.propia.texto, 0.1);
      caja(c, x, y, 392, 392, 30);
      c.fill();
      c.restore();
      fotoEn(s, i, x, y, 392, 392, 30);
    }
  });
  c.restore();
}

/* ── Pegado en la mesa, y la tarjetita de la bolsa ────────── */

/** Lo que va detrás en lo cuadrado y lo acostado. */
function detras(s: Escena, k: Papel, t: Tinta) {
  llenar(s, k.H, t.fondo);
  if (k.p.diseno === 'entera') mosaico(s, k.H);
  else if (k.p.diseno !== 'tinta') plato(s, marcoImpreso({ ...k.p, diseno: 'todafoto' })!);
}

function tintaDe(s: Escena, k: Papel): Tinta {
  if (k.p.diseno === 'tinta') return enBlanco(s);
  return k.p.diseno === 'entera' ? s.p.propia : s.p.sobreFoto(tonoDe(s.f.plato).luz);
}

function cuadrada(s: Escena, k: Papel) {
  const t = tintaDe(s, k), { mesa, diseno } = k.p, a = (x: number) => conAlfa(t.fondo, x), { c } = s;
  detras(s, k, t);
  const y = (k.H - k.placa) / 2 + (mesa === null ? 0 : 20), abajo = y + k.placa;
  if (diseno !== 'tinta') velar(s, k.H, [[0, a(0.95)], [y - 20, a(0.86)], [y + 130, a(0.22)], [abajo - 130, a(0.22)], [abajo, a(0.92)], [k.H, t.fondo]]);
  else marcoFino(s, k, t);
  if (mesa !== null) mesaEn(s, t, mesa, 46, 900, y - 46 - 26).pinta();
  else marca(s, t, Math.max(40, (y - 84) / 2));
  codigo(s, k, (ANCHO - k.placa) / 2, y, diseno !== 'tinta');
  const queda = k.fin - altoNota(k) - abajo - 16, uno = Math.min(56, queda * 0.92);
  pon(c, s.d.frase, ANCHO / 2, abajo + 16 + (queda - uno * 1.1) / 2 + baseEn(c, s.dis7, uno, 1.1), s.dis7, { z: uno, em: s.m.aire / 2, color: t.texto, align: 'center', w: 950 });
  nota(s, k, t.texto);

  firma(s, k, t.texto);
}

function acostada(s: Escena, k: Papel) {
  const t = tintaDe(s, k), { c } = s, { diseno, detalle } = k.p, x = 58, xq = ANCHO - 52 - k.placa, w = xq - 44 - x;
  detras(s, k, t);
  if (diseno !== 'tinta') {
    const g = c.createLinearGradient(0, 0, ANCHO, 0);
    ([[0, 0.96], [0.5, 0.9], [0.8, 0.5], [1, 0.3]] as const).forEach(([p, v]) => g.addColorStop(p, conAlfa(t.fondo, v)));
    c.fillStyle = g;
    c.fillRect(0, 0, ANCHO, k.H);
  }
  marca(s, t, 48, x, false, w);
  codigo(s, k, xq, (k.H - k.placa) / 2, diseno !== 'tinta');
  const fin = k.fin - altoNota(k), ls = detalle ? renglones(c, detalle, s.cue5, 31, w, 3) : [], lh = 39, partes = partesDeFrase(s.d.frase);
  // La frase, lo más grande que quepa con lo que la explica debajo.
  let z = 82 * s.m.escala, filas: { l: string; suyo: boolean }[] = [];
  const top = 152, cabe = fin - top - (ls.length ? ls.length * lh + 22 : 0), alto = () => filas.length * z * 1.03;
  do {
    filas = partes.flatMap((x, i) => (x ? renglones(c, x, i ? s.disi : s.dis, z, w * 0.98, 6).map((l) => ({ l, suyo: !!i })) : []));
    if (alto() <= cabe && filas.every(({ l, suyo }) => !l.endsWith('…') && mide(c, l, suyo ? s.disi : s.dis, z, s.m.aire) <= w)) break;
    z -= 2;
  } while (z > 24);
  let y = top + Math.max(0, (cabe - alto()) / 2);
  for (const { l, suyo } of filas) { pon(c, l, x, y + baseEn(c, s.dis, z, 1.03), suyo ? s.disi : s.dis, { z, em: s.m.aire, color: suyo ? t.acento : t.texto, w }); y += z * 1.03; }
  y += 22;
  for (const l of ls) { pon(c, l, x, y + baseEn(c, s.cue5, 31, lh / 31), s.cue5, { z: 31, color: t.texto }); y += lh; }
  nota(s, k, t.texto, x, 'left', w);
  firma(s, k, t.texto, xq + k.placa / 2);
}

/* ── Poca tinta ───────────────────────────────────────────── */

/** En blanco, con el color de la carta solo en lo que importa. */
function enBlanco({ p, carta }: EscenaDeCarta): Tinta {
  const texto = queSeLea(p.oscura ? '#17161a' : carta.texto, '#ffffff', 7);
  return { fondo: '#ffffff', texto, acento: queSeLea(p.acento, '#ffffff', 4.5), clara: true, caja: texto, enCaja: '#ffffff' };
}

/** Un filo del color de la carta por dentro de la orilla. */
function marcoFino({ c }: EscenaDeCarta, k: Papel, t: Tinta) {
  c.strokeStyle = t.acento;
  c.lineWidth = Math.max(4, 0.4 * k.u);
  caja(c, 24, 24, ANCHO - 48, k.H - 48, 34);
  c.stroke();
}

function pocaTinta(s: Escena, k: Papel) {
  const t = enBlanco(s), { mesa } = k.p, { c } = s;
  llenar(s, k.H, '#ffffff');
  marcoFino(s, k, t);
  marca(s, t, 70, undefined, false, 860);
  const fin = k.fin - altoNota(k), alto = mesa === null ? 0 : Math.min(230, k.H * 0.15);
  const dice = titular(s, t, { max: 88, tres: 88, w: 880, top: 0 }), zl = Math.max(36, 3.2 * k.u);
  // Lo que sobra se reparte parejo entre las partes.
  const van = alto + k.placa + dice.alto + zl * 1.2, aireEn = Math.max(8, (fin - 170 - van) / (mesa === null ? 4 : 5));
  let y = 170 + aireEn;
  if (mesa !== null) { mesaEn(s, t, mesa, y, 900, alto).pinta(); y += alto + aireEn; }
  codigo(s, k, (ANCHO - k.placa) / 2, y, false);
  y += k.placa + aireEn;
  const abajo = titular(s, t, { max: 88, tres: 88, w: 880, top: y });
  for (let i = 0; i < abajo.filas; i++) abajo.pinta(s, i);
  y += dice.alto + aireEn / 2;
  pon(c, apunta(k).join(' '), ANCHO / 2, y + baseEn(c, s.cue5, zl, 1.2), s.cue5, { z: zl, color: mezcla(t.texto, '#ffffff', 0.18), align: 'center', w: 880 });
  nota(s, k, t.texto, ANCHO / 2, 'center', 880);
  firma(s, k, t.texto);
}

/* ── Pintar ───────────────────────────────────────────────── */

/** Espera la letra de su carta. */
export async function prepararImpreso(d: DatosFormato): Promise<void> {
  await Promise.all([cargarLetras(['geist']), cargarLetrasDeCarta(d.enLinea?.carta ?? CARTA_BASE)]);
}

/** Pinta la pieza en el lienzo dado, al tamaño que tenga: la vista previa es la misma que se imprime. */
export function pintarImpreso(canvas: HTMLCanvasElement, p: PiezaImpresa): void {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('canvas');
  const k = papelDe(p), l: Lienzo = { c, d: p.datos, f: p.fotos, t: 99, alto: k.H };
  c.setTransform(canvas.width / ANCHO, 0, 0, canvas.height / k.H, 0, 0);
  c.clearRect(0, 0, ANCHO, k.H);
  const s = escena(l, p.diseno === 'tinta' ? 'todafoto' : p.diseno);
  c.save();
  if (p.tamano.w === p.tamano.h) cuadrada(s, k);
  else if (esCompacto(p.tamano)) acostada(s, k);
  else if (p.diseno === 'tinta') pocaTinta(s, k);
  else VERTICAL[p.diseno as keyof typeof VERTICAL](s, k);
  c.restore();
}

export function dibujarImpreso(p: PiezaImpresa, ancho: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ancho);
  canvas.height = Math.round((ancho * p.tamano.h) / p.tamano.w);
  pintarImpreso(canvas, p);
  return canvas;
}
