/* ============================================================
   LOS CARTELES CON SU PROPIO MOTIVO (SOLO CLIENTE)
   Auditoría 2026-12-25, etapa 2 (maqueta aprobada).
   ------------------------------------------------------------
   Los ocho que nacen de una razón para pedir hoy: dos mitades, el limón, el
   antojo de media tarde, la noche del viernes, la hora en que sale el pan,
   lo que dijo un cliente, cuatro para escoger y las fechas de aquí.

   La foto siempre va en grande y es la del restaurante. Lo que solo sabe el
   dueño (la hora, la reseña) lo escribe él: aquí no se inventa nada.
   ============================================================ */

import {
  ANCHO, circulo, colores, comoPedir, cubrir, degradado, estrella, firma, L, limitar, logo, may, nombreAbajo, nombreEn, partir, pedir, plato, rebote,
  salida, talla, tallaDe, tramo, txt,
  type C, type FormatoArt, type Letra, type Lienzo,
} from '@/lib/documents/formatos-pincel';
import type { FechaId } from '@/lib/fechas-atrae';
import { aLas } from '@/lib/formatos-atrae';
import { enUnRenglon, renglones } from '@/lib/frases-atrae';

const ancho = (c: C, s: string, f: Letra, size: number): number => { c.font = f(size); return c.measureText(s).width; };

/** «#12382C» → «rgba(18,56,44,.5)». */
const conAlfa = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

/** El negocio a la derecha, con su logo, y debajo la firma. Devuelve hasta dónde puede llegar lo de la izquierda en cada renglón. */
function negocioDerecha(l: Lienzo, y1: number, y2: number, f: Letra, size: number, color: string, colorFirma: string, x = 1024): [number, number] {
  const { c, d } = l, w = Math.min(ancho(c, d.restaurante, f, size), 380), dl = size * 1.6;
  if (l.f.logo) logo(l, x - w - dl - 14, y1 - size * 0.36 - dl / 2, dl);
  nombreAbajo(c, d.restaurante, f, x, y1, 380, size, color, 'right');
  return [x - w - (l.f.logo ? dl + 14 : 0) - 34, firma(l, x, y2, colorFirma) - 24];
}

/** Quién es y cómo pedir en un solo renglón; si no caben, en dos. */
function negocioSeguido(l: Lienzo, y: number, color: string) {
  const { c, d, v } = l, fin = firma(l, 1020, y, color), como = comoPedir(l), junto = [d.restaurante, como].filter(Boolean).join(' · ');
  const dos = v(1, 0) > 0 || talla(c, junto, L.geist, fin - 84, 28) < 22, dl = dos ? v(92, 70) : 46;
  const x = 60 + logo(l, 60, dos ? y - dl + 10 : y - 33, dl);
  if (!dos) { txt(c, junto, x, y, L.geist, 28, color, { align: 'left', w: fin - x - 24 }); return; }
  nombreAbajo(c, d.restaurante, L.geistb, x, y - v(50, 38), 960 - x, v(36, 28), color);
  if (como) txt(c, como, x, y, v(L.geistb, L.geist), v(36, 26), color, { align: 'left', w: fin - x - 24 });
}

/** Un lienzo aparte del tamaño que se necesita, para rellenar una letra con algo más que un color. */
function aparte(w: number, h: number): [HTMLCanvasElement, C] {
  const m = document.createElement('canvas');
  m.width = w; m.height = h;
  return [m, m.getContext('2d')!];
}

/* ── Mitad y mitad ────────────────────────────────────────── */

/** «Pizza suprema» y «Pizza de loroco» → «Suprema» y «Loroco»: juntas, lo que se repite estorba. */
function sinRepetir(a: string, b: string): [string, string] {
  const quitar = (s: string) => s.replace(/^\S+\s+(?:(?:de|con|al?|en)\s+(?:(?:la|el|los|las)\s+)?)?/i, '');
  const [pa, pb] = [a, b].map((s) => s.split(' ')[0].toLocaleLowerCase('es'));
  if (pa !== pb || !a.includes(' ') || !b.includes(' ')) return [a, b];
  const [x, y] = [quitar(a), quitar(b)].map((s) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1));
  return x && y ? [x, y] : [a, b];
}

