/* ============================================================
   LOS CARTELES DONDE MANDA LA FOTO (SOLO CLIENTE)
   Auditoría 2026-12-25, etapa 1 (maqueta aprobada).
   ------------------------------------------------------------
   En redondo, Ya está, Dos palabras y La mordida. Ninguno imita un objeto:
   el platillo se ve grande, una frase que le queda y, siempre en el mismo
   lugar, cuánto cuesta y cómo pedirlo.

   El color sale de la foto o lo escoge el dueño (`lib/colores-atrae.ts`), el
   precio se puede quitar y el logo va junto al nombre si lo hay.
   ============================================================ */

import { coloresDe, type Colores, type ConColor } from '@/lib/colores-atrae';
import { tonoDe } from '@/lib/documents/foto-luz';
import { FAMILIAS } from '@/lib/documents/formatos-letras';
import {
  ANCHO, caja, comoPedir, degradado, L, limitar, may, nombreEn, partir, plato, platoRedondo, rebote, salida, talla, tamano, tramo, txt,
  type C, type FormatoArt, type Letra, type Lienzo,
} from '@/lib/documents/formatos-pincel';
import { anchoHecho, dibujarHecho } from '@/lib/documents/marca-art';
import { renglones } from '@/lib/frases-atrae';

const colores = (id: ConColor, { d, f }: Lienzo): Colores =>
  coloresDe(id, { tono: d.tono, marca: d.marca, foto: tonoDe(f.plato), tipo: d.tipo, deNoche: d.comida === 'cena' });

/* ── Lo que repiten los cuatro ────────────────────────────── */

/** «hecho con leogin» apoyado a la derecha; en /antojo dice dónde se hacen gratis. Devuelve dónde empieza. */
function firma({ c, d }: Lienzo, x: number, base: number, color: string): number {
  const texto = d.gratisEn ? `hecho gratis en ${d.gratisEn}` : '';
  c.save();
  c.globalAlpha *= 0.72;
  let ancho: number;
  if (texto) {
    c.font = L.geist(26);
    ancho = c.measureText(texto).width;
    txt(c, texto, x, base, L.geist, 26, color, { align: 'right' });
  } else {
    ancho = anchoHecho(c, 25, FAMILIAS.geist());
    dibujarHecho(c, x - ancho / 2, base, 25, color, FAMILIAS.geist());
  }
  c.restore();
  return x - ancho;
}

/** El logo en un círculo blanco. Devuelve cuánto corre lo que va al lado; 0 si no hay. */
function logo({ c, f }: Lienzo, x: number, y: number, d: number): number {
  if (!f.logo) return 0;
  const [w, h] = tamano(f.logo), r = w / h || 1, lado = d * 0.76;
  c.save();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(x + d / 2, y + d / 2, d / 2, 0, 7);
  c.fill();
  c.clip();
  const lw = r >= 1 ? lado : lado * r, lh = r >= 1 ? lado / r : lado;
  c.drawImage(f.logo, x + (d - lw) / 2, y + (d - lh) / 2, lw, lh);
  c.restore();
  return d + 20;
}

/** Cómo pedir en un renglón: en la publicación, la dirección y cómo se entrega; en el estado, que respondan. */
const pedir = (l: Lienzo): string => (l.v(1, 0) || !l.d.entrega || !l.d.pie ? comoPedir(l) : `${l.d.pie} · ${l.d.entrega.toLocaleLowerCase('es')}`);

/** Un nombre en uno o dos renglones, apoyado en `y`: si no cabe, crece hacia arriba antes que achicarse. */
function nombreAbajo(c: C, s: string, f: Letra, x: number, y: number, w: number, size: number, color: string, align: 'left' | 'right' = 'left'): void {
  const uno = talla(c, s, f, w, size);
  if (uno >= size * 0.72 || !s.includes(' ')) { txt(c, s, x, y, f, uno, color, { align }); return; }
  const n = nombreEn(c, s, f, w, size * 1.5, 1.06), z = Math.min(n.z, size * 0.74);
  n.ls.forEach((t, i) => txt(c, t, x, y - (n.ls.length - 1 - i) * z * 1.06, f, z, color, { align }));
}

/** El grado mayor (hasta `max`) con el que todos los renglones caben en su ancho. */
const tallaDe = (c: C, ls: readonly string[], f: Letra, w: (i: number) => number, max: number): number =>
  Math.min(max, ...ls.map((x, i) => talla(c, x, f, w(i), max)));

