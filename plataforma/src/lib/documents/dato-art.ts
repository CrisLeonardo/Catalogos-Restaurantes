/* ============================================================
   LOS QUE LLEVAN UN DATO DEL DUEÑO, CON SU CARTA (SOLO CLIENTE)
   (maqueta aprobada por el dueño, 2026-12-27)
   ------------------------------------------------------------
   Diez carteles que dicen algo de hoy, con la letra, los colores, el logo y
   las fotos de la carta de cada restaurante. Las medidas son las de la
   maqueta. En video, cada uno cuenta su dato y llega a esa misma imagen; el
   primer cuadro es la portada del video y siempre dice algo.

   Qué dice cada uno está en `lib/formatos-atrae.ts`, y cómo se reparte, en
   `lib/dato-atrae.ts`.
   ============================================================ */

import { horaCorta, loQueQueda, aLas, type DatosFormato } from '@/lib/formatos-atrae';
import { nombreDeCartel } from '@/lib/carta-atrae';
import { enTres, filasDelMuro, filasDePorciones, horasDichas, HUECOS_DATO, MAX_PORCIONES, reglaDelDia, type FilaDelMuro } from '@/lib/dato-atrae';
import { dice, dondePedir, enBloque, firmaA, foto, letraDeLaHora, llega, llegaTitular, parejo, pie, sobreLaFoto } from '@/lib/documents/carta-partes';
import {
  aire, baseEn, bloque, capa, CARTA_BASE, cerca, DURA, enMovimiento, escenaDe, familiaDe, letraDe, lleno, marca, mide, pon, redondo, velo,
  type EscenaDeCarta,
} from '@/lib/documents/carta-pincel';
import {
  ALTO, ANCHO, caja, cubrir, degradado, L, plato, platoRedondo, rebote, salida, sinSombra, sombra, tramo,
  type C, type FormatoArt, type Imagen, type Letra, type Lienzo, type Marco,
} from '@/lib/documents/formatos-pincel';
import { tonoDe } from '@/lib/documents/foto-luz';
import type { NombreFamilia } from '@/lib/documents/formatos-letras';
import { anchoHecho } from '@/lib/documents/marca-art';
import { conAlfa, mezcla, queSeLea, type Tinta } from '@/lib/en-linea-atrae';
import type { ConDatoId } from '@/lib/formato-ids';
import { enUnRenglon, renglones as enRenglones, yDe } from '@/lib/frases-atrae';

interface Escena extends EscenaDeCarta {
  /** Encima del fondo de su carta. */
  dia: Tinta;
  /** Encima de una foto oscurecida, sea como sea su carta. */
  noche: Tinta;
}

function escena(l: Lienzo): Escena {
  const s = escenaDe(l, l.d.deCarta?.carta ?? CARTA_BASE, l.d.deCarta?.color ?? 0);
  return { ...s, dia: s.p.propia, noche: s.p.sobreFoto(0) };
}

/* ── Lo que comparten ─────────────────────────────────────── */

const BLANCO = '#FFFFFF';
/** El que se queda en su lugar desde el primer cuadro. */
const YA = -2;

const firmaDer = (s: Escena, color: string, bottom: number) => firmaA(s, color, bottom, 1016 - anchoHecho(s.c, 21, familiaDe(s.carta.cuerpo)));

/** «Todo **junto.**»: en un renglón, con la última palabra en el color de la carta. */
function enUna(s: Escena, tinta: Pick<Tinta, 'texto' | 'acento'>, frase: string, z: number, top: number) {
  const ps = enUnRenglon(frase).split(' '), ultima = ps.pop() ?? '';
  return bloque(s, tinta, [[...(ps.length ? [{ t: `${ps.join(' ')} `, suyo: false }] : []), { t: ultima, suyo: true }]], { z, w: 952, lh: 1, x: 64, top, palabra: s.m.palabra });
}

interface Numeros { f: Letra; em: number; /** Cuánto mide de lo que se le pide. */ k: number }
/** La letra de los números en grande: la de la carta o, si los suyos bailan, una que se le parece. */
function numeros(s: Escena): Numeros {
  const f = letraDeLaHora(s);
  return f === s.dis ? { f, em: s.m.aire, k: s.m.escala } : f === L.bodo8 ? { f, em: -0.045, k: 1.04 } : { f, em: -0.04, k: s.m.escala };
}

/** Un precio o una hora en grande, al centro de `x` y con la orilla de arriba del renglón en `top`. Devuelve su tamaño. */
function enGrande(s: Escena, t: string, o: { x: number; top: number; z: number; w: number; color: string; lh?: number }, pinta = true): number {
  const n = numeros(s), z0 = o.z * n.k, z = z0 * Math.min(1, o.w / mide(s.c, t, n.f, z0, n.em, 0.06));
  if (pinta) pon(s.c, t, o.x, o.top + baseEn(s.c, n.f, z, o.lh ?? 1), n.f, { z, em: n.em, palabra: 0.06, color: o.color, align: 'center' });
  return z;
}

/** «antes ~~Q18~~», al centro. */
function tachado(s: Escena, antes: string, precio: string, x: number, base: number, z: number, color: string) {
  const { c } = s, f = s.cue5, wa = mide(c, `${antes} `, f, z), wp = mide(c, precio, f, z), x0 = x - (wa + wp) / 2;
  pon(c, `${antes} `, x0, base, f, { z, color });
  pon(c, precio, x0 + wa, base, f, { z, color });
  c.fillStyle = color;
  c.fillRect(x0 + wa - 2, base - z * 0.31, wp + 4, Math.max(2, z * 0.085));
}

/** El nombre abajo, dentro de una franja: sin logo mide la mitad, y se sube para que quede al centro. */
const marcaAbajo = (s: Escena, tinta: Tinta, bottom: number, max: number) => marca(s, tinta, ALTO - bottom - (s.f.logo ? 0 : 20), 64, true, max);

/** Le da un poco más de luz a la foto que ya está pintada en ese marco. */
function masLuz(s: Escena, m: Marco, cuanta: number) {
  s.c.save();
  s.c.globalCompositeOperation = 'lighter';
  s.c.globalAlpha *= cuanta;
  plato(s, m);
  s.c.restore();
}

/** Una foto en su marco: la del cartel, como la acomodó el dueño, o la de otro platillo. */
function enMarco(s: Escena, im: Imagen | null, m: Marco) {
  if (im) cubrir(s.c, im, m.x, m.y, m.w, m.h, m.z); else plato(s, m);
}

