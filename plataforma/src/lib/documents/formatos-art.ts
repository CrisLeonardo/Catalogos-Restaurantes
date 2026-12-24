/* ============================================================
   LOS DOCE FORMATOS, DIBUJADOS (SOLO CLIENTE)
   Plan 2026-12-23, etapa 1. Maqueta aprobada:
   docs/diseno/MAQUETA_ATRAE_CLIENTES_QUE_VENDE_2026-12-23.html
   ------------------------------------------------------------
   Cada formato es una función que pinta el cartel en el segundo `t` de su
   animación. El mismo dibujo da la imagen (el segundo `poster`), la
   miniatura y cada cuadro del video (`formatos-video.ts`): no hay una
   plantilla para cada cosa.

   Todos salen en dos tamaños: 1080 × 1920 para el estado y el video, y
   1080 × 1350 para la publicación. `v(estado, publicación)` escoge la
   medida: la publicación tiene su propio acomodo, no es el estado
   recortado.

   Lo que dicen sale de `lib/formatos-atrae.ts`. Aquí solo se dibuja.
   ============================================================ */

import { enFrase } from '@/lib/atrae-clientes';
import { dibujarHecho } from '@/lib/documents/marca-art';
import { FAMILIAS, type NombreFamilia } from '@/lib/documents/formatos-letras';
import { conMoneda, horaCorta, type DatosFormato, type FormatoId, type PlatoFormato } from '@/lib/formatos-atrae';

type C = CanvasRenderingContext2D;
type Letra = (size: number) => string;
export type Imagen = HTMLImageElement | HTMLCanvasElement;

export const ANCHO = 1080;
export const ALTO_ESTADO = 1920;
export const ALTO_PUBLICACION = 1350;

export interface FotosFormato { plato: Imagen; otros: (Imagen | null)[] }

interface Lienzo {
  c: C;
  d: DatosFormato;
  f: FotosFormato;
  /** Segundo de la animación. */
  t: number;
  alto: number;
  /** La medida del estado o la de la publicación. */
  v: (estado: number, publicacion: number) => number;
}

export interface FormatoArt {
  /** El segundo que se guarda como imagen. */
  poster: number;
  /** Cuánto dura la animación. */
  dura: number;
  letras: readonly NombreFamilia[];
  draw: (l: Lienzo) => void;
}

/* ── Movimiento ───────────────────────────────────────────── */

const limitar = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const tramo = (t: number, a: number, b: number) => limitar((t - a) / (b - a));
const salida = (x: number) => 1 - Math.pow(1 - x, 3);
const rebote = (x: number) => {
  const k = 1.7;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2);
};

/* ── Letras ───────────────────────────────────────────────── */

const letra = (familia: NombreFamilia, peso: number, cursiva = false): Letra =>
  (s) => `${cursiva ? 'italic ' : ''}${peso} ${s}px ${FAMILIAS[familia]()}`;

const L = {
  bowlby: letra('bowlby', 400),
  shri: letra('shrikhand', 400),
  anton: letra('anton', 400),
  slab: letra('slab', 400),
  old: letra('imprenta', 700),
  oldn: letra('imprenta', 400),
  oldi: letra('imprentaCursiva', 400, true),
  bungee: letra('bungee', 400),
  gotica: letra('gotica', 700),
  play: letra('playfair', 900),
  mono: letra('mono', 500),
  monob: letra('mono', 600),
  bodo: letra('bodoni', 700),
  bodon: letra('bodoni', 500),
  bodoi: letra('bodoni', 500, true),
  bri: letra('bricolage', 800),
  brim: letra('bricolage', 600),
  mano: letra('mano', 400),
  tiza: letra('tiza', 400),
} as const;

const PESOS: Record<NombreFamilia, readonly Letra[]> = {
  bowlby: [L.bowlby], shrikhand: [L.shri], anton: [L.anton], slab: [L.slab],
  imprenta: [L.old, L.oldn], imprentaCursiva: [L.oldi], bungee: [L.bungee], gotica: [L.gotica],
  playfair: [L.play], mono: [L.mono, L.monob], bodoni: [L.bodo, L.bodon, L.bodoi],
  bricolage: [L.bri, L.brim], mano: [L.mano], tiza: [L.tiza],
};

/** Espera las letras de un formato. Si una no llega, sale con la de respaldo: el cartel no se cae por la letra. */
async function cargarLetras(familias: readonly NombreFamilia[]): Promise<void> {
  const fuentes = [...new Set<NombreFamilia>([...familias, 'bricolage'])].flatMap((x) => PESOS[x]);
  await Promise.allSettled(fuentes.map((x) => document.fonts.load(x(60), 'AaÑñ¿¡Q0')));
}

/* ── Texto ────────────────────────────────────────────────── */

interface OpcionesTexto {
  align?: CanvasTextAlign;
  /** Se achica hasta caber en este ancho. */
  w?: number;
  borde?: [string, number];
  /** Color y desplazamiento de una sombra dura, como la del rótulo pintado. */
  sombra?: [string, number, number];
}

/** El mayor tamaño (hasta `max`) con el que `s` cabe en `w`. */
function talla(c: C, s: string, f: Letra, w: number, max: number): number {
  c.font = f(200);
  const m = c.measureText(s).width;
  return m > 0 ? Math.min(max, (200 * w) / m) : max;
}

function txt(c: C, s: string, x: number, y: number, f: Letra, size: number, color: string, o: OpcionesTexto = {}): number {
  c.save();
  const z = o.w ? talla(c, s, f, o.w, size) : size;
  c.font = f(z);
  c.textAlign = o.align ?? 'center';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  if (o.sombra) {
    const [cs, dx, dy] = o.sombra;
    c.fillStyle = cs;
    c.fillText(s, x + dx, y + dy);
    if (o.borde) { c.strokeStyle = cs; c.lineWidth = o.borde[1]; c.strokeText(s, x + dx, y + dy); }
  }
  if (o.borde) { c.strokeStyle = o.borde[0]; c.lineWidth = o.borde[1]; c.strokeText(s, x, y); }
  c.fillStyle = color;
  c.fillText(s, x, y);
  c.restore();
  return z;
}

function partir(c: C, s: string, f: Letra, size: number, w: number): string[] {
  c.font = f(size);
  const out: string[] = [];
  let a = '';
  for (const p of s.split(/\s+/).filter(Boolean)) {
    const q = a ? `${a} ${p}` : p;
    if (c.measureText(q).width <= w || !a) a = q;
    else { out.push(a); a = p; }
  }
  if (a) out.push(a);
  return out;
}

interface Nombre { ls: string[]; z: number; alto: number; lh: number; cap: number }

