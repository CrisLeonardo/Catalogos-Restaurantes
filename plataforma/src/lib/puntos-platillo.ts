/* ============================================================
   PUNTOS QUE DA UN PLATILLO (carta pública)
   ------------------------------------------------------------
   «+5 pts» junto al precio y «Con este platillo sumas 5 puntos» al abrirlo
   (maqueta MAQUETA_PUNTOS_POR_PLATILLO_Y_BARRA_VITRINA_2026-12-08).

   Es la MISMA regla con la que se acredita un pedido
   (`puntosDelPedido`, lib/db/loyalty.ts): si el platillo define sus propios
   puntos, esos; si no, `rate` puntos por cada `amount` gastados, redondeado
   hacia abajo. Un platillo que no llega a 1 punto devuelve 0 y la carta no
   dice nada: nunca «+0 pts».

   Función pura, sin datos del servidor: la carta la usa en el navegador con
   la regla que le pasa la página.
   ============================================================ */

export interface ReglaPuntos {
  /** Puntos que se ganan… */
  rate: number;
  /** …por cada tanto gastado (Q). */
  amount: number;
}

/** Los puntos de UNA unidad del platillo a ese precio. */
export function puntosDePlatillo(
  precio: number,
  propios: number | null | undefined,
  regla: ReglaPuntos,
): number {
  if (propios !== null && propios !== undefined) return Math.max(0, Math.floor(Number(propios)) || 0);
  const rate = Number(regla.rate);
  const amount = Number(regla.amount);
  if (!(rate > 0) || !(amount > 0) || !(precio > 0)) return 0;
  return Math.max(0, Math.floor((precio * rate) / amount));
}

/**
 * ¿El dueño dejó encendido «Mostrar en la carta cuántos puntos da cada
 * platillo»? Va en `module_settings.loyalty.puntosEnCarta`, junto al on/off de
 * Lealtad (sin migración). Encendido por omisión.
 */
export function puntosEnCartaEncendido(moduleSettings: unknown): boolean {
  const loyalty = (moduleSettings as { loyalty?: { puntosEnCarta?: unknown } } | null | undefined)?.loyalty;
  return loyalty?.puntosEnCarta !== false;
}
