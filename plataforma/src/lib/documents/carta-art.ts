/* ============================================================
   UN PLATILLO, UN PREMIO Y LA PRIMERA VEZ, CON SU CARTA (SOLO CLIENTE)
   (maqueta aprobada por el dueño, 2026-12-27)
   ------------------------------------------------------------
   Trece carteles con la letra, los colores, el logo y las fotos de la carta
   de cada restaurante. Las medidas son las de la maqueta. En video, cada uno
   llega a esa misma imagen: la foto se acomoda y lo que dice va entrando.

   La mesa puesta y la campana son fotos propias en blanco
   (`public/atrae-utileria`): aquí la tela, la servilleta y el metal toman
   los colores de la carta.

   Qué dice cada uno y a quién se le ofrece está en `lib/carta-atrae.ts`.
   ============================================================ */

import { puntos, type DatosAviso } from '@/lib/avisos-atrae';
import { ACERCA, HUECOS_CARTA, nombreDeCartel, sePresenta, unoDe, type DatosDeCarta } from '@/lib/carta-atrae';
import {
  aire, baseEn, bloque, capa, CARTA_BASE, cerca, DURA, enMovimiento, escenaDe, familiaDe, firmaEn, lleno, logoEn, marca, mide, pon, redondo, renglones, velo,
  type Bloque, type EscenaDeCarta, type Titular,
} from '@/lib/documents/carta-pincel';
import {
  ALTO, ANCHO, circulo, L, plato, platoRedondo, rebote, salida, sinSombra, sombra, tamano, tramo,
  type C, type FormatoArt, type Letra, type Lienzo, type Marco,
} from '@/lib/documents/formatos-pincel';
import { tonoDe } from '@/lib/documents/foto-luz';
import { anchoHecho } from '@/lib/documents/marca-art';
import { conAlfa, enDos, esOscuro, mezcla, type EstiloCarta, type Tinta } from '@/lib/en-linea-atrae';
import type { DeCartaId } from '@/lib/formato-ids';
import type { NombreFamilia } from '@/lib/documents/formatos-letras';
import { enUnRenglon, renglones as enRenglones } from '@/lib/frases-atrae';

interface Escena extends EscenaDeCarta { k: DatosDeCarta }

function escena(l: Lienzo): Escena {
  const k: DatosDeCarta = l.d.deCarta ?? { carta: CARTA_BASE, color: 0, descripcion: '', trae: [], hora: '12:45' };
  return { ...escenaDe(l, k.carta, k.color), k };
}

const dice = <K extends DatosAviso['id']>({ d }: Lienzo, id: K): Extract<DatosAviso, { id: K }> | null =>
  (d.aviso?.id === id ? d.aviso as Extract<DatosAviso, { id: K }> : null);

/* ── Lo que comparten ─────────────────────────────────────── */

/** Entra entre los segundos `a` y `b`, desde `dy` más abajo. */
function llega(s: Escena, a: number, b: number, dy: number, pinta: () => void) {
  const p = enMovimiento(s) ? tramo(s.t, a, b) : 1;
  if (!p) return;
  s.c.save();
  if (p < 1) { s.c.globalAlpha = p; s.c.translate(0, dy * (1 - salida(p))); }
  pinta();
  s.c.restore();
}

/** Un titular, un renglón tras otro. */
function llegaTitular(s: Escena, t: Titular, desde = 0.1, paso = 0.28) {
  for (let i = 0; i < t.filas; i++) llega(s, desde + i * paso, desde + 0.55 + i * paso, 46, () => t.pinta(s, i));
}

/** Los renglones de un titular: el último en el color de la carta. */
const conAcento = (ls: readonly string[]) => ls.map((t, i) => [{ t, suyo: i === ls.length - 1 }]);
const enBloque = (s: Escena, tinta: Pick<Tinta, 'texto' | 'acento'>, ls: readonly string[], o: Bloque) => bloque(s, tinta, conAcento(ls), o);

/** «hecho con leogin», a tanto del borde de abajo. */
const firmaA = (s: Escena, color: string, bottom: number, x?: number) => firmaEn(s, color, ALTO - bottom - 6, x);

/** La foto en su lugar, que llega un poco más cerca y se acomoda. */
const foto = (s: Escena, m: Marco) => plato(s, { ...m, z: m.z * cerca(s) });

/** «Pide en línea, a domicilio o para llevar». */
const dondePedir = ({ d }: Escena): string => (d.entrega ? `${d.pie}, ${d.entrega.toLocaleLowerCase('es')}` : d.pie);

/** Lo mismo que `renglones`, repartido parejo: sin una palabra sola al final. */
function parejo(c: C, s: string, f: Letra, z: number, w: number, n: number): string[] {
  let ls = renglones(c, s, f, z, w, n);
  if (ls.length < 2 || ls.at(-1)!.endsWith('…')) return ls;
  for (let a = w * 0.5, b = w, i = 0; i < 7; i++) {
    const q = (a + b) / 2, van = renglones(c, s, f, z, q, n);
    if (van.length === ls.length && !van.at(-1)!.endsWith('…')) { ls = van; b = q; } else a = q;
  }
  return ls;
}

const PRECIO = { z: 86, em: -0.045, w: 430 } as const;
/** Lo que queda a la izquierda del precio. */
const junto = (s: Escena): number => { const { precio } = s.d.plato; return 952 - (precio ? Math.min(PRECIO.w, mide(s.c, precio, s.cue7, PRECIO.z, PRECIO.em)) + 30 : 0); };
/** El nombre no cabe al lado del precio y va en dos renglones. */
const enDosFilas = (s: Escena, f = s.cue7, z = 38): boolean => mide(s.c, s.d.plato.nombre, f, z, -0.02) * 0.76 > junto(s);

