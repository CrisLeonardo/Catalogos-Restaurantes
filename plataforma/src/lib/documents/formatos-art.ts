/* ============================================================
   LOS CARTELES DE ATRAE CLIENTES, DIBUJADOS (SOLO CLIENTE)
   Plan 2026-12-23, etapa 1; auditoría 2026-12-25.
   ------------------------------------------------------------
   Cada formato es una función que pinta el cartel en el segundo `t` de su
   animación. El mismo dibujo da la imagen (el segundo `poster`), la
   miniatura y cada cuadro del video (`formatos-video.ts`): no hay una
   plantilla para cada cosa.

   Un solo tamaño para todo, 1080 × 1350, también en video (decisión del
   dueño, 2026-12-26): sirve de publicación y, en un estado, deja lugar
   abajo para escribir.

   Lo que dicen sale de `lib/formatos-atrae.ts`. Aquí solo se dibuja, con lo
   que hay en `formatos-pincel.ts`. Los que hacen que la foto mande están
   en `publicaciones-art.ts`; los que tienen su propio motivo, en
   `motivos-art.ts`, y «¿Aló?», en `avisos-art.ts`. Los que salen con su
   carta: «Pide en línea», en `en-linea-art.ts`; los que nacen de ella, en
   `carta-art.ts`, y los que llevan un dato del dueño, en `dato-art.ts`. Aquí
   quedan los que imitan un objeto.
   ============================================================ */

import {
  ALTO, ANCHO, caja, cargarLetras, cubrir, degradado, estrella, firma, L, may, nombreEn, papel, pedir, pie, pintarNombre, plato,
  rebote, salida, sinSombra, sombra, talla, tamano, tramo, txt,
  type FormatoArt, type FotosFormato, type Imagen, type Marco,
} from '@/lib/documents/formatos-pincel';
import { AVISOS_ART } from '@/lib/documents/avisos-art';
import { CARTA_ART, cargarUtileria } from '@/lib/documents/carta-art';
import { cargarLetrasDeCarta } from '@/lib/documents/carta-pincel';
import { EN_LINEA_ART } from '@/lib/documents/en-linea-art';
import { esDeCarta } from '@/lib/carta-atrae';
import { esConDato } from '@/lib/dato-atrae';
import { DATO_ART } from '@/lib/documents/dato-art';
import { MOTIVOS_ART } from '@/lib/documents/motivos-art';
import { PUBLICACIONES_ART } from '@/lib/documents/publicaciones-art';
import type { DatosFormato, FormatoId, PlatoFormato } from '@/lib/formatos-atrae';
import { enUnRenglon } from '@/lib/frases-atrae';

export { ALTO, ANCHO, tamano, type FotosFormato, type Imagen } from '@/lib/documents/formatos-pincel';

/* ── Los de siempre ───────────────────────────────────────── */

/** El letrero que pinta el rotulista: el toldo, el nombre a brocha gorda y, debajo, la foto a todo lo ancho. */
const rotulo: FormatoArt = {
  poster: 9, dura: 4, letras: ['shrikhand', 'bowlby'],
  marco: { x: 0, y: 536, w: ANCHO, h: 606, z: 1.02 },
  draw(l) {
    const { c, d, t, alto } = l, m = rotulo.marco;
    const ROJO = '#D91E18', AZUL = '#0B3FA8', AMARILLO = '#FFC914', yToldo = 176, yPie = m.y + m.h - 8;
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
    const zr = talla(c, d.restaurante, L.shri, 800, 82);
    c.font = L.shri(zr);
    const wr = Math.min(1000, c.measureText(d.restaurante).width + 110), hr = 118, yr = 34;
    c.fillStyle = AZUL; caja(c, 540 - wr / 2, yr, wr, hr, 22); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 5; caja(c, 540 - wr / 2 + 11, yr + 11, wr - 22, hr - 22, 14); c.stroke();
    txt(c, d.restaurante, 540, yr + hr / 2 + zr * 0.3, L.shri, zr, '#fff');

    // «Hoy hay» y el platillo, escritos de izquierda a derecha.
    const y0 = yToldo + 122, hueco = m.y - 20 - y0;
    txt(c, 'hoy hay', 540, y0 - 26, L.shri, 60, AZUL);
    // La tilde sube: se le deja su lugar para que no pise el «hoy hay».
    const escrito = may(d.plato.corto), tilde = /[ÁÉÍÓÚÜÑ]/.test(escrito) ? 0.2 : 0, tope = nombreEn(c, escrito, L.bowlby, 960, hueco / (1 + tilde)).z;
    const n = nombreEn(c, escrito, L.bowlby, 960, Math.min(1, 176 / tope) * (hueco / (1 + tilde)));
    c.save();
    c.beginPath(); c.rect(0, 0, ANCHO * salida(tramo(t, 0.3, 1.6)), alto); c.clip();
    pintarNombre(c, n, 540, y0 + (hueco - n.alto) / 2 + tilde * n.z * 0.4, L.bowlby, ROJO, { borde: ['#fff', 18], sombra: [AZUL, 9, 10] });
    c.restore();

    c.fillStyle = AZUL; c.fillRect(0, yPie, ANCHO, alto - yPie);
    c.fillStyle = AMARILLO; c.fillRect(0, yPie, ANCHO, 12);
    const p = rebote(tramo(t, 1.7, 2.2)) * 0.86;
    c.save();
    c.translate(880, yPie - 118); c.scale(p, p); c.rotate(-0.14);
    c.fillStyle = AZUL; estrella(c, 8, 10, 196, 154, 16); c.fill();
    c.fillStyle = AMARILLO; estrella(c, 0, 0, 192, 150, 16); c.fill();
    const zp = talla(c, d.plato.precio, L.bowlby, 236, 122);
    txt(c, d.plato.precio, 0, zp * 0.35, L.bowlby, zp, ROJO);
    c.restore();
    papel(c, alto, 0.08);
    txt(c, d.frase, 540, yPie + 88, L.shri, 66, AMARILLO, { w: 940 });
    pie(l, '#fff', yPie + 146);
  },
};

