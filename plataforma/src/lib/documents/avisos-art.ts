/* ============================================================
   LOS AVISOS CON FOTO Y EL COMBO (SOLO CLIENTE)
   Auditoría 2026-12-25, etapa 3 (maqueta aprobada el 2026-12-26).
   ------------------------------------------------------------
   Un aviso no es un letrero de color con un ícono: el premio lleva pegada
   su etiqueta de Q0, la O de «HOLA» es el plato, el horario es el letrero
   que se voltea y «pide sin llamar» es la llamada que nadie contesta. El
   combo se suma como en el cuaderno.

   Lo que dicen sale de `lib/avisos-atrae.ts` y `lib/combo-atrae.ts`.
   ============================================================ */

import {
  ANCHO, caja, circulo, colores, cubrir, degradado, firma, L, logo, nombreAbajo, pedir, plato, platoRedondo, rebote, salida, sinSombra, sombra,
  talla, tallaDe, tramo, txt,
  type C, type FormatoArt, type FotosFormato, type Letra, type Lienzo, type Marco,
} from '@/lib/documents/formatos-pincel';
import type { DatosAviso } from '@/lib/avisos-atrae';
import { renglones } from '@/lib/frases-atrae';

const ancho = (c: C, s: string, f: Letra, size: number): number => { c.font = f(size); return c.measureText(s).width; };

/** Lo que dice ese aviso; si le llegan los datos de otro, no se dibuja. */
const dice = <K extends DatosAviso['id']>({ d }: Lienzo, id: K): Extract<DatosAviso, { id: K }> | null =>
  (d.aviso?.id === id ? d.aviso as Extract<DatosAviso, { id: K }> : null);

/** La foto llega un poco más cerca y se asienta. */
const seAsienta = (m: Marco, t: number, dura = 4): Marco => ({ ...m, z: m.z + 0.08 * (1 - salida(tramo(t, 0, dura))) });

/** Lo de siempre abajo: quién es, dónde se pide y cómo se entrega. */
function abajo(l: Lienzo, color: string, y: number) {
  const { c, d } = l, x = 60 + logo(l, 60, y - 40, 84);
  nombreAbajo(c, d.restaurante, L.geistb, x, y, 1020 - x, 38, color);
  c.save();
  const fin = firma(l, 1020, y + 44, color);
  c.globalAlpha *= 0.88;
  // Si con la entrega queda diminuta, va sola la dirección: es lo que se escribe.
  const w = fin - x - 24, todo = pedir(l);
  txt(c, talla(c, todo, L.geist, w, 28) < 21 ? d.pie : todo, x, y + 44, L.geist, 28, color, { align: 'left', w });
  c.restore();
}

/* ── El premio: la etiqueta de Q0, pegada encima de la del precio ── */

/** Con la orilla en picos, como las que salen de la pistola de precios. */
function etiquetaDePrecio(c: C, w: number, h: number, color: string) {
  const n = Math.round(h / 26), paso = h / n;
  c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2);
  for (let i = 0; i < n; i++) { c.lineTo(w / 2 + 11, -h / 2 + (i + 0.5) * paso); c.lineTo(w / 2, -h / 2 + (i + 1) * paso); }
  c.lineTo(-w / 2, h / 2);
  for (let i = n - 1; i >= 0; i--) { c.lineTo(-w / 2 - 11, -h / 2 + (i + 0.5) * paso); c.lineTo(-w / 2, -h / 2 + i * paso); }
  c.closePath(); c.fillStyle = color; c.fill();
}

