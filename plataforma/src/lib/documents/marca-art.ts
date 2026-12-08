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

/**
 * Dibuja «hecho con [comanda] leogin» centrado en `cx`, con la línea base
 * en `base`. `size` es el tamaño de la letra de «hecho con».
 */
export function dibujarHecho(ctx: CanvasRenderingContext2D, cx: number, base: number, size: number, color: string, familia: string): void {
  const texto = 'hecho con';
  ctx.save();
  ctx.font = `500 ${size}px ${familia}`;
  const tw = ctx.measureText(texto).width;
  const alto = size * 1.05;
  const anchoComanda = (alto * COMANDA_ANCHO) / COMANDA_ALTO;
  const em = size * 1.2;
  const anchoNombre = (NOMBRE_ANCHO_100 * em) / 100;
  const g1 = size * 0.32;
  const g2 = size * 0.18;
  let x = cx - (tw + g1 + anchoComanda + g2 + anchoNombre) / 2;

  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(texto, x, base);
  x += tw + g1;

  // La comanda se apoya en la línea base, como una letra alta.
  ctx.save();
  ctx.translate(x, base - alto + size * 0.08);
  ctx.scale(alto / COMANDA_ALTO, alto / COMANDA_ALTO);
  ctx.fill(new Path2D(COMANDA_NORMAL), 'evenodd');
  ctx.restore();
  x += anchoComanda + g2;

  ctx.save();
  ctx.translate(x - (NOMBRE_X0 * em) / 100, base);
  ctx.scale(em / 100, em / 100);
  ctx.fill(new Path2D(NOMBRE_D));
  ctx.restore();
  ctx.restore();
}
