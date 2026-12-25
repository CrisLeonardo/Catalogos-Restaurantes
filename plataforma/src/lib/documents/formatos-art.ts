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
   que hay en `formatos-pincel.ts`. Los que hacen que la foto mande están
   en `publicaciones-art.ts` y los que tienen su propio motivo, en
   `motivos-art.ts`; aquí quedan los que imitan un objeto.
   ============================================================ */

import {
  ALTO_ESTADO, ALTO_PUBLICACION, ANCHO, caja, cargarLetras, cubrir, degradado, estrella, firma, L, may, nombreEn, papel, pedir, pie, pintarNombre, plato,
  rebote, salida, sinSombra, sombra, talla, tamano, tramo, txt,
  type FormatoArt, type FotosFormato, type Imagen, type Lienzo,
} from '@/lib/documents/formatos-pincel';
import { MOTIVOS_ART } from '@/lib/documents/motivos-art';
import { PUBLICACIONES_ART } from '@/lib/documents/publicaciones-art';
import type { DatosFormato, FormatoId, PlatoFormato } from '@/lib/formatos-atrae';
import { enUnRenglon } from '@/lib/frases-atrae';

export { ALTO_ESTADO, ALTO_PUBLICACION, ANCHO, tamano, type FotosFormato, type Imagen } from '@/lib/documents/formatos-pincel';

/* ── Los de siempre ───────────────────────────────────────── */