/** La carta se dibuja a tamaño completo y se achica: caben ella, su frase y el precio. */
const CARTA = 0.7;

const loteria: FormatoArt = {
  poster: 9, dura: 4, letras: ['imprenta', 'imprentaCursiva'],
  marco: { x: 540 - 362 * CARTA, y: 536 - 582 * CARTA, w: 724 * CARTA, h: 1000 * CARTA, z: 1 },
  draw(l) {
    const { c, d, f, t, alto } = l;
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

    // La primera ya viene entrando: el primer cuadro es la miniatura del video.
    const a = salida(tramo(t, -0.3, 0.6)), b = salida(tramo(t, 0, 0.8)), e = salida(tramo(t, 0.5, 1.2));
    c.save();
    c.translate(540, 536); c.scale(CARTA, CARTA); c.translate(-540, -880);
    const abre = 330;
    carta(540 - abre * a, 900 + (1 - a) * 1950, -0.2, f.otros[0] ?? null, ((d.numero + 10) % 54) + 1, d.otros[0], 0.9);
    carta(540 + abre * b, 910 + (1 - b) * 1950, 0.17, f.otros[1] ?? null, ((d.numero + 3) % 54) + 1, d.otros[1], 0.9);
    carta(540, 880 + (1 - e) * 1950, -0.03, f.plato, d.numero, d.plato);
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

    // Lo escrito espera a que pasen las cartas: suben por encima de ahí.
    const dicho = salida(tramo(t, 0.9, 1.4));
    c.save();
    c.globalAlpha = dicho;
    txt(c, `«${enUnRenglon(d.frase)}»`, 540, 1098, L.oldi, 58, '#fff', { w: 920 });
    txt(c, `¿Ya te tocó? ${d.plato.precio}`.trim(), 540, 1174, L.old, 56, '#FFD84A', { w: 920 });
    c.restore();
    papel(c, alto, 0.08);
    c.save();
    c.globalAlpha = dicho;
    pie(l, '#fff', 1256);
    c.restore();
  },
};

/* Más cerca la foto sale borrosa: es de 1080 px y llena el cartel. */
const CERCA_QUE_ES = 1.7;

const quees: FormatoArt = {
  poster: 1.6, dura: 5.5, letras: ['bricolage'],
  marco: { x: 0, y: 0, w: ANCHO, h: ALTO, z: CERCA_QUE_ES },
  draw(l) {
    const { c, d, t, alto } = l;
    const r = salida(tramo(t, 2.9, 4.1));
    const z = CERCA_QUE_ES - (CERCA_QUE_ES - 1) * r - ((0.08 * Math.min(t, 2.9)) / 2.9) * (1 - r);
    plato(l, { x: 0, y: 0, w: ANCHO, h: alto, z });
    degradado(c, 0, 560, [[0, 'rgba(0,0,0,.72)'], [1, 'rgba(0,0,0,0)']]);
    degradado(c, 820, alto, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.85)']]);
    if (r < 1) {
      c.save();
      c.globalAlpha = 1 - r;
      txt(c, '¿Qué es?', 540, 290, L.bri, 260, '#fff', { w: 860 });
      c.fillStyle = '#fff'; caja(c, 130, 1036, 820, 140, 70); c.fill();
      txt(c, 'Responde con tu apuesta', 540, 1126, L.bri, 60, '#111', { w: 720 });
      c.restore();
    }
    if (r > 0) {
      c.save();
      c.globalAlpha = r;
      txt(c, d.plato.nombre, 540, 260, L.bri, 170, '#fff', { w: 960 });
      txt(c, d.plato.precio, 540, 1160, L.bri, 170, '#fff', { w: 800 });
      c.restore();
    }
    pie(l, '#fff', 1262);
  },
};

