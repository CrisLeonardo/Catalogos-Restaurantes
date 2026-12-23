'use client';

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface Tamano { w: number; h: number }

/**
 * Cuánto mide el hueco donde va el plano. Arranca con lo que el servidor
 * supone de este aparato, para que el local salga ya dibujado, y se
 * corrige antes del primer pintado.
 */
export function useTamano<T extends HTMLElement>(inicial: Tamano): [RefObject<T | null>, Tamano] {
  const ref = useRef<T | null>(null);
  const [tam, setTam] = useState<Tamano>(inicial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) setTam((t) => (Math.abs(t.w - w) < 1 && Math.abs(t.h - h) < 1 ? t : { w, h }));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    window.addEventListener('resize', medir);
    return () => { ro.disconnect(); window.removeEventListener('resize', medir); };
  }, []);
  return [ref, tam];
}