const etiqueta: FormatoArt = {
  poster: 9, dura: 4, letras: ['bowlby', 'archivo', 'geist'],
  marco: { x: 0, y: 0, w: ANCHO, h: 930, z: 1.02 },
  draw(l) {
    const { c, t, alto } = l, a = dice(l, 'etiqueta'), p = colores('etiqueta', l), m = etiqueta.marco, y0 = m.h;
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, alto);
    plato(l, seAsienta(m, t));
    if (!a) return;
    if (a.antes) {
      const raya = salida(tramo(t, 0.55, 0.85));
      c.save(); c.translate(894, y0 - 168); c.rotate(0.1);
      sombra(c, 'rgba(0,0,0,.35)', 18, 8); etiquetaDePrecio(c, 270, 158, '#FFFFFF'); sinSombra(c);
      const za = talla(c, a.antes, L.bowlby, 200, 92), wa = ancho(c, a.antes, L.bowlby, za);
      txt(c, a.antes, 14, za * 0.36, L.bowlby, za, '#1B0D08');
      if (raya > 0) { c.strokeStyle = '#D6201F'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(14 - wa / 2 - 12, 16); c.lineTo(14 - wa / 2 - 12 + (wa + 24) * raya, 16 - 30 * raya); c.stroke(); }
      c.restore();
    }
    const e = tramo(t, 1.1, 1.35), k = 1 + 0.9 * (1 - salida(e));
    if (e > 0) {
      c.save(); c.translate(a.antes ? 418 : 440, y0 - 96); c.rotate(-0.055); c.scale(k, k); c.globalAlpha = Math.min(1, e * 2);
      sombra(c, 'rgba(0,0,0,.42)', 26, 12); etiquetaDePrecio(c, 690, 372, p.franja); sinSombra(c);
      txt(c, `CON ${a.puntos.toLocaleString('en-US')} ${a.puntos === 1 ? 'PUNTO' : 'PUNTOS'}`, 0, -112, L.archi, 58, p.enFranja, { w: 620 });
      c.fillStyle = p.enFranja; c.fillRect(-310, -88, 620, 5);
      txt(c, a.cero, 0, 142, L.bowlby, 290, p.enFranja, { w: 600 });
      c.restore();
    }
    const s = salida(tramo(t, 1.5, 2.1));
    c.save(); c.globalAlpha = s;
    txt(c, a.titulo, 60, y0 + 172, L.archi, 76, p.tinta, { align: 'left', w: 960 });
    txt(c, a.regla, 60, y0 + 228, L.geist, 38, p.tinta, { align: 'left', w: 960 });
    c.fillStyle = p.tinta; c.globalAlpha = s * 0.28; c.fillRect(60, y0 + 262, 960, 2);
    c.restore();
    abajo(l, p.tinta, y0 + 328);
  },
};

/* ── La primera vez: «HOLA», y la O es el plato ───────────── */

/* El plato es más grande que la letra y se sale un poco: así la comida pesa más. */
const O = { r: 388, x: 768, y: 356 }, ALTO_H = 624, ALTO_LA = 392;
const CON_GOOGLE = 'entrando con tu cuenta de Google';

