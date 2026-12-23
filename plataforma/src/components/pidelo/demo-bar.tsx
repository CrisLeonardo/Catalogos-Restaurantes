'use client';

import { useLayoutEffect, useRef } from 'react';

/* Aviso superior de la demo. Publica su alto REAL en `--m-aviso` para que
   lo pegajoso de la carta (la fila de categorías) se fije debajo y no detrás
   (correcciones dic-2026, D12-06). Cambia de alto al partirse en dos
   renglones, por eso se mide. Las cartas reales no lo montan: la variable no
   existe y todo sigue pegado arriba. */
export function DemoBar({ texto, destino, cta }: { texto: string; destino: string; cta: string }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const raiz = document.documentElement;
    const medir = () => raiz.style.setProperty('--m-aviso', `${el.getBoundingClientRect().height}px`);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => { obs.disconnect(); raiz.style.removeProperty('--m-aviso'); };
  }, []);

  return (
    <aside
      ref={ref}
      aria-label="Demo de Leogin"
      className="glass-solid"
      style={{
        position: 'sticky', top: 0, zIndex: 50,
        borderRadius: 0, borderLeft: 'none', borderRight: 'none', borderTop: 'none',
        padding: 'calc(8px + env(safe-area-inset-top, 0px)) 16px 8px',
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 10, rowGap: 2, fontSize: 12.5,
      }}
    >
      <span className="t-mute">{texto}</span>
      <a href={destino} className="press" style={{ color: 'var(--brand-accent-ink)', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
        {cta}
      </a>
    </aside>
  );
}
