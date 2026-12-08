'use client';

/* Motor de movimiento de la propuesta: un solo lugar, sin peso de más.
   - Marca `html.pr-js` para que lo oculto-hasta-entrar solo exista si hay JS.
   - Dos entradas distintas, no una igual para todo: los títulos suben desde
     una máscara y los «papeles» (casos, recibo) cuelgan/se imprimen. Las dispara
     un IntersectionObserver: nada de librerías para eso.
   - Lenis suaviza la rueda del mouse (sobre el scroll nativo, sin
     reemplazarlo) y solo se descarga con puntero fino: ni en el teléfono ni
     con «reducir movimiento».
   Con «reducir movimiento» todo está ya a la vista. */

import { useEffect } from 'react';
import 'lenis/dist/lenis.css';
import { fijarLenis } from './lenis-ref';

export function Motor() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const html = document.documentElement;
    html.classList.add('pr-js');

    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    document.querySelectorAll('[data-pr-titulo], [data-pr-papeles]').forEach((el) => io.observe(el));

    let cancelado = false;
    let lenis: { destroy: () => void } | null = null;
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      import('lenis').then(({ default: Lenis }) => {
        if (cancelado) return;
        const l = new Lenis({ autoRaf: true, lerp: 0.11, smoothWheel: true, anchors: { offset: -72 } });
        lenis = l;
        fijarLenis(l);
      });
    }

    return () => {
      cancelado = true;
      io.disconnect();
      lenis?.destroy();
      fijarLenis(null);
      html.classList.remove('pr-js');
    };
  }, []);

  return null;
}
