'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const ZOOM_MAX = 3;

/**
 * Acercar el plano: con dos dedos, con Ctrl + rueda o con los botones, dejando
 * quieto el punto que se está mirando. `propio` es el acercamiento con el que
 * nace un salón tan apretado que sus mesas no se podrían tocar.
 */
export function useZoom(propio: number) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const [elegido, setElegido] = useState<number | null>(null);
  const zoom = Math.min(ZOOM_MAX, Math.max(1, elegido ?? propio));
  const zoomRef = useRef(zoom);
  const pendiente = useRef<{ fx: number; fy: number; z0: number; z1: number; sl: number; st: number } | null>(null);
  useLayoutEffect(() => { zoomRef.current = zoom; }, [zoom]);

  const acercar = useCallback((z: number, fx?: number, fy?: number) => {
    const el = scroller.current;
    const z1 = Math.min(ZOOM_MAX, Math.max(1, z));
    const z0 = zoomRef.current;
    if (!el || Math.abs(z1 - z0) < 0.001) return;
    pendiente.current = { fx: fx ?? el.clientWidth / 2, fy: fy ?? el.clientHeight / 2, z0, z1, sl: el.scrollLeft, st: el.scrollTop };
    zoomRef.current = z1;
    setElegido(z1);
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    const p = pendiente.current;
    if (!el || !p) return;
    pendiente.current = null;
    el.scrollLeft = (p.sl + p.fx) * (p.z1 / p.z0) - p.fx;
    el.scrollTop = (p.st + p.fy) * (p.z1 / p.z0) - p.fy;
  }, [zoom]);

  /* El pellizco va con eventos táctiles y no de puntero: en cuanto el
     navegador empieza a desplazar con un dedo cancela ese puntero, y el
     segundo dedo llegaría huérfano. */
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let d0 = 0;
    let z0 = 1;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const start = (e: TouchEvent) => { if (e.touches.length === 2) { d0 = dist(e.touches); z0 = zoomRef.current; } };
    const move = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !d0) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const [a, b] = [e.touches[0], e.touches[1]];
      acercar(z0 * (dist(e.touches) / d0), (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
    };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) d0 = 0; };
    const rueda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // la rueda sola desplaza, como siempre
      e.preventDefault();
      const r = el.getBoundingClientRect();
      acercar(zoomRef.current * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('wheel', rueda, { passive: false });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('wheel', rueda);
    };
  }, [acercar]);

  return { scroller, zoom, acercar, maximo: ZOOM_MAX };
}