/** Un nombre en una o dos líneas: gana la que quede más grande dentro de `w` × `h`. */
function nombreEn(c: C, s: string, f: Letra, w: number, h: number, lh = 0.92, cap = 0.74): Nombre {
  const ps = s.split(' ');
  const candidatos = [[s], ...ps.slice(1).map((_, i) => [ps.slice(0, i + 1).join(' '), ps.slice(i + 1).join(' ')])];
  let mejor = { ls: [s], z: 0 };
  for (const ls of candidatos) {
    const z = Math.min(...ls.map((l) => talla(c, l, f, w, 9999)), h / ((ls.length - 1) * lh + cap));
    if (z > mejor.z) mejor = { ls, z };
  }
  return { ...mejor, alto: ((mejor.ls.length - 1) * lh + cap) * mejor.z, lh, cap };
}

function pintarNombre(c: C, n: Nombre, x: number, y: number, f: Letra, color: string, o: OpcionesTexto = {}) {
  n.ls.forEach((l, i) => txt(c, l, x, y + n.cap * n.z + i * n.lh * n.z, f, n.z, color, o));
}

/* ── Formas y foto ────────────────────────────────────────── */

/** Rectángulo redondeado (`arcTo`: sirve también donde no hay `roundRect`). */
function caja(c: C, x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number]) {
  const [a, b, e, g] = typeof r === 'number' ? [r, r, r, r] : r;
  c.beginPath();
  c.moveTo(x + a, y);
  c.arcTo(x + w, y, x + w, y + h, b);
  c.arcTo(x + w, y + h, x, y + h, e);
  c.arcTo(x, y + h, x, y, g);
  c.arcTo(x, y, x + w, y, a);
  c.closePath();
}

/** La foto llena el marco sin deformarse; `z` acerca y `fx`, `fy` dicen a qué punto. */
function cubrir(c: C, im: Imagen, x: number, y: number, w: number, h: number, z = 1, fx = 0.5, fy = 0.5) {
  const iw = im instanceof HTMLImageElement ? im.naturalWidth : im.width;
  const ih = im instanceof HTMLImageElement ? im.naturalHeight : im.height;
  const k = Math.max(w / iw, h / ih) * z, sw = w / k, sh = h / k;
  c.drawImage(im, limitar(fx * iw - sw / 2, 0, iw - sw), limitar(fy * ih - sh / 2, 0, ih - sh), sw, sh, x, y, w, h);
}

function disco(c: C, im: Imagen, x: number, y: number, r: number, z: number) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.clip();
  cubrir(c, im, x - r, y - r, 2 * r, 2 * r, z);
  c.restore();
}

