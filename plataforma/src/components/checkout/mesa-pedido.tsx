'use client';

/* «¿En qué mesa estás?» (dueño, 2026-12-24): un solo campo para escribir el
   número y el escáner al lado. Nada de una cuadrícula con todas las mesas.
   Si el número viene del QR, se enseña ya puesto. */

import { useId, useState } from 'react';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons-carta';

const EscanerMesa = dynamic(() => import('@/components/checkout/escaner-mesa'), { ssr: false });

export default function MesaPedido({
  local, totalMesas, numero, porQr, etiqueta, detectada, error, puedeCambiar,
  onEscribir, onCambiar, onEscaneada, activeBg, activeText,
}: {
  local: { restaurantId: string; slug?: string | null };
  totalMesas: number;
  numero: number | null;
  porQr: boolean;
  /** Textos que el local puede cambiar. */
  etiqueta: string;
  detectada: string;
  error?: string;
  puedeCambiar: boolean;
  onEscribir: (numero: number | null) => void;
  onCambiar: () => void;
  onEscaneada: (mesa: number) => void;
  activeBg: string;
  activeText: string;
}) {
  const [escaneando, setEscaneando] = useState(false);
  const id = useId();
  const notaId = `${id}-nota`;

  if (porQr && numero) {
    return (
      <div>
        <span className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>{etiqueta}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 13, marginTop: 8, padding: '13px 16px', borderRadius: 'var(--m-r-md)', background: 'var(--surface-1)', border: '1px solid var(--u-hair-2)' }}>
          <div aria-hidden style={{ width: 46, height: 46, borderRadius: 'var(--m-r-sm)', flexShrink: 0, display: 'grid', placeItems: 'center', background: activeBg, color: activeText, fontWeight: 700, fontSize: 'var(--m-fs-2xl)' }}>
            {numero}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 'var(--m-fs-md)', color: 'var(--u-text)' }}>Mesa {numero}</div>
            <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', marginTop: 2 }}>{detectada}</div>
          </div>
          {puedeCambiar && (
            <button type="button" className="press" onClick={onCambiar}
              style={{ minHeight: 'var(--m-tap)', padding: '0 4px', background: 'none', border: 'none', cursor: 'pointer', font: 'inherit', fontWeight: 600, fontSize: 'var(--m-fs-sm)', color: 'var(--brand-accent-ink, var(--u-text))', flexShrink: 0 }}>
              Cambiar
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', cursor: 'pointer' }}>¿En qué mesa estás?</label>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={numero ?? ''}
          onChange={(e) => {
            const cifras = e.target.value.replace(/\D/g, '').slice(0, 3);
            onEscribir(cifras ? Number(cifras) : null);
          }}
          placeholder="Número de mesa"
          aria-invalid={error ? true : undefined}
          aria-describedby={notaId}
          className="ct-body"
          style={{ flex: 1, minWidth: 0, minHeight: 48, padding: '0 14px', borderRadius: 'var(--radius-lg)', color: 'var(--u-text)', fontSize: 'var(--m-fs-lg)', fontVariantNumeric: 'tabular-nums', background: 'var(--surface-2)', border: `1px solid ${error ? 'var(--c-danger, #f87171)' : 'var(--u-hair)'}` }}
        />
        <button type="button" className="press" onClick={() => setEscaneando(true)} aria-label="Escanear el QR de la mesa"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 48, padding: '0 14px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--u-hair-2)', background: 'var(--surface-1)', color: 'var(--u-text)', cursor: 'pointer', font: 'inherit', fontWeight: 600, fontSize: 'var(--m-fs-sm)', flexShrink: 0 }}>
          <Icon name="qr" size={18} /> Escanear
        </button>
      </div>
      <p id={notaId} data-campo-error={error ? true : undefined} role={error ? 'alert' : undefined}
        style={{ margin: '7px 0 0', fontSize: 'var(--m-fs-xs)', color: error ? 'var(--c-danger, #ff6b6b)' : 'var(--u-text-3)' }}>
        {error || 'Está en tu mesa, junto al QR.'}
      </p>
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