/* ── En redondo ───────────────────────────────────────────── */

/** Texto sobre una circunferencia, siempre derecho: arriba pasa por encima del plato y abajo por debajo. */
function enArco(c: C, s: string, cx: number, cy: number, r: number, f: Letra, size: number, color: string, arriba: boolean, k: number) {
  c.save();
  c.font = f(size);
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  // Cada letra se pone donde caería en un renglón seguido: así respeta su espacio con la de al lado.
  const hasta = (i: number) => c.measureText(s.slice(0, i)).width;
  const total = hasta(s.length), visibles = Math.ceil(s.length * k);
  for (let i = 0; i < visibles; i++) {
    const letra = s[i];
    if (letra === ' ') continue;
    const medio = (hasta(i + 1) + hasta(i + 1) - c.measureText(letra).width) / 2;
    const a = (medio - total / 2) / r;
    c.save();
    c.translate(cx, cy);
    c.rotate(arriba ? a : -a);
    c.fillText(letra, 0, arriba ? -r : r);
    c.restore();
  }
  c.restore();
}

const ABRE = 2.72;   // radianes: más larga, la frase se saldría por los lados

const redondo: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['fraunces', 'geist'],
  marco: (v) => ({ x: 540 - 392, y: v(850, 556) - 392, w: 784, h: 784, z: 1.08, redondo: true }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('redondo', l), cy = v(850, 556);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    const e = salida(tramo(t, 0, 1.1));
    platoRedondo(l, 540, cy, 392 * (0.86 + 0.14 * e), 1.08 + 0.14 * (1 - salida(tramo(t, 0, 4.5))));

    const [a = '', b = ''] = renglones(d.frase, 2);
    c.font = L.frau(200);
    const mide = (s: string) => Math.max(1, c.measureText(s).width / 200);
    const z = Math.min(112, (ABRE * 430) / mide(a), b ? (ABRE * 492) / mide(b) : 112);
    c.save();
    c.translate(540, cy); c.rotate((1 - salida(tramo(t, 0.2, 2))) * -0.5); c.translate(-540, -cy);
    enArco(c, a, 540, cy, 430, L.frau, z, p.tinta, true, tramo(t, 0.3, 1.3));
    if (b) enArco(c, b, 540, cy, 414 + z * 0.7, L.frau, z, p.tinta, false, tramo(t, 1, 1.9));
    c.restore();

    const y = v(570, 0);
    c.save();
    c.globalAlpha = salida(tramo(t, 1.6, 2.3));
    let ancho = 940;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1010, 1184 + y, L.frau, 78, p.acento, { align: 'right', w: 300 }); c.font = L.frau(zp); ancho -= c.measureText(d.plato.precio).width + 40; }
    nombreAbajo(c, d.plato.nombre, L.frau, 70, 1184 + y, ancho, 78, p.tinta);
    const x = 70 + logo(l, 70, 1218 + y, 88);
    nombreAbajo(c, d.restaurante, L.geistb, x, 1255 + y, 1010 - x - (d.entrega && !v(1, 0) ? 400 : 0), 34, p.tinta);
    c.globalAlpha *= 0.86;
    const fin = firma(l, 1010, 1300 + y, p.tinta);
    txt(c, comoPedir(l), x, 1300 + y, v(L.geistb, L.geist), v(36, 30), p.tinta, { align: 'left', w: fin - x - 24 });
    if (d.entrega && !v(1, 0)) txt(c, d.entrega, 1010, 1254 + y, L.geist, 30, p.tinta, { align: 'right', w: 380 });
    c.restore();
  },
};

/* ── Ya está ──────────────────────────────────────────────── */

