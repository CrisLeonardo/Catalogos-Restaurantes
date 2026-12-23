'use client';

import { useEffect, useState, type ReactNode } from 'react';

/** El hueco existe antes que el texto: un `role="status"` que ya nace lleno
    muchos lectores de pantalla no lo anuncian. */
export function AvisoRepetir({ texto, children }: { texto: string | null; children?: ReactNode }) {
  const [dicho, setDicho] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setDicho(texto), 60);
    return () => clearTimeout(id);
  }, [texto]);
  return (
    <div role="status">
      {dicho && (
        <div className="m-surface anim-fade-up" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '10px 14px', marginBottom: 'var(--m-sp-3)', borderRadius: 'var(--m-r-md)', fontSize: 'var(--m-fs-sm)', lineHeight: 1.45, color: 'var(--u-text)' }}>
          <span style={{ flex: '1 1 180px', minWidth: 0 }}>{dicho}</span>
          {children}
        </div>
      )}
    </div>
  );
}
