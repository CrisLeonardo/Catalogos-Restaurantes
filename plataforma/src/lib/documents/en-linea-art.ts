/* ============================================================
   «PIDE EN LÍNEA», DIBUJADO (SOLO CLIENTE)
   (idea del dueño y maqueta aprobada, 2026-12-26)
   ------------------------------------------------------------
   Ocho carteles que salen de la carta de cada restaurante: su letra, sus
   colores, sus fotos, sus precios y, adentro de un teléfono, su carta. No
   es una captura: se dibuja con los mismos datos, así que nunca queda vieja.

   En video, cada uno llega a esa misma imagen: la foto se acomoda, entra lo
   demás y al final alguien escribe «MENÚ». Lo que pesa (el teléfono, el
   titular) se pinta una vez en su capa y después solo se mueve.

   Qué dice cada uno, qué colores lleva y a quién se le ofrece está en
   `lib/en-linea-atrae.ts`. Las medidas son las de la maqueta aprobada.
   ============================================================ */

import {
  ALTO, ANCHO, caja, circulo, cubrir, degradado, plato, salida, sinSombra, sombra, tamano, tramo,
  type C, type FormatoArt, type Imagen, type Letra, type Lienzo, type Marco,
} from '@/lib/documents/formatos-pincel';
import { tonoDe } from '@/lib/documents/foto-luz';
import { anchoHecho, dibujarHecho } from '@/lib/documents/marca-art';
import {
  LADO_CODIGO, conAlfa, enDos, esOscuro, HUECOS, medidaDe, mezcla, pinturaDe, queSeLea, titularDe,
  type DatosEnLinea, type EstiloCarta, type LetraDeCarta, type MedidaLetra, type Pintura, type PlatoDeCarta, type Tinta,
} from '@/lib/en-linea-atrae';
import type { EnLineaId } from '@/lib/formato-ids';

/* ── La letra de la carta ─────────────────────────────────── */

const RESPALDO = 'Helvetica, Arial, sans-serif';

/** La familia como la conoce el navegador: la nuestra vive en una variable de <html>. */
function familiaDe(l: LetraDeCarta): string {
  const nuestra = l.variable ? getComputedStyle(document.documentElement).getPropertyValue(l.variable).trim() : '';
  return nuestra || (l.nombre ? `'${l.nombre.replace(/['"\\]/g, '')}', ${RESPALDO}` : RESPALDO);
}

const letraDe = (familia: string, peso: number, cursiva = false): Letra => (z) => `${cursiva ? 'italic ' : ''}${peso} ${z}px ${familia}`;

/** Espera las letras de su carta. Si una no llega, sale con la de respaldo. */
export async function cargarLetrasDeCarta(e: EstiloCarta): Promise<void> {
  const m = medidaDe(e.letra.nombre), dis = familiaDe(e.letra), cue = familiaDe(e.cuerpo);
  const van = [letraDe(dis, m.peso), letraDe(dis, 700), ...(m.cursiva ? [letraDe(dis, m.peso, true)] : []), ...[500, 600, 700].map((p) => letraDe(cue, p))];
  await Promise.allSettled(van.map((f) => document.fonts.load(f(60), 'AaÑñ¿¡Q0')));
}

/* ── Lo que comparten los ocho ────────────────────────────── */

const CARTA_BASE: EstiloCarta = {
  letra: { nombre: 'Geist', variable: '--font-geist-sans' }, cuerpo: { nombre: 'Geist', variable: '--font-geist-sans' },
  fondo: '#FFFFFF', fondo2: '#F4F2EE', texto: '#17161A', acento: '#C2542F', sobreAcento: '#FFFFFF', lema: '',
};

interface Escena extends Lienzo {
  id: EnLineaId;
  e: DatosEnLinea;
  p: Pintura;
  m: MedidaLetra;
  /** La de los nombres, en su peso. */
  dis: Letra;
  disi: Letra;
  /** La de los nombres dentro de la carta. */
  dis7: Letra;
  cue5: Letra;
  cue6: Letra;
  cue7: Letra;
  /** Los platillos que tienen foto, el del cartel primero. */
  platos: (PlatoDeCarta & { im: Imagen })[];
}

function escena(l: Lienzo, id: EnLineaId): Escena {
  const e: DatosEnLinea = l.d.enLinea ?? { impreso: false, carta: CARTA_BASE, color: 0, enLinea: true, entrega: '', titulo: 'Nuestra carta', secciones: [], platos: [] };
  const m = medidaDe(e.carta.letra.nombre), dis = familiaDe(e.carta.letra), cue = familiaDe(e.carta.cuerpo);
  const platos = [l.f.plato, ...l.f.otros].flatMap((im, i) => (im ? [{ ...(e.platos[i] ?? { nombre: '', precio: '', linea: '' }), im }] : []));
  return {
    ...l, id, e, m, p: pinturaDe(e.carta, e.color), platos,
    dis: letraDe(dis, m.peso), disi: letraDe(dis, m.peso, m.cursiva), dis7: letraDe(dis, Math.min(700, m.peso)),
    cue5: letraDe(cue, 500), cue6: letraDe(cue, 600), cue7: letraDe(cue, 700),
  };
}

/* ── El movimiento ────────────────────────────────────────── */

/** Lo que dura; desde ahí es la imagen que se publica. */
const DURA = 4.5;
const enMovimiento = (s: Escena) => s.t < DURA;

/** La foto llega un poco más cerca y se acomoda. */
const cerca = (s: Escena, cuanto = 0.12): number => 1 + cuanto * (1 - salida(tramo(s.t, 0, DURA)));

interface Capas { f: Lienzo['f']; ancho: number; hechas: Map<string, HTMLCanvasElement> }
/* Las de cada video: se sueltan solas con sus datos. */
const capas = new WeakMap<Lienzo['d'], Capas>();

/** Pinta algo una sola vez, en un lienzo aparte del mismo tamaño. */
function capa(s: Escena, cual: string, pinta: (l: Escena) => void): HTMLCanvasElement {
  const { width, height } = s.c.canvas;
  let suyas = capas.get(s.d);
  if (!suyas || suyas.f !== s.f || suyas.ancho !== width) capas.set(s.d, suyas = { f: s.f, ancho: width, hechas: new Map() });
  let k = suyas.hechas.get(cual);
  if (!k) {
    k = document.createElement('canvas');
    k.width = width;
    k.height = height;
    const c = k.getContext('2d');
    if (c) { c.scale(width / ANCHO, height / ALTO); pinta({ ...s, c }); }
    suyas.hechas.set(cual, k);
  }
  return k;
}

/** Entra entre los segundos `a` y `b`, desde `dy` más abajo. `firme` = sin aclararse; `viva` = ya adentro se sigue pintando, porque cambia. */
function entra(s: Escena, cual: string, a: number, b: number, dy: number, pinta: (l: Escena) => void, o: { firme?: true; viva?: true } = {}) {
  const p = tramo(s.t, a, b);
  if (!enMovimiento(s) || (o.viva && p === 1)) { pinta(s); return; }
  if (!p) return;
  s.c.save();
  if (!o.firme) s.c.globalAlpha = p;
  s.c.drawImage(capa(s, cual, pinta), 0, dy * (1 - salida(p)), ANCHO, ALTO);
  s.c.restore();
}

