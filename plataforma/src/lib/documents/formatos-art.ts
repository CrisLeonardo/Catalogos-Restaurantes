/* ============================================================
   LOS CARTELES DE ATRAE CLIENTES, DIBUJADOS (SOLO CLIENTE)
   Plan 2026-12-23, etapa 1; auditoría 2026-12-25.
   ------------------------------------------------------------
   Cada formato es una función que pinta el cartel en el segundo `t` de su
   animación. El mismo dibujo da la imagen (el segundo `poster`), la
   miniatura y cada cuadro del video (`formatos-video.ts`): no hay una
   plantilla para cada cosa.

   Todos salen en dos tamaños: 1080 × 1920 para el estado y el video, y
   1080 × 1350 para la publicación. `v(estado, publicación)` escoge la
   medida: la publicación tiene su propio acomodo, no es el estado
   recortado.

   Lo que dicen sale de `lib/formatos-atrae.ts`. Aquí solo se dibuja, con lo
   que hay en `formatos-pincel.ts`. Los cuatro que hacen que la foto mande
   están en `publicaciones-art.ts`.
   ============================================================ */

import {
  ALTO_ESTADO, ALTO_PUBLICACION, ANCHO, caja, cargarLetras, circulo, cubrir, degradado, estrella, L, limitar, may, nombreEn, papel, partir, pie, pintarNombre,
  plato, platoRedondo, rebote, salida, sinSombra, sombra, talla, tamano, tramo, txt,
  type FormatoArt, type FotosFormato, type Imagen, type Lienzo, type Marco,
} from '@/lib/documents/formatos-pincel';
import { PUBLICACIONES_ART } from '@/lib/documents/publicaciones-art';
import { horaCorta, type DatosFormato, type FormatoId, type PlatoFormato } from '@/lib/formatos-atrae';
import { enUnRenglon, renglones } from '@/lib/frases-atrae';

export { ALTO_ESTADO, ALTO_PUBLICACION, ANCHO, tamano, type FotosFormato, type Imagen } from '@/lib/documents/formatos-pincel';

/* ── Los de siempre ───────────────────────────────────────── */

/** El marco de un plato redondo. */
const redondo = (x: number, y: number, r: number, z: number): Marco => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r, z, redondo: true });

const rotulo: FormatoArt = {
  poster: 9, dura: 4, letras: ['shrikhand', 'bowlby'],
  marco: (v) => redondo(540, v(1200, 838), 328 * v(1, 0.7), 1.12),
  draw(l) {
    const { c, d, t, alto, v } = l;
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
    circulo(c, 0, 0, 372, ROJO); circulo(c, 0, 0, 350, '#fff'); platoRedondo(l, 0, 0, 328, 1.12);
    c.restore();

    const p = rebote(tramo(t, 1.6, 2.1)) * v(1, 0.84);
    c.save();
    c.translate(v(862, 838), v(1400, 960)); c.scale(p, p); c.rotate(-0.16);
    c.fillStyle = AZUL; estrella(c, 8, 10, 210, 165, 16); c.fill();
    c.fillStyle = ROJO; estrella(c, 0, 0, 205, 160, 16); c.fill();
    const zp = talla(c, d.plato.precio, L.bowlby, 250, 130);
    txt(c, d.plato.precio, 0, zp * 0.35, L.bowlby, zp, '#fff');
    c.restore();

    txt(c, d.frase, 540, v(1712, 1186), L.shri, v(96, 78), AZUL, { w: 780 });
    papel(c, alto, 0.1);
    pie(l, AZUL, v(1806, 1258));
  },
};