function circulo(c: C, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

function estrella(c: C, x: number, y: number, r1: number, r2: number, n: number, giro = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = giro + (Math.PI * i) / n, r = i % 2 ? r2 : r1;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

function sombra(c: C, color: string, blur: number, dy = 0) {
  // El desenfoque no sigue la escala del lienzo: se ajusta a mano para que la miniatura se parezca.
  const k = c.getTransform().a || 1;
  c.shadowColor = color;
  c.shadowBlur = blur * Math.abs(k);
  c.shadowOffsetY = dy * Math.abs(k);
}
const sinSombra = (c: C) => { c.shadowColor = 'transparent'; };

let grano: HTMLCanvasElement | null = null;
/** Grano de papel impreso, apenas visible. */
function papel(c: C, alto: number, a = 0.08) {
  if (!grano) {
    grano = document.createElement('canvas');
    grano.width = grano.height = 256;
    const g = grano.getContext('2d')!;
    const im = g.createImageData(256, 256);
    let s = 7;
    for (let i = 0; i < im.data.length; i += 4) {
      s = (s * 16807) % 2147483647;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = s % 255;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  const patron = c.createPattern(grano, 'repeat');
  if (!patron) return;
  c.save();
  c.globalAlpha = a;
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = patron;
  c.fillRect(0, 0, ANCHO, alto);
  c.restore();
}

function degradado(c: C, y0: number, y1: number, pasos: readonly [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  pasos.forEach(([p, col]) => g.addColorStop(p, col));
  c.fillStyle = g;
  c.fillRect(0, y0, ANCHO, y1 - y0);
}

/** Cómo pedir y quién lo hizo: va en las doce, siempre abajo. */
function pie({ c, d, v }: Lienzo, color: string, y: number) {
  const hayPie = !!d.pie;
  if (hayPie) txt(c, d.pie, 540, y, L.brim, v(42, 40), color, { w: 940 });
  const base = y + (hayPie ? v(58, 52) : 20);
  c.save();
  c.globalAlpha = 0.8;
  if (d.gratisEn) txt(c, `hecho gratis en ${d.gratisEn}`, 540, base, L.brim, 32, color, { w: 900 });
  else dibujarHecho(c, 540, base, 28, color, FAMILIAS.bricolage());
  c.restore();
}

const may = (s: string) => s.toLocaleUpperCase('es');

/* ── Los doce ─────────────────────────────────────────────── */

const rotulo: FormatoArt = {
  poster: 9, dura: 4, letras: ['shrikhand', 'bowlby'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const ROJO = '#D91E18', AZUL = '#0B3FA8', yFoto = v(1200, 838), yToldo = v(290, 176);
    c.fillStyle = '#FFC914';
    c.fillRect(0, 0, ANCHO, alto);
    c.save();
    c.translate(540, yFoto - v(50, 30));
    c.fillStyle = '#FFD95A';
    for (let i = 0; i < 18; i++) {
      c.rotate(Math.PI / 9);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(1600, -140); c.lineTo(1600, 140); c.fill();
    }
    c.restore();
    c.fillStyle = AZUL;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(ANCHO, 0); c.lineTo(ANCHO, yToldo);
    for (let i = 0; i < 9; i++) c.arc(ANCHO - 60 - i * 120, yToldo, 60, 0, Math.PI);
    c.closePath(); c.fill();
    txt(c, d.restaurante, 540, v(250, 150), L.shri, v(130, 104), '#fff', { w: v(900, 820), sombra: [ROJO, 7, 7] });
    txt(c, 'hoy hay', 540, v(510, 330), L.shri, v(120, 84), ROJO);

    const hueco = v(260, 178), yn = v(555, 362);
    const n = nombreEn(c, may(d.plato.corto), L.bowlby, 960, hueco);
    c.save();
    c.beginPath(); c.rect(0, 0, ANCHO * salida(tramo(t, 0.2, 1.4)), alto); c.clip();
    pintarNombre(c, n, 540, yn + (hueco - n.alto) / 2, L.bowlby, ROJO, { borde: ['#fff', v(22, 18)], sombra: [AZUL, v(11, 9), v(13, 10)] });
    c.restore();

    const z = rebote(tramo(t, 1, 1.6)) * v(1, 0.7);
    c.save();
    c.translate(540, yFoto); c.scale(z, z);
    circulo(c, 0, 0, 372, ROJO); circulo(c, 0, 0, 350, '#fff'); disco(c, f.plato, 0, 0, 328, 1.12);
    c.restore();

    const p = rebote(tramo(t, 1.6, 2.1)) * v(1, 0.84);
    c.save();
    c.translate(v(862, 838), v(1400, 960)); c.scale(p, p); c.rotate(-0.16);
    c.fillStyle = AZUL; estrella(c, 8, 10, 210, 165, 16); c.fill();
    c.fillStyle = ROJO; estrella(c, 0, 0, 205, 160, 16); c.fill();
    const zp = talla(c, d.plato.precio, L.bowlby, 250, 130);
    txt(c, d.plato.precio, 0, zp * 0.35, L.bowlby, zp, '#fff');
    c.restore();

    txt(c, '¡Pase adelante!', 540, v(1712, 1186), L.shri, v(96, 78), AZUL, { w: 780 });
    papel(c, alto, 0.1);
    pie(l, AZUL, v(1806, 1258));
  },
};

const camioneta: FormatoArt = {
  poster: 9, dura: 4, letras: ['bungee', 'shrikhand', 'anton'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const G = v(1440, 948);
    c.fillStyle = '#12B0A8';
    c.fillRect(0, 0, ANCHO, alto);
    c.save();
    c.translate(0, G); c.scale(1, v(1, 0.72)); c.translate(0, -1440);
    c.fillStyle = '#0E9C95';
    c.beginPath(); c.moveTo(0, 900); c.lineTo(230, 420); c.lineTo(420, 760); c.lineTo(700, 300); c.lineTo(1080, 860); c.lineTo(1080, 1500); c.lineTo(0, 1500); c.fill();
    c.restore();
    c.fillStyle = '#2B2B30';
    c.fillRect(0, G, ANCHO, alto - G);
    c.fillStyle = '#FFC914';
    [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(540 + s * 455, G); c.lineTo(540 + s * 470, G); c.lineTo(540 + s * 610, alto); c.lineTo(540 + s * 570, alto); c.fill(); });

    const k = salida(tramo(t, 0, 1.3)), e = (0.25 + 0.75 * k) * v(1, 0.65);
    const brinco = t < 4 ? Math.sin(t * 22) * 5 * (1 - tramo(t, 1, 2.4)) : 0;
    c.save();
    c.translate(540, G); c.scale(e, e); c.translate(-540, -1440 + brinco);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(540, 1590, 470, 40, 0, 0, 7); c.fill();
    c.fillStyle = '#111'; caja(c, 120, 1420, 170, 170, 24); c.fill(); caja(c, 790, 1420, 170, 170, 24); c.fill();
    // Canastos en la parrilla del techo.
    ([[190, '#E2A24B', 190], [390, '#D94F30', 150], [555, '#5BA647', 170], [740, '#E2A24B', 150]] as const).forEach(([x, col, w]) => {
      c.fillStyle = col; caja(c, x, 205, w, 110, 26); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 6;
      for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + (w * i) / 5, 212); c.lineTo(x + (w * i) / 5, 310); c.stroke(); }
    });
    c.fillStyle = '#DADFE2'; caja(c, 150, 292, 780, 22, 10); c.fill();
    c.fillStyle = '#D3221C'; caja(c, 100, 310, 880, 1130, [120, 120, 40, 40]); c.fill();
    c.fillStyle = '#0C7A3E'; c.fillRect(100, 960, 880, 90);
    c.fillStyle = '#FFC914'; c.fillRect(100, 1050, 880, 26);
    c.fillStyle = '#fff'; c.fillRect(100, 934, 880, 26);
    for (let i = 0; i < 5; i++) circulo(c, 340 + i * 100, 345, 13, '#FFC914');
    // El rótulo de la ruta: el platillo.
    c.fillStyle = '#0B0B0D'; caja(c, 170, 375, 740, 150, 18); c.fill();
    c.strokeStyle = '#DADFE2'; c.lineWidth = 8; c.stroke();
    const ruta = may(d.plato.mini), zr = talla(c, ruta, L.bungee, 680, 120);
    txt(c, ruta, 540, 450 + zr * 0.36, L.bungee, zr, '#FFE23F');
    // El parabrisas.
    c.save();
    caja(c, 160, 560, 760, 350, 40); c.fillStyle = '#DADFE2'; c.fill();
    caja(c, 178, 578, 724, 314, 28); c.clip();
    cubrir(c, f.plato, 178, 650, 724, 242, 1);
    c.fillStyle = '#0B3FA8'; c.fillRect(178, 578, 724, 72);
    txt(c, d.restaurante, 540, 634, L.shri, 58, '#fff', { w: 680 });
    c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.moveTo(250, 650); c.lineTo(400, 650); c.lineTo(300, 892); c.lineTo(150, 892); c.fill();
    c.restore();
    c.fillStyle = '#DADFE2'; c.fillRect(532, 650, 16, 250);
    // La trompa.
    const gr = c.createLinearGradient(0, 1085, 0, 1370);
    gr.addColorStop(0, '#F7FAFB'); gr.addColorStop(0.5, '#9AA5AB'); gr.addColorStop(1, '#EEF2F4');
    c.fillStyle = gr; caja(c, 335, 1095, 410, 275, 36); c.fill();
    c.fillStyle = '#23262B';
    for (let i = 0; i < 7; i++) { caja(c, 365, 1118 + i * 34, 350, 17, 8); c.fill(); }
    const luz = t < 4 && t > 1.6 && Math.sin(t * 16) > 0;
    [215, 865].forEach((x) => {
      c.fillStyle = gr; c.beginPath(); c.arc(x, 1225, 82, 0, 7); c.fill();
      c.save();
      if (luz) sombra(c, '#FFF6B0', 90);
      circulo(c, x, 1225, 60, luz ? '#FFFDE8' : '#FFF3B8');
      c.restore();
      circulo(c, x, 1342, 24, '#FF9417');
    });
    c.fillStyle = gr; caja(c, 60, 1385, 960, 108, 30); c.fill();
    c.fillStyle = '#FFC914'; caja(c, 400, 1372, 280, 134, 16); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 7; c.stroke();
    const zp = talla(c, d.plato.precio, L.anton, 230, 106);
    txt(c, d.plato.precio, 540, 1439 + zp * 0.36, L.anton, zp, '#111');
    c.restore();

    txt(c, 'DIRECTO A TU MESA', 540, v(1665, 1132), L.bungee, v(74, 62), '#fff', { w: 900 });
    txt(c, 'súbase, hay lugar', 540, v(1738, 1190), L.shri, v(56, 48), '#FFC914');
    pie(l, '#fff', v(1812, 1264));
  },
};

const loteria: FormatoArt = {
  poster: 9, dura: 4, letras: ['imprenta', 'imprentaCursiva'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    c.fillStyle = '#C4122F';
    c.fillRect(0, 0, ANCHO, alto);
    c.save();
    c.globalAlpha = 0.12; c.fillStyle = '#000';
    for (let fila = -1; fila * 120 < alto; fila++) {
      for (let x = (Math.abs(fila) % 2) * 60; x < ANCHO + 60; x += 120) { c.save(); c.translate(x, fila * 120); c.rotate(0.785); c.fillRect(-26, -26, 52, 52); c.restore(); }
    }
    c.restore();

    const carta = (x: number, y: number, giro: number, foto: Imagen | null, num: number, p: PlatoFormato | undefined, esc = 1) => {
      c.save();
      c.translate(x, y); c.rotate(giro); c.scale(esc, esc);
      sombra(c, 'rgba(0,0,0,.45)', 40, 18);
      c.fillStyle = '#fff'; caja(c, -400, -620, 800, 1240, 34); c.fill();
      sinSombra(c);
      if (foto && p) {
        cubrir(c, foto, -362, -582, 724, 1000);
        c.fillStyle = '#fff'; c.fillRect(-359, -579, 150, 120);
        txt(c, String(num), -284, -486, L.old, 104, '#111', { w: 130 });
        txt(c, may(`${p.articulo} ${p.mini}`), 0, 548, L.old, 118, '#111', { w: 710 });
      } else {
        // Sin otro platillo con foto, la carta de atrás enseña su reverso.
        c.fillStyle = '#0B3FA8'; c.fillRect(-362, -582, 724, 1164);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 10;
        for (let i = -9; i < 10; i++) { c.save(); c.beginPath(); c.rect(-362, -582, 724, 1164); c.clip(); c.beginPath(); c.moveTo(i * 120 - 600, -600); c.lineTo(i * 120 + 600, 600); c.moveTo(i * 120 + 600, -600); c.lineTo(i * 120 - 600, 600); c.stroke(); c.restore(); }
      }
      c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(-362, -582, 724, foto && p ? 1000 : 1164);
      c.restore();
    };

    const a = salida(tramo(t, 0, 0.6)), b = salida(tramo(t, 0.2, 0.8)), e = salida(tramo(t, 0.5, 1.2));
    c.save();
    c.translate(540, v(880, 536)); c.scale(v(1, 0.7), v(1, 0.7)); c.translate(-540, -880);
    const abre = v(210, 330);
    carta(540 - abre * a, 900 + (1 - a) * 1500, -0.2, f.otros[0] ?? null, ((d.numero + 10) % 54) + 1, d.otros[0], 0.9);
    carta(540 + abre * b, 910 + (1 - b) * 1500, 0.17, f.otros[1] ?? null, ((d.numero + 3) % 54) + 1, d.otros[1], 0.9);
    carta(540, 880 + (1 - e) * 1600, -0.03, f.plato, d.numero, d.plato);
    // Los frijoles con que se marca.
    ([[250, 1180, 0.4], [800, 520, -0.5], [735, 1235, 0.9]] as const).forEach(([x, y, g], i) => {
      const k = tramo(t, 1.4 + i * 0.25, 1.7 + i * 0.25);
      if (!k) return;
      c.save();
      c.translate(x, y - (1 - k * k) * 500); c.rotate(g);
      sombra(c, 'rgba(0,0,0,.5)', 14, 8);
      c.fillStyle = '#4A1512'; c.beginPath(); c.ellipse(0, 0, 44, 29, 0, 0, 7); c.fill();
      sinSombra(c);
      c.fillStyle = '#7E332B'; c.beginPath(); c.ellipse(-10, -9, 17, 8, -0.3, 0, 7); c.fill();
      c.fillStyle = '#EBD9C4'; c.beginPath(); c.ellipse(4, 13, 11, 5, 0, 0, 7); c.fill();
      c.restore();
    });
    c.restore();

    txt(c, `«${d.frase}»`, 540, v(1640, 1098), L.oldi, v(66, 58), '#fff', { w: 920 });
    txt(c, '¿Ya te tocó?', 540, v(1718, 1170), L.old, v(58, 52), '#FFD84A');
    papel(c, alto, 0.08);
    pie(l, '#fff', v(1808, 1256));
  },
};

const recibo: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['mono'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    c.fillStyle = '#0B6B4B';
    c.fillRect(0, 0, ANCHO, alto);
    const yf = v(430, 236), rf = v(284, 186);
    c.save(); sombra(c, 'rgba(0,0,0,.35)', 40, 16); circulo(c, 540, yf, rf + 16, '#fff'); c.restore();
    disco(c, f.plato, 540, yf, rf, 1.12);

    const largo = 850, k = tramo(t, 0.3, 2.6), y0 = v(790, 478), esc = v(1, 0.84);
    // Sale a tirones, como de la impresora.
    const sale = 60 + (largo - 60) * (Math.floor(k * 14) / 14);
    const I = '#1B1C1E', cero = conMoneda(d.plato.precio, 0);
    c.save();
    c.beginPath(); c.rect(0, y0, ANCHO, alto); c.clip();
    c.translate(540, y0); c.scale(esc, esc); c.translate(-540, sale - largo);
    c.save();
    sombra(c, 'rgba(0,0,0,.4)', 30, 14);
    c.fillStyle = '#FDFDFB';
    c.beginPath(); c.moveTo(170, 0); c.lineTo(910, 0); c.lineTo(910, largo);
    for (let i = 0; i < 20; i++) c.lineTo(910 - 18.5 - i * 37, largo + (i % 2 ? 0 : 26));
    c.lineTo(170, largo); c.closePath(); c.fill();
    c.restore();
    const fila = (a: string, b: string, y: number, fuerte = false) => {
      const letraFila = fuerte ? L.monob : L.mono, s = fuerte ? 44 : 38;
      txt(c, b, 864, y, letraFila, s, I, { align: 'right' });
      c.font = letraFila(s);
      txt(c, a, 216, y, letraFila, s, I, { align: 'left', w: 620 - c.measureText(b).width });
    };
    const raya = (y: number) => {
      c.save(); c.strokeStyle = I; c.lineWidth = 4; c.setLineDash([14, 10]);
      c.beginPath(); c.moveTo(216, y); c.lineTo(864, y); c.stroke(); c.restore();
    };
    txt(c, may(d.restaurante), 540, 100, L.monob, 62, I, { w: 640 });
    txt(c, 'Hoy, a la hora del hambre', 540, 158, L.mono, 34, I);
    raya(200);
    fila(`1 ${may(d.plato.corto)}`, d.plato.precio, 268, true);
    fila('0 ollas que lavar', cero, 338);
    fila('0 filas en el súper', cero, 402);
    fila('0 «¿y qué cocino?»', cero, 466);
    raya(506);
    txt(c, 'TOTAL', 216, 592, L.monob, 62, I, { align: 'left' });
    txt(c, d.plato.precio, 864, 592, L.monob, 62, I, { align: 'right', w: 380 });
    txt(c, 'GRACIAS POR', 540, 706, L.monob, 78, I, { w: 640 });
    txt(c, 'NO COCINAR', 540, 790, L.monob, 78, I, { w: 640 });
    c.restore();

    // La ranura de la impresora, encima del papel.
    c.fillStyle = '#083F2D'; caja(c, 110, y0 - 50, 860, 72, 36); c.fill();
    c.fillStyle = '#041F16'; caja(c, 150, y0 - 20, 780, 22, 11); c.fill();
    pie(l, '#fff', v(1800, 1268));
  },
};

const quees: FormatoArt = {
  poster: 1.6, dura: 5.5, letras: ['bricolage'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const r = salida(tramo(t, 2.9, 4.1));
    const z = 2.15 - 1.15 * r - ((0.08 * Math.min(t, 2.9)) / 2.9) * (1 - r);
    cubrir(c, f.plato, 0, 0, ANCHO, alto, z);
    degradado(c, 0, v(760, 560), [[0, 'rgba(0,0,0,.72)'], [1, 'rgba(0,0,0,0)']]);
    degradado(c, v(1250, 820), alto, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.85)']]);
    if (r < 1) {
      c.save();
      c.globalAlpha = 1 - r;
      txt(c, '¿Qué es?', 540, v(430, 290), L.bri, 260, '#fff', { w: v(960, 860) });
      c.fillStyle = '#fff'; caja(c, 130, v(1520, 1036), 820, 140, 70); c.fill();
      txt(c, 'Responde con tu apuesta', 540, v(1610, 1126), L.bri, 60, '#111', { w: 720 });
      c.restore();
    }
    if (r > 0) {
      c.save();
      c.globalAlpha = r;
      txt(c, d.plato.nombre, 540, v(390, 260), L.bri, 170, '#fff', { w: 960 });
      txt(c, d.plato.precio, 540, v(1640, 1160), L.bri, 170, '#fff', { w: 800 });
      c.restore();
    }
    pie(l, '#fff', v(1790, 1262));
  },
};

const periodico: FormatoArt = {
  poster: 9, dura: 3.6, letras: ['gotica', 'imprenta', 'imprentaCursiva', 'playfair'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const N = '#1A1A1A', T = v(150, 34), fin = v(1690, 1204);
    c.fillStyle = '#3A3D42';
    c.fillRect(0, 0, ANCHO, alto);
    const k = salida(tramo(t, 0, 1.2));
    c.save();
    c.translate(540, alto / 2); c.rotate((1 - k) * -9 - 0.02 * k); c.scale(0.04 + 0.96 * k, 0.04 + 0.96 * k); c.translate(-540, -alto / 2);
    sombra(c, 'rgba(0,0,0,.6)', 50, 20);
    c.fillStyle = '#E7E6E1'; c.fillRect(44, T, 992, fin - T);
    sinSombra(c);
    txt(c, 'El Antojo', 540, T + v(180, 132), L.gotica, v(190, 140), N, { w: 880 });
    const yr = T + v(212, 158);
    c.fillStyle = N; c.fillRect(84, yr, 912, 5); c.fillRect(84, yr + 58, 912, 5);
    txt(c, may(d.restaurante), 90, yr + 44, L.old, 32, N, { align: 'left', w: 420 });
    txt(c, 'EDICIÓN DE HOY', 990, yr + 44, L.old, 32, N, { align: 'right' });

    const titular = `Vecinos dejan de cocinar: hoy hay ${enFrase(d.plato.nombre)}`;
    let z = v(132, 108), ls: string[];
    do { z -= 4; ls = partir(c, titular, L.play, z, 910); } while ((ls.length > 3 || ls.some((x) => c.measureText(x).width > 910)) && z > 56);
    ls = ls.slice(0, 4);
    const y1 = yr + 63 + z * 0.95;
    ls.forEach((x, i) => txt(c, x, 540, y1 + i * z * 1.02, L.play, z, N));
    const yFoto = y1 + (ls.length - 1) * z * 1.02 + 42, yFinFoto = v(1385, 990);
    cubrir(c, f.plato, 84, yFoto, 912, yFinFoto - yFoto, 1.02);
    txt(c, `${d.plato.nombre}, a ${d.plato.precio} en ${d.restaurante}.`, 90, yFinFoto + 44, L.oldi, 36, N, { align: 'left', w: 900 });

    if (v(1, 0)) {
      partir(c, 'Testigos aseguran que el olor se sentía desde la esquina. «Yo solo iba por el pan», dijo uno, ya sentado.', L.oldn, 33, 420)
        .slice(0, 5).forEach((x, i) => txt(c, x, 90, 1486 + i * 39, L.oldn, 33, N, { align: 'left' }));
      c.fillStyle = N; c.fillRect(540, 1456, 3, 200);
      c.strokeStyle = N; c.lineWidth = 5; c.strokeRect(570, 1460, 420, 192);
      txt(c, 'SE BUSCA', 780, 1534, L.play, 66, N, { w: 380 });
      txt(c, 'gente con hambre.', 780, 1582, L.old, 40, N, { w: 380 });
      txt(c, 'Preséntese hoy.', 780, 1626, L.oldi, 38, N, { w: 380 });
    } else {
      c.strokeStyle = N; c.lineWidth = 5; c.strokeRect(86, 1064, 908, 108);
      txt(c, 'SE BUSCA', 116, 1139, L.play, 64, N, { align: 'left' });
      txt(c, 'gente con hambre. Preséntese hoy.', 966, 1133, L.old, 40, N, { align: 'right', w: 470 });
    }
    c.restore();
    papel(c, alto, 0.14);
    pie(l, '#fff', v(1790, 1264));
  },
};

const revista: FormatoArt = {
  poster: 9, dura: 5, letras: ['bodoni'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    cubrir(c, f.plato, 0, 0, ANCHO, alto, 1.12 - 0.1 * salida(tramo(t, 0, 5)));
    degradado(c, 0, v(620, 460), [[0, 'rgba(8,6,5,.8)'], [1, 'rgba(8,6,5,0)']]);
    degradado(c, v(1080, 680), alto, [[0, 'rgba(8,6,5,0)'], [0.6, 'rgba(8,6,5,.8)'], [1, 'rgba(8,6,5,.95)']]);
    c.save();
    c.globalAlpha = salida(tramo(t, 0.2, 1.1));
    txt(c, d.restaurante, 540, v(360, 232), L.bodo, v(230, 190), '#fff', { w: 960 });
    c.restore();

    const b = salida(tramo(t, 0.8, 1.7));
    c.save();
    c.globalAlpha = b; c.translate(0, (1 - b) * 40);
    const n = nombreEn(c, d.plato.nombre, L.bodoi, 690, 260, 1.04, 0.8);
    const z = Math.min(n.z, v(150, 124));
    // Crece hacia arriba: el último renglón y la línea de abajo no se mueven.
    const yUlt = v(1590, 1096) - (d.linea ? 0 : -30);
    n.ls.forEach((x, i) => txt(c, x, 70, yUlt - (n.ls.length - 1 - i) * z * 1.04, L.bodoi, z, '#fff', { align: 'left' }));
    if (d.linea) txt(c, d.linea, 74, yUlt + v(78, 68), L.bodon, v(46, 42), '#EDE7DD', { align: 'left', w: 700 });
    // El código de barras del precio.
    const yb = v(1540, 1016);
    c.fillStyle = '#fff'; c.fillRect(800, yb, 210, 160);
    c.fillStyle = '#111';
    let x = 816, s = 11;
    while (x < 990) { s = (s * 73 + 41) % 97; const w = 2 + (s % 7); c.fillRect(x, yb + 12, w, 86); x += w + 3 + (s % 5); }
    txt(c, d.plato.precio, 905, yb + 148, L.bodo, 46, '#111', { w: 180 });
    c.restore();
    pie(l, '#fff', v(1800, 1262));
  },
};

const lucha: FormatoArt = {
  poster: 9, dura: 4, letras: ['slab', 'anton', 'shrikhand'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const N = '#121015', rival = d.otros[0] ?? d.plato, fotoRival = f.otros[0] ?? null;
    degradado(c, 0, alto, [[0, '#FFE23F'], [0.5, '#FF6A8B'], [1, '#2FB4F0']]);
    c.save();
    c.globalAlpha = 0.1; c.fillStyle = '#111'; c.beginPath();
    for (let fila = 0; fila * 26 < alto; fila++) for (let x = (fila % 2) * 13; x < ANCHO; x += 26) { c.moveTo(x + 4, fila * 26); c.arc(x, fila * 26, 4, 0, 7); }
    c.fill();
    c.restore();
    const yt = v(222, 124);
    txt(c, 'HOY · GRAN DUELO', 540, yt, L.slab, v(96, 82), N, { w: 960 });
    c.fillStyle = N; c.fillRect(60, yt + 28, 960, 12); c.fillRect(60, yt + 48, 960, 4);

    const a = salida(tramo(t, 0, 0.7)), b = salida(tramo(t, 0.15, 0.85)), golpe = tramo(t, 0.85, 1.25);
    const q = golpe > 0 && golpe < 1 ? Math.sin(golpe * 40) * 16 * (1 - golpe) : 0;
    const hn = v(280, 180), y1 = v(300, 192), f0 = v(620, 392), f1 = v(1200, 842), y2 = v(1240, 864);
    const n1 = nombreEn(c, may(d.plato.corto), L.anton, 960, hn, 1.02, 0.86), n2 = nombreEn(c, may(rival.corto), L.anton, 960, hn, 1.02, 0.86);
    c.save(); c.translate((a - 1) * 1200, 0); pintarNombre(c, n1, 540, y1 + (hn - n1.alto) / 2, L.anton, N); c.restore();
    c.save(); c.translate((1 - b) * 1200, 0); pintarNombre(c, n2, 540, y2 + (hn - n2.alto) / 2, L.anton, N); c.restore();
    c.save();
    c.translate(q, q / 2);
    c.save(); c.translate((a - 1) * 1200, 0);
    c.beginPath(); c.moveTo(0, f0); c.lineTo(690, f0); c.lineTo(390, f1); c.lineTo(0, f1); c.closePath(); c.clip();
    cubrir(c, f.plato, -60, f0, 700, f1 - f0, 1.08); c.restore();
    c.save(); c.translate((1 - b) * 1200, 0);
    c.beginPath(); c.moveTo(712, f0); c.lineTo(1080, f0); c.lineTo(1080, f1); c.lineTo(412, f1); c.closePath(); c.clip();
    if (fotoRival) cubrir(c, fotoRival, 440, f0, 700, f1 - f0, 1.08);
    else {
      // El retador sin foto sale enmascarado.
      c.fillStyle = N; c.fillRect(400, f0, 680, f1 - f0);
      const zi = (f1 - f0) * 0.8;
      txt(c, '?', 842, (f0 + f1) / 2 + zi * 0.36, L.shri, zi, '#FFE23F');
    }
    c.restore();
    const g = rebote(tramo(t, 0.8, 1.15)) * v(1, 0.82);
    c.save(); c.translate(550, (f0 + f1) / 2 + 5); c.scale(g, g); c.rotate(-0.14);
    c.fillStyle = '#FFE23F'; estrella(c, 0, 0, 205, 128, 14); c.fill(); c.lineWidth = 12; c.strokeStyle = N; c.stroke();
    txt(c, 'vs', 0, 45, L.shri, 170, N); c.restore();
    c.restore();

    ([[60, '1', d.plato.mini], [555, '2', rival.mini]] as const).forEach(([x, num, s], i) => {
      const e = rebote(tramo(t, 1.3 + i * 0.15, 1.7 + i * 0.15)) * v(1, 0.95);
      c.save();
      c.translate(x + 232, v(1640, 1128)); c.scale(e, e);
      c.fillStyle = N; caja(c, -232, -65, 465, 130, 20); c.fill();
      circulo(c, -160, 0, 46, '#FFE23F');
      txt(c, num, -160, 25, L.anton, 66, N);
      txt(c, s, -94, 20, L.brim, 56, '#fff', { align: 'left', w: 300 });
      c.restore();
    });
    papel(c, alto, 0.12);
    pie(l, N, v(1800, 1258));
  },
};

const pizarra: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['mano', 'tiza'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const T = '#F4F1E6', A = '#FFD84A', m = v(56, 38);
    c.fillStyle = '#9A6236';
    c.fillRect(0, 0, ANCHO, alto);
    c.save();
    c.globalAlpha = 0.25; c.strokeStyle = '#5E3517'; c.lineWidth = 3;
    for (let i = 0; i * 50 < alto; i++) { c.beginPath(); c.moveTo(0, i * 50 + Math.sin(i * 7) * 14); c.bezierCurveTo(300, i * 50 + 20, 700, i * 50 - 18, ANCHO, i * 50 + Math.cos(i * 5) * 12); c.stroke(); }
    c.restore();
    const g = c.createRadialGradient(540, alto * 0.42, 100, 540, alto * 0.47, alto * 0.63);
    g.addColorStop(0, '#2C5148'); g.addColorStop(1, '#17302A');
    c.save(); sombra(c, 'rgba(0,0,0,.5)', 30); c.fillStyle = g; c.fillRect(m, m, ANCHO - 2 * m, alto - 2 * m); c.restore();
    c.save();
    c.beginPath(); c.rect(m, m, ANCHO - 2 * m, alto - 2 * m); c.clip();
    c.globalAlpha = 0.05; c.fillStyle = '#fff'; c.translate(540, alto * 0.47); c.rotate(-0.2);
    for (let i = 0; i < 7; i++) c.fillRect(-460, -620 + i * 190, 920, 80);
    c.restore();

    txt(c, d.restaurante, 540, v(235, 134), L.mano, v(74, 58), A, { w: 850 });
    let yLinea: number;
    if (v(1, 0)) {
      txt(c, 'Almuerzo', 540, 400, L.tiza, 175, T, { w: 850 });
      txt(c, 'de hoy', 540, 545, L.tiza, 140, T);
      yLinea = 592;
    } else {
      txt(c, 'Almuerzo de hoy', 540, 252, L.tiza, 130, T, { w: 880 });
      yLinea = 292;
    }
    c.save();
    c.strokeStyle = A; c.lineWidth = v(9, 7); c.lineCap = 'round'; c.setLineDash([2, 3]);
    c.beginPath(); c.moveTo(250, yLinea); c.bezierCurveTo(400, yLinea - 22, 620, yLinea + 28, 830, yLinea - 4); c.stroke();
    c.restore();

    [d.plato, ...d.otros].slice(0, 3).forEach((p, i) => {
      const y = v(720, 398) + i * v(125, 94), k = tramo(t, 0.4 + i * 0.7, 1 + i * 0.7);
      c.save();
      c.beginPath(); c.rect(90, y - 90, 900 * k, 130); c.clip();
      txt(c, p.corto, 120, y, L.mano, v(84, 74), T, { align: 'left', w: 640 });
      txt(c, p.precio, 960, y, L.mano, v(88, 78), A, { align: 'right', w: 190 });
      c.restore();
    });
    if (d.nota) txt(c, d.nota, 540, v(1095, 678), L.mano, v(60, 52), T, { w: 820 });

    const k = rebote(tramo(t, 2.6, 3.1)) * v(1, 0.84);
    c.save();
    c.translate(540, v(1395, 922)); c.rotate(-0.045 * Math.min(k, 1)); c.scale(k, k);
    sombra(c, 'rgba(0,0,0,.45)', 30, 14);
    c.fillStyle = '#fff'; c.fillRect(-300, -235, 600, 470);
    sinSombra(c);
    cubrir(c, f.plato, -276, -211, 552, 380, 1.02);
    txt(c, d.plato.corto, 0, 214, L.mano, 44, '#26332F', { w: 520 });
    c.fillStyle = 'rgba(255,240,190,.85)'; c.rotate(-0.06); c.fillRect(-85, -262, 170, 50);
    c.restore();
    papel(c, alto, 0.1);
    pie(l, T, v(1745, 1216));
  },
};