const mitades: FormatoArt = {
  poster: 9, dura: 4, letras: ['playfair', 'geist'],
  marco: (v) => { const r = v(620, 512); return { x: 540 - 14 - r, y: v(690, 340) - r, w: 2 * r, h: 2 * r, z: 1.3, redondo: true }; },
  draw(l) {
    const { c, d, f, t, alto, v } = l, p = colores('mitades', l), m = mitades.marco(v), r = m.w / 2, cx = m.x + r, cy = m.y + r, y = v(570, 0);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    // El corte va inclinado, como lo deja el cuchillo; cada mitad entra por su lado.
    const corte = (dy: number) => cx + 65 * (r / 510) - (0.15 * 2 * r * (dy + r)) / (2 * r);
    const media = (izquierda: boolean, dx: number, dy: number, pinta: () => void) => {
      c.save();
      c.translate(dx, dy);
      c.beginPath();
      if (izquierda) { c.moveTo(-200, cy - r); c.lineTo(corte(-r), cy - r); c.lineTo(corte(r), cy + r); c.lineTo(-200, cy + r); }
      else { c.moveTo(ANCHO + 200, cy - r); c.lineTo(corte(-r), cy - r); c.lineTo(corte(r), cy + r); c.lineTo(ANCHO + 200, cy + r); }
      c.closePath(); c.clip();
      c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip();
      pinta();
      c.restore();
    };
    // Desde el primer cuadro ya se asoman: es el que enseña WhatsApp antes de darle.
    const a = salida(tramo(t, -0.3, 0.8)), b = salida(tramo(t, -0.2, 0.95)), abre = rebote(tramo(t, 1.1, 1.5));
    media(true, (a - 1) * 1100, 0, () => plato(l, m));
    media(false, (1 - b) * 1100 + 30 * abre, v(60, 50) * abre, () => {
      if (f.otros[0]) cubrir(c, f.otros[0], m.x, m.y, m.w, m.h, m.z);
      else { c.fillStyle = conAlfa(p.tinta, 0.16); c.fillRect(m.x, m.y, m.w, m.h); }
    });

    const ls = renglones(d.frase, 2), z = tallaDe(c, ls, L.play, (i) => (ls.length > 1 && !i ? 900 : 960), v(168, 150)), paso = z * 0.9;
    const yUlt = 1166 + y - v(46, 0) - (ls.length < 2 ? paso * 0.4 : 0);
    ls.forEach((s, i, q) => {
      const e = salida(tramo(t, 1.2 + i * 0.3, 1.9 + i * 0.3)), der = q.length > 1 && i === q.length - 1;
      c.save();
      c.globalAlpha = e; c.translate((1 - e) * (der ? 80 : -80), 0);
      txt(c, s, der ? 1024 : 56, yUlt - (q.length - 1 - i) * paso, L.play, z, p.tinta, { align: der ? 'right' : 'left' });
      c.restore();
    });

    c.save();
    c.globalAlpha = salida(tramo(t, 1.9, 2.5));
    const [f1, f2] = negocioDerecha(l, 1246 + y - v(20, 0), 1302 + y, L.play, 42, p.tinta, p.tinta);
    const otro = d.otros[0], [n1, n2] = otro ? sinRepetir(d.plato.corto, otro.corto) : [d.plato.corto, ''];
    const par = [`${n1} ${d.plato.precio}`.trim(), otro ? `${n2} ${otro.precio}`.trim() : ''].filter(Boolean);
    const zp = talla(c, par.join('   '), L.geistb, f1 - 60, 40);
    // Si juntos quedan chicos, uno debajo del otro.
    if (zp >= 27) txt(c, par.join('   '), 60, 1246 + y - v(20, 0), L.geistb, zp, p.acento, { align: 'left' });
    else par.forEach((s, i) => txt(c, s, 60, 1222 + y - v(26, 0) + i * v(42, 36), L.geistb, v(35, 31), p.acento, { align: 'left', w: f1 - 60 }));
    txt(c, pedir(l), 60, 1302 + y, v(L.geistb, L.geist), v(36, 28), p.tinta, { align: 'left', w: f2 - 60 });
    c.restore();
  },
};

/* ── ¿Cuál va hoy? ────────────────────────────────────────── */

const cual: FormatoArt = {
  poster: 9, dura: 4, letras: ['anton', 'geist'],
  marco: (v) => ({ x: 0, y: 0, w: 534, h: v(752, 534), z: 1.06 }),
  draw(l) {
    const { c, d, f, t, alto, v } = l, p = colores('cual', l), { w, h, z } = cual.marco(v), base = 2 * h + 12;
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    [d.plato, ...d.otros].slice(0, 4).forEach((x, i) => {
      const e = salida(tramo(t, i * 0.4 - 0.6, i * 0.4)), px = (i % 2) * 546, py = i > 1 ? h + 12 : 0, foto = i ? f.otros[i - 1] : f.plato;
      if (e <= 0) return;
      c.save();
      c.beginPath(); c.rect(px, py, w, h); c.clip();
      c.globalAlpha = e;
      if (!i) plato(l, { x: px, y: py, w, h, z: z + 0.12 * (1 - e) });
      else if (foto) cubrir(c, foto, px, py, w, h, z + 0.12 * (1 - e));
      // Ya oscura a la altura del nombre: sobre un plato blanco también se lee.
      const g = c.createLinearGradient(0, py + h - 270, 0, py + h);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,.88)');
      c.fillStyle = g; c.fillRect(px, py + h - 270, w, 270);
      const lleno = v(376, 478);
      txt(c, x.corto, px + 28, py + h - (x.precio ? 94 : 34), L.geistb, v(42, 38), '#fff', { align: 'left', w: lleno });
      if (x.precio) txt(c, x.precio, px + 28, py + h - 26, L.anton, 62, p.acento, { align: 'left', w: lleno });
      // En el estado se responde con el número; en la publicación no hay dónde.
      if (v(1, 0)) {
        const k = rebote(tramo(t, 1.7 + i * 0.12, 2.1 + i * 0.12));
        c.translate(px + w - 72, py + h - 70); c.scale(k, k);
        circulo(c, 0, 0, 46, p.acento);
        txt(c, String(i + 1), 0, 24, L.anton, 62, p.fondo);
      }
      c.restore();
    });

    const e = salida(tramo(t, 1.6, 2.2));
    c.save();
    c.globalAlpha = e;
    if (v(1, 0)) {
      txt(c, d.frase, 56, base + 148, L.anton, 140, p.tinta, { align: 'left', w: 968 });
      txt(c, 'Responde con el número', 58, base + 226, L.geistb, 48, p.acento, { align: 'left', w: 960 });
      const x = 58 + logo(l, 58, base + 262, 88), fin = firma(l, 1024, base + 342, p.tinta);
      nombreAbajo(c, d.restaurante, L.geistb, x, base + 300, 1024 - x, 36, p.tinta);
      if (d.pie) txt(c, d.pie, x, base + 342, L.geist, 30, p.tinta, { align: 'left', w: fin - x - 24 });
    } else {
      const lado = d.entrega || 'Pide sin llamar', wl = Math.min(400, ancho(c, d.pie, L.geistb, 30));
      const zt = talla(c, d.frase, L.anton, 968 - (d.pie ? wl + 40 : 0), 104);
      // Una frase larga se queda con todo el renglón y lo demás baja con el nombre.
      const sola = zt < 74;
      txt(c, d.frase, 56, base + 128, L.anton, 104, p.tinta, { align: 'left', w: sola ? 968 : 968 - (d.pie ? wl + 40 : 0) });
      if (d.pie && !sola) {
        txt(c, lado, 1024, base + 78, L.geist, 28, p.tinta, { align: 'right', w: 400 });
        txt(c, d.pie, 1024, base + 118, L.geistb, 30, p.tinta, { align: 'right', w: 400 });
      }
      const x = 58 + logo(l, 58, base + 158, 76), fin = firma(l, 1024, base + 212, p.tinta) - 24;
      nombreAbajo(c, d.restaurante, L.geistb, x, base + (sola ? 180 : 212), (sola ? 1024 : fin) - x, 36, p.tinta);
      if (sola && d.pie) txt(c, d.pie, x, base + 218, L.geist, 28, p.tinta, { align: 'left', w: fin - x });
    }
    c.restore();
  },
};

