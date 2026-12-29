'use client';

import { useState, type CSSProperties } from 'react';
import { Icon } from '@/components/icons-carta';
import { linkMyAccountByPhone } from '@/lib/actions/loyalty';
import { getLocalProfile } from '@/lib/customer-local';
import { leerMonto } from '@/lib/money';

const campo: CSSProperties = {
  width: '100%',
  minWidth: 0,
  boxSizing: 'border-box',
  minHeight: 'var(--m-tap)',
  padding: '11px 13px',
  borderRadius: 'var(--m-r-md)',
  border: '1px solid var(--u-hair-2)',
  background: 'var(--surface-2)',
  color: 'var(--u-text)',
  fontSize: 'max(16px, var(--m-fs-md))',
  outline: 'none',
};

export default function RecuperarPedidos({ restaurantId, onLinked }: {
  restaurantId: string;
  onLinked: () => void;
}) {
  const [phone, setPhone] = useState('');
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function enlazar(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const numero = phone.replace(/\D/g, '');
    const monto = leerMonto(total);
    if (numero.length < 8) { setError('Ingresa tu número de 8 dígitos.'); return; }
    if (!total.trim() || !Number.isFinite(monto) || monto < 0) {
      setError('Ingresa el total de tu pedido más reciente.'); return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await linkMyAccountByPhone(restaurantId, numero, monto);
      if (res.error) setError(res.error);
      else onLinked();
    } catch {
      setError('No se pudo enlazar tu historial. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details
      style={{ marginTop: 12, paddingTop: 4, borderTop: '1px solid var(--u-hair)' }}
      onToggle={(e) => {
        if (e.currentTarget.open && !phone) setPhone(getLocalProfile(restaurantId)?.phone ?? '');
      }}
    >
      <summary style={{ minHeight: 'var(--m-tap)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: 'var(--u-text-2)', fontSize: 'var(--m-fs-sm)', fontWeight: 600, cursor: 'pointer', listStyle: 'none' }}>
        <span>Recuperar pedidos anteriores</span>
        <Icon name="chevronRight" size={14} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
      </summary>
      <form onSubmit={enlazar} style={{ display: 'grid', gap: 8, paddingTop: 4 }}>
        <p className="t-mute" style={{ fontSize: 'var(--m-fs-sm)', margin: 0, lineHeight: 1.5 }}>
          Confirma el teléfono y el total de tu último pedido para enlazarlo a tu cuenta.
        </p>
        <input
          style={campo}
          aria-label="Teléfono de tu último pedido"
          placeholder="Tu número (8 dígitos)"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          style={campo}
          aria-label="Total de tu último pedido en quetzales"
          placeholder="Total de tu pedido más reciente (Q)"
          inputMode="decimal"
          value={total}
          onChange={(e) => setTotal(e.target.value)}
        />
        {error && <p role="alert" style={{ color: 'var(--c-danger)', fontSize: 'var(--m-fs-sm)', margin: 0 }}>{error}</p>}
        <button
          type="submit"
          className="press btn-accent"
          disabled={busy}
          style={{ minHeight: 'var(--m-tap)', borderRadius: 'var(--m-r-md)', border: 'none', fontWeight: 700, fontSize: 'var(--m-fs-md)', cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1 }}
        >
          {busy ? 'Enlazando…' : 'Enlazar pedidos'}
        </button>
      </form>
    </details>
  );
}
