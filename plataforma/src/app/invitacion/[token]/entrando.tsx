'use client';

import { useEffect } from 'react';
import { Glass } from '@/components/glass';

/** Ya aceptó y es su sesión: va al panel con una navegación de documento
    (un `redirect()` del servidor no pasaría por el proxy). */
export default function Entrando({ url }: { url: string }) {
  useEffect(() => { window.location.assign(url); }, [url]);
  return (
    <Glass style={{ padding: '28px 24px', textAlign: 'center' }}>
      <p role="status" style={{ margin: 0, fontSize: 15, color: 'var(--u-text)' }}>Entrando a tu panel…</p>
      <a href={url} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, marginTop: 8, fontWeight: 600, color: 'var(--brand-accent-ink)' }}>Entrar</a>
    </Glass>
  );
}
