'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { Limites } from '@/lib/plano-dibujo';

const DURA = 260;
const iguales = (a: Limites, b: Limites) =>
  Math.abs(a.x0 - b.x0) < 1 && Math.abs(a.y0 - b.y0) < 1 && Math.abs(a.x1 - b.x1) < 1 && Math.abs(a.y1 - b.y1) < 1;

/**
 * Las paredes caminan hasta su lugar nuevo en vez de saltar: así se entiende
 * que siguen a las piezas. `clave` cambia al pasar a otro nivel o girar el
 * aparato; ahí no hay nada que seguir y aparecen de una vez.
 */
export function useLimites(meta: Limites, clave: string): Limites {
  const [actual, setActual] = useState(meta);
  const vivo = useRef(meta);
  const antes = useRef(clave);
  const { x0, y0, x1, y1 } = meta;

  useLayoutEffect(() => {
    const fin: Limites = { x0, y0, x1, y1 };
    const de = vivo.current;
    const pon = (l: Limites) => { vivo.current = l; setActual(l); };
    const quieto = antes.current !== clave || iguales(de, fin)
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    antes.current = clave;
    if (quieto) { pon(fin); return; }

    let cuadro = 0;
    let t0 = 0;
    const paso = (t: number) => {
      t0 ||= t;
      const k = Math.min(1, (t - t0) / DURA);
      const e = 1 - (1 - k) ** 3;
      const entre = (a: number, b: number) => a + (b - a) * e;
      pon(k === 1 ? fin : { x0: entre(de.x0, x0), y0: entre(de.y0, y0), x1: entre(de.x1, x1), y1: entre(de.y1, y1) });
      if (k < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [x0, y0, x1, y1, clave]);

  return actual;
}