/** El titular, un renglón tras otro. `ya` = está desde el primer cuadro, que es la portada del video. */
function entraTitular(s: Escena, dice: Titular, ya = false) {
  const desde = ya ? -2 : 0.1;
  for (let i = 0; i < dice.filas; i++) entra(s, `titular${i}`, desde + i * 0.28, desde + 0.55 + i * 0.28, 46, (l) => dice.pinta(l, i));
}

/** Cómo pedir: entra al final, y ahí se escribe «MENÚ». */
const entraFila = (s: Escena, pinta: (l: Escena) => void) => entra(s, 'fila', 2.4, 2.85, 40, pinta, { viva: true });
const letrasEscritas = (s: Escena) => Math.floor(tramo(s.t, 2.95, 3.6) * 4);
/** Cuánto crece el botón de mandar cuando lo tocan. */
const alMandar = (s: Escena) => 1 + 0.16 * Math.sin(Math.PI * tramo(s.t, 3.8, 4.2));

/* ── Texto ────────────────────────────────────────────────── */

/** El espacio entre letras, donde el navegador lo sabe hacer. */
function aire(c: C, px: number) {
  if ('letterSpacing' in c) c.letterSpacing = `${px}px`;
}

function mide(c: C, s: string, f: Letra, z: number, em = 0): number {
  c.save();
  c.font = f(z);
  aire(c, em * z);
  const { width } = c.measureText(s);
  c.restore();
  return width;
}

interface Pon { z: number; color: string; em?: number; align?: CanvasTextAlign; /** Se achica hasta caber. */ w?: number }

/** Escribe apoyado en la línea `y`. Devuelve cuánto ocupó a lo ancho. */
function pon(c: C, s: string, x: number, y: number, f: Letra, o: Pon): number {
  let w = mide(c, s, f, o.z, o.em), z = o.z;
  if (o.w && w > o.w) { z *= o.w / w; w = o.w; }
  c.save();
  c.font = f(z);
  aire(c, (o.em ?? 0) * z);
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = o.color;
  c.fillText(s, x, y);
  c.restore();
  return w;
}

/** De la orilla de arriba de un renglón a su línea base, con las medidas de esa letra. */
function baseEn(c: C, f: Letra, z: number, lh: number): number {
  c.save();
  c.font = f(z);
  const m = c.measureText('H'), a = m.fontBoundingBoxAscent || z * 0.95, b = m.fontBoundingBoxDescent || z * 0.25;
  c.restore();
  return (lh * z - (a + b)) / 2 + a;
}

/** En `n` renglones como mucho; lo que no cabe se corta con puntos. */
function renglones(c: C, s: string, f: Letra, z: number, w: number, n: number): string[] {
  const out: string[] = [], ps = s.split(/\s+/).filter(Boolean);
  let a = '';
  while (ps.length) {
    const q = a ? `${a} ${ps[0]}` : ps[0];
    if (!a || mide(c, q, f, z) <= w) { a = q; ps.shift(); continue; }
    if (out.length === n - 1) break;
    out.push(a);
    a = '';
  }
  const falta = ps.length > 0;
  while (a.length > 1 && mide(c, falta ? `${a}…` : a, f, z) > w) a = a.slice(0, -1).trimEnd();
  if (a) out.push(falta ? `${a.replace(/[,.;:]$/, '')}…` : a);
  return out;
}

interface Titular { y: number; filas: number; pinta: (l: Escena, fila: number) => void }

/** El titular, con la segunda mitad en el color de la carta. Dice dónde empieza, para acomodar lo demás antes de pintarlo. */
function titular(s: Escena, tinta: Tinta, o: { max: number; tres?: number; uno?: number; x?: number; w: number; top?: number; bottom?: number }): Titular {
  const { c, m } = s, ancha = !!m.ancha && !!o.tres, frase = s.d.frase;
  const filas = titularDe(frase, o.uno && frase.length <= 18 ? 1 : ancha ? 3 : 2);
  const f = (suyo: boolean) => (suyo ? s.disi : s.dis);
  const largo = (t: { t: string; suyo: boolean }, z: number) => mide(c, t.t, f(t.suyo), z, m.aire);
  let z = (filas.length === 1 && o.uno ? o.uno : ancha ? o.tres! : o.max) * m.escala;
  const w = Math.max(...filas.map((r) => r.reduce((n, t) => n + largo(t, z), 0)));
  if (w > o.w) z *= o.w / w;
  const lh = m.renglon ?? 0.98, y = o.top ?? ALTO - o.bottom! - filas.length * lh * z, base = baseEn(c, s.dis, z, lh);
  return {
    y,
    filas: filas.length,
    pinta: (l, i) => {
      const r = filas[i];
      let x = o.x ?? (ANCHO - r.reduce((n, t) => n + largo(t, z), 0)) / 2;
      for (const t of r) x += pon(l.c, t.t, x, y + i * lh * z + base, f(t.suyo), { z, em: m.aire, color: t.suyo ? tinta.acento : tinta.texto });
    },
  };
}

/* ── El logo y el nombre ──────────────────────────────────── */

interface Logo {
  /** La luz de cada parte. */
  luces: number[];
  /** Trae su propio fondo, de orilla a orilla. */
  lleno: boolean;
}
/** null = no se deja leer. */
const leidos = new WeakMap<Imagen, Logo | null>();
function leerLogo(im: Imagen) {
  const ya = leidos.get(im);
  if (ya !== undefined) return ya;
  let r: Logo | null = null;
  try {
    const k = document.createElement('canvas'), n = 40;
    k.width = k.height = n;
    const c = k.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(im, 0, 0, n, n);
    const d = c.getImageData(0, 0, n, n).data, luces: number[] = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) luces.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
    const hay = (x: number, y: number) => d[(y * n + x) * 4 + 3] > 200;
    r = { luces, lleno: hay(1, 1) && hay(n - 2, 1) && hay(1, n - 2) && hay(n - 2, n - 2) };
  } catch { /* de otro sitio: se dibuja tal cual */ }
  leidos.set(im, r);
  return r;
}

/** Cuánto del logo resalta sobre ese fondo, de 0 a 1. */
function resalta(im: Imagen, fondo: string): number {
  const l = leerLogo(im);
  if (!l || l.lleno || !l.luces.length) return 1;
  const n = parseInt(fondo.slice(1), 16), luz = 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255);
  return l.luces.filter((x) => Math.abs(x - luz) > 60).length / l.luces.length;
}

/** Entero dentro de `w` × `h`, desde la izquierda y centrado a lo alto. Devuelve su ancho. */
function logoEn(c: C, im: Imagen, x: number, cy: number, w: number, h: number, fondo: string): number {
  const [iw, ih] = tamano(im), k = Math.min(w / iw, h / ih), lw = iw * k, lh = ih * k;
  c.save();
  // Un logo oscuro sobre un fondo oscuro no se ve: va sobre su propia placa, del tono contrario.
  if (resalta(im, fondo) < 1 / 3) {
    c.fillStyle = esOscuro(fondo) ? '#ffffff' : '#17161a';
    const p = h * 0.12;
    caja(c, x, cy - h / 2, lw + 2 * p, h, h * 0.24);
    c.fill();
    c.drawImage(im, x + p, cy - (lh * 0.76) / 2, lw, lh * 0.76);
    c.restore();
    return lw + 2 * p;
  }
  if (leerLogo(im)?.lleno) { caja(c, x, cy - lh / 2, lw, lh, Math.min(lw, lh) * 0.2); c.clip(); }
  c.drawImage(im, x, cy - lh / 2, lw, lh);
  c.restore();
  return lw;
}