/** Un velo de color dentro de un marco, de arriba abajo. */
function veloEn(c: C, m: Pick<Marco, 'x' | 'y' | 'w' | 'h'>, pasos: readonly (readonly [number, string])[]) {
  const g = c.createLinearGradient(0, m.y, 0, m.y + m.h);
  pasos.forEach(([p, col]) => g.addColorStop(p / 100, col));
  c.fillStyle = g;
  c.fillRect(m.x, m.y, m.w, m.h);
}

/** Una mancha de color que se apaga hacia afuera, solo dentro de ese marco. */
function mancha(c: C, m: Pick<Marco, 'x' | 'y' | 'w' | 'h'>, x: number, y: number, rx: number, ry: number, pasos: readonly (readonly [number, string])[]) {
  c.save();
  c.beginPath();
  c.rect(m.x, m.y, m.w, m.h);
  c.clip();
  redondo(c, x, y, rx, ry, pasos);
  c.restore();
}

/** Aparece creciendo desde su centro. */
function salta(s: Escena, a: number, b: number, x: number, y: number, desde: number, pinta: () => void) {
  const p = enMovimiento(s) ? tramo(s.t, a, b) : 1;
  if (!p) return;
  const e = desde + (1 - desde) * (desde > 1 ? salida(p) : rebote(p));
  s.c.save();
  s.c.globalAlpha *= Math.min(1, p * 2.4);
  s.c.translate(x, y);
  s.c.scale(e, e);
  s.c.translate(-x, -y);
  pinta();
  s.c.restore();
}

/* ── «Ya está»: las fotos entre las palabras ──────────────── */

interface Muro { z: number; alto: number; top: number; filas: (FilaDelMuro & { x: number; w: number; sup: string; pildora?: Marco })[] }

function muro(s: Escena): Muro {
  const { c, d, m } = s, platos = [d.plato, ...d.otros.slice(0, 2)], fotos = [true, ...d.otros.slice(0, 2).map((_, i) => !!s.f.otros[i])];
  const filas = filasDelMuro(d.frase, platos.map((p) => p.nombre)), n = Math.max(1, filas.length), HUECO = 0.16;
  const mia = (r: FilaDelMuro) => (r.de < 0 ? s.dis : s.disi);
  const de = (r: FilaDelMuro) => {
    const sup = r.precio ? platos[r.de].precio : '', conFoto = !!r.foto && fotos[r.de];
    const w = mide(c, r.t, mia(r), 100, m.aire, m.palabra) / 100, ws = sup ? mide(c, sup, s.cue7, 36, -0.03) / 100 + HUECO : 0;
    return { ...r, sup, conFoto, em: w, ws, minimo: w + ws + (conFoto ? 2.1 + HUECO : 0) };
  };
  const rs = filas.map(de), z = Math.floor(Math.min(170, 930 / (n * 1.12), 952 / Math.max(...rs.map((r) => r.minimo)))), alto = Math.min(930 / n, z * 1.55), top = 170 + (930 - n * alto) / 2;
  return {
    z, alto, top,
    filas: rs.map((r, i) => {
      const w = r.em * z, resto = 952 - w - r.ws * z - HUECO * z, h = alto - 0.24 * z, y = top + i * alto + 0.12 * z;
      const antes = r.conFoto && r.foto === 'antes';
      return {
        ...r, w, x: antes ? 64 + resto + HUECO * z : 64,
        ...(r.conFoto ? { pildora: { x: antes ? 64 : 1016 - resto, y, w: resto, h, z: 1 } } : {}),
      };
    }),
  };
}

/* ── «Lo dijo un cliente»: la frase rodea el plato ────────── */

const PLATO = { x: 846, y: 968, r: 480, aire: 30, top: 180, fin: 1010 } as const;

interface Rodeo { z: number; palabras: { t: string; x: number; y: number; suyo: 'abre' | 'cierra' | null }[] }
const rodeos = new WeakMap<DatosFormato, Map<string, Rodeo>>();

/** Hasta dónde llega un renglón antes de tocar el plato. */
function orilla(y: number, h: number): number {
  const { x, r, aire: a } = PLATO, R = r + a, cerca = Math.max(y, Math.min(PLATO.y, y + h)) - PLATO.y;
  return Math.abs(cerca) >= R ? 1016 : Math.min(1016, x - Math.sqrt(R * R - cerca * cerca));
}