const yaesta: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['caprasimo', 'bricolage', 'geist'],
  marco: (v) => ({ x: 0, y: v(960, 640), w: ANCHO, h: v(780, 582), z: 1.02 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('yaesta', l);
    const foto = yaesta.marco(v), yFoto = foto.y, barra = v(180, 128), yBarra = alto - barra;
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...foto, z: foto.z + 0.1 * (1 - salida(tramo(t, 0, 4.5))) });
    // El color termina en onda sobre la foto, como un mantel.
    const o = yFoto - 40;
    c.fillStyle = p.fondo;
    c.beginPath();
    c.moveTo(0, o - 4); c.lineTo(ANCHO, o - 4); c.lineTo(ANCHO, o + 44);
    c.bezierCurveTo(980, o + 74, 900, o + 30, 780, o + 48);
    c.bezierCurveTo(640, o + 70, 560, o + 26, 420, o + 50);
    c.bezierCurveTo(290, o + 72, 190, o + 34, 0, o + 62);
    c.closePath(); c.fill();

    const y0 = v(170, 40), titulo = renglones(d.frase, 2), z = tallaDe(c, titulo, L.capra, () => 968, v(186, 158));
    const alt = v(330, 288), paso = z * 0.9, yt = y0 + (alt - paso * (titulo.length - 1) - z * 0.72) / 2 + z * 0.72;
    titulo.forEach((x, i) => {
      const e = salida(tramo(t, 0.05 + i * 0.2, 0.65 + i * 0.2));
      c.save();
      c.globalAlpha = e; c.translate((1 - e) * -60, 0);
      txt(c, x, 56, yt + i * paso, L.capra, z, p.acento, { align: 'left' });
      c.restore();
    });

    [d.plato, ...d.otros].slice(0, 3).forEach((x, i) => {
      const y = v(612, 424) + i * v(104, 74), s = v(62, 52), e = salida(tramo(t, 0.8 + i * 0.45, 1.4 + i * 0.45));
      c.save();
      c.beginPath(); c.rect(50, y - 80, 990 * e, 110); c.clip();
      let fin = 1020;
      if (x.precio) { c.font = L.bri(s); fin -= c.measureText(x.precio).width; txt(c, x.precio, 1020, y, L.bri, s, p.tinta, { align: 'right' }); }
      const zn = txt(c, x.corto, 60, y, L.bri, s, p.tinta, { align: 'left', w: fin - 60 - (x.precio ? 90 : 0) });
      if (x.precio) {
        c.font = L.bri(zn);
        const ini = 60 + c.measureText(x.corto).width + 20;
        c.globalAlpha = 0.5; c.fillStyle = p.tinta;
        for (let q = fin - 24; q > ini; q -= 15) { c.beginPath(); c.arc(q, y - 5, 3.4, 0, 7); c.fill(); }
      }
      c.restore();
    });

    c.fillStyle = p.franja;
    c.fillRect(0, yBarra, ANCHO, barra);
    const y1 = yBarra + v(76, 58), y2 = yBarra + v(130, 102), ld = v(108, 88);
    const x = 60 + logo(l, 60, yBarra + (barra - ld) / 2, ld), lado = d.cuando || d.entrega;
    let fin = 1020;
    if (lado) { const zl = txt(c, lado, 1020, y1, L.bri, v(40, 36), p.enFranja, { align: 'right', w: 430 }); c.font = L.bri(zl); fin -= c.measureText(lado).width + 30; }
    // En dos renglones baja un poco: el de arriba rozaba la orilla de la franja.
    const zNombre = v(50, 44), entero = talla(c, d.restaurante, L.capra, fin - x, zNombre) >= zNombre * 0.72;
    nombreAbajo(c, d.restaurante, L.capra, x, y1 + (entero ? 0 : 8), fin - x, zNombre, p.enFranja);
    const ff = firma(l, 1020, y2, p.enFranja);
    txt(c, comoPedir(l), x, y2, v(L.geistb, L.geist), v(36, 29), p.enFranja, { align: 'left', w: ff - x - 24 });
  },
};

/* ── Dos palabras ─────────────────────────────────────────── */

/** La frase en uno o dos renglones: dos solo si así sale bastante más grande. */
function grito(c: C, frase: string, alto: number): { ls: string[]; z: number } {
  const una = renglones(frase, 2);
  if (una.length < 2) return { ls: una, z: tallaDe(c, una, L.anton, () => 960, alto / 0.88) };
  const seguida = una.join(' '), z1 = Math.min(alto / 0.88, talla(c, seguida, L.anton, 960, 999));
  const z2 = Math.min(alto / 1.92, tallaDe(c, una, L.anton, () => 960, 999));
  return !frase.includes('\n') && z1 >= z2 * 0.8 ? { ls: [seguida], z: z1 } : { ls: una, z: z2 };
}