const quedan: FormatoArt = {
  poster: 9, dura: 3.6, letras: ['anton', 'bowlby'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const N = '#14170A', uno = d.quedan === 1, hn = v(860, 600), yn = v(895, 600);
    c.fillStyle = '#DDF11F';
    c.fillRect(0, 0, ANCHO, alto);
    txt(c, uno ? 'QUEDA' : 'QUEDAN', 540, v(420, 262), L.anton, v(330, 236), N, { w: 940 });
    // Cuenta hacia atrás hasta el número de verdad.
    const paso = Math.min(4, Math.max(0, Math.floor((t - 0.3) / 0.45)));
    const num = String(d.quedan + 4 - paso), z = talla(c, num, L.bowlby, 960, v(1060, 740));
    const esc = paso < 4 ? 1 : 1 + 0.06 * (1 - salida(tramo(t, 2.1, 2.5)));
    const m = document.createElement('canvas');
    m.width = ANCHO; m.height = hn;
    const mc = m.getContext('2d')!;
    txt(mc, num, 540, hn / 2 + z * 0.37, L.bowlby, z, '#000');
    mc.globalCompositeOperation = 'source-in';
    cubrir(mc, f.plato, 0, (hn - ANCHO) / 2, ANCHO, ANCHO, 1);
    c.save(); c.translate(540, yn); c.scale(esc, esc); c.drawImage(m, -540, -hn / 2); c.restore();

    const n = nombreEn(c, `${uno ? 'PORCIÓN' : 'PORCIONES'} DE ${may(d.plato.corto)}`, L.anton, 940, v(230, 170), 1.12, 0.86);
    pintarNombre(c, n, 540, v(1345, 900) + (v(230, 170) - n.alto) / 2, L.anton, N);
    txt(c, uno ? 'Cuando se acaba, se acabó.' : 'Cuando se acaban, se acaban.', 540, v(1665, 1166), L.brim, v(56, 50), N, { w: 900 });
    pie(l, N, v(1800, 1258));
  },
};