const hola: FormatoArt = {
  poster: 9, dura: 4, letras: ['anton', 'archivo', 'bricolage', 'geist'],
  marco: { x: O.x - O.r, y: O.y - O.r, w: 2 * O.r, h: 2 * O.r, z: 1.06, redondo: true },
  draw(l) {
    const { c, t, alto } = l, a = dice(l, 'hola'), p = colores('hola', l), f = L.anton;
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, alto);
    c.font = f(1000);
    const cap = c.measureText('H').actualBoundingBoxAscent / 1000, zH = ALTO_H / cap, zLa = ALTO_LA / cap, yH = 60 + ALTO_H, yLa = yH + 44 + ALTO_LA;
    const sube = (desde: number, letras: string, size: number, y: number) => {
      c.save();
      c.translate(0, (1 - rebote(tramo(t, desde, desde + 0.45))) * 160);
      c.globalAlpha = tramo(t, desde, desde + 0.2);
      // Pegadas a la misma orilla: cada letra trae su propio aire a la izquierda.
      c.font = f(size); c.textAlign = 'left';
      txt(c, letras, 60 + c.measureText(letras).actualBoundingBoxLeft, y, f, size, p.tinta, { align: 'left' });
      c.restore();
    };
    sube(-0.3, 'H', zH, yH);
    const g = salida(tramo(t, 0, 1)), k = 0.7 + 0.3 * g;
    c.save(); c.translate(O.x, O.y); c.rotate((1 - g) * -1.2); c.scale(k, k); c.translate(-O.x, -O.y);
    platoRedondo(l, O.x, O.y, O.r, hola.marco.z);
    c.restore();
    sube(0.5, 'LA', zLa, yLa);

    if (a) {
      const x = 60 + ancho(c, 'LA', f, zLa) + 40, w = 1020 - x;
      const zg = talla(c, a.grande, L.archi, w, 128), zr = tallaDe(c, a.resto, L.bri, () => w, 62);
      const y = yLa - (a.resto.length * zr * 1.12 + 76) + 4;
      c.save(); c.globalAlpha = salida(tramo(t, 1.2, 1.8));
      txt(c, a.grande, x, y, L.archi, zg, p.tinta, { align: 'left' });
      a.resto.forEach((s, i) => txt(c, s, x, y + 22 + zr * 0.86 + i * zr * 1.12, L.bri, zr, p.tinta, { align: 'left' }));
      txt(c, CON_GOOGLE, x, y + 66 + a.resto.length * zr * 1.12, L.geist, 34, p.tinta, { align: 'left', w });
      c.restore();
    }
    c.save(); c.globalAlpha = salida(tramo(t, 1.6, 2.2));
    c.fillStyle = p.tinta; c.fillRect(60, yLa + 46, 960, 5);
    abajo(l, p.tinta, yLa + 116);
    c.restore();
  },
};

/* ── El horario: el letrero que se voltea ─────────────────── */

const letrero: FormatoArt = {
  poster: 9, dura: 4, letras: ['slab', 'bricolage', 'geist'],
  marco: { x: 0, y: 470, w: ANCHO, h: 730, z: 1.02 },
  draw(l) {
    const { c, d, t, alto } = l, a = dice(l, 'letrero'), p = colores('letrero', l), m = letrero.marco;
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, alto);
    plato(l, seAsienta(m, t));
    degradado(c, m.y, m.y + 200, [[0, 'rgba(0,0,0,.34)'], [1, 'rgba(0,0,0,0)']]);
    const w = 860, h = 430, cx = 540, ys = 118;
    const vuelta = tramo(t, 0.7, 1.3), gira = Math.abs(Math.cos(vuelta * Math.PI)), abierto = vuelta >= 0.5;
    const mece = t < 1.3 ? 0 : Math.sin((t - 1.3) * 5) * 0.035 * Math.exp(-(t - 1.3) * 1.4);
    c.save(); c.translate(cx, -10); c.rotate(mece - 0.012); c.translate(-cx, 10);
    // Los dos cordeles.
    c.strokeStyle = p.tinta; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - 300 * gira, ys + 14); c.lineTo(cx, -10); c.lineTo(cx + 300 * gira, ys + 14); c.stroke();
    c.translate(cx, ys + h / 2); c.scale(Math.max(0.02, gira), 1);
    sombra(c, 'rgba(0,0,0,.42)', 34, 16);
    c.fillStyle = abierto ? p.franja : p.tinta; caja(c, -w / 2, -h / 2, w, h, 34); c.fill(); sinSombra(c);
    const col = abierto ? p.enFranja : p.fondo;
    c.strokeStyle = col; c.lineWidth = 6; caja(c, -w / 2 + 20, -h / 2 + 20, w - 40, h - 40, 20); c.stroke();
    for (const s of [-1, 1]) circulo(c, s * 300, -h / 2 + 44, 9, col);
    if (abierto) {
      const hs = a?.horas ?? [], n = hs.length, zt = talla(c, d.frase, L.slab, 700, n > 2 ? 100 : 150), sep = n > 1 ? 30 : 44;
      // Con muchos turnos se achican hasta caber entre los filetes.
      const zh = Math.min(tallaDe(c, hs, L.bri, () => 740, n > 2 ? 66 : n > 1 ? 84 : 112), (h - 130 - zt * 0.72 - sep) / ((n - 1) * 1.08 + 0.72));
      const tot = zt * 0.72 + sep + ((n - 1) * 1.08 + 0.72) * zh, y = -tot / 2 + zt * 0.72 + 12;
      txt(c, d.frase, 0, y, L.slab, zt, col);
      hs.forEach((s, i) => txt(c, s, 0, y + sep + zh * 0.72 + i * zh * 1.08, L.bri, zh, col));
    } else {
      // El primer cuadro es la miniatura del video: nunca dice «Cerrado».
      txt(c, '¿Hay', 0, -18, L.slab, 150, col, { w: 700 });
      txt(c, 'hambre?', 0, 128, L.slab, 150, col, { w: 700 });
    }
    c.restore();
    c.fillStyle = p.fondo; c.fillRect(0, m.y + m.h, ANCHO, alto);
    abajo(l, p.tinta, 1262);
  },
};