const palabras: FormatoArt = {
  poster: 9, dura: 4, letras: ['anton', 'geist'],
  marco: (v) => ({ x: 0, y: 0, w: ANCHO, h: v(1750, 1180), z: 1 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('palabras', l), foto = palabras.marco(v), hFoto = foto.h, y = v(570, 0);
    const osc = [1, 3, 5].map((i) => parseInt(p.fondo.slice(i, i + 2), 16)).join(','), de = (a: number) => `rgba(${osc},${a})`;
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...foto, z: 1 + 0.12 * (1 - salida(tramo(t, 0, 4))) });

    const g = grito(c, may(d.frase), v(400, 340)), paso = g.z * 1.02, base = 1120 + y;
    const techo = base - g.z * 0.88 - (g.ls.length - 1) * paso;
    // La sombra empieza donde empieza la frase: la foto se queda con el resto.
    const ini = Math.min(560 + y, techo - 150);
    degradado(c, ini, alto, [[0, de(0)], [limitar((techo + 60 - ini) / (alto - ini)), de(0.62)], [limitar((base - ini) / (alto - ini)), de(0.94)], [limitar((hFoto - 20 - ini) / (alto - ini)), de(1)], [1, de(1)]]);
    degradado(c, 0, v(380, 220), [[0, de(0.7)], [1, de(0)]]);

    const yn = v(196, 52), x = 60 + logo(l, 60, yn - 10, 84);
    txt(c, may(d.restaurante), x, yn + 53, L.anton, 50, p.tinta, { align: 'left', w: 1020 - x });

    g.ls.forEach((s, i) => {
      const e = salida(tramo(t, 0.35 + i * 0.4, 0.95 + i * 0.4)), yb = base - (g.ls.length - 1 - i) * paso;
      c.save();
      c.beginPath(); c.rect(0, yb - g.z * 1.12, ANCHO, g.z * 1.18); c.clip();
      txt(c, s, 60, yb + (1 - e) * g.z * 1.4, L.anton, g.z, p.tinta, { align: 'left' });
      c.restore();
    });

    const e = salida(tramo(t, 1.4, 2));
    c.save();
    c.globalAlpha = e;
    let ancho = 960;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1020, 1258 + y, L.anton, 104, p.acento, { align: 'right', w: 380 }); c.font = L.anton(zp); ancho -= c.measureText(d.plato.precio).width + 36; }
    let zn = 44, ls: string[];
    do { zn -= 2; ls = partir(c, d.plato.nombre, L.geistb, zn, Math.min(ancho, 640)); } while (ls.length > 2 && zn > 30);
    if (ls.length > 1) ls = renglones(d.plato.nombre, 2);
    ls.forEach((s, i, q) => txt(c, s, 60, 1236 + y - (q.length - 1) * zn * 0.58 + i * zn * 1.12, L.geistb, zn, p.tinta, { align: 'left', w: ancho }));
    const fin = firma(l, 1020, 1314 + y, p.tinta);
    c.globalAlpha *= 0.88;
    txt(c, pedir(l), 60, 1314 + y, v(L.geistb, L.geist), v(36, 28), p.tinta, { align: 'left', w: fin - 84 });
    c.restore();
  },
};

/* ── La mordida ───────────────────────────────────────────── */

/** El color de arriba con su orilla mordida, `y` más abajo que en la publicación. */
function mordisco(c: C, y: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(ANCHO, 0); c.lineTo(ANCHO, 330 + y);
  // Cada mordida va de un punto al siguiente, hundida hacia el color.
  let de: [number, number] = [1080, 330];
  ([[1000, 452, 84], [872, 572, 92], [716, 660, 98], [546, 690, 98], [392, 660, 92], [286, 612, 70]] as const).forEach(([x1, y1, r0]) => {
    const [x, y2] = de, dx = x1 - x, dy = y1 - y2, largo = Math.hypot(dx, dy), r = Math.max(r0, largo / 2 + 0.5), h = Math.sqrt(r * r - (largo * largo) / 4);
    const cx = (x + x1) / 2 + (dy / largo) * h, cy = (y2 + y1) / 2 - (dx / largo) * h;
    c.arc(cx, cy + y, r, Math.atan2(y2 - cy, x - cx), Math.atan2(y1 - cy, x1 - cx), true);
    de = [x1, y1];
  });
  c.lineTo(0, 612 + y);
  c.closePath();
  c.fill();
}

