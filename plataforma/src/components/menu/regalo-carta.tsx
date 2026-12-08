'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons-carta';
import GoogleSignInButton from '@/components/menu/google-signin';
import { getMyAccount } from '@/lib/actions/loyalty';
import { textosDelRegalo, type RegaloCarta } from '@/lib/regalo-carta';

/* Maqueta aprobada: docs/diseno/MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08.html §1.
   Quien no ha entrado ve una tarjeta con lo que gana y el botón de Google;
   con la «×» se va 7 días en ese teléfono. Quien ya entró ve solo su saldo,
   que abre los premios. */

const SIETE_DIAS = 7 * 24 * 60 * 60 * 1000;
const clave = (id: string) => `leogin:regalo-cerrado:${id}`;

function cerradaHace(id: string): boolean {
  try {
    const t = Number(localStorage.getItem(clave(id)));
    return Number.isFinite(t) && t > 0 && Date.now() - t < SIETE_DIAS;
  } catch {
    return false;
  }
}

type Estado = { tipo: 'nada' } | { tipo: 'invitar' } | { tipo: 'saldo'; puntos: number };

export default function RegaloEnCarta({ restaurantId, regalo, onPuntos }: {
  restaurantId: string;
  regalo: RegaloCarta;
  onPuntos: () => void;
}) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'nada' });

  useEffect(() => {
    let vigente = true;
    getMyAccount(restaurantId).then((cuenta) => {
      if (!vigente) return;
      if (cuenta.loggedIn) {
        setEstado(cuenta.loyalty ? { tipo: 'saldo', puntos: cuenta.loyalty.balance } : { tipo: 'nada' });
      } else {
        setEstado(cerradaHace(restaurantId) ? { tipo: 'nada' } : { tipo: 'invitar' });
      }
    }).catch(() => { /* sin conexión: no se enseña nada */ });
    return () => { vigente = false; };
  }, [restaurantId]);

  if (estado.tipo === 'nada') return null;

  if (estado.tipo === 'saldo') {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '12px 0 0' }}>
        <button
          type="button"
          className="press m-surface"
          onClick={onPuntos}
          aria-label={`Tienes ${estado.puntos} puntos. Ver premios`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 36, padding: '6px 12px',
            borderRadius: 999, cursor: 'pointer', color: 'var(--u-text)', font: 'inherit',
            fontSize: 'var(--m-fs-xs)', fontWeight: 700,
          }}
        >
          <Icon name="star" size={14} />
          <span className="tabular-nums" style={{ color: 'var(--brand-accent-ink, var(--brand-accent))' }}>{estado.puntos}</span>
          {estado.puntos === 1 ? 'punto' : 'puntos'}
        </button>
      </div>
    );
  }

  const { titulo, detalle } = textosDelRegalo(regalo);
  return (
    <section
      aria-label="Puntos de regalo"
      className="m-surface"
      style={{
        display: 'flex', alignItems: 'center', gap: 12, margin: '12px 0 0', padding: 12,
        borderRadius: 'var(--m-r-lg)', color: 'var(--u-text)',
      }}
    >
      <span
        aria-hidden
        style={{
          display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, borderRadius: 12,
          background: 'var(--brand-accent)', color: 'var(--brand-on-accent)',
        }}
      >
        <Icon name="gift" size={20} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 'var(--m-fs-md)', lineHeight: 1.25 }}>{titulo}</b>
        <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', lineHeight: 1.3 }}>{detalle}</span>
      </span>
      <GoogleSignInButton label="Entrar" compacto />
      <button
        type="button"
        className="press"
        aria-label="Cerrar por 7 días"
        title="Cerrar"
        onClick={() => {
          try { localStorage.setItem(clave(restaurantId), String(Date.now())); } catch { /* modo privado */ }
          setEstado({ tipo: 'nada' });
        }}
        style={{
          display: 'grid', placeItems: 'center', width: 32, height: 40, margin: '0 -4px 0 -4px', flexShrink: 0,
          background: 'none', border: 0, color: 'var(--u-text-3)', cursor: 'pointer',
        }}
      >
        <Icon name="x" size={16} />
      </button>
    </section>
  );
}