const hora: FormatoArt = {
  poster: 9, dura: 4, letras: ['bricolage'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    const Y = '#FFD23F', MORADO = '#231A6B', LILA = '#B9B2F2', { desde, hasta, precio } = d.oferta;
    c.fillStyle = MORADO;
    c.fillRect(0, 0, ANCHO, alto);
    txt(c, `De ${horaCorta(desde)} a ${horaCorta(hasta)}`, 540, v(370, 212), L.bri, v(270, 196), Y, { w: 960 });

    const k = salida(tramo(t, 0.2, 1.5)), an = (h: number) => -Math.PI / 2 + (h * Math.PI) / 6;
    const largo = limitar(hasta - desde, 0.5, 11), h0 = desde % 12;
    c.save();
    c.translate(540, v(890, 590)); c.scale(v(1, 0.76), v(1, 0.76));
    circulo(c, 0, 0, 426, '#17104D');
    c.fillStyle = Y; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 450, an(h0 - 0.4), an(h0 - 0.4 + (largo + 0.8) * k)); c.closePath(); c.fill();
    for (let h = 0; h < 12; h++) {
      const a = an(h), dentro = (h - h0 + 12) % 12 <= largo;
      txt(c, String(h || 12), Math.cos(a) * 374, Math.sin(a) * 374 + 22, L.bri, 60, dentro ? MORADO : LILA);
    }
    circulo(c, 0, 0, 322, '#fff'); disco(c, f.plato, 0, 0, 306, 1.12);
    const cubierto = (g: number, cuchillo: boolean) => {
      c.save();
      c.rotate(g + Math.PI / 2); sombra(c, 'rgba(0,0,0,.6)', 22, 8);
      c.fillStyle = '#fff'; caja(c, -13, -120, 26, 200, 13); c.fill();
      if (cuchillo) { c.beginPath(); c.moveTo(-15, -110); c.lineTo(-15, -300); c.quadraticCurveTo(36, -270, 30, -110); c.closePath(); c.fill(); }
      else { caja(c, -36, -190, 72, 82, [8, 8, 36, 36]); c.fill(); [-36, -9, 18].forEach((q) => { caja(c, q, -290, 18, 116, 9); c.fill(); }); }
      c.restore();
    };
    cubierto(an((h0 + largo) * k), true); cubierto(an(h0 * k), false);
    circulo(c, 0, 0, 26, Y);
    c.restore();

    txt(c, d.plato.corto, 540, v(1450, 1030), L.bri, v(120, 92), '#fff', { w: 940 });
    const p = rebote(tramo(t, 1.5, 2)) * v(1, 0.78);
    c.save();
    c.translate(540, v(1600, 1146)); c.scale(p, p);
    c.font = L.bri(170); const w1 = c.measureText(precio).width;
    c.font = L.brim(84); const w2 = c.measureText(d.plato.precio).width;
    const cabe = Math.min(1, 940 / (w1 + w2 + 50)), x0 = -(w1 + w2 + 50) / 2;
    c.scale(cabe, cabe);
    txt(c, precio, x0, 50, L.bri, 170, Y, { align: 'left' });
    txt(c, d.plato.precio, x0 + w1 + 50, 50, L.brim, 84, LILA, { align: 'left' });
    c.fillStyle = LILA; c.fillRect(x0 + w1 + 42, 18, w2 + 16, 8);
    c.restore();
    pie(l, '#fff', v(1796, 1262));
  },
};