/** Quién invita: el logo y el nombre. Sin `x`, al centro. */
function marca(s: Escena, tinta: Tinta, top: number, x?: number, abajo = false) {
  const { c, d, f } = s, im = f.logo ?? null;
  const [iw, ih] = im ? tamano(im) : [0, 1], solo = iw / ih > 1.9;
  const alto = im ? (solo ? 88 : 80) : 40, cy = abajo ? top - alto / 2 : top + alto / 2;
  const wl = im ? (solo ? Math.min(230, (88 * iw) / ih) : Math.min(140, (80 * iw) / ih)) : 0, hueco = im ? 18 : 0;
  const z = 33 * Math.max(0.86, s.m.escala), wn = solo ? 0 : Math.min(952 - wl - hueco, mide(c, d.restaurante, s.dis7, z, -0.01));
  let px = x ?? (ANCHO - wl - (wn ? hueco + wn : 0)) / 2;
  if (im) px += logoEn(c, im, px, cy, solo ? 230 : 140, alto, tinta.fondo) + hueco;
  if (wn) pon(c, d.restaurante, px, cy - z * 0.6 + baseEn(c, s.dis7, z, 1.2), s.dis7, { z, em: -0.01, color: tinta.texto, w: 952 - wl - hueco });
}

/** «hecho con leogin», chico. Sin `x`, al centro. */
function firmaEn(s: Escena, color: string, base: number, x?: number) {
  const { c } = s, fam = familiaDe(s.e.carta.cuerpo), w = anchoHecho(c, 21, fam);
  c.save();
  c.globalAlpha *= 0.66;
  dibujarHecho(c, x === undefined ? ANCHO / 2 : x + w / 2, base, 21, color, fam);
  c.restore();
}

/* ── Los trazos ───────────────────────────────────────────── */

const TRAZO = {
  enlace: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  moto: 'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14M19 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  bolsa: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0',
  lupa: 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0M21 21l-4.3-4.3',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 16v-4M12 8h.01',
  baja: 'm6 9 6 6 6-6',
  cierra: 'M18 6 6 18M6 6l12 12',
  comparte: 'M12 15V3M7 8l5-5 5 5M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4',
  mas: 'M12 5v14M5 12h14',
} as const;
const AVION = 'M3.4 20.4 21.6 12 3.4 3.6 3.3 10.1 15 12 3.3 13.9z';

/** Un ícono de 24 × 24 llevado a `z`, centrado en su punto. */
function icono(c: C, d: string, cx: number, cy: number, z: number, color: string, grosor = 2) {
  c.save();
  c.translate(cx - z / 2, cy - z / 2);
  c.scale(z / 24, z / 24);
  if (grosor) {
    c.strokeStyle = color;
    c.lineWidth = grosor;
    c.lineCap = c.lineJoin = 'round';
    c.stroke(new Path2D(d));
  } else {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  }
  c.restore();
}

/* ── Cómo llegar a la carta ───────────────────────────────── */

/** El renglón donde se escribe, en cualquier chat. Devuelve su ancho. */
function cajaMenu(s: Escena, tinta: Tinta, x: number, cy: number): number {
  const { c, p } = s, w = 34 + mide(c, 'MENÚ', s.cue7, 40, 0.02) + 7 + 4 + 46 + 66 + 11;
  c.save();
  sombra(c, 'rgba(0,0,0,.26)', 26, 10);
  c.fillStyle = tinta.caja;
  caja(c, x, cy - 44, w, 88, 44);
  c.fill();
  c.restore();
  const escrito = 'MENÚ'.slice(0, letrasEscritas(s));
  pon(c, escrito, x + 34, cy - 24 + baseEn(c, s.cue7, 40, 1.2), s.cue7, { z: 40, em: 0.02, color: tinta.enCaja });
  c.fillStyle = p.acento;
  caja(c, x + 34 + mide(c, escrito, s.cue7, 40, 0.02) + 7, cy - 21, 4, 42, 2);
  c.fill();
  const k = alMandar(s);
  circulo(c, x + w - 11 - 33, cy, 33 * k, p.acento);
  icono(c, AVION, x + w - 11 - 33, cy, 36 * k, p.sobreAcento, 0);
  return w;
}

/** El código en su placa blanca, que la cámara necesita. */
function codigo({ c, f }: Escena, x: number, y: number) {
  c.fillStyle = '#ffffff';
  caja(c, x, y, LADO_CODIGO + 36, LADO_CODIGO + 36, 26);
  c.fill();
  if (!f.qr) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(f.qr, x + 18, y + 18, LADO_CODIGO, LADO_CODIGO);
  c.restore();
}

/** Cuánto mide de alto la fila según cómo se llega. */
const altoFila = (s: Escena): number => (s.e.impreso ? LADO_CODIGO + 36 : 88);

/** Dónde termina lo que va encima de la fila cuando la fila está a 106 del borde: `justo` es el aire de la más baja. */
const sobreLaFila = (s: Escena, justo: number): number => 106 + altoFila(s) + (altoFila(s) > 88 ? 38 : justo);

const apunta = (s: Escena): [string, string] => ['Apunta tu cámara', s.e.enLinea ? 'y pide aquí' : 'y mira la carta'];
/** El otro camino: en Instagram se busca ahí, y también sirve en WhatsApp y Facebook. */
const EN_EL_PERFIL = ['o toca el enlace', 'de nuestro perfil'] as const;

/** La fila que dice qué hacer. `x` a la izquierda o, sin ella, al centro; `bottom` = del borde de abajo. */
function pideAsi(s: Escena, tinta: Tinta, bottom: number, x?: number) {
  const { c, e } = s, alto = altoFila(s), dos = e.impreso ? apunta(s) : EN_EL_PERFIL;
  const [f, z, lh, em] = e.impreso ? [s.cue7, 42, 1.12, -0.02] as const : [s.cue6, 32, 1.16, -0.01] as const;
  const we = mide(c, 'Escríbenos', s.cue7, 42, -0.02), wc = 34 + mide(c, 'MENÚ', s.cue7, 40, 0.02) + 134;
  const antes = e.impreso ? LADO_CODIGO + 36 + 28 : we + 22 + wc + 22;
  const w = antes + Math.max(...dos.map((t) => mide(c, t, f, z, em)));
  c.save();
  c.translate(x ?? (ANCHO - w) / 2, ALTO - bottom - alto / 2);
  if (e.impreso) codigo(s, 0, -alto / 2);
  else {
    pon(c, 'Escríbenos', 0, -25 + baseEn(c, s.cue7, 42, 1.2), s.cue7, { z: 42, em: -0.02, color: tinta.texto });
    cajaMenu(s, tinta, we + 22, 0);
  }
  dos.forEach((t, i) => pon(c, t, antes, (i - 1) * lh * z + baseEn(c, f, z, lh), f, { z, em, color: tinta.texto }));
  c.restore();
}

