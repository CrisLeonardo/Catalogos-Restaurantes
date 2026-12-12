'use client';

import { useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { mundoDeRuta } from '@/lib/mundo-pase';

/**
 * Mantiene `<html data-mundo>` al navegar dentro del panel.
 *
 * El layout raíz pone el atributo en el primer pintado, pero no se vuelve a
 * pintar al cambiar de ruta del lado del cliente: sin esto, entrar a Pedidos
 * y volver a Hoy dejaría Hoy en papel y tinta. Va en `useLayoutEffect` y no
 * en `useEffect` para cambiarlo ANTES de pintar: con `useEffect` la pantalla
 * nueva salía un instante con los colores de la anterior.
 */
export default function MundoDeRuta() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    const html = document.documentElement;
    const mundo = mundoDeRuta(pathname);
    if (mundo) html.setAttribute('data-mundo', mundo);
    else html.removeAttribute('data-mundo');
  }, [pathname]);
  return null;
}