/* ── Con limón ────────────────────────────────────────────── */

/** Una rodaja de limón, con su hoja. */
function lima(c: C, x: number, y: number, r: number, hoja: boolean, giro = 0) {
  circulo(c, x, y, r, '#4E9A1F');
  circulo(c, x, y, r * 0.89, '#F3F8DC');
  c.save();
  c.translate(x, y);
  if (hoja) {
    c.fillStyle = '#6CB52D';
    c.beginPath(); c.moveTo(-r * 0.1, -r * 0.98);
    c.bezierCurveTo(r * 0.05, -r * 1.6, r * 0.6, -r * 1.75, r * 0.95, -r * 1.7);
    c.bezierCurveTo(r * 0.85, -r * 1.2, r * 0.4, -r * 0.95, -r * 0.1, -r * 0.98);
    c.fill();
  }
  c.rotate(giro);
  c.fillStyle = c.strokeStyle = '#B7DB3B'; c.lineWidth = r * 0.05; c.lineJoin = 'round';
  for (let i = 0; i < 9; i++) {
    const a = (i * 40 * Math.PI) / 180, b = ((i * 40 + 34) * Math.PI) / 180, m = (a + b) / 2, R = r * 0.76;
    c.beginPath();
    c.moveTo(r * 0.1 * Math.cos(m), r * 0.1 * Math.sin(m));
    c.lineTo(R * Math.cos(a), R * Math.sin(a));
    c.quadraticCurveTo(R * 1.1 * Math.cos(m), R * 1.1 * Math.sin(m), R * Math.cos(b), R * Math.sin(b));
    c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}

const LIMON = /^(.*\blim)([oó])(n.*)$/i;
/** El renglón parte de la fruta: la «ó» de limón se cambia por una rodaja. */
const LIMA = 0.32;
const anchoLimon = (c: C, s: string, z: number): number => { const m = LIMON.exec(s); return m ? ancho(c, m[1], L.archi, z) + ancho(c, m[3], L.archi, z) + z * (2 * LIMA + 0.04) : ancho(c, s, L.archi, z); };

const limon: FormatoArt = {
  poster: 9, dura: 4.2, letras: ['archivo', 'geist'],
  marco: (v) => ({ x: 0, y: v(650, 470), w: ANCHO, h: v(1270, 880), z: 1 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('limon', l), y = v(570, 0), dy = v(200, 0);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    const m = limon.marco(v);
    plato(l, { ...m, z: 1 + 0.08 * (1 - salida(tramo(t, 0, 4.2))) });
    // La orilla sube y baja como el mar, y se detiene.
    const ola = Math.sin(t * 2.2) * 26 * (1 - tramo(t, 1.5, 4)), O = (a: number) => a + dy + ola;
    const orilla = () => { c.moveTo(ANCHO, O(560)); c.bezierCurveTo(960, O(640), 850, O(520), 700, O(560)); c.bezierCurveTo(520, O(610), 430, O(700), 260, O(640)); c.bezierCurveTo(150, O(600), 80, O(590), 0, O(640)); };
    c.beginPath(); orilla(); c.lineTo(0, 0); c.lineTo(ANCHO, 0); c.closePath(); c.fillStyle = p.fondo; c.fill();
    c.beginPath(); orilla(); c.strokeStyle = '#fff'; c.lineWidth = 14; c.stroke();

    // El primer renglón, enorme; el segundo cabe a su lado o va debajo.
    const [grande = '', chico = ''] = renglones(d.frase, 2), arriba = v(190, 52), hueco = v(500, 400);
    const enDos = grande.includes(' ') ? nombreEn(c, grande, L.archi, 940, 9999).ls : [grande];
    const partes = enDos.length > 1 ? enDos : grande.includes(' ') ? renglones(grande, 2) : [grande];
    const mide = (s: string, z: number) => anchoLimon(c, s, z);
    const cabe = (ls: string[], w: number, h: number) => Math.min(v(236, 206), h / ((ls.length - 1) * 0.93 + 0.74), ...ls.map((s) => (200 * w) / mide(s, 200)));
    let z = cabe(partes, 960, hueco), base = arriba + z * 0.74 + (partes.length - 1) * z * 0.93;
    const alLado = chico.split(' ').length > 1 ? renglones(chico, 2) : [chico], libre = () => 1026 - 54 - mide(partes.at(-1)!, z) - 42;
    let zc = chico ? tallaDe(c, alLado, L.archi, libre, z * 0.45) : 0, debajo = false;
    if (chico && zc < z * 0.27) {
      debajo = true;
      z = cabe(partes, 960, hueco - v(130, 108));
      base = arriba + z * 0.74 + (partes.length - 1) * z * 0.93;
      zc = talla(c, chico, L.archi, 960, v(104, 88));
    }
    partes.forEach((s, i) => {
      const e = salida(tramo(t, i * 0.25, 0.6 + i * 0.25)), yb = base - (partes.length - 1 - i) * z * 0.93, q = LIMON.exec(s);
      c.save();
      c.globalAlpha = e; c.translate(0, (1 - e) * 60);
      if (!q) txt(c, s, 54, yb, L.archi, z, p.tinta, { align: 'left' });
      else {
        const r = z * LIMA, xl = 54 + ancho(c, q[1], L.archi, z) + r + z * 0.02, k = rebote(tramo(t, 0.9, 1.5));
        txt(c, q[1], 54, yb, L.archi, z, p.tinta, { align: 'left' });
        txt(c, q[3], xl + r + z * 0.02, yb, L.archi, z, p.tinta, { align: 'left' });
        if (k > 0) lima(c, xl, yb - z * 0.29, r * k, true, (1 - salida(tramo(t, 0.9, 2.6))) * -5);
      }
      c.restore();
    });
    if (chico) {
      const x = debajo ? 58 : 54 + mide(partes.at(-1)!, z) + 42, ls = debajo ? [chico] : alLado;
      c.save();
      c.globalAlpha = salida(tramo(t, 1.3, 1.9));
      ls.forEach((s, i) => txt(c, s, x, debajo ? base + v(124, 104) : base - (ls.length - 1 - i) * zc * 0.95, L.archi, zc, p.acento, { align: 'left' }));
      c.restore();
    }
    // Si la frase no nombra el limón, la rodaja va en la orilla.
    if (!partes.some((s) => LIMON.test(s))) { const k = rebote(tramo(t, 0.9, 1.5)); if (k > 0) lima(c, 930, O(582), 92 * k, false, (1 - salida(tramo(t, 0.9, 2.6))) * -5); }

    degradado(c, 990 + y, alto, [[0, conAlfa(p.franja, 0)], [0.55, conAlfa(p.franja, 0.86)], [1, conAlfa(p.franja, 0.97)]]);
    c.save();
    c.globalAlpha = salida(tramo(t, 1.8, 2.4));
    let w = 960;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1020, 1220 + y - v(26, 0), L.archi, 86, p.enFranja, { align: 'right', w: 330 }); w -= ancho(c, d.plato.precio, L.archi, zp) + 40; }
    nombreAbajo(c, d.plato.nombre, L.archi, 60, 1214 + y - v(26, 0), w, 62, '#fff');
    const x = 60 + logo(l, 60, 1238 + y - v(8, 0), v(88, 80)), fin = firma(l, 1020, 1312 + y, '#fff') - 24;
    nombreAbajo(c, d.restaurante, L.geistb, x, 1268 + y - v(6, 0), 1020 - x, v(36, 32), '#fff');
    txt(c, pedir(l), x, 1312 + y, v(L.geistb, L.geist), v(36, 28), '#fff', { align: 'left', w: fin - x });
    c.restore();
  },
};

