'use client';

/* La mesa del pedido sale solo del QR (dueño, 2026-12-30): el que abrió la
   carta o uno escaneado aquí. No se escribe el número. Para cambiarse de
   mesa se escanea la nueva. */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons-carta';

const EscanerMesa = dynamic(() => import('@/components/checkout/escaner-mesa'), { ssr: false });

export default function MesaPedido({
  local, totalMesas, numero, etiqueta, detectada, error, onEscaneada, activeBg, activeText,
}: {
  local: { restaurantId: string; slug?: string | null };
  totalMesas: number;
  /** La mesa escaneada, o null mientras no haya una. */
  numero: number | null;
  /** Textos que el local puede cambiar. */
  etiqueta: string;
  detectada: string;
  error?: string;
  onEscaneada: (mesa: number) => void;
  activeBg: string;
  activeText: string;
}) {
  const [escaneando, setEscaneando] = useState(false);

  return (
    <div>
      <span className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>{numero ? etiqueta : '¿En qué mesa estás?'}</span>
      {numero ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 13, marginTop: 8, padding: '13px 16px', borderRadius: 'var(--m-r-md)', background: 'var(--surface-1)', border: '1px solid var(--u-hair-2)' }}>
          <div aria-hidden style={{ width: 46, height: 46, borderRadius: 'var(--m-r-sm)', flexShrink: 0, display: 'grid', placeItems: 'center', background: activeBg, color: activeText, fontWeight: 700, fontSize: 'var(--m-fs-2xl)' }}>
            {numero}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 'var(--m-fs-md)', color: 'var(--u-text)' }}>Mesa {numero}</div>
            <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', marginTop: 2 }}>{detectada}</div>
          </div>
          <button type="button" className="press" onClick={() => setEscaneando(true)}
            style={{ minHeight: 'var(--m-tap)', padding: '0 4px', background: 'none', border: 'none', cursor: 'pointer', font: 'inherit', fontWeight: 600, fontSize: 'var(--m-fs-sm)', color: 'var(--brand-accent-ink, var(--u-text))', flexShrink: 0 }}>
            Cambiar
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="press" onClick={() => setEscaneando(true)}
            style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 8, minHeight: 48, padding: '0 14px', borderRadius: 'var(--radius-lg)', border: `1px solid ${error ? 'var(--c-danger, #f87171)' : 'var(--u-hair-2)'}`, background: 'var(--surface-1)', color: 'var(--u-text)', cursor: 'pointer', font: 'inherit', fontWeight: 600, fontSize: 'var(--m-fs-sm)' }}>
            <Icon name="qr" size={18} /> Escanear el QR de la mesa
          </button>
          <p data-campo-error={error ? true : undefined} role={error ? 'alert' : undefined}
            style={{ margin: '7px 0 0', fontSize: 'var(--m-fs-xs)', color: error ? 'var(--c-danger, #ff6b6b)' : 'var(--u-text-3)' }}>
            {error || 'Para comer aquí, escanea el QR que está en tu mesa.'}
          </p>
        </>
      )}
      {escaneando && (
        <EscanerMesa
          local={local}
          totalMesas={totalMesas}
          onCerrar={() => setEscaneando(false)}
          onMesa={(mesa) => { setEscaneando(false); onEscaneada(mesa); }}
        />
      )}
    </div>
  );
}