/** Lo mismo en una columna, para cuando el teléfono ocupa el otro lado. */
function pideEnColumna(s: Escena, tinta: Tinta, bottom: number, x: number) {
  const { c } = s, y = ALTO - bottom;
  if (s.e.impreso) {
    codigo(s, x, y - LADO_CODIGO - 36);
    apunta(s).forEach((t, i) => pon(c, t, x, y - LADO_CODIGO - 36 - 22 + (i - 2) * 46 + baseEn(c, s.cue7, 40, 1.12), s.cue7, { z: 40, em: -0.02, color: tinta.texto }));
    return;
  }
  EN_EL_PERFIL.forEach((t, i) => pon(c, t, x, y + (i - 2) * 38 + baseEn(c, s.cue6, 32, 1.18), s.cue6, { z: 32, em: -0.01, color: tinta.texto }));
  cajaMenu(s, tinta, x, y - 76 - 18 - 44);
  pon(c, 'Escríbenos', x, y - 76 - 18 - 88 - 16 - 50 + baseEn(c, s.cue7, 42, 1.2), s.cue7, { z: 42, em: -0.02, color: tinta.texto });
}

/* ── El teléfono ──────────────────────────────────────────── */

/** Un degradado con el ángulo de CSS, sobre una caja. */
function enAngulo(c: C, grados: number, w: number, h: number, pasos: readonly (readonly [number, string])[]): CanvasGradient {
  const a = (grados * Math.PI) / 180, sx = Math.sin(a), sy = -Math.cos(a), l = (Math.abs(w * sx) + Math.abs(h * sy)) / 2;
  const g = c.createLinearGradient(w / 2 - sx * l, h / 2 - sy * l, w / 2 + sx * l, h / 2 + sy * l);
  pasos.forEach(([n, col]) => g.addColorStop(n, col));
  return g;
}

/** El ancho que tiene la pantalla para el que dibuja adentro. */
const PANTALLA = 390;

interface Telefono { x: number; y: number; w: number; giro?: number; fondo: string; brillo?: number; /** Alto de lo de adentro, en el cartel; si no, el de un teléfono. */ alto?: number }

function medidasDe(o: Telefono) {
  const { w } = o, p = w * 0.027, wp = w - 2 * p, barra = w * 0.082, hp = barra + (o.alto ?? wp * 2.164);
  return { w, p, wp, barra, hp, h: hp + 2 * p };
}

/** Se para en la esquina del aparato, con su giro. */
function enElAparato(c: C, o: Telefono) {
  const { w, h } = medidasDe(o);
  c.translate(o.x + w / 2, o.y + h / 2);
  c.rotate(((o.giro ?? 0) * Math.PI) / 180);
  c.translate(-w / 2, -h / 2);
}

/** Un dedo que toca la pantalla en ese punto, y la onda que deja. */
function toque(s: Escena, o: Telefono, x: number, y: number, a = 1.75) {
  const p = tramo(s.t, a, a + 0.6);
  if (!s.e.enLinea || !p || p === 1) return;
  const { c } = s, { p: orilla, wp, barra } = medidasDe(o);
  c.save();
  enElAparato(c, o);
  c.translate(orilla, orilla + barra);
  c.scale(wp / PANTALLA, wp / PANTALLA);
  c.globalAlpha = 1 - p;
  c.strokeStyle = s.p.acento;
  c.lineWidth = 5;
  c.beginPath();
  c.arc(x, y, 22 + 44 * salida(p), 0, 7);
  c.stroke();
  c.globalAlpha = 0.5 * Math.sin(Math.PI * p);
  circulo(c, x, y, 24, '#ffffff');
  c.restore();
}

/** El aparato, con la hora y la batería. `adentro` dibuja en un ancho de 390, desde debajo de la hora. */
function telefono(s: Escena, o: Telefono, adentro: () => void) {
  const { c } = s, { w, p, wp, barra, hp, h } = medidasDe(o), r = w * 0.145;
  c.save();
  enElAparato(c, o);
  // El botón de un lado y el cuerpo, con la sombra de algo que pesa.
  const g = c.createLinearGradient(w - 1, 0, w + 4, 0);
  g.addColorStop(0, '#1a1918');
  g.addColorStop(1, '#77736d');
  c.fillStyle = g;
  caja(c, w - 1, w * 0.42, 5, w * 0.17, [0, 3, 3, 0]);
  c.fill();
  c.fillStyle = '#0b0b0c';
  for (const [col, b, dy] of [['rgba(0,0,0,.45)', 110, 60], ['rgba(0,0,0,.42)', 34, 22], ['rgba(0,0,0,.45)', 5, 3]] as const) {
    sombra(c, col, b, dy);
    caja(c, 0, 0, w, h, r);
    c.fill();
  }
  sinSombra(c);
  if (s.p.oscura) {
    // En una carta oscura el teléfono se pierde: un filo de luz lo separa.
    c.strokeStyle = 'rgba(255,255,255,.34)';
    c.lineWidth = 4;
    caja(c, 0, 0, w, h, r);
    c.stroke();
  }
  c.fillStyle = enAngulo(c, 105, w, h, [[0, '#8d8983'], [0.03, '#2a2826'], [0.09, '#0b0b0c'], [0.9, '#0b0b0c'], [0.97, '#33302d'], [1, '#a19c95']]);
  caja(c, 0, 0, w, h, r);
  c.fill();
  // La pantalla.
  c.translate(p, p);
  caja(c, 0, 0, wp, hp, r - p);
  c.clip();
  c.fillStyle = o.fondo;
  c.fillRect(0, 0, wp, hp);
  c.save();
  c.translate(0, barra);
  c.scale(wp / PANTALLA, wp / PANTALLA);
  adentro();
  c.restore();
  const tinta = esOscuro(o.fondo) ? '#ffffff' : '#111111', zh = w * 0.034, cy = barra / 2, bx = wp - w * 0.066, zb = (w * 0.028) / 12;
  pon(c, '7:42', w * 0.066, cy - zh * 0.6 + baseEn(c, s.cue6, zh, 1.2), s.cue6, { z: zh, color: tinta });
  circulo(c, wp / 2, cy, w * 0.02, '#050505');
  c.save();
  c.translate(bx - 26 * zb, cy - 6 * zb);
  c.scale(zb, zb);
  c.strokeStyle = c.fillStyle = tinta;
  c.lineWidth = 1.2;
  c.globalAlpha = 0.6;
  caja(c, 0.6, 0.6, 21, 10.8, 3); c.stroke();
  caja(c, 23, 4, 2, 4, 1); c.fill();
  c.globalAlpha = 1;
  caja(c, 2.4, 2.4, 15, 7.2, 1.6); c.fill();
  c.restore();
  // El reflejo del vidrio.
  c.globalAlpha = o.brillo ?? 1;
  c.fillStyle = enAngulo(c, 118, wp, hp, [[0, 'rgba(255,255,255,.13)'], [0.24, 'rgba(255,255,255,.03)'], [0.36, 'rgba(255,255,255,0)']]);
  c.fillRect(0, 0, wp, hp);
  c.restore();
}

/** Con qué se pinta la carta de adentro. */
function piel(s: Escena) {
  const { fondo, texto } = s.e.carta, { oscura } = s.p;
  return {
    fondo, texto,
    gris: mezcla(texto, fondo, 0.36),
    tarjeta: oscura ? mezcla(fondo, texto, 0.09) : mezcla(fondo, '#ffffff', 0.78),
    linea: mezcla(fondo, texto, oscura ? 0.16 : 0.13),
    boton: mezcla(fondo, texto, oscura ? 0.11 : 0.08),
  };
}