/* ── Primero el postre ────────────────────────────────────── */

const postre: FormatoArt = {
  poster: 9, dura: 4, letras: ['bagel', 'geist'],
  marco: (v) => ({ x: 0, y: v(420, 270), w: ANCHO, h: v(1300, 920), z: 1 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('postre', l), dy = v(180, 0), yBarra = alto - v(220, 172);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...postre.marco(v), z: 1 + 0.08 * (1 - salida(tramo(t, 0, 4))) });
    // El color chorrea sobre la foto: cada gota baja a su paso.
    const baja = salida(tramo(t, 0, 1.6)), G = (a: number, i = 0) => dy + a * (0.45 + 0.55 * salida(limitar(baja * (1 + (i % 3) * 0.12))));
    c.fillStyle = p.fondo;
    c.beginPath();
    c.moveTo(0, 0); c.lineTo(ANCHO, 0); c.lineTo(ANCHO, G(330));
    let de = 1080, antes = G(330);
    ([[1000, 460], [880, 390], [750, 505], [620, 395], [500, 440], [380, 380], [235, 515], [105, 400], [0, 440]] as const).forEach(([x1, y1], i) => {
      const y2 = G(y1, i), medio = (de - x1) * 0.52;
      c.bezierCurveTo(de - medio, antes, x1 + medio, y2, x1, y2);
      de = x1; antes = y2;
    });
    c.closePath(); c.fill();

    const ls = renglones(d.frase, 2), z = tallaDe(c, ls, L.bagel, (i) => (ls.length > 1 && !i ? 900 : 940), ls.length > 1 ? v(186, 176) : 200), paso = z * 0.84;
    const y0 = dy + (ls.length > 1 ? 178 - (176 - z) * 0.3 : 236);
    ls.forEach((s, i, q) => {
      const e = rebote(tramo(t, 0.5 + i * 0.25, 1 + i * 0.25)), der = q.length > 1 && i > 0;
      if (e <= 0) return;
      c.save();
      c.translate(der ? 1028 : 52, y0 + i * paso); c.scale(e, e);
      txt(c, s, 0, 0, L.bagel, z, p.tinta, { align: der ? 'right' : 'left' });
      c.restore();
    });

    const k = rebote(tramo(t, 1.6, 2.1));
    if (d.plato.precio && k > 0) {
      c.save();
      c.translate(912, v(900, 668)); c.scale(k, k);
      circulo(c, 0, 0, v(124, 112), p.franja);
      const zp = talla(c, d.plato.precio, L.bagel, v(196, 178), v(108, 96));
      txt(c, d.plato.precio, 0, zp * 0.34, L.bagel, zp, p.enFranja);
      c.restore();
    }
    c.fillStyle = p.franja;
    c.fillRect(0, yBarra, ANCHO, alto - yBarra);
    const y1 = yBarra + v(94, 78), y2 = yBarra + v(162, 130);
    const [f1, f2] = negocioDerecha(l, y1, y2, L.bagel, 42, p.enFranja, p.enFranja);
    nombreAbajo(c, d.plato.nombre, L.bagel, 56, y1, f1 - 56, 56, p.enFranja);
    txt(c, pedir(l), 56, y2, v(L.geistb, L.geist), v(36, 29), p.enFranja, { align: 'left', w: f2 - 56 });
  },
};