const loteria: FormatoArt = {
  poster: 9, dura: 4, letras: ['imprenta', 'imprentaCursiva'],
  marco: (v) => { const k = v(1, 0.7); return { x: 540 - 362 * k, y: v(880, 536) - 582 * k, w: 724 * k, h: 1000 * k, z: 1 }; },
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
        if (foto === f.plato) plato(l, { x: -362, y: -582, w: 724, h: 1000, z: 1 });
        else cubrir(c, foto, -362, -582, 724, 1000);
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

    txt(c, `«${enUnRenglon(d.frase)}»`, 540, v(1640, 1098), L.oldi, v(66, 58), '#fff', { w: 920 });
    txt(c, '¿Ya te tocó?', 540, v(1718, 1170), L.old, v(58, 52), '#FFD84A');
    papel(c, alto, 0.08);
    pie(l, '#fff', v(1808, 1256));
  },
};

/* Más cerca la foto sale borrosa: es de 1080 px y llena el cartel. */
const CERCA_QUE_ES = 1.7;

const quees: FormatoArt = {
  poster: 1.6, dura: 5.5, letras: ['bricolage'],
  marco: (v) => ({ x: 0, y: 0, w: ANCHO, h: v(ALTO_ESTADO, ALTO_PUBLICACION), z: CERCA_QUE_ES }),
  draw(l) {
    const { c, d, t, alto, v } = l;
    const r = salida(tramo(t, 2.9, 4.1));
    const z = CERCA_QUE_ES - (CERCA_QUE_ES - 1) * r - ((0.08 * Math.min(t, 2.9)) / 2.9) * (1 - r);
    plato(l, { x: 0, y: 0, w: ANCHO, h: alto, z });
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
    pie(l, '#fff', v(1790, 1262), true);
  },
};

const revista: FormatoArt = {
  poster: 9, dura: 5, letras: ['bodoni'],
  marco: (v) => ({ x: 0, y: 0, w: ANCHO, h: v(ALTO_ESTADO, ALTO_PUBLICACION), z: 1.02 }),
  draw(l) {
    const { c, d, t, alto, v } = l, linea = enUnRenglon(d.frase);
    plato(l, { x: 0, y: 0, w: ANCHO, h: alto, z: 1.12 - 0.1 * salida(tramo(t, 0, 5)) });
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
    const yUlt = v(1590, 1096) - (linea ? 0 : -30);
    n.ls.forEach((x, i) => txt(c, x, 70, yUlt - (n.ls.length - 1 - i) * z * 1.04, L.bodoi, z, '#fff', { align: 'left' }));
    if (linea) txt(c, linea, 74, yUlt + v(78, 68), L.bodon, v(46, 42), '#EDE7DD', { align: 'left', w: 700 });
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
  marco: (v) => ({ x: -60, y: v(620, 392), w: 700, h: v(580, 450), z: 1.08 }),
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
    txt(c, may(d.frase), 540, yt, L.slab, v(96, 82), N, { w: 960 });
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
    plato(l, { x: -60, y: f0, w: 700, h: f1 - f0, z: 1.08 }); c.restore();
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
    pie(l, N, v(1800, 1258), true);
  },
};

const pizarra: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['mano', 'tiza'],
  marco: (v) => { const k = v(1, 0.84); return { x: 540 - 276 * k, y: v(1395, 922) - 211 * k, w: 552 * k, h: 380 * k, z: 1.02 }; },
  draw(l) {
    const { c, d, t, alto, v } = l;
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
      const [a, b = ''] = renglones(d.frase, 2);
      txt(c, a, 540, b ? 400 : 480, L.tiza, 175, T, { w: 850 });
      if (b) txt(c, b, 540, 545, L.tiza, 140, T, { w: 850 });
      yLinea = 592;
    } else {
      txt(c, d.frase, 540, 252, L.tiza, 130, T, { w: 880 });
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
    plato(l, { x: -276, y: -211, w: 552, h: 380, z: 1.02 });
    txt(c, d.plato.corto, 0, 214, L.mano, 44, '#26332F', { w: 520 });
    c.fillStyle = 'rgba(255,240,190,.85)'; c.rotate(-0.06); c.fillRect(-85, -262, 170, 50);
    c.restore();
    papel(c, alto, 0.1);
    pie(l, T, v(1745, 1216));
  },
};