const mordida: FormatoArt = {
  poster: 9, dura: 4, letras: ['dela', 'geist'],
  marco: (v) => ({ x: 0, y: v(560, 320), w: ANCHO, h: v(1128, 850), z: 1.04 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('mordida', l), y = v(250, 0), yBarra = v(1672, 1154);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    // La foto aparece a mordidas: tres, y a la tercera ya se ve entera.
    const van = [0.7, 1.1, 1.5].filter((s) => t >= s).length;
    if (van) {
      c.save();
      if (van < 3) {
        c.beginPath();
        ([[900, 780, 330], [560, 1000, 360]] as const).slice(0, van).forEach(([mx, my, r]) => {
          for (let i = 0; i < 11; i++) { const a = (i * 2 * Math.PI) / 11; c.moveTo(mx + Math.cos(a) * r * 0.8 + r * 0.3, my + y + Math.sin(a) * r * 0.8); c.arc(mx + Math.cos(a) * r * 0.8, my + y + Math.sin(a) * r * 0.8, r * 0.3, 0, 7); }
          c.moveTo(mx + r * 0.85, my + y); c.arc(mx, my + y, r * 0.85, 0, 7);
        });
        c.clip();
      }
      plato(l, mordida.marco(v));
      c.restore();
      mordisco(c, y, p.fondo);
    }

    const ls = renglones(d.frase, 3), y0 = v(196, 40), hueco = v(500, 430);
    // Los renglones de abajo tienen menos lugar: ahí la orilla ya va mordida.
    const z = tallaDe(c, ls, L.dela, (i) => ([950, 880, 800][i]), Math.min(v(196, 178), hueco / (ls.length * 1.04)));
    ls.forEach((s, i) => {
      const e = rebote(tramo(t, i * 0.14, 0.4 + i * 0.14));
      if (e <= 0) return;
      c.save();
      c.translate(54, y0 + z * 0.9 + i * z * 1.06); c.scale(1, e);
      txt(c, s, 0, 0, L.dela, z, p.tinta, { align: 'left' });
      c.restore();
    });

    c.fillStyle = p.franja;
    c.fillRect(0, yBarra, ANCHO, alto - yBarra);
    const claro = '#FFFFFF';
    if (d.plato.precio) {
      const e = rebote(tramo(t, 1.7, 2.1)), zp = talla(c, d.plato.precio, L.dela, 420, v(140, 124));
      c.font = L.dela(zp);
      const w = c.measureText(d.plato.precio).width + 68, h = zp * 1.22;
      c.save();
      c.translate(1024 - w / 2, yBarra - h * 0.22); c.rotate(-0.087); c.scale(e, e);
      c.fillStyle = p.acento; caja(c, -w / 2, -h / 2, w, h, 6); c.fill();
      txt(c, d.plato.precio, 0, zp * 0.37, L.dela, zp, claro);
      c.restore();
    }
    const k = v(1.12, 1);
    let zn = 40 * k + 2, nombre: string[];
    do { zn -= 2; nombre = partir(c, d.plato.nombre, L.geistb, zn, 520); } while (nombre.length > 2 && zn > 28);
    if (nombre.length > 1) nombre = renglones(d.plato.nombre, 2);
    nombre.forEach((s, i) => txt(c, s, 56, yBarra + v(94, 64) + (nombre.length > 1 ? 0 : v(20, 20)) + i * zn * 1.14, L.geistb, zn, claro, { align: 'left', w: 540 }));

    const yNegocio = yBarra + v(152, 112);
    c.font = L.dela(34);
    const wn = Math.min(400, c.measureText(d.restaurante).width), dl = 60;
    if (l.f.logo) logo(l, 1024 - wn - dl - 16, yNegocio - 42, dl);
    nombreAbajo(c, d.restaurante, L.dela, 1024, yNegocio, 400, 34, p.enFranja, 'right');
    const yPie = yBarra + v(208, 162), fin = firma(l, 1024, yPie, claro);
    c.save();
    c.globalAlpha = 0.88;
    txt(c, pedir(l), 56, yPie, v(L.geistb, L.geist), v(36, 28), claro, { align: 'left', w: fin - 80 });
    c.restore();
  },
};

export const PUBLICACIONES_ART = { redondo, yaesta, palabras, mordida } satisfies Record<ConColor, FormatoArt>;