/* ── Viernes ──────────────────────────────────────────────── */

const viernes: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['league', 'geist'],
  marco: (v) => ({ x: v(245, 215), y: 0, w: v(835, 865), h: v(1660, 1240), z: 1 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('viernes', l), m = viernes.marco(v), y = v(570, 0);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: 1 + 0.08 * (1 - salida(tramo(t, 0, 4.5))) });
    const g = c.createLinearGradient(m.x, 0, m.x + 330, 0);
    g.addColorStop(0, p.fondo); g.addColorStop(0.35, conAlfa(p.fondo, 0.66)); g.addColorStop(1, conAlfa(p.fondo, 0));
    c.fillStyle = g; c.fillRect(m.x - 2, 0, 334, alto);
    degradado(c, 0, v(420, 230), [[0, conAlfa(p.fondo, 0.7)], [1, conAlfa(p.fondo, 0)]]);
    degradado(c, m.h - 470, alto, [[0, conAlfa(p.fondo, 0)], [(400) / (alto - m.h + 470), conAlfa(p.fondo, 0.94)], [470 / (alto - m.h + 470), p.fondo], [1, p.fondo]]);

    // La palabra, de pie, se llena como un vaso.
    const palabra = may(d.frase), y0 = v(196, 62), y1 = v(1660, 1128), largo = y1 - y0;
    c.font = L.league(400);
    const mw = c.measureText(palabra), sube = (mw.actualBoundingBoxAscent || 290) / 400;
    const z = v(322, 286) / sube, estira = limitar(largo / ((mw.width / 400) * z), 0.6, 1.5);
    const zf = Math.min(z, (largo / ((mw.width / 400) * estira)));
    const escribe = (q: C, como: 'llena' | 'orilla') => {
      q.save();
      q.translate(v(370, 336), y1); q.rotate(-Math.PI / 2); q.scale(estira, 1);
      q.font = L.league(zf); q.textAlign = 'left'; q.textBaseline = 'alphabetic';
      if (como === 'llena') q.fillText(palabra, 0, 0);
      else { q.lineJoin = 'round'; q.lineWidth = 5; q.strokeStyle = p.tinta; q.strokeText(palabra, 0, 0); }
      q.restore();
    };
    const [hoja, h] = aparte(420, alto);
    h.fillStyle = '#000';
    escribe(h, 'llena');
    h.globalCompositeOperation = 'source-in';
    const lleno = salida(tramo(t, 0.4, 3.2)), nivel = y1 - largo * 0.62 * lleno, onda = 22 * (1 - tramo(t, 2.6, 4.4)) + 14, fase = t * 5 * (1 - tramo(t, 2.6, 4.4));
    const agua = h.createLinearGradient(40, 0, 340, 0);
    agua.addColorStop(0, p.franja); agua.addColorStop(1, p.acento);
    // En un solo trazo: lo que quede fuera se borra, no se pinta.
    const [bebida, b] = aparte(420, alto), cresta = (x: number) => nivel + Math.sin(x / 48 + fase) * onda;
    b.fillStyle = agua;
    b.beginPath(); b.moveTo(0, alto);
    for (let x = 0; x <= 420; x += 10) b.lineTo(x, cresta(x));
    b.lineTo(420, alto); b.closePath(); b.fill();
    b.strokeStyle = p.tinta; b.lineWidth = 26; b.beginPath();
    for (let x = 0; x <= 420; x += 10) b.lineTo(x, cresta(x) + 6);
    b.stroke();
    h.drawImage(bebida, 0, 0);
    c.drawImage(hoja, 0, 0);
    escribe(c, 'orilla');

    const yn = v(196, 58), wn = Math.min(620, ancho(c, may(d.restaurante), L.league, 62)), dl = 78;
    if (l.f.logo) logo(l, 1020 - wn - dl - 18, yn - 6, dl);
    nombreAbajo(c, may(d.restaurante), L.league, 1020, yn + 54, 620, 62, p.tinta, 'right');
    c.save();
    c.globalAlpha = salida(tramo(t, 1.6, 2.2));
    let w = 960;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1020, 1256 + y, L.league, 170, p.tinta, { align: 'right', w: 400 }); w -= ancho(c, d.plato.precio, L.league, zp) + 40; }
    nombreAbajo(c, d.plato.nombre, L.geistb, 60, 1230 + y, w, 48, '#fff');
    const fin = firma(l, 1020, 1312 + y, '#fff');
    txt(c, pedir(l), 60, 1302 + y, v(L.geistb, L.geist), v(36, 29), p.tinta, { align: 'left', w: fin - 84 });
    c.restore();
  },
};

/* ── Sale del horno ───────────────────────────────────────── */

let gastado: HTMLCanvasElement | null = null;
/** Lo que un sello de tinta deja sin marcar. */
function desgaste(): HTMLCanvasElement {
  if (gastado) return gastado;
  const [m, c] = aparte(ANCHO, 420);
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) {
    c.beginPath();
    c.ellipse(r() * ANCHO, r() * 420, 0.8 + r() * r() * 5.4, 0.6 + r() * 2.2, r() * 3, 0, 7);
    c.fill();
  }
  return (gastado = m);
}

/** Un renglón que llena justo el ancho: se aprieta o se abre un poco antes que cambiar de tamaño. */
function alAncho(c: C, s: string, x: number, y: number, w: number, f: Letra, size: number, color: string) {
  let z = size, k = w / ancho(c, s, f, z);
  if (k < 0.72) { z *= k / 0.72; k = 0.72; }
  k = Math.min(k, 1.25);
  c.save();
  c.translate(x + w / 2, y); c.scale(k, 1);
  txt(c, s, 0, 0, f, z, color);
  c.restore();
}