/** Qué es, cómo se pide y cuánto cuesta. `enGrande` = el nombre con la letra de la carta, de ese tamaño, si le cabe en un renglón. */
function pie(s: Escena, color: string, bottom: number, enGrande?: number, abajo = dondePedir(s)) {
  const { c, d } = s, base = ALTO - bottom, { nombre, precio } = d.plato, w = junto(s), top = base - 37;
  if (precio) pon(c, precio, 1016, base - 74 + baseEn(c, s.cue7, 86, 0.86), s.cue7, { ...PRECIO, align: 'right', color });
  c.save();
  c.globalAlpha *= 0.86;
  pon(c, abajo, 64, top + baseEn(c, s.cue5, 29, 1.27), s.cue5, { z: 29, color, w });
  c.restore();
  const grande = !!enGrande && !enDosFilas(s, s.dis, enGrande * s.m.escala), f = grande ? s.dis : s.cue7, z = grande ? enGrande! * s.m.escala : 38;
  // Un nombre largo pasa a dos renglones antes que quedar diminuto.
  const cabe = !enDosFilas(s, f, z), zn = cabe ? z : z * 0.82, ls = cabe ? [nombre] : renglones(c, nombre, f, zn, w * 0.98, 2);
  ls.forEach((t, i) => pon(c, t, 64, top - 8 - (ls.length - i) * zn * 1.1 + baseEn(c, f, zn, 1.1), f, { z: zn, em: -0.02, color, w }));
}

/** El logo y, al lado o debajo, el nombre partido: para donde no hay lugar a lo ancho. */
function marcaAngosta(s: Escena, tinta: Tinta, o: { x: number; w: number; top?: number; bottom?: number; debajo?: true }) {
  const { c, d, f } = s, im = f.logo ?? null, [iw, ih] = im ? tamano(im) : [0, 1], solo = iw / ih > 1.9;
  const hl = im ? (solo ? 88 : 80) : 0, wm = solo ? 230 : 140, wl = im ? Math.min(wm, (hl * iw) / ih) : 0, z = 27 * Math.max(0.86, s.m.escala);
  const ls = solo ? [] : renglones(c, d.restaurante, s.dis7, z, o.debajo ? o.w : o.w - wl - 18, 3), ht = ls.length * z * 1.1;
  const alto = o.debajo ? hl + (hl && ht ? 18 : 0) + ht : Math.max(hl, ht), y = o.top ?? ALTO - o.bottom! - alto;
  let x = o.x;
  if (im) { const ancho = logoEn(c, im, x, o.debajo ? y + hl / 2 : y + alto / 2, wm, hl, tinta.fondo); if (!o.debajo) x += ancho + 18; }
  const yt = o.debajo ? y + alto - ht : y + (alto - ht) / 2;
  ls.forEach((t, i) => pon(c, t, x, yt + i * z * 1.1 + baseEn(c, s.dis7, z, 1.1), s.dis7, { z, em: -0.01, color: tinta.texto }));
}

/** Un velo de izquierda a derecha, en esa franja. */
function veloDeLado(c: C, y: number, h: number, pasos: readonly (readonly [number, string])[]) {
  const g = c.createLinearGradient(0, 0, ANCHO, 0);
  pasos.forEach(([p, col]) => g.addColorStop(p / 100, col));
  c.fillStyle = g;
  c.fillRect(0, y, ANCHO, h);
}

/** La tinta que le toca a esa foto, y su mismo color de fondo a medio cubrir. */
function sobreLaFoto(s: Escena) {
  const t = s.p.sobreFoto(tonoDe(s.f.plato).luz);
  lleno(s.c, t.fondo);
  return { t, h: t.fondo, cl: t.clara, a: (x: number) => conAlfa(t.fondo, x) };
}

/* ── Los créditos de «De película» ────────────────────────── */

const CHICAS = /^(de|del|la|el|los|las|y|con|en|a|al|sobre|para|por|su|sin|un|una|e|o)$/i;

/** Lo que trae, como al pie de un cartel de cine: las palabras de paso, chiquitas. */
function creditos(s: Escena, texto: string, w: number): { alto: number; pinta: (y: number, color: string) => void } {
  const { c } = s, z = 49, lh = z * 1.06, f = L.creditos, espacio = mide(c, ' ', f, z, 0.035);
  const ps = texto.replace(/\.$/, '').split(/\s+/).filter(Boolean).map((p) => {
    const chica = CHICAS.test(p), t = p.toLocaleUpperCase('es'), zp = chica ? z * 0.56 : z, em = chica ? 0.05 : 0.035, orilla = chica ? zp * 0.1 : 0;
    return { t, zp, em, orilla, sube: chica ? zp * 0.12 : 0, w: mide(c, t, f, zp, em) + 2 * orilla };
  });
  type Fila = typeof ps;
  const largo = (r: Fila) => r.reduce((n, p) => n + p.w, 0) + espacio * Math.max(0, r.length - 1);
  const partir = (ancho: number): Fila[] => {
    const out: Fila[] = [];
    for (const p of ps) { const r = out.at(-1); if (r && largo([...r, p]) <= ancho) r.push(p); else out.push([p]); }
    return out;
  };
  let filas = partir(w);
  for (let a = w * 0.4, b = w, i = 0; i < 7; i++) { const q = (a + b) / 2, van = partir(q); if (van.length === filas.length) { filas = van; b = q; } else a = q; }
  return {
    alto: filas.length * lh,
    pinta: (y, color) => filas.forEach((r, i) => {
      let x = (ANCHO - largo(r)) / 2;
      const base = y + i * lh + baseEn(c, f, z, 1.06);
      for (const p of r) { pon(c, p.t, x + p.orilla, base - p.sube, f, { z: p.zp, em: p.em, color }); x += p.w + espacio; }
    }),
  };
}

/* ── La hora de «Ya es hora» ──────────────────────────────── */

