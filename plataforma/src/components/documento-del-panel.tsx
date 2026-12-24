'use client';

import { useLayoutEffect } from 'react';

/**
 * El panel tiene que llegar como DOCUMENTO.
 *
 * El layout raíz arma un `<html>` distinto para el panel (`data-admin-area`,
 * tema fijo) y para la web de Leogin y las cartas, y no se vuelve a pintar al
 * navegar del lado del cliente. Si se llega al panel desde fuera con un
 * `<Link>`, un `router.push` o un `redirect()`, quedan las marcas de la página
 * anterior y el panel sale con colores mezclados (así pasaba de Mi cuenta ›
 * Pagos a la suscripción, 2026-12-24). Los enlaces hacia el panel van con
 * `<a>`; esto es la red por si alguno se escapa: pide el documento una vez.
 */
export default function DocumentoDelPanel() {
  useLayoutEffect(() => {
    const clave = `leogin:documento-panel:${window.location.pathname}`;
    try {
      if (document.documentElement.hasAttribute('data-admin-area')) {
        sessionStorage.removeItem(clave);
        return;
      }
      // Una sola vez por ruta: nunca un bucle de recargas.
      if (sessionStorage.getItem(clave)) return;
      sessionStorage.setItem(clave, '1');
    } catch {
      return; // sin sessionStorage no hay cómo evitar el bucle
    }
    window.location.reload();
  }, []);
  return null;
}