const horno: FormatoArt = {
  poster: 9, dura: 3.6, letras: ['slab', 'geist'],
  marco: (v) => ({ x: 0, y: 0, w: ANCHO, h: v(1230, 812), z: 1.03 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('horno', l), m = horno.marco(v), y0 = m.h - 50, k = v(1.18, 1);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: m.z + 0.08 * (1 - salida(tramo(t, 0, 3.6))) });
    // La bolsa de papel, cortada en picos.
    const bolsa = salida(tramo(t, 0, 0.7)), y = y0 + (1 - bolsa) * 700;
    c.save();
    c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 24 * c.getTransform().a;
    c.fillStyle = p.fondo;
    c.beginPath(); c.moveTo(-30, y + 40);
    for (let i = 0; i <= 36; i++) c.lineTo(i * 30, y + (i % 2 ? 40 : 12));
    c.lineTo(1110, y + 40); c.lineTo(1110, alto + 40); c.lineTo(-30, alto + 40); c.closePath(); c.fill();
    c.restore();
    // Las fibras del papel.
    c.save();
    c.globalAlpha = 0.07; c.strokeStyle = p.tinta; c.lineWidth = 1.5;
    for (let i = 0; i < 60; i++) { const x = (i * 397) % 1080, yy = y + 60 + ((i * 211) % 620); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + 40 + ((i * 53) % 120), yy + ((i * 17) % 7) - 3); c.stroke(); }
    c.restore();

    // El sello cae y se queda.
    const golpe = tramo(t, 0.9, 1.15), z = 150 * k, z2 = 172 * k, h1 = 190 * k, h2 = h1 + 158 * k, raya = h2 + 36 * k;
    if (golpe > 0) {
      const [hoja, s] = aparte(ANCHO, 420);
      alAncho(s, enUnRenglon(d.frase), 65, h1 - 66 * k, 950, L.slab, z, p.tinta);
      alAncho(s, aLas(d.sale), 65, h2 - 66 * k, 950, L.slab, z2, p.tinta);
      s.fillStyle = p.tinta; s.fillRect(65, raya - 66 * k, 950, 8);
      s.globalCompositeOperation = 'destination-out';
      s.drawImage(desgaste(), 0, 0);
      c.save();
      const e = 1 + 0.35 * (1 - salida(golpe));
      c.globalAlpha = salida(golpe);
      c.translate(540, y0 + 230 * k); c.scale(e, e); c.translate(-540, -(y0 + 230 * k));
      c.drawImage(hoja, 0, y0 + 66 * k);
      c.restore();
    }
    c.save();
    c.globalAlpha = salida(tramo(t, 1.4, 2));
    const yn = y0 + raya + v(74, 62);
    let w = 950;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1015, yn + 4, L.slab, v(62, 52), p.acento, { align: 'right', w: 300 }); w -= ancho(c, d.plato.precio, L.slab, zp) + 40; }
    const zn = v(46, 40), dos = talla(c, d.plato.nombre, L.geistb, w, zn) < zn * 0.72;
    nombreAbajo(c, d.plato.nombre, L.geistb, 65, yn + (dos ? v(26, 22) : 0), w, zn, p.tinta);
    negocioSeguido(l, alto - v(48, 40), p.tinta);
    c.restore();
  },
};

/* ── Las fechas ───────────────────────────────────────────── */

type Adorno = (c: C, i: number) => void;

const trazo = (c: C, color: string, dibuja: () => void) => { c.fillStyle = color; c.beginPath(); dibuja(); c.closePath(); c.fill(); };

