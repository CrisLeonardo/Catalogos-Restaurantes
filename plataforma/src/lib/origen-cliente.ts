/* De qué pieza de «Atrae clientes» llegó el comensal (fase 4, migración 215).

   El enlace de cada pieza lleva `?o=estado|bolsa|ticket|mensaje` y el de un
   cartel compartido, su código (`?c=k7m2xp`, migración 221): solo la pieza,
   nada de la persona. Al abrir la carta se guarda en el aparato siete días
   —quien vio el estado el lunes y pide el viernes cuenta— y se quita de la
   URL para que un enlace copiado no lo arrastre. Gana la última pieza que
   abrió. El checkout lo manda con el pedido y lo olvida al confirmar. Todo
   con try/catch: sin almacenamiento, el pedido sale igual. */

import { esOrigen, type Origen } from '@/lib/atrae-clientes';
import { esCodigo, estadoOferta, leerOferta, type OfertaCartel } from '@/lib/cartel';

const DURA_MS = 7 * 24 * 60 * 60 * 1000;
const clave = (restaurantId: string) => `leogin:origen:${restaurantId}`;
const claveVistos = (restaurantId: string) => `leogin:carteles-vistos:${restaurantId}`;

export interface OrigenGuardado {
  origen: Origen;
  /** El cartel por el que entró, si venía con código. */
  cartel: string | null;
  oferta: OfertaCartel | null;
}

/**
 * Guarda de dónde llegó y limpia la URL. `oferta` es la del cartel de ese
 * código, que ya resolvió el servidor. Devuelve el código si es la primera
 * vez que este aparato abre ese cartel, para contarlo una sola vez.
 */
export function capturarOrigen(restaurantId: string, oferta: OfertaCartel | null = null): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (!params.has('o') && !params.has('c')) return null;
  const c = params.get('c');
  const cartel = esCodigo(c) ? c : null;
  const o = cartel ? 'estado' : params.get('o');
  let nuevo: string | null = null;
  if (esOrigen(o)) {
    try {
      window.localStorage.setItem(clave(restaurantId), JSON.stringify({ o, hasta: Date.now() + DURA_MS, ...(cartel ? { c: cartel, oferta } : {}) }));
      if (cartel) {
        const crudo: unknown = JSON.parse(window.localStorage.getItem(claveVistos(restaurantId)) ?? '[]');
        const vistos = Array.isArray(crudo) ? crudo.filter(esCodigo) : [];
        if (!vistos.includes(cartel)) {
          window.localStorage.setItem(claveVistos(restaurantId), JSON.stringify([cartel, ...vistos].slice(0, 30)));
          nuevo = cartel;
        }
      }
    } catch { /* sin almacenamiento */ }
  }
  params.delete('o');
  params.delete('c');
  const qs = params.toString();
  window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
  return nuevo;
}

export function leerOrigen(restaurantId: string): OrigenGuardado | null {
  if (typeof window === 'undefined') return null;
  try {
    const crudo = window.localStorage.getItem(clave(restaurantId));
    if (!crudo) return null;
    const { o, c, oferta, hasta } = JSON.parse(crudo) as { o?: unknown; c?: unknown; oferta?: unknown; hasta?: unknown };
    if (!esOrigen(o) || typeof hasta !== 'number' || hasta < Date.now()) {
      window.localStorage.removeItem(clave(restaurantId));
      return null;
    }
    const cartel = esCodigo(c) ? c : null;
    return { origen: o, cartel, oferta: cartel ? leerOferta(oferta) : null };
  } catch {
    return null;
  }
}

/** El pedido ya salió: el siguiente llega por su cuenta. Con una oferta
    todavía vigente se conserva, porque la carta la sigue enseñando. */
export function olvidarOrigen(restaurantId: string): void {
  if (typeof window === 'undefined') return;
  const oferta = leerOrigen(restaurantId)?.oferta;
  if (oferta && estadoOferta(oferta, Date.now()) !== 'terminada') return;
  try { window.localStorage.removeItem(clave(restaurantId)); } catch { /* nada */ }
}