/** Hay letras cuyos números bailan arriba y abajo del renglón: en grande, una hora así no se lee. */
function letraDeLaHora(s: Escena): Letra {
  const { c } = s;
  c.save();
  c.font = s.dis(200);
  const alto = (t: string) => c.measureText(t).actualBoundingBoxAscent, bailan = alto('1') < alto('H') * 0.86;
  c.restore();
  // La que la releva se le parece: con remates, o ancha y lisa.
  return !bailan ? s.dis : s.m.cursiva ? L.bodo8 : L.archia;
}

/* ── La mesa y la campana ─────────────────────────────────── */

type Utileria = 'mesa' | 'campana';
/** Dónde quedó la tarjeta en cada foto: arriba a la izquierda, arriba a la derecha y abajo a la izquierda. */
const TARJETA: Record<Utileria, { w: number; h: number; en: readonly [readonly [number, number], readonly [number, number], readonly [number, number]] }> = {
  mesa: { w: 600, h: 396, en: [[426.6, 644.1], [660.3, 654.6], [419.7, 798.2]] },
  campana: { w: 600, h: 327, en: [[353.9, 942.8], [726.1, 942.8], [353.2, 1148.5]] },
};
/** Lo que se tiñe: la tela con el fondo de la carta y, en la mesa, la servilleta con su color. */
const SE_TINE: Record<Utileria, readonly ('tela' | 'serv' | 'metal')[]> = { mesa: ['tela', 'serv'], campana: ['tela', 'metal'] };
const DE_UTILERIA: Partial<Record<DeCartaId, Utileria>> = { lugar: 'mesa', campana: 'campana' };

const cargadas = new Map<string, HTMLImageElement>();
async function cargarPieza(nombre: string): Promise<void> {
  if (cargadas.has(nombre)) return;
  const im = new Image();
  im.src = `/atrae-utileria/${nombre}.webp`;
  await im.decode();
  cargadas.set(nombre, im);
}

/** Espera la foto de la mesa o de la campana. Si no llega, el cartel sale con su tarjeta sobre el color de la carta. */
export async function cargarUtileria(id: DeCartaId, carta: EstiloCarta): Promise<void> {
  const cual = DE_UTILERIA[id];
  if (!cual) return;
  await Promise.allSettled([`${cual}-${esOscuro(carta.fondo) ? 'oscuro' : 'claro'}`, ...SE_TINE[cual].map((x) => `${cual}-${x}`)].map(cargarPieza));
}

/** Una tela casi negra se comería los pliegues: se aclara sin perder su tono. */
function deTela(hex: string): string {
  const n = parseInt(hex.slice(1), 16), v = [n >> 16, (n >> 8) & 255, n & 255], M = Math.max(1, ...v);
  return mezcla(`#${v.map((x) => Math.round((x * 190) / M).toString(16).padStart(2, '0')).join('')}`, '#ffffff', 0.12);
}

function enEscena(s: Escena, cual: Utileria, tarjeta: () => void) {
  const { c, p, carta } = s, suya = `${cual}-${p.oscura ? 'oscuro' : 'claro'}`, { w, h, en: [o, x, y] } = TARJETA[cual];
  const tela = p.oscura ? deTela(carta.fondo2) : carta.fondo2, foto = cargadas.get(suya);
  const color = { tela, serv: p.acento, metal: mezcla(tela, '#ffffff', 0.6) };
  lleno(c, carta.fondo2);
  c.save();
  // La cámara se acerca apenas; la mesa va un poco más grande.
  const k = (cual === 'mesa' ? 1.07 : 1) * cerca(s, 0.05);
  c.translate(ANCHO / 2, 0);
  c.scale(k, k);
  c.translate(-ANCHO / 2, 0);
  if (foto) {
    c.drawImage(capa(s, 'escena', (l) => {
      l.c.drawImage(foto, 0, 0, ANCHO, ALTO);
      for (const parte of SE_TINE[cual]) {
        const mascara = cargadas.get(`${cual}-${parte}`), tinte = document.createElement('canvas');
        if (!mascara) continue;
        tinte.width = l.c.canvas.width;
        tinte.height = l.c.canvas.height;
        const t = tinte.getContext('2d');
        if (!t) continue;
        t.fillStyle = color[parte];
        t.fillRect(0, 0, tinte.width, tinte.height);
        t.globalCompositeOperation = 'destination-in';
        t.drawImage(mascara, 0, 0, tinte.width, tinte.height);
        l.c.globalCompositeOperation = 'multiply';
        l.c.drawImage(tinte, 0, 0, ANCHO, ALTO);
        l.c.globalCompositeOperation = 'source-over';
      }
    }), 0, 0, ANCHO, ALTO);
  }
  // La tarjeta, acostada como en la foto.
  c.transform((x[0] - o[0]) / w, (x[1] - o[1]) / w, (y[0] - o[0]) / h, (y[1] - o[1]) / h, o[0], o[1]);
  c.fillStyle = foto ? 'rgba(255,255,255,.55)' : '#ffffff';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'multiply';
  llega(s, 1.5, 2.2, 0, tarjeta);
  c.restore();
}

const EN_TARJETA = '#1c1a17';

/** Lo de abajo de un premio o un regalo, al centro y en un renglón: lo que va en negrita y lo que sigue. */
function alCentro(s: Escena, color: string, bottom: number, z: number, negrita: string, sigue = '') {
  const { c } = s, a = negrita ? mide(c, negrita, s.cue7, z) : 0, b = mide(c, sigue, s.cue5, z), k = Math.min(1, 900 / (a + b)), y = ALTO - bottom - z * 1.32 + baseEn(c, s.cue5, z, 1.32);
  const x = (ANCHO - (a + b) * k) / 2;
  if (negrita) pon(c, negrita, x, y, s.cue7, { z: z * k, color });
  if (sigue) pon(c, sigue, x + a * k, y, s.cue5, { z: z * k, color });
}