/** La letra más grande con la que cabe, sin dejar una palabra corta sola en su renglón. */
function rodeo(s: Escena): Rodeo {
  const { c, d, m } = s, clave = `${s.dis(1)}|${d.resena.texto}`;
  let suyos = rodeos.get(d);
  if (!suyos) rodeos.set(d, suyos = new Map());
  const ya = suyos.get(clave);
  if (ya) return ya;
  const texto = d.resena.texto.replace(/^[\s“”"«»']+|[\s“”"«»']+$/g, ''), ps = texto.split(/\s+/).filter(Boolean);
  const em = (t: string) => mide(c, t, s.dis, 100, m.aire) / 100, abre = em('“'), cierra = em('”'), espacio = (mide(c, 'a a', s.dis, 100, m.aire, m.palabra) - mide(c, 'aa', s.dis, 100, m.aire)) / 100, LH = 1.05;
  const anchos = ps.map(em);
  const con = (z: number): { cabe: boolean; solas: boolean; flojo: boolean; palabras: Rodeo['palabras'] } => {
    const out: Rodeo['palabras'] = [], base = baseEn(c, s.dis, z, LH), filas: number[][] = [[]];
    let y: number = PLATO.top, x = 64, flojo = false;
    for (let i = 0; i < ps.length; i++) {
      const w = (anchos[i] + (i ? 0 : abre) + (i === ps.length - 1 ? cierra : 0)) * z, antes = x > 64 ? espacio * z : 0;
      if (x + antes + w > orilla(y, LH * z)) {
        if (x === 64) return { cabe: false, solas: true, flojo, palabras: out };
        // Un renglón que se queda a la mitad habiendo lugar se ve como un hueco.
        flojo ||= x - 64 < (orilla(y, LH * z) - 64) * 0.62;
        y += LH * z; x = 64; filas.push([]);
        if (64 + w > orilla(y, LH * z)) return { cabe: false, solas: true, flojo, palabras: out };
      } else x += antes;
      let px = x;
      if (!i) { out.push({ t: '“', x: px, y: y + base, suyo: 'abre' }); px += abre * z; }
      out.push({ t: ps[i], x: px, y: y + base, suyo: null });
      if (i === ps.length - 1) out.push({ t: '”', x: px + anchos[i] * z, y: y + base, suyo: 'cierra' });
      x += w;
      filas.at(-1)!.push(i);
    }
    return { cabe: y + LH * z <= PLATO.fin, solas: filas.some((r) => r.length === 1 && ps[r[0]].length < 6), flojo, palabras: out };
  };
  let mejor: Rodeo | null = null, sinSolas: Rodeo | null = null, parejos: Rodeo | null = null;
  for (let z = Math.floor(150 * m.escala); z >= 40 && !parejos; z -= 2) {
    const r = con(z), este = { z, palabras: r.palabras };
    if (!r.cabe) continue;
    mejor ??= este;
    if (z < mejor.z * 0.7) break;
    if (r.solas) continue;
    sinSolas ??= este;
    // Por quedar pareja no se achica más de la cuenta.
    if (z < sinSolas.z * 0.84) break;
    if (!r.flojo) parejos = este;
  }
  const sale = parejos ?? sinSolas ?? mejor ?? { z: 40, palabras: con(40).palabras };
  suyos.set(clave, sale);
  return sale;
}

/** Las cinco de una reseña que las dejó. */
function cincoEstrellas(c: C, x: number, y: number, color: string) {
  const una = new Path2D('M16 1l4.6 9.9 10.8 1.4-7.9 7.5 2 10.7L16 25.3 6.5 30.5l2-10.7L.6 12.3l10.8-1.4z');
  c.fillStyle = color;
  for (let i = 0; i < 5; i++) { c.save(); c.translate(x + i * 38, y); c.fill(una); c.restore(); }
}

/* ── «Quedan pocas»: una foto por porción ─────────────────── */

const CUADROS = { y: 366, h: 780 } as const;

function cuadros(cuantas: number): Marco[] {
  const filas = filasDePorciones(cuantas), g = filas.length > 4 ? 5 : 8, h = (CUADROS.h - g * (filas.length - 1)) / filas.length;
  return filas.flatMap((k, f) => { const w = (ANCHO - g * (k - 1)) / k; return Array.from({ length: k }, (_, j) => ({ x: j * (w + g), y: CUADROS.y + f * (h + g), w, h, z: 1 })); });
}

/* ── Los diez ─────────────────────────────────────────────── */

const DIBUJO: Record<ConDatoId, (s: Escena) => void> = {
  yaesta(s) {
    const { c, d, m, dia } = s, { z, alto, top, filas } = muro(s);
    lleno(c, dia.fondo);
    marca(s, dia, 56, 64);
    // La frase y el primero ya están; los otros van llegando.
    const cuando = (de: number) => 0.5 + (de - 1) * 0.75;
    filas.forEach((r, i) => llega(s, r.de > 0 ? cuando(r.de) : YA, r.de > 0 ? cuando(r.de) + 0.55 : 0, 40, () => {
      const y = top + i * alto, f = r.de < 0 ? s.dis : s.disi;
      if (r.pildora) {
        const p = r.pildora, im = r.de ? s.f.otros[r.de - 1] : null, abre = enMovimiento(s) ? salida(tramo(s.t, r.de > 0 ? cuando(r.de) + 0.2 : -0.6, r.de > 0 ? cuando(r.de) + 1.2 : 1)) : 1;
        const w = p.h + (p.w - p.h) * abre;
        c.save();
        caja(c, r.foto === 'antes' ? p.x + p.w - w : p.x, p.y, w, p.h, p.h / 2);
        c.clip();
        enMarco(s, im, { ...p, z: cerca(s, 0.18) });
        c.restore();
      }
      pon(c, r.t, r.x, y + (alto - 1.12 * z) / 2 + baseEn(c, f, z, 1.12), f, { z, em: m.aire, palabra: m.palabra, color: r.de < 0 ? dia.texto : dia.acento });
      if (r.sup) pon(c, r.sup, r.x + r.w + 0.16 * z, y + (alto - z) / 2 + 0.08 * z + baseEn(c, s.cue7, 0.36 * z, 1), s.cue7, { z: 0.36 * z, em: -0.03, color: dia.texto });
    }));
    const lh = 32 * 1.36, y = ALTO - 98 - 2 * lh;
    if (d.cuando) pon(c, d.cuando, 64, y + baseEn(c, s.cue7, 32, 1.36), s.cue7, { z: 32, color: dia.texto, w: 952 });
    pon(c, dondePedir(s), 64, y + lh + baseEn(c, s.cue5, 32, 1.36), s.cue5, { z: 32, color: dia.texto, w: 952 });
    firmaA(s, dia.texto, 44, 64);
  },
  mitades(s) {
    const { c, d, f, m, noche } = s, h = noche.fondo, a = (x: number) => conAlfa(h, x), arriba: Marco = { ...HUECOS_DATO.mitades, z: cerca(s) }, abajo: Marco = { ...arriba, y: 606 };
    // Las dos fotos llegan una de cada lado y se cierran.
    const abre = enMovimiento(s) ? 1 - salida(tramo(s.t, 0, 0.95)) : 0, otro = d.otros[0];
    lleno(c, h);
    const nombre = (t: string, precio: string, der: boolean) => {
      const x = der ? 1016 : 64, align = der ? 'right' : 'left', z = Math.min(98 * m.escala, (900 * 100) / Math.max(1, mide(c, t, s.dis, 100, m.aire, m.palabra)));
      const alto = z + (precio ? 10 + 58 : 0), y = der ? ALTO - 170 - alto : 52;
      pon(c, t, x, y + baseEn(c, s.dis, z, 1), s.dis, { z, em: m.aire, palabra: m.palabra, align, color: BLANCO });
      if (precio) pon(c, precio, x, y + z + 10 + baseEn(c, s.cue7, 48, 1.2), s.cue7, { z: 48, em: -0.03, align, color: BLANCO });
    };
    c.save();
    c.translate(0, -70 * abre);
    enMarco(s, null, arriba);
    veloEn(c, arriba, [[0, a(0.86)], [26, a(0.55)], [58, a(0)]]);
    c.translate(0, 70 * abre);
    nombre(nombreDeCartel(d.plato.nombre, 22), d.plato.precio, false);
    c.restore();
    c.save();
    c.translate(0, 70 * abre);
    if (f.otros[0]) enMarco(s, f.otros[0], abajo);
    veloEn(c, abajo, [[0, a(0)], [42, a(0)], [72, a(0.55)], [100, a(0.9)]]);
    c.restore();
    if (otro) nombre(nombreDeCartel(otro.nombre, 22), otro.precio, true);
    c.fillStyle = h;
    c.fillRect(0, 1212, ANCHO, 138);
    // La «y» se centra por su tinta, no por su renglón.
    salta(s, 0.7, 1.25, 540, 606, 2.1, () => {
      const y = otro ? yDe(otro.nombre) : 'y', z = (m.ancha ? 860 : 760) * m.escala;
      c.save();
      c.font = s.disi(z);
      const k = c.measureText(y);
      sombra(c, a(0.55), 60, 10);
      c.fillStyle = noche.acento;
      c.fillText(y, 540 - (k.actualBoundingBoxRight - k.actualBoundingBoxLeft) / 2, 606 + (k.actualBoundingBoxAscent - k.actualBoundingBoxDescent) / 2);
      sinSombra(c);
      c.restore();
    });
    marcaAbajo(s, noche, 29, 700);
    firmaDer(s, noche.texto, 58);
  },
  cual(s) {
    const { c, d, f, m, dia, noche } = s, h = s.p.oscura ? noche.fondo : mezcla(noche.fondo, '#000000', 0.3), a = (x: number) => conAlfa(h, x), n = numeros(s), z = 240 * n.k;
    lleno(c, dia.fondo);
    llegaTitular(s, enUna(s, dia, d.frase, 150, m.cursiva ? 40 : m.ancha ? 62 : 48), YA);
    [d.plato, ...d.otros].slice(0, 4).forEach((p, i) => {
      const izq = i % 2 === 0, arr = i < 2, q: Marco = { x: izq ? 0 : 545, y: arr ? 232 : 704, w: 535, h: 462, z: cerca(s) }, im = i ? f.otros[i - 1] : null;
      c.save();
      c.beginPath();
      c.rect(q.x, q.y, q.w, q.h);
      c.clip();
      if (i && !im) { c.fillStyle = h; c.fillRect(q.x, q.y, q.w, q.h); } else enMarco(s, im, q);
      veloEn(c, q, arr ? [[4, a(0.82)], [50, a(0)]] : [[50, a(0)], [96, a(0.82)]]);
      mancha(c, q, izq ? q.x + q.w : q.x, arr ? q.y + q.h : q.y, 400, 360, [[0, a(0.8)], [45, a(0.5)], [82, a(0)]]);
      const x = izq ? q.x + 32 : q.x + q.w - 32, align = izq ? 'left' : 'right', ls = parejo(c, nombreDeCartel(p.nombre, 22), s.cue7, 35, 440, 2), lh = 35 * 1.12, alto = ls.length * lh + (p.precio ? 43 : 0), y = arr ? q.y + 24 : q.y + q.h - 24 - alto;
      ls.forEach((t, j) => pon(c, t, x, y + j * lh + baseEn(c, s.cue7, 35, 1.12), s.cue7, { z: 35, em: -0.02, align, color: BLANCO }));
      if (p.precio) pon(c, p.precio, x, y + ls.length * lh + baseEn(c, s.cue5, 35, 1.24), s.cue5, { z: 35, align, color: BLANCO });
      c.restore();
      // El número cae en la esquina de adentro.
      const alza = z * 0.8, yn = arr ? q.y + q.h - 26 - alza : q.y + 26, xn = izq ? q.x + q.w - 26 : q.x + 26;
      salta(s, 0.35 + i * 0.4, 0.8 + i * 0.4, izq ? xn - z * 0.3 : xn + z * 0.3, yn + alza / 2, 2.2, () => pon(c, String(i + 1), xn, yn + baseEn(c, n.f, z, 0.8), n.f, { z, em: n.em, align: izq ? 'right' : 'left', color: BLANCO }));
    });
    marcaAbajo(s, dia, 42, 500);
    llega(s, YA, 0, 0, () => pon(c, 'Contesta con el número', 1016, ALTO - 88 - 41 + baseEn(c, s.cue7, 34, 1.2), s.cue7, { z: 34, em: -0.02, align: 'right', color: dia.texto }));
    firmaDer(s, dia.texto, 46);
  },
  horno(s) {
    const { c, d, m } = s, { t, h, cl, a } = sobreLaFoto(s);
    foto(s, HUECOS_DATO.horno);
    velo(c, [[0, h], [37.5, h], [44, a(0.94)], [52, a(0.72)], [60, a(0.22)], [67, a(0)], [78, a(0)], [89, a(0.86)], [96, h], [100, h]]);
    const brasa = cl ? s.dia.acento : t.acento, late = enMovimiento(s) ? 1 + 0.35 * Math.sin((DURA - s.t) * 3.4) * (1 - tramo(s.t, 3.4, DURA)) : 1;
    redondo(c, 540, 700, 900, 420, [[0, conAlfa(brasa, (cl ? 0.16 : 0.26) * late)], [100, conAlfa(brasa, 0)]]);
    marca(s, t, 56, 64);
    // Las letras tiemblan con el calor: cada renglón de puntos se corre un poco, más mientras más abajo.
    const ls = enTres(`${enUnRenglon(d.frase).replace(/[.\s]+$/, '')} ${aLas(d.sale)}.`), y0 = m.ancha ? 178 : 160;
    const em = (x: string, i: number) => mide(c, x, i === ls.length - 1 ? s.disi : s.dis, 100, m.aire, m.palabra) / 100;
    const z = Math.min((m.ancha ? 560 : 590) / Math.max(3, ls.length) / 0.96, ...ls.map((x, i) => 952 / em(x, i))), y1 = y0 + ls.length * z * 0.96, desde = y0 + z * 0.7;
    const letras = capa(s, 'horno', (l) => ls.forEach((x, i) => pon(l.c, x, 64, y0 + (i + 1) * z * 0.96 - z * 0.16, i === ls.length - 1 ? l.disi : l.dis, { z, em: m.aire, palabra: m.palabra, color: i === ls.length - 1 ? t.acento : t.texto })));
    const k = letras.width / ANCHO, corre = enMovimiento(s) ? (DURA - s.t) * 5 : 0, paso = enMovimiento(s) ? Math.max(1, Math.round(2 * k)) : 1, fin = Math.min(letras.height, Math.ceil((y1 + z * 0.4) * k));
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (let p = Math.floor(y0 * k * 0.9); p < fin; p += paso) {
      const r = p / k, q = Math.max(0, Math.min(1.25, (r - desde) / (y1 - desde))), A = z * 0.02 * q * Math.sqrt(q);
      const x = A ? A * (Math.sin(r / 13 + corre) + 0.6 * Math.sin(r / 7.3 + 1.3 + corre * 1.6) + 0.5 * Math.sin(r / 29 + 0.6 + corre * 0.7)) : 0;
      c.drawImage(letras, 0, p, letras.width, paso, x * k, p, letras.width, paso);
    }
    c.restore();
    pie(s, t.texto, 100);
    firmaA(s, t.texto, 44, 64);
  },
  fechas(s) {
    const { c, d, f, m, dia, noche } = s, Y = 770, h = noche.fondo, a = (x: number) => conAlfa(h, x), clara = tonoDe(f.plato).luz > 112;
    // La foto se mueve despacio detrás del número.
    const corre = enMovimiento(s) ? 1 - salida(tramo(s.t, 0, DURA)) : 0, q = HUECOS_DATO.fechas;
    lleno(c, h);
    plato(s, { ...q, x: q.x + 110 * corre, y: q.y + 60 * corre, z: q.z * (1 + 0.16 * corre) });
    // Un papel oscuro con una foto oscura, o uno claro con una clara: por el número no se vería nada.
    if (s.p.oscura ? !clara : clara) {
      c.save();
      c.globalCompositeOperation = s.p.oscura ? 'screen' : 'multiply';
      c.fillStyle = s.p.oscura ? mezcla(dia.acento, '#000000', 0.45) : mezcla(dia.acento, '#FFFFFF', 0.38);
      c.fillRect(0, 0, ANCHO, Y);
      c.restore();
    }
    velo(c, [[0, a(0)], [60, a(0)], [74, a(0.62)], [94, a(0.96)], [100, a(0.96)]]);
    c.drawImage(capa(s, 'ventana', (l) => {
      const k = l.c, familia = familiaDe(s.carta.letra), n = letraDe(familia, m.cursiva && m.peso >= 700 ? 900 : m.peso), t = String(d.fecha.dia);
      k.fillStyle = dia.fondo;
      k.fillRect(0, 0, ANCHO, Y);
      k.font = n(400);
      aire(k, -12);
      const e = k.measureText(t), w = e.actualBoundingBoxRight + e.actualBoundingBoxLeft, alto = e.actualBoundingBoxAscent + e.actualBoundingBoxDescent, z = Math.min(972 / w, 536 / alto);
      k.font = n(400 * z);
      aire(k, -12 * z);
      k.globalCompositeOperation = 'destination-out';
      k.fillText(t, 54 + (972 - w * z) / 2 + e.actualBoundingBoxLeft * z, 190 + (536 - alto * z) / 2 + e.actualBoundingBoxAscent * z);
    }), 0, 0, ANCHO, ALTO);
    const zm = 60 * m.escala, wm = mide(c, d.fecha.mes, s.disi, zm, m.aire);
    marca(s, dia, 56, 64, false, 952 - wm - 36);
    pon(c, d.fecha.mes, 1016, 62 + baseEn(c, s.disi, zm, 0.98), s.disi, { z: zm, em: m.aire, align: 'right', color: dia.texto });
    llegaTitular(s, enBloque(s, { texto: BLANCO, acento: noche.acento }, enRenglones(d.frase, 2), { z: 122, w: 952, lh: 1.02, x: 64, bottom: 224, palabra: m.palabra }), -0.55, 0.9);
    llega(s, 1.5, 2.1, 26, () => pie(s, BLANCO, 100, undefined, d.fecha.accion));
    firmaA(s, BLANCO, 44, 64);
  },
  resena(s) {
    const { c, d, m, dia } = s, { x, y, r } = PLATO, van = rodeo(s), p = enMovimiento(s) ? salida(tramo(s.t, 0, 1.7)) : 1;
    lleno(c, dia.fondo);
    // El plato llega rodando hasta su lugar.
    c.save();
    c.translate(x + 150 * (1 - p), y);
    c.rotate(1.1 * (1 - p));
    sombra(c, `rgba(0,0,0,${s.p.oscura ? 0.6 : 0.2})`, 70, 24);
    c.fillStyle = dia.fondo;
    c.beginPath();
    c.arc(0, 0, r - 1, 0, 7);
    c.fill();
    sinSombra(c);
    platoRedondo(s, 0, 0, r, HUECOS_DATO.resena.z);
    c.restore();
    marca(s, dia, 56, 64);
    // La frase se escribe palabra por palabra; la primera parte ya se lee.
    const n = van.palabras.length, ya = Math.min(5, Math.ceil(n / 3)), paso = Math.min(0.17, 2.3 / Math.max(1, n - ya));
    van.palabras.forEach((q, i) => llega(s, i < ya ? YA : 0.25 + (i - ya) * paso, i < ya ? 0 : 0.5 + (i - ya) * paso, 14, () => pon(c, q.t, q.x, q.y, s.dis, { z: van.z, em: m.aire, color: q.suyo ? dia.acento : dia.texto })));
    llega(s, 2.7, 3.3, 24, () => {
      const que = [nombreDeCartel(d.plato.nombre, 22), d.plato.precio].filter(Boolean).join(', '), ls = parejo(c, que, s.cue7, 30, 340, 3), lh = 39, alto = (ls.length + 1) * lh, top = ALTO - 98 - alto;
      if (d.resena.estrellas) cincoEstrellas(c, 64, top - 46, dia.acento);
      pon(c, `Lo dijo ${d.resena.quien === 'Un cliente' ? 'un cliente' : d.resena.quien}`, 64, top + baseEn(c, s.cue5, 30, 1.3), s.cue5, { z: 30, color: dia.texto, w: 340 });
      ls.forEach((t, i) => pon(c, t, 64, top + (i + 1) * lh + baseEn(c, s.cue7, 30, 1.3), s.cue7, { z: 30, color: dia.texto }));
    });
    firmaA(s, dia.texto, 44, 64);
  },
  quedan(s) {
    const { c, d, m, dia, noche } = s, h = noche.fondo, a = (x: number) => conAlfa(h, x), n = d.quedan, van = cuadros(n), z = Math.max(22, Math.min(54, van[0].h * 0.17)), paso = Math.min(0.4, 2.6 / van.length);
    lleno(c, dia.fondo);
    marca(s, dia, 56, 64);
    // «Queda uno» si es un puyazo; las demás van en plural.
    enUna(s, dia, `${n === 1 && /^(El|Los)$/.test(d.plato.articulo) ? 'Queda uno' : loQueQueda(n)}.`, 184, m.ancha ? 180 : 156).pinta(s, 0);
    // Todas están desde el principio, a media luz; se van encendiendo al contarlas.
    const oscuras = enMovimiento(s) ? capa(s, 'porciones', (l) => van.forEach((q) => { plato(l, q); l.c.fillStyle = a(0.66); l.c.fillRect(q.x, q.y, q.w, q.h); })) : null;
    if (oscuras) c.drawImage(oscuras, 0, 0, ANCHO, ALTO);
    van.forEach((q, i) => {
      const e = enMovimiento(s) ? tramo(s.t, i * paso - 0.1, i * paso + 0.18) : 1;
      if (!e) return;
      c.save();
      c.globalAlpha = e;
      plato(s, { ...q, z: 1 + 0.1 * (1 - salida(e)) });
      const faltan = i === van.length - 1 ? n - MAX_PORCIONES : 0;
      if (faltan > 0) { c.fillStyle = a(0.6); c.fillRect(q.x, q.y, q.w, q.h); }
      mancha(c, q, q.x, q.y, z * 5, z * 4, [[0, a(0.85)], [100, a(0)]]);
      pon(c, faltan > 0 ? `+${faltan + 1}` : String(i + 1), q.x + z * 0.5, q.y + z * 0.28 + baseEn(c, s.dis, z * m.escala, 1.1), s.dis, { z: z * m.escala, em: m.aire, color: BLANCO });
      c.restore();
    });
    pie(s, dia.texto, 92, undefined, enUnRenglon(d.frase).replace(/\.$/, ''));
    firmaA(s, dia.texto, 38, 64);
  },
  hora(s) {
    const { c, d, f, m, dia, noche } = s, clara = !s.p.oscura, h = clara ? dia.fondo : noche.fondo, tinta = clara ? dia.texto : noche.texto, H = noche.fondo, a = (x: number) => conAlfa(H, x);
    const { desde, hasta, precio } = d.oferta, x1 = 286, x2 = 794, luz = tonoDe(f.plato).luz, q = HUECOS_DATO.hora, Y = 330;
    // Afuera de la franja, la misma foto en gris y apagada.
    c.drawImage(capa(s, 'apagada', (l) => {
      const k = l.c;
      plato(l, q);
      if (!clara && luz < 95) { k.globalCompositeOperation = 'lighter'; k.globalAlpha = 0.7; plato(l, q); k.globalAlpha = 1; }
      k.globalCompositeOperation = 'saturation';
      k.fillStyle = '#808080';
      k.fillRect(0, 0, ANCHO, ALTO);
      k.globalCompositeOperation = 'source-over';
      k.fillStyle = conAlfa(h, clara ? 0.7 : 0.58);
      k.fillRect(0, 0, ANCHO, ALTO);
    }), 0, 0, ANCHO, ALTO);
    // La franja recorre el día y se detiene en su hora.
    const dx = enMovimiento(s) ? -230 * (1 - salida(tramo(s.t, 0.15, 1.9))) : 0, a1 = x1 + dx, a2 = x2 + dx;
    c.save();
    sombra(c, `rgba(0,0,0,${clara ? 0.3 : 0.8})`, 110);
    c.fillStyle = H;
    c.fillRect(a1, 0, a2 - a1, ALTO);
    sinSombra(c);
    c.beginPath();
    c.rect(a1, 0, a2 - a1, ALTO);
    c.clip();
    plato(s, q);
    // Lo que se pide a esa hora casi siempre es una bebida en un lugar oscuro: que se le vea la luz.
    masLuz(s, q, luz < 95 ? 0.16 : 0.02);
    velo(c, [[0, a(0.74)], [20, a(0.62)], [37, a(0)], [57, a(0)], [72, a(0.72)], [92, a(0.88)], [100, a(0.88)]]);
    c.restore();
    if (!clara) { c.fillStyle = conAlfa(noche.texto, 0.5); c.fillRect(a1, 0, 2, ALTO); c.fillRect(a2 - 2, 0, 2, ALTO); }
    for (const t of reglaDelDia(desde, hasta, x1, x2)) {
      const dentro = t.x >= a1 - 1 && t.x <= a2 + 1;
      c.save();
      c.globalAlpha = dentro ? 1 : 0.6;
      c.fillStyle = dentro ? BLANCO : tinta;
      c.fillRect(t.x - (t.alta ? 2 : 1), Y, t.alta ? 4 : 2, t.alta ? 50 : 24);
      c.globalAlpha = 0.72;
      // La que quedaría a medias bajo la franja no se escribe.
      if (t.dice && (t.x < a1 - 26 || t.x > a2 + 26)) pon(c, t.dice, t.x, Y + 100, s.cue6, { z: 42, align: 'center', color: tinta });
      c.restore();
    }
    c.save();
    c.translate(dx, 0);
    enGrande(s, `De ${horaCorta(desde)} a ${horaCorta(hasta)}`, { x: 540, top: m.ancha ? 196 : 176, z: 150, w: 456, color: BLANCO });
    marca(s, clara ? { ...noche, texto: BLANCO } : noche, 50, undefined, false, 456);
    // De abajo hacia arriba: lo de antes, el precio y qué es.
    const antes = d.plato.precio, aireDebajo = m.cursiva ? 30 : 10, piso = ALTO - 150 - (antes ? 46 + aireDebajo : 0);
    if (antes) tachado(s, 'antes', antes, 540, ALTO - 150 - 46 + baseEn(c, s.cue5, 38, 1.2), 38, BLANCO);
    const zp = enGrande(s, precio, { x: 540, top: 0, z: 220, w: 456, color: noche.acento }, false), ls = parejo(c, nombreDeCartel(d.plato.nombre, 22), s.cue7, 40, 468, 2);
    enGrande(s, precio, { x: 540, top: piso - zp, z: 220, w: 456, color: noche.acento });
    ls.forEach((t, i) => pon(c, t, 540, piso - zp - (ls.length - i) * 44 + baseEn(c, s.cue7, 40, 1.1), s.cue7, { z: 40, em: -0.02, align: 'center', color: BLANCO }));
    pon(c, d.pie, 540, ALTO - 92 - 38 + baseEn(c, s.cue6, 32, 1.2), s.cue6, { z: 32, align: 'center', color: BLANCO, w: 456 });
    firmaA(s, BLANCO, 44);
    c.restore();
  },
  suma(s) {
    const { c, d, f, m, dia, noche } = s, H = noche.fondo, a = (x: number) => conAlfa(H, x), G = 12, R = 30, X = 656, W = 400, Y = 322, HH = 846;
    const combo = d.combo ?? { partes: [d.plato.nombre], precio: d.plato.precio, separado: '', deLaPrimera: true }, otras = f.otros.filter((x): x is Imagen => !!x), conFotos = otras.length > 0 && otras.length === combo.partes.length - 1;
    const primera = combo.deLaPrimera ? combo.partes[0] : '', resto = combo.deLaPrimera ? combo.partes.slice(1) : combo.partes, n = resto.length + 1;
    // Con muchas cosas, el precio conserva su lugar y las demás se reparten el resto.
    const alPrecio = Math.max(n > 3 ? 236 : 0, (HH - G * (n - 1)) / n), h = n > 1 ? (HH - alPrecio - G * (n - 1)) / (n - 1) : 0;
    const papel = s.p.oscura ? mezcla(dia.fondo, '#FFFFFF', 0.09) : s.carta.fondo2.toLowerCase() === dia.fondo.toLowerCase() ? mezcla(dia.fondo, dia.texto, 0.06) : s.carta.fondo2;
    lleno(c, dia.fondo);
    marca(s, dia, 56, 64);
    enUna(s, dia, d.frase, 146, m.ancha ? 170 : 150).pinta(s, 0);
    const nombre = (t: string, q: Marco, z: number, color: string, alCentro = false) => {
      const ls = parejo(c, nombreDeCartel(t, 24), s.cue7, z, q.w - 52, 2), alto = ls.length * z * 1.1, y = alCentro ? q.y + (q.h - alto) / 2 : q.y + q.h - 22 - alto;
      ls.forEach((x, i) => pon(c, x, q.x + 28, y + i * z * 1.1 + baseEn(c, s.cue7, z, 1.1), s.cue7, { z, em: -0.02, color }));
    };
    const conFoto = (t: string, im: Imagen | null, q: Marco, z: number) => {
      c.save();
      caja(c, q.x, q.y, q.w, q.h, R);
      c.clip();
      enMarco(s, im, q);
      if (t) { veloEn(c, q, [[0, a(0)], [52, a(0)], [100, a(0.88)]]); nombre(t, q, z, BLANCO); }
      c.restore();
    };
    conFoto(primera, null, { ...HUECOS_DATO.suma, z: cerca(s) }, 48);
    // Cada cosa entra a la caja y, al final, el precio.
    resto.forEach((t, i) => {
      const q: Marco = { x: X, y: Y + i * (h + G), w: W, h, z: 1 };
      salta(s, 0.35 + i * 0.5, 0.85 + i * 0.5, q.x + q.w / 2, q.y + q.h / 2, 0.7, () => {
        if (conFotos) { conFoto(t, otras[i], q, 36); return; }
        c.fillStyle = papel; caja(c, q.x, q.y, q.w, q.h, R); c.fill();
        nombre(t, q, 36, dia.texto, true);
      });
    });
    const q = { x: X, y: Y + HH - alPrecio, w: W, h: alPrecio };
    c.fillStyle = papel; caja(c, q.x, q.y, q.w, q.h, R); c.fill();
    salta(s, 0.5 + resto.length * 0.5, 1 + resto.length * 0.5, q.x + q.w / 2, q.y + q.h / 2, 0.5, () => {
      const aireDebajo = m.cursiva ? 28 : 12, abajo = combo.separado ? 40 + aireDebajo : 0, o = { x: q.x + W / 2, z: Math.min(200, (q.h - 24 - abajo) / numeros(s).k), w: 340, color: dia.acento };
      const z = enGrande(s, combo.precio, { ...o, top: 0 }, false), y = q.y + (q.h - z - abajo) / 2;
      enGrande(s, combo.precio, { ...o, top: y });
      if (combo.separado) tachado(s, 'por separado', combo.separado, q.x + W / 2, y + z + aireDebajo + baseEn(c, s.cue5, 33, 1.2), 33, dia.texto);
    });
    pon(c, dondePedir(s), 64, ALTO - 94 - 38 + baseEn(c, s.cue6, 32, 1.2), s.cue6, { z: 32, color: dia.texto, w: 952 });
    firmaA(s, dia.texto, 44, 64);
  },
  letrero(s) {
    const { c, m, d, dia, noche } = s, aviso = dice(s, 'letrero'), o = noche.fondo, osc = s.p.oscura, pared = mezcla(o, '#FFFFFF', osc ? 0.07 : 0.05), piso = mezcla(o, '#000000', 0.25);
    const luz = osc ? mezcla('#FFF4E2', dia.acento, 0.07) : mezcla(dia.fondo, '#FFFFFF', 0.3), tinta = osc ? dia.fondo : dia.texto, acento = queSeLea(osc ? mezcla(dia.acento, '#000000', 0.34) : dia.acento, luz), al = (x: number) => conAlfa(luz, x);
    const A = 348, B = 732, Y0 = 146, Y1 = 682, Z = 20;
    // La puerta se abre y la luz crece sobre el piso.
    const abre = enMovimiento(s) ? 0.42 + 0.58 * salida(tramo(s.t, 0.1, 2)) : 1;
    lleno(c, pared);
    c.save();
    c.globalAlpha = 0.4 + 0.6 * abre;
    redondo(c, 540, 430, 760, 620, [[0, al(0.34)], [55, al(0.1)], [100, al(0)]]);
    c.restore();
    degradado(c, Y1, ALTO, [[0, mezcla(piso, luz, 0.12)], [0.6, piso], [1, piso]]);
    /** Un haz sobre el piso, de orillas suaves: lo que se ve es su sombra. */
    const haz = (c: C, sube: number, medio: number, lejos: number, suave: number, color: string) => {
      const k = Math.abs(c.getTransform().a || 1), LEJOS = 4000;
      c.save();
      c.beginPath();
      c.rect(-200, Y1, ANCHO + 400, ALTO - Y1);
      c.clip();
      c.shadowColor = color;
      c.shadowBlur = suave * 2 * k;
      c.shadowOffsetX = LEJOS * k;
      c.fillStyle = '#000000';
      c.beginPath();
      c.moveTo(540 - medio - LEJOS, Y1 - sube);
      c.lineTo(540 + medio - LEJOS, Y1 - sube);
      c.lineTo(540 + lejos - LEJOS, 1400);
      c.lineTo(540 - lejos - LEJOS, 1400);
      c.closePath();
      c.fill();
      c.restore();
    };
    // En video se pinta una vez, angosta, y mientras la puerta se abre solo se estira a los lados.
    const suelo = (l: { c: C }) => { haz(l.c, 0, 198, 900, 26, al(0.4)); haz(l.c, 10, 192, 810, 5, luz); };
    if (enMovimiento(s)) {
      const ancho = (ANCHO / 0.8) * (0.8 + 0.2 * abre);
      c.drawImage(capa(s, 'suelo', (l) => { l.c.translate(540, 0); l.c.scale(0.8, 1); l.c.translate(-540, 0); suelo(l); }), (ANCHO - ancho) / 2, 0, ancho, ALTO);
    } else suelo(s);
    // Se apaga un poco al alejarse.
    degradado(c, 1165, 1400, [[0, conAlfa(mezcla(luz, o, 0.2), 0)], [1, conAlfa(mezcla(luz, o, 0.2), 0.9)]]);
    c.fillStyle = mezcla(luz, o, 0.42);
    c.fillRect(A - Z, Y0 - Z, B - A + 2 * Z, Y1 - Y0 + Z);
    const cara = (color: string, ...p: readonly (readonly [number, number])[]) => { c.fillStyle = color; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); };
    cara(mezcla(luz, o, 0.62), [A - Z, Y0 - Z], [B + Z, Y0 - Z], [B, Y0], [A, Y0]);
    cara(mezcla(luz, o, 0.3), [A - Z, Y0 - Z], [A, Y0], [A, Y1], [A - Z, Y1]);
    const q: Marco = { x: A, y: Y0, w: B - A, h: Y1 - Y0, z: cerca(s, 0.16) };
    c.save();
    c.beginPath();
    c.rect(q.x, q.y, q.w, q.h);
    c.clip();
    plato(s, q);
    masLuz(s, q, 0.08);
    veloEn(c, q, [[0, al(0.12)], [40, al(0)], [74, al(0)], [100, al(0.75)]]);
    if (abre < 1) {
      // La hoja, con su bisagra a la derecha: se va angostando hasta perderse.
      const w = q.w * (1 - abre) * 1.02, x = B - w, cae = 34 * salida(Math.min(1, abre));
      const g = c.createLinearGradient(x, 0, B, 0);
      g.addColorStop(0, mezcla(pared, luz, 0.3));
      g.addColorStop(1, mezcla(pared, luz, 0.1));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(B, Y0); c.lineTo(x, Y0 + cae); c.lineTo(x, Y1 - cae * 0.4); c.lineTo(B, Y1);
      c.closePath();
      c.fill();
    }
    c.restore();
    marca(s, noche, 34);
    // Dentro de la luz: la invitación y a qué hora.
    const ls = enRenglones(d.frase, 2), horas = horasDichas(aviso?.horas ?? []), zh = horas.length > 1 ? 44 : 50, lhh = zh * 1.24, LH = 0.98;
    const filas = ls.map((t, i) => {
      const suyo = i === ls.length - 1, fu = suyo ? s.disi : s.dis, z0 = (suyo ? 236 : 186) * m.escala, w = suyo ? 770 : 400;
      return { t, fu, suyo, z: z0 * Math.min(1, w / mide(c, t, fu, z0, m.aire, m.palabra)) };
    });
    const alto = filas.reduce((n, r) => n + r.z * LH, 0) + (horas.length ? 30 + horas.length * lhh : 0);
    let y = 716 + (ALTO - 128 - 716 - alto) / 2;
    filas.forEach((r, i) => {
      const base = y + baseEn(c, r.fu, r.z, LH);
      llega(s, i ? -0.3 : YA, i ? 0.7 : 0, 40, () => pon(c, r.t, 540, base, r.fu, { z: r.z, em: m.aire, palabra: m.palabra, align: 'center', color: r.suyo ? acento : tinta }));
      y += r.z * LH;
    });
    llega(s, 1.1, 1.8, 26, () => horas.forEach((t, i) => pon(c, t, 540, y + 30 + i * lhh + baseEn(c, s.cue7, zh, 1.24), s.cue7, { z: zh, em: -0.02, align: 'center', color: tinta, w: 860 })));
    firmaA(s, tinta, 44);
  },
};

/* ── Dónde va la foto, cuando depende de lo que dice ──────── */

let regla: C | null = null;
/** Un lienzo de un punto: solo para medir letras. */
function paraMedir(): C | null {
  if (!regla) regla = document.createElement('canvas').getContext('2d');
  return regla;
}

const MARCO: Partial<Record<ConDatoId, NonNullable<FormatoArt['marcoDe']>>> = {
  yaesta: (d, f) => {
    const c = paraMedir();
    return (c && muro(escena({ c, d, f: { ...f, plato: c.canvas }, t: DURA, alto: ALTO })).filas.find((r) => !r.de && r.pildora)?.pildora) ?? HUECOS_DATO.yaesta;
  },
  quedan: (d) => cuadros(d.quedan)[0],
};

const CON_NUMEROS: readonly NombreFamilia[] = ['geist', 'bodoni', 'archivo'];
const LETRAS: Partial<Record<ConDatoId, readonly NombreFamilia[]>> = { cual: CON_NUMEROS, hora: CON_NUMEROS, suma: CON_NUMEROS };

const art = (id: ConDatoId): FormatoArt => ({
  poster: 9, dura: DURA, letras: LETRAS[id] ?? ['geist'], marco: HUECOS_DATO[id], marcoDe: MARCO[id],
  draw: (l) => { if (l.f.plato) DIBUJO[id](escena(l)); },
});

export const DATO_ART: Record<ConDatoId, FormatoArt> = {
  yaesta: art('yaesta'), mitades: art('mitades'), cual: art('cual'), horno: art('horno'), fechas: art('fechas'), resena: art('resena'),
  quedan: art('quedan'), hora: art('hora'), suma: art('suma'), letrero: art('letrero'),
};