const servilleta: FormatoArt = {
  poster: 9, dura: 5, letras: ['mano'],
  draw(l) {
    const { c, d, f, t, alto, v } = l;
    c.fillStyle = '#F6F6F4';
    c.fillRect(0, 0, ANCHO, alto);
    c.fillStyle = 'rgba(30,86,176,.62)';
    for (let i = 0; i < 9; i += 2) c.fillRect(i * 135 - 67, 0, 135, alto);
    for (let i = 0; i * 135 - 67 < alto; i += 2) c.fillRect(0, i * 135 - 67, ANCHO, 135);

    const px = v(760, 800), py = v(1390, 926), r = v(370, 272);
    c.save(); sombra(c, 'rgba(0,0,0,.4)', 40, 18); circulo(c, px, py, r, '#fff'); c.restore();
    c.strokeStyle = '#DDE0E4'; c.lineWidth = 5; c.beginPath(); c.arc(px, py, r * 0.92, 0, 7); c.stroke();
    disco(c, f.plato, px, py, r * 0.81, 1.15);

    c.save();
    c.translate(v(500, 446), v(690, 436)); c.rotate(-0.05); c.scale(v(1, 0.8), v(1, 0.8));
    sombra(c, 'rgba(0,0,0,.3)', 34, 14);
    c.fillStyle = '#FEFEFC'; c.fillRect(-420, -470, 840, 860);
    sinSombra(c);
    c.strokeStyle = '#E6E6E0'; c.lineWidth = 4;
    for (let i = 0; i < 3; i++) c.strokeRect(-392 + i * 11, -442 + i * 11, 784 - i * 22, 804 - i * 22);
    c.strokeStyle = '#EFEFEA'; c.beginPath(); c.moveTo(0, -470); c.lineTo(0, 390); c.stroke();
    const TINTA = '#1B3FA0', dicho = `«${d.resena.texto}»`;
    let z = 168, ls: string[];
    do { z -= 4; ls = partir(c, dicho, L.mano, z, 690); } while ((ls.length * z * 1.02 > 470 || ls.some((x) => c.measureText(x).width > 700)) && z > 44);
    // Se escribe letra por letra.
    let letras = t > 2.8 ? Infinity : Math.floor(tramo(t, 0.3, 2.8) * dicho.length);
    ls.forEach((x, i) => {
      const s = x.slice(0, Math.max(0, letras));
      letras -= x.length + 1;
      if (s) txt(c, s, -345, -400 + z * 0.9 + i * z * 1.02, L.mano, z, TINTA, { align: 'left' });
    });
    const q = tramo(t, 2.8, 3.4);
    c.save();
    c.globalAlpha = q;
    txt(c, `— ${d.resena.quien}`, -345, 262, L.mano, 76, TINTA, { align: 'left', w: 520 });
    c.restore();
    c.restore();
    c.fillStyle = '#123A86'; c.fillRect(0, v(1735, 1200), ANCHO, alto);
    pie(l, '#fff', v(1814, 1266));
  },
};