const revista: FormatoArt = {
  poster: 9, dura: 5, letras: ['bodoni', 'geist'],
  // La foto arriba y lo que se lee debajo, sobre lo oscuro: así el platillo no queda tapado.
  marco: { x: 0, y: 0, w: ANCHO, h: 1040, z: 1.02 },
  draw(l) {
    const { c, d, t, alto } = l, linea = enUnRenglon(d.frase), m = revista.marco;
    c.fillStyle = '#0B0908';
    c.fillRect(0, 0, ANCHO, alto);
    plato(l, { ...m, z: 1.12 - 0.1 * salida(tramo(t, 0, 5)) });
    degradado(c, 0, 420, [[0, 'rgba(11,9,8,.82)'], [1, 'rgba(11,9,8,0)']]);
    degradado(c, m.h - 380, m.h + 2, [[0, 'rgba(11,9,8,0)'], [0.6, 'rgba(11,9,8,.72)'], [1, '#0B0908']]);
    c.save();
    c.globalAlpha = salida(tramo(t, 0.2, 1.1));
    txt(c, d.restaurante, 540, 216, L.bodo, 190, '#fff', { w: 960 });
    c.restore();

    const b = salida(tramo(t, 0.8, 1.7));
    c.save();
    c.globalAlpha = b; c.translate(0, (1 - b) * 40);
    let w = 940;
    if (d.plato.precio) { const zp = txt(c, d.plato.precio, 1010, 1130, L.bodo, 150, '#fff', { align: 'right', w: 400 }); c.font = L.bodo(zp); w -= c.measureText(d.plato.precio).width + 44; }
    const n = nombreEn(c, d.plato.nombre, L.bodoi, w, 250, 1.02, 0.8), z = Math.min(n.z, 122);
    // Crece hacia arriba: el último renglón y la línea de abajo no se mueven.
    const yUlt = 1130 - (linea ? 0 : -24);
    n.ls.forEach((x, i) => txt(c, x, 70, yUlt - (n.ls.length - 1 - i) * z * 1.02, L.bodoi, z, '#fff', { align: 'left' }));
    if (linea) txt(c, linea, 72, 1200, L.bodon, 44, '#EDE7DD', { align: 'left', w: 936 });
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(70, 1234, 940, 2);
    const fin = firma(l, 1010, 1298, '#fff');
    txt(c, pedir(l), 70, 1298, L.geist, 30, '#fff', { align: 'left', w: fin - 100 });
    c.restore();
  },
};

/* Los que llevan un dato tienen dos dibujos: el suyo, con la carta, y el
   general que sigue en /antojo. Los que solo salen en el panel, uno. */
const FORMATOS_ART: Record<FormatoId, FormatoArt> = {
  ...DATO_ART, ...PUBLICACIONES_ART, ...MOTIVOS_ART, ...AVISOS_ART, ...EN_LINEA_ART, ...CARTA_ART, loteria, revista, rotulo, quees,
};

/** El dibujo que le toca: con una carta de la cual tomar la letra y los colores, el que sale de ella. */
export const artDe = (id: FormatoId, d?: Pick<DatosFormato, 'deCarta'>): FormatoArt => (d?.deCarta && esConDato(id) ? DATO_ART[id] : FORMATOS_ART[id]);

/* ── Lo que usa la pantalla ───────────────────────────────── */

export async function prepararFormato(id: FormatoId, d?: Pick<DatosFormato, 'enLinea' | 'deCarta'>): Promise<void> {
  const carta = d?.enLinea?.carta ?? d?.deCarta?.carta;
  await Promise.all([cargarLetras(artDe(id, d).letras), carta && cargarLetrasDeCarta(carta), carta && esDeCarta(id) && cargarUtileria(id, carta)]);
}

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

export function encuadreDe(id: FormatoId, d: DatosFormato, f: Pick<FotosFormato, 'plato' | 'otros' | 'encuadre'>, marco?: Marco): Vista {
  const art = artDe(id, d), m = marco ?? art.marcoDe?.(d, f) ?? art.marco, [w, h] = tamano(f.plato);
  const escala = Math.max(m.w / w, m.h / h) * m.z * (f.encuadre?.z ?? 1);
  return { escala, ancho: m.w / escala / w, alto: m.h / escala / h, proporcion: m.w / m.h, redondo: !!m.redondo };
}

/**
 * Pinta el formato en el lienzo dado, al tamaño que tenga (la miniatura es el
 * mismo dibujo, más chico).
 */
export function pintarFormato(canvas: HTMLCanvasElement, id: FormatoId, d: DatosFormato, f: FotosFormato, t?: number): void {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('canvas');
  const art = artDe(id, d);
  c.setTransform(canvas.width / ANCHO, 0, 0, canvas.height / ALTO, 0, 0);
  c.clearRect(0, 0, ANCHO, ALTO);
  c.save();
  art.draw({ c, d, f, alto: ALTO, t: t ?? art.poster });
  c.restore();
}

/** La pieza terminada, al tamaño del archivo que se comparte. */
export async function dibujarFormato(id: FormatoId, d: DatosFormato, f: FotosFormato, ancho = ANCHO): Promise<HTMLCanvasElement> {
  await prepararFormato(id, d);
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = Math.round((ancho * ALTO) / ANCHO);
  pintarFormato(canvas, id, d, f);
  return canvas;
}
