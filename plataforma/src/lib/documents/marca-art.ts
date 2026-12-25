/* ============================================================
   «HECHO CON LEOGIN» EN UN CANVAS (plan Atrae clientes, D2)
   ------------------------------------------------------------
   La firma chica que llevan las piezas que el restaurante publica o
   imprime: «hecho con» + la comanda + «leogin», con los trazos oficiales
   (`lib/marca/trazos.mjs`), así no depende de cargar Bricolage. Los
   huecos de la comanda son recortes de verdad (evenodd): se ve el fondo.
   Va pequeña y en un tono de la paleta de la pieza: no compite con la
   marca del restaurante.
   ============================================================ */

import { COMANDA_ALTO, COMANDA_ANCHO, COMANDA_NORMAL, NOMBRE_D } from '@/lib/marca/trazos.mjs';

/** Ancho de los trazos del nombre a tamaño de letra 100 (de NOMBRE_VIEWBOX). */
const NOMBRE_ANCHO_100 = 239.1;
const NOMBRE_X0 = 3.6;

function medir(ctx: CanvasRenderingContext2D, size: number, familia: string) {
  ctx.font = `500 ${size}px ${familia}`;
  const texto = ctx.measureText('hecho con').width, alto = size * 1.05, em = size * 1.2;
  const comanda = (alto * COMANDA_ANCHO) / COMANDA_ALTO, g1 = size * 0.32, g2 = size * 0.18;
  return { texto, alto, em, comanda, g1, g2, total: texto + g1 + comanda + g2 + (NOMBRE_ANCHO_100 * em) / 100 };
}

/** Lo que ocupa la firma a lo ancho, para apoyarla en un lado. */
export function anchoHecho(ctx: CanvasRenderingContext2D, size: number, familia: string): number {
  ctx.save();
  const { total } = medir(ctx, size, familia);
  ctx.restore();
  return total;
}

/**
 * Dibuja «hecho con [comanda] leogin» centrado en `cx`, con la línea base
 * en `base`. `size` es el tamaño de la letra de «hecho con».
 */
export function dibujarHecho(ctx: CanvasRenderingContext2D, cx: number, base: number, size: number, color: string, familia: string): void {
  ctx.save();
  const m = medir(ctx, size, familia);
  let x = cx - m.total / 2;

  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('hecho con', x, base);
  x += m.texto + m.g1;

  // La comanda se apoya en la línea base, como una letra alta.
  ctx.save();
  ctx.translate(x, base - m.alto + size * 0.08);
  ctx.scale(m.alto / COMANDA_ALTO, m.alto / COMANDA_ALTO);
  ctx.fill(new Path2D(COMANDA_NORMAL), 'evenodd');
  ctx.restore();
  x += m.comanda + m.g2;

  ctx.save();
  ctx.translate(x - (NOMBRE_X0 * m.em) / 100, base);
  ctx.scale(m.em / 100, m.em / 100);
  ctx.fill(new Path2D(NOMBRE_D));
  ctx.restore();
  ctx.restore();
}