/* ── Los trece ────────────────────────────────────────────── */

const CON_GOOGLE = 'entra con tu cuenta de Google';

const DIBUJO: Record<DeCartaId, (s: Escena) => void> = {
  /* ── Un platillo ── */
  pelicula(s) {
    const { c, d, m, k } = s, { t, h, cl, a } = sobreLaFoto(s);
    foto(s, HUECOS_CARTA.pelicula);
    velo(c, [[0, a(cl ? 0.82 : 0.84)], [11, a(cl ? 0.34 : 0.4)], [24, a(0)], [44, a(0)], [62, a(0.8)], [73, h], [100, h]]);
    marca(s, t, 46);
    const cred = k.descripcion ? creditos(s, k.descripcion, 860) : null, yc = ALTO - 200 - (cred?.alto ?? 0);
    llegaTitular(s, enBloque(s, t, enDos(nombreDeCartel(d.plato.nombre, 26)).filter(Boolean), { z: 190, w: 960, lh: 0.92, bottom: ALTO - yc + (cred ? (m.cursiva ? 46 : 32) : 0) }), 0.3);
    if (cred) llega(s, 1.2, 1.9, 26, () => { c.globalAlpha *= 0.9; cred.pinta(yc, t.texto); });
    llega(s, 1.9, 2.5, 26, () => {
      // «Hoy, en tu mesa | Q120»
      const frase = enUnRenglon(d.frase), z = 46 * m.escala, { precio } = d.plato, wp = precio ? mide(c, precio, s.cue7, 48, -0.02) : 0, wf = mide(c, frase, s.dis, z, -0.015);
      const g = Math.min(1, 952 / (wf + (precio ? 62 + wp : 0))), y = ALTO - 92 - 28 + 17;
      let x = (ANCHO - (wf + (precio ? 62 + wp : 0)) * g) / 2;
      x += pon(c, frase, x, y, s.dis, { z: z * g, em: -0.015, color: t.texto });
      if (!precio) return;
      c.fillStyle = conAlfa(t.texto, 0.45);
      c.fillRect(x + 30 * g, y - 36 * g, 2, 44 * g);
      pon(c, precio, x + 62 * g, y, s.cue7, { z: 48 * g, em: -0.02, color: t.texto });
    });
    firmaA(s, t.texto, 42);
  },
  trae(s) {
    const { c, d, m, k } = s, { t, h, cl, a } = sobreLaFoto(s), n = k.trae.length + 1;
    foto(s, HUECOS_CARTA.trae);
    veloDeLado(c, 0, ALTO, [[0, a(cl ? 0.97 : 0.93)], [34, a(cl ? 0.9 : 0.8)], [62, a(cl ? 0.45 : 0.34)], [88, a(0)], [100, a(0)]]);
    velo(c, [[0, a(0.7)], [18, a(0)], [74, a(0)], [93, a(0.94)], [100, h]]);
    marca(s, t, 56, 64);
    // Uno por uno, y al final el invitado.
    llegaTitular(s, enBloque(s, t, [...k.trae.map((x) => `${x}.`), enUnRenglon(d.frase)], { z: Math.min(m.ancha ? 104 : 124, 820 / n / 0.98), w: 780, lh: 1.02, x: 64, top: m.ancha ? 210 : 196 }), 0.3, 0.32);
    llega(s, 2.7, 3.2, 30, () => pie(s, t.texto, 100, 52));
    firmaA(s, t.texto, 44, 64);
  },
  cruce(s) {
    const { c, d, p, m, k } = s, t = p.propia, H = HUECOS_CARTA.cruce, alto = m.cursiva ? 950 : 986, luz = tonoDe(s.f.plato).luz;
    const corto = nombreDeCartel(d.plato.nombre), ls = enDos(corto).filter(Boolean), dos = ls.length > 1;
    const nombre = (texto: string, baja = 0) => enBloque(s, { texto, acento: texto }, ls, { z: dos ? 200 : 330, w: 984, lh: 0.9, x: 48, bottom: ALTO - alto - baja });
    // La orilla de la foto le pasa por el medio, aunque la letra sea ancha y el nombre salga más bajo.
    const baja = dos ? 64 : Math.min(70, nombre(t.texto).alto * 0.24);
    const escribe = (texto: string) => { const n = nombre(texto, baja); for (let i = 0; i < n.filas; i++) n.pinta(s, i); };
    lleno(c, t.fondo);
    // Está desde el primer cuadro, que es la portada del video.
    escribe(t.acento);
    // La foto entra por la derecha y le cambia el color al nombre por donde pasa.
    const x = H.x + H.w * (enMovimiento(s) ? 1 - salida(tramo(s.t, 0.35, 1.8)) : 0);
    c.save();
    c.beginPath();
    c.rect(x, 0, ANCHO - x, alto);
    c.clip();
    foto(s, { ...H, h: alto });
    const g = c.createLinearGradient(0, alto * 0.42, 0, alto);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${luz > 112 ? 0.62 : 0.55})`);
    c.fillStyle = g;
    c.fillRect(H.x, 0, H.w, alto);
    escribe(p.oscura ? p.sobreFoto(0).texto : '#ffffff');
    c.restore();
    marcaAngosta(s, t, { x: 48, w: 290, top: 52, debajo: true });
    llega(s, 1.8, 2.4, 30, () => {
      const { precio } = d.plato, wp = precio ? pon(c, precio, 1032, ALTO - 160 - 74 + baseEn(c, s.cue7, 86, 0.86), s.cue7, { z: 86, em: -0.045, align: 'right', color: t.texto, w: 430 }) + 34 : 0;
      const de = k.descripcion || (corto === d.plato.nombre ? '' : d.plato.nombre), filas = de ? parejo(c, de, s.cue5, 30, Math.min(680, 984 - wp), 3) : [];
      filas.forEach((r, i) => pon(c, r, 48, ALTO - 154 - (filas.length - i) * 40.2 + baseEn(c, s.cue5, 30, 1.34), s.cue5, { z: 30, color: t.texto }));
      c.fillStyle = conAlfa(t.texto, 0.2);
      c.fillRect(48, ALTO - 118, 984, 2);
      const wf = anchoHecho(c, 21, familiaDe(s.carta.cuerpo));
      pon(c, dondePedir(s), 48, ALTO - 54 - 35 + baseEn(c, s.cue6, 28, 1.25), s.cue6, { z: 28, color: t.texto, w: 984 - wf - 30 });
      firmaA(s, t.texto, 56, 1032 - wf);
    });
  },
  reloj(s) {
    const { c, d, k } = s, { t, h, a } = sobreLaFoto(s), f = letraDeLaHora(s), em = s.m.aire;
    foto(s, HUECOS_CARTA.reloj);
    velo(c, [[0, h], [24.5, h], [30, a(0.88)], [41, a(0.34)], [50, a(0)], [61, a(0)], [74, a(0.86)], [81, h], [100, h]]);
    marca(s, t, 50);
    // La hora se hunde detrás de la comida: sus pies se deshacen.
    const z = Math.min((400 * 1010) / mide(c, k.hora, f, 400, em), 520 / 0.9), alto = z * 0.9;
    llega(s, 0.2, 1.3, -90, () => {
      const g = c.createLinearGradient(0, 150 + alto * 0.46, 0, 150 + alto * 0.9);
      g.addColorStop(0, t.texto);
      g.addColorStop(1, conAlfa(t.texto, 0));
      c.font = f(z);
      aire(c, em * z);
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillStyle = g;
      c.fillText(k.hora, ANCHO / 2 + (em * z) / 2, 150 + baseEn(c, f, z, 0.9));
    });
    llegaTitular(s, enBloque(s, t, [enUnRenglon(d.frase)], { z: 104, w: 940, x: 64, bottom: enDosFilas(s) ? 250 : 210 }), 1.1);
    llega(s, 1.8, 2.4, 30, () => pie(s, t.texto, 100));
    firmaA(s, t.texto, 44, 64);
  },
  grito(s) {
    const { c, d, m } = s, { t, h, cl, a } = sobreLaFoto(s);
    foto(s, HUECOS_CARTA.grito);
    velo(c, [[0, a(cl ? 0.8 : 0.84)], [11, a(cl ? 0.3 : 0.4)], [24, a(0)], [46, a(0)], [63, a(cl ? 0.82 : 0.7)], [77, a(0.98)], [84, h], [100, h]]);
    marca(s, t, 56, 64);
    llegaTitular(s, enBloque(s, t, enRenglones(d.frase, 2), { z: 200, w: 952, lh: 0.9, x: 64, bottom: (m.cursiva ? 250 : 226) + (enDosFilas(s) ? 30 : 0), llena: 430 }), 0.4, 0.5);
    llega(s, 1.8, 2.4, 30, () => pie(s, t.texto, 98));
    firmaA(s, t.texto, 44, 64);
  },
  tomas(s) {
    const { c, d, p, m } = s, noche = p.sobreFoto(0), sombraDe = p.oscura ? noche.fondo : '#000000', luz = Math.max(0.5, Math.min(1, tonoDe(s.f.plato).luz / 105));
    const altos = [420, 360, 320], dichas = enRenglones(d.frase, 3), z0 = 132 * m.escala;
    // Las tres del mismo tamaño: la más larga manda.
    const z = Math.min(z0, ...dichas.map((r) => (z0 * 952) / mide(c, r, s.dis, z0, m.aire)));
    lleno(c, p.propia.fondo);
    let y = 0;
    altos.forEach((alto, i) => {
      const arriba = y;
      y += alto + 14;
      // La primera ya está en el primer cuadro: es la portada del video.
      llega(s, i ? 0.1 + i * 0.65 : -1, i ? 0.5 + i * 0.65 : -0.5, 40, () => {
        c.save();
        c.beginPath();
        c.rect(0, arriba, ANCHO, alto);
        c.clip();
        plato(s, { x: 0, y: arriba, w: ANCHO, h: alto, z: ACERCA[i] * cerca(s, 0.08) });
        veloDeLado(c, arriba, alto, [[0, conAlfa(sombraDe, [0.72, 0.74, 0.9][i] * luz)], [36, conAlfa(sombraDe, [0.42, 0.46, 0.72][i] * luz)], [[64, 66, 76][i], conAlfa(sombraDe, 0)], [100, conAlfa(sombraDe, 0)]]);
        const suyo = i === altos.length - 1, r = dichas[i] ?? '';
        pon(c, r, 64, arriba + alto - (m.ancha ? 40 : 34) - z + baseEn(c, s.dis, z, 1), suyo ? s.disi : s.dis, { z, em: m.aire, color: suyo ? noche.acento : p.oscura ? noche.texto : '#ffffff' });
        c.restore();
      });
    });
    llega(s, 2.2, 2.8, 30, () => pie(s, p.propia.texto, 88, 54, `${d.restaurante} · ${d.pie}`));
    firmaA(s, p.propia.texto, 34, 64);
  },
  galeria(s) {
    const { c, d, p, k, carta } = s, os = p.oscura, t = p.propia, H = HUECOS_CARTA.galeria;
    lleno(c, os ? mezcla(carta.fondo, '#ffffff', 0.045) : carta.fondo);
    // La luz de la sala se enciende sobre el cuadro.
    c.save();
    c.globalAlpha = enMovimiento(s) ? 0.25 + 0.75 * salida(tramo(s.t, 0.2, 1.4)) : 1;
    redondo(c, 540, ALTO * 0.3, 900, 780, [[0, `rgba(255,255,255,${os ? 0.13 : 0.75})`], [70, 'rgba(255,255,255,0)'], [100, 'rgba(255,255,255,0)']]);
    c.restore();
    velo(c, [[0, `rgba(0,0,0,${os ? 0.35 : 0.05})`], [22, 'rgba(0,0,0,0)'], [70, 'rgba(0,0,0,0)'], [100, `rgba(0,0,0,${os ? 0.4 : 0.07})`]]);
    // El marco, el papel y la foto.
    c.fillStyle = os ? '#0a0908' : mezcla(carta.texto, '#000000', 0.2);
    for (const [col, b, dy] of [[os ? 0.6 : 0.24, 80, 60], [os ? 0.55 : 0.22, 26, 18], [0.4, 3, 2]] as const) { sombra(c, `rgba(0,0,0,${col})`, b, dy); c.fillRect(140, 84, 800, 800); }
    sinSombra(c);
    c.fillStyle = '#f7f4ee';
    c.fillRect(158, 102, 764, 764);
    const g = c.createLinearGradient(0, 102, 0, 122);
    g.addColorStop(0, 'rgba(0,0,0,.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(158, 102, 764, 20);
    c.strokeStyle = 'rgba(0,0,0,.25)';
    c.lineWidth = 1;
    c.strokeRect(158.5, 102.5, 763, 763);
    c.strokeRect(H.x - 2.5, H.y - 2.5, H.w + 5, H.h + 5);
    c.fillStyle = '#ffffff';
    c.fillRect(H.x - 2, H.y - 2, H.w + 4, H.h + 4);
    c.save();
    c.beginPath();
    c.rect(H.x, H.y, H.w, H.h);
    c.clip();
    foto(s, H);
    c.restore();
    llegaTitular(s, enBloque(s, t, enRenglones(d.frase, 2), { z: 92, w: 430, x: 100, top: 940 }), 0.8);
    // La ficha, como en un museo.
    llega(s, 1.5, 2.1, 34, () => {
      const x = 560, y = 930, ancho = 360, { nombre, precio } = d.plato;
      const ns = parejo(c, nombre, s.cue7, 35, ancho, 2), ds = k.descripcion ? parejo(c, k.descripcion, s.cue5, 24, ancho, 4) : [];
      const hn = ns.length * 35 * 1.14, hd = ds.length ? 10 + ds.length * 24 * 1.34 : 0, alto = 28 + hn + hd + (precio ? 18 + 45 : 0) + 28;
      c.fillStyle = os ? '#efe9df' : '#ffffff';
      for (const [col, b, dy] of [[os ? 0.45 : 0.14, 14, 8], [0.35, 2, 1]] as const) { sombra(c, `rgba(0,0,0,${col})`, b, dy); c.fillRect(x, y, 420, alto); }
      sinSombra(c);
      const tinta = '#1b1916', tx = x + 30;
      ns.forEach((r, i) => pon(c, r, tx, y + 28 + i * 35 * 1.14 + baseEn(c, s.cue7, 35, 1.14), s.cue7, { z: 35, em: -0.02, color: tinta }));
      ds.forEach((r, i) => pon(c, r, tx, y + 28 + hn + 10 + i * 24 * 1.34 + baseEn(c, s.cue5, 24, 1.34), s.cue5, { z: 24, color: conAlfa(tinta, 0.82) }));
      if (!precio) return;
      const yp = y + 28 + hn + hd + 18;
      circulo(c, tx + 10, yp + 22, 10, p.acento);
      pon(c, precio, tx + 32, yp + baseEn(c, s.cue7, 36, 1.25), s.cue7, { z: 36, em: -0.02, color: tinta, w: 320 });
    });
    marcaAngosta(s, t, { x: 100, w: 440, bottom: 92 });
    firmaA(s, t.texto, 44, 100);
  },

  /* ── Un premio ── */
  casa(s) {
    const { c, d } = s, { t, h, a } = sobreLaFoto(s), av = dice(s, 'premio');
    foto(s, HUECOS_CARTA.casa);
    velo(c, [[0, h], [19.5, h], [26, a(0.93)], [33, a(0.5)], [41, a(0)], [68, a(0)], [79.5, a(0.88)], [85, h], [100, h]]);
    marca(s, t, 56, 64);
    llegaTitular(s, enBloque(s, t, enRenglones(d.frase, 2), { z: 150, w: 952, x: 64, top: 164 }));
    if (!av) return;
    // Como en la cuenta de la mesa: el nombre, los puntitos, lo que costaba y lo que cuesta.
    llega(s, 0.9, 1.5, 30, () => {
      const y = ALTO - 196 - 12, cae = enMovimiento(s) ? tramo(s.t, 2, 2.4) : 1, raya = enMovimiento(s) ? salida(tramo(s.t, 1.6, 1.95)) : 1;
      const wc = Math.min(330, mide(c, av.cero, s.cue7, 112, -0.05)), wa = av.antes ? Math.min(240, mide(c, av.antes, s.cue5, 46, -0.02)) : 0;
      const xa = 1016 - wc - (wa ? 18 + wa : 0), wn = xa - 64 - 18 - 60;
      const largo = mide(c, av.nombre, s.cue7, 46, -0.02), cabe = largo * 0.8 <= wn, zn = cabe ? 46 : 38, ls = cabe ? [av.nombre] : renglones(c, av.nombre, s.cue7, zn, wn, 2);
      const ancho = Math.max(...ls.map((r, i) => { const w = pon(c, r, 64, y - (ls.length - 1 - i) * zn * 1.12, s.cue7, { z: zn, em: -0.02, color: t.texto, w: wn }); return i === ls.length - 1 ? w : 0; }));
      c.fillStyle = conAlfa(t.texto, 0.42);
      if (av.cero) for (let x = 64 + ancho + 20; x < xa - 18; x += 9) circulo(c, x, y - 6, 2, conAlfa(t.texto, 0.42));
      if (wa) {
        pon(c, av.antes, xa, y, s.cue5, { z: 46, em: -0.02, color: conAlfa(t.texto, 0.75), w: 240 });
        c.save();
        c.translate(xa + wa / 2, y - 15);
        c.rotate((-7 * Math.PI) / 180);
        c.fillStyle = t.acento;
        c.fillRect(-wa / 2 - 6, -2, (wa + 12) * raya, 4);
        c.restore();
      }
      if (!cae) return;
      c.save();
      c.translate(1016 - wc / 2, y - 38);
      c.scale(2 - rebote(cae), 2 - rebote(cae));
      c.globalAlpha *= Math.min(1, cae * 2);
      pon(c, av.cero, 0, 38, s.cue8, { z: 112, em: -0.05, align: 'center', color: t.acento, w: 330 });
      c.restore();
    });
    llega(s, 2.3, 2.8, 26, () => {
      const con = `Con ${puntos(av.puntos)}.`, y = ALTO - 94 - 14, w = pon(c, con, 64, y, s.cue7, { z: 46, em: -0.02, color: t.texto });
      pon(c, `${d.pie} y júntalos.`, 64 + w + 18, y, s.cue5, { z: 32, color: t.texto, w: 952 - w - 18 });
    });
    firmaA(s, t.texto, 44, 64);
  },
  puntos(s) {
    const { c, p, carta } = s, t = p.propia, av = dice(s, 'premio'), H = HUECOS_CARTA.puntos, r = H.w / 2, x = H.x + r, y = H.y + r, R = 408;
    lleno(c, carta.fondo);
    const brillo = p.oscura ? mezcla(carta.fondo, p.acento, 0.2) : mezcla(carta.fondo, '#ffffff', 0.7);
    redondo(c, 540, ALTO * 0.55, 700, 700, [[0, brillo], [100, conAlfa(carta.fondo, 0)]]);
    c.save();
    sombra(c, `rgba(0,0,0,${p.oscura ? 0.55 : 0.22})`, 70, 30);
    circulo(c, x, y, r, carta.fondo2);
    c.restore();
    platoRedondo(s, x, y, r, H.z * cerca(s, 0.1));
    marca(s, t, 48);
    if (!av) return;
    // Un punto por punto; si el premio pide cientos, cada uno vale por varios.
    const n = av.puntos, vale = n > 72 ? Math.ceil(n / 72) : 1, cuantos = Math.max(1, Math.round(n / vale)), lleva = (av.ejemplo?.lleva ?? 0) / vale;
    const paso = (R * Math.PI) / cuantos, van = enMovimiento(s) ? tramo(s.t, 1.1, 2.4) * lleva : lleva;
    for (let i = 0; i < cuantos; i++) {
      const g = (i / cuantos) * 2 * Math.PI - Math.PI / 2, px = x + R * Math.cos(g), py = y + R * Math.sin(g), dado = i < van;
      circulo(c, px, py, dado ? Math.min(16, paso * 0.64) : Math.min(11, paso * 0.42), dado ? t.acento : conAlfa(t.texto, 0.42));
    }
    llegaTitular(s, bloque(s, t, [[{ t: `${puntos(n)} `, suyo: false }, { t: 'y es tuyo.', suyo: true }]], { z: 120, w: 960, top: s.m.ancha ? 168 : 158 }));
    llega(s, 1.6, 2.2, 26, () => {
      alCentro(s, t.texto, 88 + 43, 33, `${av.nombre}, por cuenta de la casa.`);
      const uno = av.ejemplo, pide = uno && (uno.nombre.length > 26 ? nombreDeCartel(uno.nombre, 24) : uno.nombre);
      alCentro(s, t.texto, 88, 33, '', uno ? `Pide ${unoDe(pide!)} ${pide} en línea y ya llevas ${uno.lleva}.` : av.regla);
    });
    firmaA(s, t.texto, 36);
  },
  campana(s) {
    const { c, p } = s, t = p.propia, av = dice(s, 'premio');
    enEscena(s, 'campana', () => {
      if (!av) return;
      // El nombre en un renglón; si quedaría chico, en dos.
      const nombre = av.nombre.length > 34 ? nombreDeCartel(av.nombre, 30) : av.nombre;
      const z0 = 88 * s.m.escala, largo = mide(c, nombre, s.dis, z0, -0.02), ls = largo * 0.62 <= 530 ? [nombre] : enDos(nombre).filter(Boolean);
      const z = Math.min(ls.length > 1 ? z0 * 0.76 : z0, ...ls.map((r) => (530 * z0) / mide(c, r, s.dis, z0, -0.02))), alto = ls.length * z * 1.02 + 14 + 48;
      ls.forEach((r, i) => pon(c, r, 300, (327 - alto) / 2 + i * z * 1.02 + baseEn(c, s.dis, z, 1.02), s.dis, { z, em: -0.02, align: 'center', color: EN_TARJETA }));
      pon(c, 'por cuenta de la casa', 300, (327 + alto) / 2 - 48 + baseEn(c, s.cue5, 38, 1.26), s.cue5, { z: 38, align: 'center', color: EN_TARJETA, w: 530 });
    });
    marca(s, t, 50);
    if (!av) return;
    llegaTitular(s, enBloque(s, t, [`Con ${puntos(av.puntos)}`, 'se destapa.'], { z: 142, w: 940, top: s.m.ancha ? 168 : 158 }), 0.3);
    llega(s, 1.9, 2.5, 26, () => alCentro(s, t.texto, 84, 32, '', av.regla));
    firmaA(s, t.texto, 36);
  },

  /* ── La primera vez ── */
  lugar(s) {
    const { c, d, p } = s, t = p.propia, av = dice(s, 'regalo');
    enEscena(s, 'mesa', () => {
      const z = 138 * s.m.escala, zr = Math.min(1, 500 / mide(c, av?.cuanto ?? '', s.cue6, 60, -0.02)) * 60, alto = z + (av ? 22 + zr * 1.25 : 0), y = (396 - alto) / 2;
      pon(c, 'Para ti', 300, y + baseEn(c, s.dis, z, 1), s.disi, { z, em: s.m.aire, align: 'center', color: EN_TARJETA, w: 500 });
      if (av) pon(c, av.cuanto, 300, y + z + 22 + baseEn(c, s.cue6, zr, 1.25), s.cue6, { z: zr, em: -0.02, align: 'center', color: EN_TARJETA });
    });
    marca(s, t, 46);
    llegaTitular(s, enBloque(s, t, enRenglones(d.frase, 2), { z: 126, w: 900, top: s.m.ancha ? 150 : 134 }), 0.3);
    if (av) llega(s, 1.9, 2.5, 26, () => alCentro(s, t.texto, 84, 33, av.deRegalo, ' en tu primer pedido en línea.'));
    firmaA(s, t.texto, 36);
  },
  gusto(s) {
    const { c, d } = s, { t, h, a } = sobreLaFoto(s), av = dice(s, 'regalo'), nombre = nombreDeCartel(d.plato.nombre), soy = sePresenta(nombre);
    // Con un nombre largo la presentación va en tres renglones, y la foto baja un poco.
    const tres = `${soy}${nombre}`.replace(' ', '').length > 17, H = HUECOS_CARTA.gusto;
    foto(s, tres ? { ...H, y: 330, h: 900 } : H);
    velo(c, tres
      ? [[0, h], [25, h], [32, a(0.9)], [41, a(0.34)], [50, a(0)], [67, a(0)], [82, a(0.9)], [89, h], [100, h]]
      : [[0, h], [21, h], [28, a(0.9)], [38, a(0.34)], [48, a(0)], [67, a(0)], [82, a(0.9)], [89, h], [100, h]]);
    marca(s, t, 56, 64);
    // Cada renglón a su tamaño: el nombre largo se achica solo.
    let y = tres ? 156 : 166;
    [['Mucho gusto,', false], ...(tres ? [[soy, true], [`${nombre}.`, true]] : [[`${soy} ${nombre}.`, true]])].forEach(([r, suyo], i) => {
      const b = bloque(s, t, [[{ t: r as string, suyo: suyo as boolean }]], { z: tres ? 122 : 146, w: 952, lh: 1, x: 64, top: y });
      y += b.alto;
      llegaTitular(s, b, 0.1 + i * 0.45);
    });
    if (av) {
      llega(s, 1.8, 2.4, 30, () => {
        pon(c, av.deRegalo, 64, ALTO - 104 - 47 - 14, s.cue7, { z: 46, em: -0.02, color: t.texto });
        pon(c, 'en tu primer pedido, entrando con tu cuenta de Google.', 64, ALTO - 104 - 10, s.cue5, { z: 32, color: t.texto, w: 952 });
      });
    }
    firmaA(s, t.texto, 44, 64);
  },
  primera(s) {
    const { c, d } = s, { t, h, cl, a } = sobreLaFoto(s), av = dice(s, 'regalo'), frase = enUnRenglon(d.frase);
    foto(s, HUECOS_CARTA.primera);
    velo(c, [[0, a(cl ? 0.8 : 0.84)], [11, a(cl ? 0.3 : 0.4)], [24, a(0)], [42, a(0)], [60, a(cl ? 0.84 : 0.74)], [74, a(0.98)], [82, h], [100, h]]);
    marca(s, t, 56, 64);
    llegaTitular(s, enBloque(s, t, enRenglones(d.frase, 2), { z: 160, w: 952, x: 64, bottom: 230 }), 0.4);
    if (av) {
      const regalo = av.deRegalo.replace(/^El /, 'el ');
      llega(s, 1.6, 2.2, 30, () => {
        // «Esta» es la primera vez: si su frase no la nombra, se dice completo.
        pon(c, `${/primera/i.test(frase) ? 'Esta' : 'Tu primer pedido'} trae ${regalo}.`, 64, ALTO - 102 - 88.4 + baseEn(c, s.cue7, 34, 1.3), s.cue7, { z: 34, color: t.texto, w: 952 });
        pon(c, `${d.pie} y ${CON_GOOGLE}.`, 64, ALTO - 102 - 44.2 + baseEn(c, s.cue5, 34, 1.3), s.cue5, { z: 34, color: t.texto, w: 952 });
      });
    }
    firmaA(s, t.texto, 44, 64);
  },
};

/* Los créditos llevan su propia letra, y la hora, una de respaldo con los números parejos. */
const LETRAS: Partial<Record<DeCartaId, readonly NombreFamilia[]>> = { pelicula: ['geist', 'league'], reloj: ['geist', 'bodoni', 'archivo'] };

const art = (id: DeCartaId): FormatoArt => ({
  poster: 9, dura: DURA, letras: LETRAS[id] ?? ['geist'], marco: HUECOS_CARTA[id],
  draw: (l) => { if (l.f.plato) DIBUJO[id](escena(l)); },
});

export const CARTA_ART: Record<DeCartaId, FormatoArt> = {
  pelicula: art('pelicula'), trae: art('trae'), cruce: art('cruce'), reloj: art('reloj'), grito: art('grito'), tomas: art('tomas'), galeria: art('galeria'),
  casa: art('casa'), puntos: art('puntos'), campana: art('campana'),
  lugar: art('lugar'), gusto: art('gusto'), primera: art('primera'),
};