/* ── Pide sin llamar: la llamada que no contestan ─────────── */

const llamada: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['bricolage', 'geist'],
  marco: { x: 0, y: 150, w: ANCHO, h: 1040, z: 1.02 },
  draw(l) {
    const { c, d, t, alto } = l, a = dice(l, 'llamada'), p = colores('llamada', l);
    const rgb = [1, 3, 5].map((i) => parseInt(p.fondo.slice(i, i + 2), 16)).join(','), de = (x: number) => `rgba(${rgb},${x})`;
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, alto);
    plato(l, seAsienta(llamada.marco, t, 4.5));
    degradado(c, 148, 520, [[0, de(1)], [0.28, de(0.62)], [1, de(0)]]);
    degradado(c, 690, 1192, [[0, de(0)], [0.3, de(0.42)], [0.62, de(0.86)], [1, de(1)]]);
    // Uno habla y del otro lado nadie contesta.
    a?.burbujas.forEach((s, i) => {
      const e = rebote(tramo(t, -0.3 + i * 0.75, 0.05 + i * 0.75));
      if (e <= 0) return;
      const w = ancho(c, s, L.bri, 86) + 88, h = 138, x = [56, 150, 96][i], y = 56 + i * 158;
      c.save(); c.translate(x, y + h); c.scale(e, e); c.translate(-x, -y - h);
      sombra(c, 'rgba(0,0,0,.28)', 22, 8);
      c.fillStyle = p.franja; caja(c, x, y, w, h, [h / 2, h / 2, h / 2, 14]); c.fill(); sinSombra(c);
      txt(c, s, x + w / 2, y + 98, L.bri, 86, p.enFranja);
      c.restore();
    });
    const e = salida(tramo(t, 2.2, 2.8)), ls = renglones(d.frase, 2), z = tallaDe(c, ls, L.bri, () => 960, ls.length > 1 ? 150 : 190), yb = 1090;
    c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 50);
    ls.forEach((s, i) => txt(c, s, 56, yb - (ls.length - 1 - i) * z * 0.96, L.bri, z, p.tinta, { align: 'left' }));
    if (a) txt(c, a.apoyo, 60, yb + 66, L.geist, 42, p.tinta, { align: 'left', w: 960 });
    c.fillStyle = p.tinta; c.globalAlpha = e * 0.28; c.fillRect(60, 1204, 960, 2); c.globalAlpha = e;
    abajo(l, p.tinta, 1266);
    c.restore();
  },
};

/* ── El combo: la suma ────────────────────────────────────── */

const Y_RAYA = 984;
/** Las que van lado a lado: la del platillo y las de lo que lo acompaña. */
const juntas = (f: Pick<FotosFormato, 'otros'>): number => (f.otros.length && f.otros.every(Boolean) ? f.otros.length + 1 : 1);

/** La cruz de «más» entre dos cosas. */
function mas(c: C, x: number, y: number, r: number, grueso: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x - r, y - grueso / 2, 2 * r, grueso);
  c.fillRect(x - grueso / 2, y - r, grueso, 2 * r);
}