function tarjeta(c: C, x: number, y: number, w: number, h: number, r: number, fondo: string, orilla: string) {
  c.fillStyle = fondo;
  caja(c, x, y, w, h, r);
  c.fill();
  c.strokeStyle = orilla;
  c.lineWidth = 1;
  c.stroke();
}

function fotoEn(s: Escena, i: number, x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number], z = 1) {
  const { c } = s, p = s.platos[i % s.platos.length];
  c.save();
  caja(c, x, y, w, h, r);
  c.clip();
  if (p.im === s.f.plato) plato(s, { x, y, w, h, z });
  else cubrir(c, p.im, x, y, w, h, z);
  c.restore();
}

/** El «+» con que se agrega; sin pedidos en línea, su carta no lo tiene. */
function agregar(s: Escena, x: number, y: number, lado: number) {
  if (!s.e.enLinea) return;
  s.c.fillStyle = s.p.acento;
  caja(s.c, x, y, lado, lado, lado * 0.3);
  s.c.fill();
  icono(s.c, TRAZO.mas, x + lado / 2, y + lado / 2, lado * 0.5, s.p.sobreAcento, 2);
}

/** La tarjeta grande de su carta: dónde va, cuánto mide y qué dice debajo del nombre. */
function laGrande(s: Escena) {
  const [uno] = s.platos, nota = uno.linea ? renglones(s.c, uno.linea, s.cue5, 12.5, 336, 1)[0] : '';
  return { y: 96 + (s.e.entrega ? 60 : 0) + 72 + 42, nota, alto: 168 + 24 + 22 + (nota ? 20 : 0) + 46 };
}
const tocaElMas = (s: Escena, o: Telefono) => { const { y, alto } = laGrande(s); toque(s, o, 340, y + alto - 34); };

/** Su carta, como la ve quien entra. */
function laCarta(s: Escena) {
  const { c, d, e, f, p } = s, q = piel(s), k = s.m.escala;
  // Quién es.
  let x = 16;
  if (f.logo) x += Math.max(48, logoEn(c, f.logo, 16, 46, 52, 48, q.fondo)) + 12;
  const wn = 326 - x, zn = 24 * k, nombre = mide(c, d.restaurante, s.dis7, zn, -0.02) <= wn * 1.12 || !d.restaurante.includes(' ') ? [d.restaurante] : enDos(d.restaurante);
  const lema = e.carta.lema ? renglones(c, e.carta.lema, s.cue5, 12.5, wn, 1)[0] : '';
  let y = 46 - (nombre.length * zn * 1.04 + (lema ? 18 : 0)) / 2;
  for (const t of nombre) { pon(c, t, x, y + baseEn(c, s.dis7, zn, 1.04), s.dis7, { z: zn, em: -0.02, color: q.texto, w: wn }); y += zn * 1.04; }
  if (lema) pon(c, lema, x, y + 15, s.cue5, { z: 12.5, color: q.gris });
  circulo(c, 354, 46, 20, q.boton);
  icono(c, TRAZO.info, 354, 46, 16, q.texto, 1.8);
  // Cómo lo quiere.
  y = 96;
  if (e.entrega) {
    tarjeta(c, 16, y, 358, 44, 14, q.tarjeta, q.linea);
    c.fillStyle = mezcla(q.tarjeta, p.acento, 0.2);
    caja(c, 25, y + 9, 26, 26, 8);
    c.fill();
    icono(c, /domicilio/i.test(e.entrega) ? TRAZO.moto : TRAZO.bolsa, 38, y + 22, 15, queSeLea(p.acento, q.tarjeta), 1.9);
    pon(c, e.entrega, 62, y + 27, s.cue6, { z: 13.5, color: q.texto });
    pon(c, 'Cambiar', 340, y + 27, s.cue5, { z: 12.5, color: q.gris, align: 'right' });
    icono(c, TRAZO.baja, 353, y + 23, 13, q.gris, 2);
    y += 60;
  }
  // Las secciones.
  circulo(c, 38, y + 22, 22, q.boton);
  icono(c, TRAZO.lupa, 38, y + 22, 17, q.texto, 1.9);
  let px = 68;
  ['Todo', ...e.secciones].slice(0, 5).forEach((t, i) => {
    if (px > PANTALLA) return;
    const w = Math.min(230, mide(c, t, s.cue6, 13.5) + 34);
    c.fillStyle = i ? q.boton : q.texto;
    caja(c, px, y, w, 44, 22);
    c.fill();
    pon(c, t, px + w / 2, y + 27, s.cue6, { z: 13.5, color: i ? q.gris : q.fondo, align: 'center', w: w - 24 });
    px += w + 8;
  });
  y += 72;
  pon(c, e.titulo, 16, y + 15, s.dis7, { z: 20 * k, em: -0.02, color: q.texto, w: 340 });
  c.fillStyle = q.linea;
  c.fillRect(16, y + 30, 358, 1);
  y += 42;
  // El platillo del cartel, en grande, y dos más.
  const [uno] = s.platos, { nota, alto } = laGrande(s);
  tarjeta(c, 16, y, 358, alto, 22, q.tarjeta, q.linea);
  fotoEn(s, 0, 16, y, 358, 168, [22, 22, 0, 0]);
  let ty = y + 168 + 26;
  const enPrecio = (t: string, tx: number, by: number) => t && pon(c, t, tx, by, s.cue7, { z: 16.5, color: q.texto });
  pon(c, uno.nombre || 'De nuestra cocina', 28, ty, s.dis7, { z: 20 * k, em: -0.015, color: q.texto, w: 330 });
  if (nota) pon(c, nota, 28, (ty += 20), s.cue5, { z: 12.5, color: q.gris });
  enPrecio(uno.precio, 28, ty + 32);
  agregar(s, 318, y + alto - 56, 44);
  y += alto + 14;
  [1, 2].forEach((i) => {
    const z = s.platos[i];
    if (!z) return;
    const cx = 16 + (i - 1) * 187, nom = z.nombre ? renglones(c, z.nombre, s.dis7, 16 * k, 147, 2) : [];
    tarjeta(c, cx, y, 171, 136 + 24 + nom.length * 18 + 48, 20, q.tarjeta, q.linea);
    fotoEn(s, i, cx, y, 171, 136, [20, 20, 0, 0]);
    nom.forEach((t, j) => pon(c, t, cx + 12, y + 136 + 24 + j * 18, s.dis7, { z: 16 * k, em: -0.015, color: q.texto }));
    enPrecio(z.precio, cx + 12, y + 136 + 24 + nom.length * 18 + 22);
    agregar(s, cx + 171 - 50, y + 136 + nom.length * 18 + 24, 38);
  });
}

