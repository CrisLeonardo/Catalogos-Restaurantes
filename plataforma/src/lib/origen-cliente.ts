/* De qué pieza de «Atrae clientes» llegó el comensal (fase 4, migración 215).

   El enlace de cada pieza lleva `?o=estado|bolsa|ticket|mensaje`: solo el
   nombre de la pieza, nada de la persona. Al abrir la carta se guarda en el
   aparato siete días —quien vio el estado el lunes y pide el viernes cuenta—
   y se quita de la URL para que un enlace copiado no lo arrastre. Gana la
   última pieza que abrió. El checkout lo manda con el pedido y lo olvida al
   confirmar. Todo con try/catch: sin almacenamiento, el pedido sale igual. */

import { esOrigen, type Origen } from '@/lib/atrae-clientes';

const DURA_MS = 7 * 24 * 60 * 60 * 1000;
const clave = (restaurantId: string) => `leogin:origen:${restaurantId}`;

export function capturarOrigen(restaurantId: string): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has('o')) return;
  const o = params.get('o');
  if (esOrigen(o)) {
    try {
      window.localStorage.setItem(clave(restaurantId), JSON.stringify({ o, hasta: Date.now() + DURA_MS }));
    } catch { /* sin almacenamiento */ }
  }
  params.delete('o');
  const qs = params.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
}

export function leerOrigen(restaurantId: string): Origen | null {
  if (typeof window === 'undefined') return null;
  try {
    const crudo = window.localStorage.getItem(clave(restaurantId));
    if (!crudo) return null;
    const { o, hasta } = JSON.parse(crudo) as { o?: unknown; hasta?: unknown };
    if (!esOrigen(o) || typeof hasta !== 'number' || hasta < Date.now()) {
      window.localStorage.removeItem(clave(restaurantId));
      return null;
    }
    return o;
  } catch {
    return null;
  }
}

export function olvidarOrigen(restaurantId: string): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(clave(restaurantId)); } catch { /* nada */ }
}