export const FORMATOS_ART: Record<FormatoId, FormatoArt> = {
  rotulo, camioneta, loteria, recibo, quees, periodico, revista, lucha, pizarra, quedan, hora, servilleta,
};

/* ── Lo que usa la pantalla ───────────────────────────────── */

export async function prepararFormato(id: FormatoId): Promise<void> {
  await cargarLetras(FORMATOS_ART[id].letras);
}

/**
 * Pinta el formato en el lienzo dado, al tamaño que tenga (la miniatura es el
 * mismo dibujo, más chico). `alto` es el de la pieza: estado o publicación.
 */
export function pintarFormato(canvas: HTMLCanvasElement, id: FormatoId, d: DatosFormato, f: FotosFormato, alto: number, t?: number): void {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('canvas');
  const art = FORMATOS_ART[id];
  c.setTransform(canvas.width / ANCHO, 0, 0, canvas.height / alto, 0, 0);
  c.clearRect(0, 0, ANCHO, alto);
  c.save();
  art.draw({ c, d, f, alto, t: t ?? art.poster, v: (estado, publicacion) => (alto === ALTO_ESTADO ? estado : publicacion) });
  c.restore();
}

/** La pieza terminada, al tamaño del archivo que se comparte. */
export async function dibujarFormato(id: FormatoId, d: DatosFormato, f: FotosFormato, alto: number): Promise<HTMLCanvasElement> {
  await prepararFormato(id);
  const canvas = document.createElement('canvas');
  canvas.width = ANCHO;
  canvas.height = alto;
  pintarFormato(canvas, id, d, f, alto);
  return canvas;
}