/** El letrero que pinta el rotulista: el toldo, el nombre a brocha gorda y, debajo, la foto a todo lo ancho. */
const rotulo: FormatoArt = {
  poster: 9, dura: 4, letras: ['shrikhand', 'bowlby'],
  marco: (v) => ({ x: 0, y: v(780, 536), w: ANCHO, h: v(870, 606), z: 1.02 }),
  draw(l) {
    const { c, d, t, alto, v } = l, m = rotulo.marco(v);
    const ROJO = '#D91E18', AZUL = '#0B3FA8', AMARILLO = '#FFC914', yToldo = v(330, 176), yPie = m.y + m.h - 8;
    c.fillStyle = AMARILLO;
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: m.z + 0.08 * (1 - salida(tramo(t, 0, 4))) });
    // La orilla del letrero, con su filete rojo.
    c.fillStyle = ROJO; c.fillRect(0, m.y, ANCHO, 14);
    c.fillStyle = '#fff'; c.fillRect(0, m.y + 14, ANCHO, 6);

    // El toldo, a rayas.
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? '#fff' : ROJO;
      c.beginPath(); c.moveTo(i * 120, 0); c.lineTo(i * 120 + 120, 0); c.lineTo(i * 120 + 120, yToldo); c.arc(i * 120 + 60, yToldo, 60, 0, Math.PI); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, yToldo - 6, ANCHO, 6);
    // El nombre va en una tabla sobre el toldo.
    const zr = talla(c, d.restaurante, L.shri, 800, v(100, 82));
    c.font = L.shri(zr);
    const wr = Math.min(1000, c.measureText(d.restaurante).width + 110), hr = v(150, 118), yr = v(178, 34);
    c.fillStyle = AZUL; caja(c, 540 - wr / 2, yr, wr, hr, 22); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 5; caja(c, 540 - wr / 2 + 11, yr + 11, wr - 22, hr - 22, 14); c.stroke();
    txt(c, d.restaurante, 540, yr + hr / 2 + zr * 0.3, L.shri, zr, '#fff');

    // «Hoy hay» y el platillo, escritos de izquierda a derecha.
    const y0 = yToldo + v(168, 122), hueco = m.y - v(30, 20) - y0;
    txt(c, 'hoy hay', 540, y0 - v(38, 26), L.shri, v(76, 60), AZUL);
    // La tilde sube: se le deja su lugar para que no pise el «hoy hay».
    const escrito = may(d.plato.corto), tilde = /[ÁÉÍÓÚÜÑ]/.test(escrito) ? 0.2 : 0, tope = nombreEn(c, escrito, L.bowlby, 960, hueco / (1 + tilde)).z;
    const n = nombreEn(c, escrito, L.bowlby, 960, Math.min(1, v(210, 176) / tope) * (hueco / (1 + tilde)));
    c.save();
    c.beginPath(); c.rect(0, 0, ANCHO * salida(tramo(t, 0.3, 1.6)), alto); c.clip();
    pintarNombre(c, n, 540, y0 + (hueco - n.alto) / 2 + tilde * n.z * 0.4, L.bowlby, ROJO, { borde: ['#fff', v(22, 18)], sombra: [AZUL, v(11, 9), v(12, 10)] });
    c.restore();

    c.fillStyle = AZUL; c.fillRect(0, yPie, ANCHO, alto - yPie);
    c.fillStyle = AMARILLO; c.fillRect(0, yPie, ANCHO, 12);
    const p = rebote(tramo(t, 1.7, 2.2)) * v(1, 0.86);
    c.save();
    c.translate(880, yPie - v(150, 118)); c.scale(p, p); c.rotate(-0.14);
    c.fillStyle = AZUL; estrella(c, 8, 10, 196, 154, 16); c.fill();
    c.fillStyle = AMARILLO; estrella(c, 0, 0, 192, 150, 16); c.fill();
    const zp = talla(c, d.plato.precio, L.bowlby, 236, 122);
    txt(c, d.plato.precio, 0, zp * 0.35, L.bowlby, zp, ROJO);
    c.restore();
    papel(c, alto, 0.08);
    txt(c, d.frase, 540, yPie + v(112, 88), L.shri, v(84, 66), AMARILLO, { w: 940 });
    pie(l, '#fff', yPie + v(184, 146));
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
    txt(c, `¿Ya te tocó? ${d.plato.precio}`.trim(), 540, v(1722, 1174), L.old, v(64, 56), '#FFD84A', { w: 920 });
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
  poster: 9, dura: 5, letras: ['bodoni', 'geist'],
  // La foto arriba y lo que se lee debajo, sobre lo oscuro: así el platillo no queda tapado.
  marco: (v) => ({ x: 0, y: 0, w: ANCHO, h: v(1500, 1040), z: 1.02 }),
  draw(l) {
    const { c, d, t, alto, v } = l, linea = enUnRenglon(d.frase), m = revista.marco(v), y = v(570, 0);
    c.fillStyle = '#0B0908';
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: 1.12 - 0.1 * salida(tramo(t, 0, 5)) });
    degradado(c, 0, v(620, 420), [[0, 'rgba(11,9,8,.82)'], [1, 'rgba(11,9,8,0)']]);
    degradado(c, m.h - 380, m.h + 2, [[0, 'rgba(11,9,8,0)'], [0.6, 'rgba(11,9,8,.72)'], [1, '#0B0908']]);
    c.save();
    c.globalAlpha = salida(tramo(t, 0.2, 1.1));
    txt(c, d.restaurante, 540, v(360, 216), L.bodo, v(230, 190), '#fff', { w: 960 });
    c.restore();

    const b = salida(tramo(t, 0.8, 1.7));
    c.save();
    c.globalAlpha = b; c.translate(0, (1 - b) * 40);
    let w = 940;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1010, 1130 + y, L.bodo, 150, '#fff', { align: 'right', w: 400 }); c.font = L.bodo(zp); w -= c.measureText(d.plato.precio).width + 44; }
    const n = nombreEn(c, d.plato.nombre, L.bodoi, w, 250, 1.02, 0.8), z = Math.min(n.z, v(140, 122));
    // Crece hacia arriba: el último renglón y la línea de abajo no se mueven.
    const yUlt = 1130 + y - (linea ? 0 : -24);
    n.ls.forEach((x, i) => txt(c, x, 70, yUlt - (n.ls.length - 1 - i) * z * 1.02, L.bodoi, z, '#fff', { align: 'left' }));
    if (linea) txt(c, linea, 72, 1200 + y, L.bodon, 44, '#EDE7DD', { align: 'left', w: 936 });
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(70, 1234 + y, 940, 2);
    const fin = firma(l, 1010, 1298 + y, '#fff');
    txt(c, pedir(l), 70, 1298 + y, v(L.geistb, L.geist), v(38, 30), '#fff', { align: 'left', w: fin - 100 });
    c.restore();
  },
};

export const FORMATOS_ART: Record<FormatoId, FormatoArt> = {
  ...PUBLICACIONES_ART, ...MOTIVOS_ART, loteria, revista, rotulo, quees,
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