const quedan: FormatoArt = {
  poster: 9, dura: 3.6, letras: ['anton', 'bowlby'],
  marco: (v) => ({ x: 0, y: v(895, 600) - 540, w: ANCHO, h: ANCHO, z: 1 }),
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
    plato({ c: mc, f }, { x: 0, y: (hn - ANCHO) / 2, w: ANCHO, h: ANCHO, z: 1 });
    c.save(); c.translate(540, yn); c.scale(esc, esc); c.drawImage(m, -540, -hn / 2); c.restore();

    const n = nombreEn(c, `${uno ? 'PORCIÓN' : 'PORCIONES'} DE ${may(d.plato.corto)}`, L.anton, 940, v(230, 170), 1.12, 0.86);
    pintarNombre(c, n, 540, v(1345, 900) + (v(230, 170) - n.alto) / 2, L.anton, N);
    txt(c, d.frase, 540, v(1665, 1166), L.brim, v(56, 50), N, { w: 900 });
    pie(l, N, v(1800, 1258));
  },
};

const hora: FormatoArt = {
  poster: 9, dura: 4, letras: ['bricolage'],
  marco: (v) => redondo(540, v(890, 590), 306 * v(1, 0.76), 1.12),
  draw(l) {
    const { c, d, t, alto, v } = l;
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
    circulo(c, 0, 0, 322, '#fff'); platoRedondo(l, 0, 0, 306, 1.12);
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
  marco: (v) => redondo(v(760, 800), v(1390, 926), v(370, 272) * 0.81, 1.15),
  draw(l) {
    const { c, d, t, alto, v } = l;
    c.fillStyle = '#F6F6F4';
    c.fillRect(0, 0, ANCHO, alto);
    c.fillStyle = 'rgba(30,86,176,.62)';
    for (let i = 0; i < 9; i += 2) c.fillRect(i * 135 - 67, 0, 135, alto);
    for (let i = 0; i * 135 - 67 < alto; i += 2) c.fillRect(0, i * 135 - 67, ANCHO, 135);

    const px = v(760, 800), py = v(1390, 926), r = v(370, 272);
    c.save(); sombra(c, 'rgba(0,0,0,.4)', 40, 18); circulo(c, px, py, r, '#fff'); c.restore();
    c.strokeStyle = '#DDE0E4'; c.lineWidth = 5; c.beginPath(); c.arc(px, py, r * 0.92, 0, 7); c.stroke();
    platoRedondo(l, px, py, r * 0.81, 1.15);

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
  ...PUBLICACIONES_ART, rotulo, loteria, quees, revista, lucha, pizarra, quedan, hora, servilleta,
};

/* ── Lo que usa la pantalla ───────────────────────────────── */

export async function prepararFormato(id: FormatoId): Promise<void> {
  await cargarLetras(FORMATOS_ART[id].letras);
}

const medida = (alto: number): Lienzo['v'] => (estado, publicacion) => (alto === ALTO_ESTADO ? estado : publicacion);

/** Cómo se ve la foto en ese cartel: para moverla con el dedo y saber si saldrá borrosa. */
export interface Vista {
  /** Píxeles del cartel que ocupa cada píxel de la foto. */
  escala: number;
  /** Cuánto de la foto se ve, de 0 a 1. */
  ancho: number;
  alto: number;
  /** Ancho entre alto del marco. */
  proporcion: number;
  redondo: boolean;
}

export function encuadreDe(id: FormatoId, f: Pick<FotosFormato, 'plato' | 'encuadre'>, alto: number): Vista {
  const m = FORMATOS_ART[id].marco(medida(alto)), [w, h] = tamano(f.plato);
  const escala = Math.max(m.w / w, m.h / h) * m.z * (f.encuadre?.z ?? 1);
  return { escala, ancho: m.w / escala / w, alto: m.h / escala / h, proporcion: m.w / m.h, redondo: !!m.redondo };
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
  art.draw({ c, d, f, alto, t: t ?? art.poster, v: medida(alto) });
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