/** Un platillo abierto en su carta. */
function laFicha(s: Escena) {
  const { c, e, p } = s, q = piel(s), [uno] = s.platos, k = s.m.escala;
  c.fillStyle = mezcla(q.fondo, '#000000', 0.5);
  c.fillRect(0, -60, PANTALLA, 200);
  c.fillStyle = q.fondo;
  caja(c, 0, 36, PANTALLA, 900, [26, 26, 0, 0]);
  c.fill();
  pon(c, uno.nombre || 'De nuestra cocina', 18, 80, s.dis7, { z: 23 * k, em: -0.02, color: q.texto, w: 290 });
  tarjeta(c, 324, 48, 48, 48, 14, q.boton, q.linea);
  icono(c, TRAZO.cierra, 348, 72, 17, q.texto, 2);
  c.fillStyle = q.linea;
  c.fillRect(0, 108, PANTALLA, 1);
  fotoEn(s, 0, 18, 126, 354, 236, 24);
  let y = 396;
  for (const t of uno.linea ? renglones(c, uno.linea, s.cue5, 16.5, 350, 2) : []) { pon(c, t, 18, y, s.cue5, { z: 16.5, color: q.texto }); y += 24; }
  y += 18;
  if (uno.precio) pon(c, uno.precio, 18, y + 10, s.cue7, { z: 22, color: q.texto });
  tarjeta(c, 260, y - 20, 112, 44, 22, q.boton, q.linea);
  icono(c, TRAZO.comparte, 280, y + 2, 14, q.texto, 2);
  pon(c, 'Compartir', 292, y + 7, s.cue5, { z: 13.5, color: q.texto, w: 70 });
  if (e.enLinea) {
    const suyo = queSeLea(p.acento, q.fondo, 3.5);
    icono(c, TRAZO.mas, 26, y + 62, 14, suyo, 2);
    pon(c, 'Agregar nota para cocina (opcional)', 40, y + 67, s.cue6, { z: 14, color: suyo });
  }
}

/* ── Fondos ───────────────────────────────────────────────── */

type Paso = readonly [number, string];
/** Un velo de arriba abajo; las paradas, en partes de cien. */
const velo = (c: C, pasos: readonly Paso[]) => degradado(c, 0, ALTO, pasos.map(([p, col]) => [p / 100, col]));

function lleno(c: C, color: string) {
  c.fillStyle = color;
  c.fillRect(0, 0, ANCHO, ALTO);
}

function redondo(c: C, x: number, y: number, rx: number, ry: number, pasos: readonly Paso[]) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  pasos.forEach(([p, col]) => g.addColorStop(p / 100, col));
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  c.fillStyle = g;
  c.fillRect(-x / rx, -y / ry, ANCHO / rx, ALTO / ry);
  c.restore();
}

/** Le baja el color a lo que ya está pintado ahí. */
function apagar(c: C, m: Marco, cuanto: number) {
  c.save();
  c.globalAlpha = cuanto;
  c.globalCompositeOperation = 'saturation';
  c.fillStyle = '#808080';
  c.fillRect(m.x, m.y, m.w, m.h);
  c.restore();
}

/** La foto desenfocada a todo lo que da el cartel. Se hace a mano: Safari no tiene `filter` en el lienzo. */
function desenfoque(s: Escena) {
  const w = 108, h = 135, k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  const g = k.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  plato({ c: g, f: s.f }, { x: -12, y: -12, w: w + 24, h: h + 24, z: 1.1 });
  try {
    const im = g.getImageData(0, 0, w, h), d = im.data, b = new Float32Array(Math.max(w, h));
    // Tres pasadas de promedio se ven como un desenfoque de verdad.
    const pasada = (n: number, otros: number, paso: number, salto: number) => {
      for (let j = 0; j < otros; j++) for (let q = 0; q < 3; q++) {
        for (let i = 0; i < n; i++) {
          let suma = 0;
          for (let v = -2; v <= 2; v++) suma += d[j * salto + Math.min(n - 1, Math.max(0, i + v)) * paso + q];
          b[i] = suma / 5;
        }
        for (let i = 0; i < n; i++) d[j * salto + i * paso + q] = b[i];
      }
    };
    for (let i = 0; i < 3; i++) { pasada(w, h, 4, w * 4); pasada(h, w, w * 4, 4); }
    g.putImageData(im, 0, 0);
  } catch { /* sin permiso de leerla queda la foto chica ampliada, que también va borrosa */ }
  s.c.save();
  s.c.imageSmoothingQuality = 'high';
  s.c.drawImage(k, 0, 0, ANCHO, ALTO);
  s.c.restore();
}

/* ── Los ocho ─────────────────────────────────────────────── */