const uva: Adorno = (c) => {
  const g = c.createRadialGradient(-7, -13, 2, 0, 0, 34);
  ([[0, '#EAF3B4'], [0.28, '#B9CF62'], [0.72, '#7C9A34'], [1, '#4E6A20']] as const).forEach(([p, x]) => g.addColorStop(p, x));
  trazo(c, '#7C9A34', () => c.ellipse(0, 0, 27, 32, 0, 0, 7));
  c.fillStyle = g; c.fill();
};
const foquito: Adorno = (c, i) => {
  trazo(c, '#1B2A22', () => c.rect(-9, -34, 18, 16));
  trazo(c, ['#F2B84B', '#E4513D', '#7FC97A', '#6FB7E9'][i % 4], () => { c.moveTo(-15, -18); c.bezierCurveTo(-28, 6, -14, 34, 0, 36); c.bezierCurveTo(14, 34, 28, 6, 15, -18); });
  trazo(c, 'rgba(255,255,255,.5)', () => c.ellipse(-8, -2, 4, 11, 0.2, 0, 7));
};
const moneda: Adorno = (c) => {
  circulo(c, 0, 0, 33, '#D79A1E'); circulo(c, 0, -2, 31, '#FFD25A');
  c.strokeStyle = '#D79A1E'; c.lineWidth = 3; c.beginPath(); c.arc(0, -2, 24, 0, 7); c.stroke();
  txt(c, 'Q', 0, 11, L.bodo, 36, '#7A4E05');
};
const flor: Adorno = (c, i) => {
  const color = ['#FF9DB8', '#FFFFFF', '#FFC94A'][i % 3];
  for (let k = 0; k < 6; k++) { c.save(); c.rotate((k * Math.PI) / 3 + i * 0.3); trazo(c, color, () => c.ellipse(0, -18, 10, 16, 0, 0, 7)); c.restore(); }
  circulo(c, 0, 0, 10, i % 3 === 2 ? '#B0193F' : '#F2B01E');
};
const corazon: Adorno = (c, i) => {
  c.rotate(i % 2 ? 0.16 : -0.16);
  trazo(c, i % 2 ? '#FFE6E3' : '#FF6B6B', () => { c.moveTo(0, 30); c.bezierCurveTo(-46, 0, -30, -38, 0, -14); c.bezierCurveTo(30, -38, 46, 0, 0, 30); });
};
const corbata: Adorno = (c, i) => {
  const color = ['#F0B65A', '#8FC1E8', '#E4715A'][i % 3];
  trazo(c, color, () => { c.moveTo(-13, -36); c.lineTo(13, -36); c.lineTo(8, -20); c.lineTo(-8, -20); });
  trazo(c, color, () => { c.moveTo(-8, -17); c.lineTo(8, -17); c.lineTo(17, 22); c.lineTo(0, 38); c.lineTo(-17, 22); });
  c.save(); c.clip(); c.strokeStyle = 'rgba(20,35,58,.4)'; c.lineWidth = 5;
  for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-24, 4 + k * 16); c.lineTo(24, -14 + k * 16); c.stroke(); }
  c.restore();
};
const bandera: Adorno = (c) => {
  c.save();
  trazo(c, '#4997D0', () => { c.moveTo(-34, -30); c.lineTo(34, -30); c.lineTo(0, 38); });
  c.clip(); c.fillStyle = '#fff'; c.fillRect(-11.5, -30, 23, 70);
  c.restore();
};
const globo: Adorno = (c, i) => {
  const color = ['#FFD43B', '#FF6B6B', '#4CC9F0', '#7AE582'][i % 4];
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 22); c.quadraticCurveTo(9, 34, 0, 48); c.stroke();
  trazo(c, color, () => c.ellipse(0, -8, 24, 29, 0, 0, 7));
  trazo(c, color, () => { c.moveTo(-6, 28); c.lineTo(6, 28); c.lineTo(0, 18); });
  trazo(c, 'rgba(255,255,255,.5)', () => c.ellipse(-9, -18, 5, 9, 0.5, 0, 7));
};
const barrilete: Adorno = (c, i) => {
  const colores4 = ['#FF9A3D', '#E5396D', '#33C1B1', '#FFD43B', '#6C7BFF', '#F4F1E6'];
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 28); c.quadraticCurveTo(14, 38, 0, 52); c.stroke();
  for (let k = 0; k < 6; k++) trazo(c, colores4[(k + i) % 6], () => { const a = (q: number) => (q * Math.PI) / 3 - Math.PI / 2; c.moveTo(0, 0); c.lineTo(Math.cos(a(k)) * 31, Math.sin(a(k)) * 31); c.lineTo(Math.cos(a(k + 1)) * 31, Math.sin(a(k + 1)) * 31); });
  circulo(c, 0, 0, 8, '#2A1440');
};

/** Cada fecha con sus colores y lo que cuelga arriba. `cuerda` = van de un hilo. */
const DE_FECHA: Record<FechaId, { fondo: string; tinta: string; acento: string; adorno: Adorno; cuerda?: true }> = {
  finDeAno: { fondo: '#12100E', tinta: '#EBDDBE', acento: '#F3C35B', adorno: uva },
  nochebuena: { fondo: '#0E2A1F', tinta: '#F3E9D2', acento: '#F2B84B', adorno: foquito, cuerda: true },
  quincena: { fondo: '#0B3B2E', tinta: '#E3F2E6', acento: '#FFD25A', adorno: moneda },
  madre: { fondo: '#5A1138', tinta: '#FBE3EA', acento: '#FFB1C6', adorno: flor },
  carino: { fondo: '#6E0F1E', tinta: '#FFE6E3', acento: '#FFB3A7', adorno: corazon },
  padre: { fondo: '#14233A', tinta: '#E4ECF5', acento: '#F0B65A', adorno: corbata },
  independencia: { fondo: '#0B3E66', tinta: '#BFE3F7', acento: '#FFFFFF', adorno: bandera, cuerda: true },
  nino: { fondo: '#3A1A78', tinta: '#EFE6FF', acento: '#FFD43B', adorno: globo },
  santos: { fondo: '#2A1440', tinta: '#F3E4FA', acento: '#FF9A3D', adorno: barrilete },
};

/** De qué color sale cada fecha: para las muestras de la pantalla. */
export const colorDeFecha = (id: FechaId): string => DE_FECHA[id].fondo;

const fechas: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['bodoni', 'geist'],
  marco: (v) => ({ x: 0, y: v(690, 470), w: ANCHO, h: v(1230, 880), z: 1 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = DE_FECHA[d.fecha.id], m = fechas.marco(v), y = v(570, 0);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: 1 + 0.08 * (1 - salida(tramo(t, 0, 4.5))) });
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, m.y + 6);
    degradado(c, m.y, m.y + 210, [[0, p.fondo], [0.2, conAlfa(p.fondo, 0.8)], [1, conAlfa(p.fondo, 0)]]);

    // Doce, como las uvas: van saliendo una por una.
    const X = (i: number) => 92 + i * 81.4, cae = (i: number) => (p.cuerda ? Math.sin((X(i) / ANCHO) * Math.PI) * 26 : 0), ya = v(250, 100);
    if (p.cuerda) {
      c.strokeStyle = conAlfa(p.tinta, 0.7); c.lineWidth = 4; c.beginPath(); c.moveTo(0, ya - 34);
      for (let x = 0; x <= ANCHO; x += 30) c.lineTo(x, ya - 34 + Math.sin((x / ANCHO) * Math.PI) * 26);
      c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const k = rebote(tramo(t, 0.1 + i * 0.14, 0.45 + i * 0.14));
      if (k <= 0) continue;
      c.save(); c.translate(X(i), ya + cae(i)); c.scale(k, k); p.adorno(c, i); c.restore();
    }

    // El primer renglón abre, en ligero; el que remata va en grande.
    const ls = renglones(d.frase, 2), [abre, remata] = ls.length > 1 ? ls : ['', ls[0] ?? ''];
    const zr = talla(c, remata, L.bodo, 960, v(196, 172)), za = abre ? talla(c, abre, L.bodon, 960, Math.min(v(100, 84), zr * 0.86)) : 0;
    const bloque = za * 0.74 + (abre ? v(44, 34) : 0) + zr * 0.74, tope = ya + v(78, 62), hueco = m.y + 24 - tope;
    const yr = tope + Math.max(0, (hueco - bloque) / 2) + bloque;
    const entra = (s: string, yy: number, f: Letra, z: number, color: string, a: number) => { const e = salida(tramo(t, a, a + 0.7)); c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 40); txt(c, s, 60, yy, f, z, color, { align: 'left' }); c.restore(); };
    if (abre) entra(abre, yr - zr * 0.74 - v(44, 34), L.bodon, za, p.tinta, 1);
    entra(remata, yr, L.bodo, zr, p.acento, 1.7);

    degradado(c, 930 + y - v(50, 0), alto, [[0, conAlfa(p.fondo, 0)], [0.52, conAlfa(p.fondo, 0.92)], [1, p.fondo]]);
    c.save();
    c.globalAlpha = salida(tramo(t, 2.2, 2.8));
    let w = 960;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1020, 1212 + y - v(60, 0), L.bodo, 112, p.acento, { align: 'right', w: 400 }); w -= ancho(c, d.plato.precio, L.bodo, zp) + 40; }
    nombreAbajo(c, d.plato.nombre, L.bodo, 60, 1170 + y - v(60, 0), w, 54, '#fff');
    txt(c, d.fecha.accion, 60, 1222 + y - v(56, 0), L.geist, v(40, 36), p.tinta, { align: 'left', w });
    negocioSeguido(l, 1312 + y, '#fff');
    c.restore();
  },
};