const suma: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['archivo', 'bricolage', 'geist'],
  marco: { x: 0, y: 0, w: ANCHO, h: 620, z: 1.02 },
  marcoDe: (f) => ({ ...suma.marco, w: ANCHO / juntas(f) }),
  draw(l) {
    const { c, d, f, t, alto } = l, p = colores('suma', l), partes = d.combo?.partes ?? [d.plato.corto], n = partes.length;
    const pasoMax = n > 3 ? 88 : n === 3 ? 104 : 124, z = tallaDe(c, partes, L.archi, () => 850, pasoMax * 0.86), paso = Math.min(pasoMax, z * 1.2);
    // La foto se queda con lo que no ocupa la lista.
    const h = Math.min(690, Y_RAYA - 70 - n * paso), cuantas = juntas(f), w = ANCHO / cuantas;
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, alto);
    plato(l, seAsienta({ ...suma.marco, w: cuantas > 1 ? w - 5 : w, h }, t));
    if (cuantas > 1) f.otros.forEach((im, i) => { if (im) cubrir(c, im, (i + 1) * w + 5, 0, w - (i + 2 < cuantas ? 10 : 5), h, 1.02 + 0.08 * (1 - salida(tramo(t, 0, 4)))); });
    for (let i = 1; i < cuantas; i++) {
      const e = rebote(tramo(t, i * 0.45 - 0.05, i * 0.45 + 0.35));
      c.save(); c.translate(i * w, h / 2); c.scale(e, e); circulo(c, 0, 0, 62, p.fondo); mas(c, 0, 0, 32, 16, p.tinta); c.restore();
    }

    // Como en el cuaderno: cada cosa en su renglón, la raya y el total.
    const y0 = h + 22, ini = y0 + (Y_RAYA - 22 - y0 - n * paso) / 2;
    partes.forEach((s, i) => {
      const e = salida(tramo(t, -0.3 + i * 0.45, 0.2 + i * 0.45)), y = ini + (i + 0.5) * paso + z * 0.35;
      c.save(); c.globalAlpha = e; c.translate((1 - e) * -50, 0);
      if (i) mas(c, 60 + z * 0.26, y - z * 0.35, z * 0.26, z * 0.125, p.acento);
      txt(c, s, 150, y, L.archi, z, p.tinta, { align: 'left' });
      c.restore();
    });
    const fin = n * 0.45;
    c.fillStyle = p.tinta; c.fillRect(60, Y_RAYA, 960 * salida(tramo(t, fin, fin + 0.4)), 9);
    const e = rebote(tramo(t, fin + 0.35, fin + 0.8)), precio = d.combo?.precio ?? d.plato.precio, separado = d.combo?.separado ?? '';
    if (e > 0) {
      const zp = talla(c, precio, L.archi, 500, 196), wt = 920 - ancho(c, precio, L.archi, zp);
      c.save(); c.translate(1020, Y_RAYA + 172); c.scale(e, e); txt(c, precio, 0, 0, L.archi, zp, p.acento, { align: 'right' }); c.restore();
      c.save(); c.globalAlpha = tramo(t, fin + 0.55, fin + 1.05);
      const ls = renglones(d.frase, 2), zt = tallaDe(c, ls, L.bri, () => wt, separado ? 50 : 62), y = Y_RAYA + (separado ? 122 : 168);
      ls.forEach((s, i) => txt(c, s, 60, y - (ls.length - 1 - i) * zt * 1.02, L.bri, zt, p.tinta, { align: 'left' }));
      if (separado) {
        const antes = 'Por separado ', z2 = talla(c, antes + separado, L.geistb, wt, 38), x = 60 + ancho(c, antes, L.geist, z2);
        txt(c, antes, 60, Y_RAYA + 172, L.geist, z2, p.tinta, { align: 'left' });
        txt(c, separado, x, Y_RAYA + 172, L.geistb, z2, p.tinta, { align: 'left' });
        c.fillStyle = p.acento; c.fillRect(x - 4, Y_RAYA + 156, ancho(c, separado, L.geistb, z2) + 8, 5);
      }
      c.restore();
    }
    abajo(l, p.tinta, 1262);
  },
};

export const AVISOS_ART = { etiqueta, hola, letrero, llamada, suma };