const DIBUJO: Record<EnLineaId, (s: Escena) => void> = {
  mesa(s) {
    const { c, p, m } = s, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x);
    lleno(c, h);
    plato(s, { ...HUECOS.mesa, z: HUECOS.mesa.z * cerca(s) });
    velo(c, [[0, h], [18.4, h], [m.ancha ? 33 : t.clara ? 32 : 28, a(t.clara ? 0.95 : 0.84)], [m.ancha ? 41 : t.clara ? 39 : 36, a(t.clara ? 0.5 : 0.3)], [m.ancha ? 52 : t.clara ? 49 : 47, a(0)], [100, a(0)]]);
    // Con el código, lo que se lee ocupa más y la foto le deja más lugar.
    const qr = s.e.impreso;
    redondo(c, 43, ALTO, qr ? 720 : 660, qr ? 800 : 500, [[0, a(0.97)], [qr ? 46 : 34, a(0.97)], [qr ? 66 : 58, a(0.8)], [100, a(0)]]);
    const tel: Telefono = { x: 566, y: m.ancha ? 545 : 512, w: 462, giro: 7, fondo: s.e.carta.fondo };
    entra(s, 'telefono', 0.6, 1.5, 900, (l) => telefono(l, tel, () => laCarta(l)), { firme: true });
    tocaElMas(s, tel);
    marca(s, t, 56, 64);
    entraTitular(s, titular(s, t, { max: 136, tres: 130, x: 64, w: 952, top: 174 }));
    entraFila(s, (l) => pideEnColumna(l, t, 112, 64));
    firmaEn(s, t.texto, 1289, 64);
  },
  todafoto(s) {
    const { c, p } = s, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x), cl = t.clara;
    lleno(c, h);
    plato(s, { ...HUECOS.todafoto, z: HUECOS.todafoto.z * cerca(s, 0.24) });
    // El velo sube con el titular: con tres renglones, o con el código, hay más que tapar.
    const dice = titular(s, t, { max: 148, tres: 160, x: 64, w: 952, bottom: sobreLaFila(s, 58) }), y = Math.min(60, dice.y / 13.5);
    velo(c, [[0, a(cl ? 0.7 : 0.78)], [15, a(0.18)], [26, a(0)], [Math.max(27, y - 16), a(0)], [y + (cl ? 2 : 6), a(cl ? 0.86 : 0.72)], [y + (cl ? 14 : 22), a(0.98)], [cl ? 86 : 91, h], [100, h]]);
    marca(s, t, 56, 64);
    entraTitular(s, dice);
    entraFila(s, (l) => pideAsi(l, t, 106, 64));
    firmaEn(s, t.texto, 1297, 64);
  },
  ventana(s) {
    const { c, e, p, m } = s, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x), M = HUECOS.ventana, W = 452, Y = 312;
    // El teléfono pasa por encima de la foto y la va encendiendo.
    const X = 314 + 820 * (1 - salida(tramo(s.t, 0.5, 1.7)));
    lleno(c, h);
    plato(s, M);
    apagar(c, M, 0.3);
    velo(c, [[0, h], [11, h], [32, a(0.7)], [72, a(t.clara ? 0.62 : 0.58)], [91, h], [100, h]]);
    const pp = W * 0.027, k = (W - 2 * pp) / PANTALLA, barra = W * 0.082, [uno] = s.platos, q = piel(s);
    const tel: Telefono = { x: X, y: Y, w: W, fondo: '#0d0d0e', brillo: 0.6, alto: 764 };
    telefono(s, tel, () => {
      // La misma foto, en el mismo lugar: el teléfono es una ventana a color.
      c.save();
      c.scale(1 / k, 1 / k);
      c.translate(-X - pp, -Y - pp - barra);
      plato(s, M);
      c.fillStyle = 'rgba(255,255,255,.05)';
      c.fillRect(M.x, M.y, M.w, M.h);
      c.restore();
      // La hora se lee aunque la foto sea clara.
      const g = c.createLinearGradient(0, -barra / k, 0, 46);
      g.addColorStop(0, 'rgba(0,0,0,.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, -barra / k, PANTALLA, barra / k + 46);
      const ax = 14.6, aw = PANTALLA - 2 * ax, ah = 100, ay = 764 / k - 16 - ah;
      c.save();
      sombra(c, 'rgba(0,0,0,.35)', 30, 14);
      c.fillStyle = e.carta.fondo;
      caja(c, ax, ay, aw, ah, 22);
      c.fill();
      c.restore();
      const conBoton = e.enLinea ? 78 : 0, nombre = uno.nombre || 'Pídelo aquí', precio = s.d.plato.precio, wn = aw - 40 - conBoton;
      // El nombre completo antes que grande: si no cabe en un renglón, en dos más chicos.
      const uno25 = 25.5 * Math.max(0.8, m.escala), cabe = mide(c, nombre, s.dis7, uno25 * 0.86, -0.015) <= wn, z = cabe ? Math.min(uno25, (uno25 * wn) / mide(c, nombre, s.dis7, uno25, -0.015)) : uno25 * 0.8;
      const ls = renglones(c, nombre, s.dis7, z, wn, 2), alto = ls.length * z * 1.12 + (precio ? 32 : 0);
      let y = ay + (ah - alto) / 2;
      for (const l of ls) { pon(c, l, ax + 21, y + baseEn(c, s.dis7, z, 1.12), s.dis7, { z, em: -0.015, color: q.texto }); y += z * 1.12; }
      if (precio) pon(c, precio, ax + 21, y + 26, s.cue6, { z: 24, color: mezcla(q.texto, q.fondo, 0.14) });
      agregar(s, ax + aw - 18 - 56, ay + ah / 2 - 28, 56);
    });
    toque(s, tel, PANTALLA - 14.6 - 18 - 28, 764 / k - 16 - 50, 1.8);
    marca(s, t, 46);
    entraTitular(s, titular(s, t, { max: 80, uno: 138, w: 940, top: m.ancha ? 166 : 146 }));
    entraFila(s, (l) => pideAsi(l, t, 78));
    firmaEn(s, t.texto, 1311);
  },
  camino(s) {
    const { d, p, m } = s, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x), q = piel(s), [uno] = s.platos;
    lleno(s.c, h);
    plato(s, { ...HUECOS.camino, z: HUECOS.camino.z * cerca(s) });
    velo(s.c, [[0, h], [24.6, h], [32, a(0.9)], [39, a(0.36)], [46, a(0)], [62, a(0)], [77, a(0.92)], [82.5, h], [100, h]]);
    marca(s, t, 56, 64);
    entraTitular(s, titular(s, t, { max: 150, x: 64, w: 952, top: 164 }));
    // El seguimiento, como lo ve quien pidió.
    const alto = 232, y = ALTO - sobreLaFila(s, 50) - alto, x = 64, w = 952;
    // Los pasos se van llenando; `van` es el que sale en negrita.
    const lleva = (i: number) => (i < 3 ? tramo(s.t, 1.2 + i * 0.4, 1.55 + i * 0.4) : 0), van = [2, 1, 0].find((i) => lleva(i) > 0) ?? 0;
    entra(s, 'tarjeta', 0.65, 1.15, 120, (l) => {
      const { c } = l;
      c.save();
      sombra(c, `rgba(0,0,0,${p.oscura ? 0.6 : 0.28})`, 70, 30);
      c.fillStyle = q.fondo;
      caja(c, x, y, w, alto, 36);
      c.fill();
      c.restore();
      c.strokeStyle = conAlfa(q.texto, 0.12);
      c.lineWidth = 2;
      caja(c, x, y, w, alto, 36);
      c.stroke();
      let tx = x + 38;
      if (s.f.logo) tx += logoEn(c, s.f.logo, tx, y + 32 + 42, 120, 78, q.fondo) + 22;
      const zt = 42 * Math.max(0.82, Math.min(1.1, m.escala)), wt = x + w - 38 - tx;
      pon(c, 'Tu pedido va en camino', tx, y + 32 + baseEn(c, s.dis7, zt, 1.1), s.dis7, { z: zt, em: -0.02, color: q.texto, w: wt });
      pon(c, renglones(c, uno.nombre || d.restaurante, s.cue5, 30, wt, 1)[0], tx, y + 32 + 46 + 7 + baseEn(c, s.cue5, 30, 1.2), s.cue5, { z: 30, color: mezcla(q.texto, q.fondo, 0.2) });
      const wp = (w - 76 - 36) / 4;
      ['Recibido', 'En cocina', 'En camino', 'Entregado'].forEach((paso, i) => {
        const bx = x + 38 + i * (wp + 12), by = y + 32 + 88 + 26;
        c.fillStyle = lleva(i) === 1 ? p.acento : mezcla(q.fondo, q.texto, 0.17);
        caja(c, bx, by, wp, 9, 4.5);
        c.fill();
        if (lleva(i) > 0 && lleva(i) < 1) { c.fillStyle = p.acento; caja(c, bx, by, Math.max(9, wp * lleva(i)), 9, 4.5); c.fill(); }
        pon(c, paso, bx, by + 20 + baseEn(c, s.cue5, 28, 1.2), i === van ? s.cue7 : s.cue5, { z: 28, color: i === van ? q.texto : mezcla(q.texto, q.fondo, 0.28), w: wp });
      });
    }, { viva: true });
    entraFila(s, (l) => pideAsi(l, t, 106, 64));
    firmaEn(s, t.texto, 1297, 64);
  },
  entera(s) {
    const { c, p, platos } = s, t = p.propia, a = (x: number) => conAlfa(t.fondo, x), n = platos.length, salto = n >= 6 ? 4 : 2;
    lleno(c, t.fondo);
    c.save();
    c.translate(550, 370);
    c.rotate((-11 * Math.PI) / 180);
    c.translate(-700, -700);
    // Tres columnas que nunca ponen dos iguales juntas; la del cartel, al centro.
    [[-20, 20], [394, -130], [808, 40]].forEach(([x, final], col) => {
      // Las columnas se deslizan, cada una para su lado.
      const y0 = final + (col % 2 ? -150 : 150) * (1 - salida(tramo(s.t, 0, DURA)));
      for (let r = 0; r < 4; r++) {
        const y = y0 + r * 414, i = (((r - 2 + (col - 1) * salto) % n) + n) % n;
        c.save();
        sombra(c, `rgba(0,0,0,${p.oscura ? 0.5 : 0.16})`, 40, 18);
        c.fillStyle = mezcla(t.fondo, t.texto, 0.1);
        caja(c, x, y, 392, 392, 30);
        c.fill();
        c.restore();
        fotoEn(s, i, x, y, 392, 392, 30);
      }
    });
    c.restore();
    const dice = titular(s, t, { max: 134, x: 64, w: 952, bottom: sobreLaFila(s, 42) }), y = Math.min(63, dice.y / 13.5);
    velo(c, [[0, a(0)], [y - 25, a(0)], [y - 7, a(0.92)], [y - 1, t.fondo], [100, t.fondo]]);
    marca(s, t, dice.y - 18, 64, true);
    entraTitular(s, dice);
    entraFila(s, (l) => pideAsi(l, t, 106, 64));
    firmaEn(s, t.texto, 1297, 64);
  },
  mensaje(s) {
    const { c, e, p, m } = s, t = p.propia, { fondo, fondo2, texto } = e.carta, os = p.oscura, nota = os ? mezcla(fondo, texto, 0.1) : '#ffffff';
    lleno(c, os ? fondo : fondo2);
    redondo(c, ANCHO * 0.78, ALTO * 0.42, 900, 760, [[0, os ? mezcla(fondo, p.acento, 0.2) : mezcla(fondo, '#ffffff', 0.6)], [100, os ? fondo : fondo2]]);
    marca(s, t, 56, 64);
    entraTitular(s, titular(s, t, { max: 158, x: 64, w: 952, top: 166 }), true);
    const y = m.ancha ? 602 : 628, yb = m.ancha ? 470 : 496, wb = mide(c, 'MENÚ', s.cue7, 56, 0.02) + 92, suyo = queSeLea(os ? p.acento : mezcla(p.acento, '#000000', 0.12), nota, 4);
    // Alguien escribe MENÚ, el restaurante contesta.
    entra(s, 'burbuja', 0.5, 0.85, 60, ({ c }) => {
      c.save();
      sombra(c, `rgba(0,0,0,${os ? 0.4 : 0.16})`, 34, 16);
      c.fillStyle = p.acento;
      caja(c, ANCHO - 64 - wb, yb, wb, 113, [46, 46, 12, 46]);
      c.fill();
      c.restore();
      pon(c, 'MENÚ', ANCHO - 64 - wb + 46, yb + 22 + baseEn(c, s.cue7, 56, 1.2), s.cue7, { z: 56, em: 0.02, color: p.sobreAcento });
    });
    if (s.t > 1.1 && s.t < 1.9) {
      c.save();
      sombra(c, `rgba(0,0,0,${os ? 0.4 : 0.16})`, 34, 16);
      c.fillStyle = nota;
      caja(c, 64, y, 190, 100, [46, 46, 46, 12]);
      c.fill();
      c.restore();
      [0, 1, 2].forEach((i) => circulo(c, 119 + i * 40, y + 50 - 9 * Math.max(0, Math.sin((s.t - 1.1) * 11 - i * 0.9)), 11, conAlfa(texto, 0.55)));
    }
    entra(s, 'respuesta', 1.9, 2.35, 70, (l) => {
      const { c } = l;
      c.save();
      sombra(c, `rgba(0,0,0,${os ? 0.5 : 0.16})`, 64, 30);
      c.fillStyle = nota;
      caja(c, 64, y, 840, 16 + 332 + 176, [46, 46, 46, 12]);
      c.fill();
      c.restore();
      c.save();
      caja(c, 80, y + 16, 808, 332, 32);
      c.clip();
      plato(l, { ...HUECOS.mensaje, y: y + 16 });
      c.restore();
      ['¡Hola! Aquí está nuestra', 'carta con fotos y precios.'].forEach((r, i) => pon(c, r, 100, y + 370 + i * 41.5 + baseEn(c, s.cue5, 34, 1.22), s.cue5, { z: 34, color: texto }));
      icono(c, TRAZO.enlace, 117, y + 488, 34, suyo, 2.4);
      pon(c, e.enLinea ? 'Ver la carta y pedir' : 'Ver la carta', 146, y + 467 + baseEn(c, s.cue7, 35, 1.2), s.cue7, { z: 35, color: suyo });
    });
    entra(s, 'fila', 2.7, 3.15, 40, (l) => pon(l.c, 'Escríbenos MENÚ y te mandamos el enlace.', 64, 1240, s.cue7, { z: 41, em: -0.02, color: t.texto, w: 952 }));
    firmaEn(s, t.texto, 1297, 64);
  },
  mano(s) {
    const { c, p, m } = s, t = p.sobreFoto(tonoDe(s.f.plato).luz), h = t.fondo, a = (x: number) => conAlfa(h, x);
    lleno(c, h);
    if (enMovimiento(s)) c.drawImage(capa(s, 'fondo', desenfoque), 0, 0, ANCHO, ALTO);
    else desenfoque(s);
    velo(c, [[0, a(0.92)], [8, a(0.92)], [28, a(t.clara ? 0.66 : 0.62)], [60, a(t.clara ? 0.3 : 0.26)], [100, a(0.4)]]);
    entra(s, 'telefono', 0.6, 1.6, 960, (l) => telefono(l, { x: 278, y: 392, w: 524, fondo: mezcla(s.e.carta.fondo, '#000000', 0.5) }, () => laFicha(l)), { firme: true });
    const sube = Math.max(0, altoFila(s) - 124) / 13.5;
    velo(c, [[0, a(0)], [79 - sube, a(0)], [86 - sube, a(0.95)], [88.5 - sube, h], [100, h]]);
    marca(s, t, 50);
    entraTitular(s, titular(s, t, { max: 118, w: 900, top: m.ancha ? 178 : 148 }));
    entraFila(s, (l) => pideAsi(l, t, 78));
    firmaEn(s, t.texto, 1311);
  },
  antojos(s) {
    const { c, e, p, m } = s, fondo = p.oscura ? e.carta.fondo : e.carta.fondo2, t = { ...p.propia, fondo }, a = (x: number) => conAlfa(fondo, x);
    lleno(c, fondo);
    [[-26, 424], [606, 424], [-26, 842], [606, 842]].forEach(([x, y], i) => fotoEn(s, i, x, y, 500, 400, 34, cerca(s, 0.2)));
    const tel: Telefono = { x: 317, y: 404, w: 446, fondo: e.carta.fondo };
    entra(s, 'telefono', 0.6, 1.5, 950, (l) => telefono(l, tel, () => laCarta(l)), { firme: true });
    tocaElMas(s, tel);
    const sube = Math.max(0, altoFila(s) - 124) / 13.5;
    velo(c, [[0, a(0)], [72 - sube, a(0)], [84 - sube, a(0.92)], [88 - sube, fondo], [100, fondo]]);
    marca(s, t, 46);
    entraTitular(s, titular(s, t, { max: 122, w: 930, top: m.ancha ? 176 : 144 }));
    entraFila(s, (l) => pideAsi(l, t, 78));
    firmaEn(s, t.texto, 1311);
  },
};

const art = (id: EnLineaId): FormatoArt => ({
  poster: 9, dura: DURA, letras: ['geist'], marco: HUECOS[id],
  draw: (l) => { if (l.f.plato) DIBUJO[id](escena(l, id)); },
});

export const EN_LINEA_ART: Record<EnLineaId, FormatoArt> = {
  mesa: art('mesa'), todafoto: art('todafoto'), ventana: art('ventana'), camino: art('camino'),
  entera: art('entera'), mensaje: art('mensaje'), mano: art('mano'), antojos: art('antojos'),
};