/* ── Lo dijo un cliente ───────────────────────────────────── */

const resena: FormatoArt = {
  poster: 9, dura: 5, letras: ['fraunces', 'geist'],
  marco: (v) => ({ x: 0, y: 0, w: ANCHO, h: v(1210, 760), z: 1.03 }),
  draw(l) {
    const { c, d, t, alto, v } = l, p = colores('resena', l), m = resena.marco(v), y = v(570, 0);
    c.fillStyle = p.fondo;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: m.z + 0.08 * (1 - salida(tramo(t, 0, 5))) });

    // Una reseña larga sube el fondo antes que achicar la letra.
    const dicho = d.resena.texto, abajo = 1052 + y;
    const acomoda = (h: number) => { let z = v(130, 112) + 4, ls: string[]; do { z -= 4; ls = partir(c, dicho, L.fraui, z, 960); if (ls.length === 2) ls = renglones(dicho, 2); } while ((ls.length * z * 1.04 > h || ls.some((s) => ancho(c, s, L.fraui, z) > 960)) && z > 40); return { z, ls }; };
    let q = acomoda(v(330, 240));
    if (q.z < v(84, 76)) q = acomoda(v(470, 350));
    const bloque = ((q.ls.length - 1) * 1.04 + 0.74) * q.z, tope = Math.min(abajo - bloque - 100, v(1170, 720));
    // Una reseña corta queda a media altura entre las comillas y quien la dijo.
    const yTexto = abajo - bloque + 0.74 * q.z - Math.max(0, abajo - bloque - tope - 100) / 2;
    c.fillStyle = p.fondo;
    c.fillRect(0, tope, ANCHO, alto - tope);
    const k = rebote(tramo(t, 0.2, 0.7));
    if (k > 0) {
      c.save();
      c.translate(60, tope + 62); c.scale(k, k); c.translate(-8, -118);
      [0, 100].forEach((x) => trazo(c, p.acento, () => { c.moveTo(8 + x, 118); c.bezierCurveTo(8 + x, 50, 34 + x, 14, 88 + x, 4); c.lineTo(88 + x, 34); c.bezierCurveTo(64 + x, 42, 54 + x, 56, 54 + x, 74); c.lineTo(88 + x, 74); c.lineTo(88 + x, 118); }));
      c.restore();
    }
    // Se escribe como se dice: letra por letra.
    const fin = 0.9 + Math.min(2, dicho.length * 0.05);
    let van = t > fin ? Infinity : Math.floor(tramo(t, 0.5, fin) * dicho.length);
    q.ls.forEach((s, i) => { const x = s.slice(0, Math.max(0, van)); van -= s.length + 1; if (x) txt(c, x, 60, yTexto + i * q.z * 1.04, L.fraui, q.z, p.tinta, { align: 'left' }); });

    c.save();
    c.globalAlpha = salida(tramo(t, fin, fin + 0.6));
    let xq = 60;
    if (d.resena.estrellas) { for (let i = 0; i < 5; i++) { const e = rebote(tramo(t, fin + i * 0.1, fin + 0.3 + i * 0.1)); c.fillStyle = p.acento; estrella(c, 78 + i * 44, 1112 + y, 19 * e, 8 * e, 5, -Math.PI / 2); c.fill(); } xq = 300; }
    txt(c, d.resena.quien, xq, 1124 + y, L.geist, 34, p.tinta, { align: 'left', w: 1020 - xq });
    c.restore();
    c.fillStyle = conAlfa(p.tinta, 0.25); c.fillRect(60, 1168 + y, 960, 2);
    const [f1, f2] = negocioDerecha(l, 1236 + y, 1302 + y, L.frau, 42, p.tinta, p.tinta, 1020);
    nombreAbajo(c, [d.plato.nombre, d.plato.precio].filter(Boolean).join(', '), L.geistb, 60, 1236 + y, f1 - 60, 42, p.tinta);
    txt(c, pedir(l), 60, 1302 + y, v(L.geistb, L.geist), v(36, 29), p.tinta, { align: 'left', w: f2 - 60 });
  },
};

export const MOTIVOS_ART = { mitades, cual, limon, postre, viernes, horno, fechas, resena };
