'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons-carta';
import GoogleSignInButton from '@/components/menu/google-signin';
import { getMyAccount } from '@/lib/actions/loyalty';
import { lineaDePuntos, puntosDelCarrito, type RegaloCarta } from '@/lib/regalo-carta';
import type { ReglaPuntos } from '@/lib/puntos-platillo';
import type { CartItem } from '@/types';

/** Lo que el servidor manda al pago para decir cuántos puntos da el pedido. */
export interface PuntosAlPagar {
  regla: ReglaPuntos;
  regalo: RegaloCarta;
  /** Platillos con puntos propios (id → puntos por unidad). */
  propios: Record<string, number>;
}

type Cuenta = { conCuenta: boolean; primero: boolean | null } | null;

/* Maqueta aprobada: docs/diseno/MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08.html §2.
   Encima del botón de enviar: sin cuenta, cuánto le daría ESTE pedido y el
   botón de Google (el carrito vive en el teléfono, así que vuelve con él);
   con cuenta, una sola línea. */
export default function PuntosAlPagarLinea({ restaurantId, datos, items }: {
  restaurantId: string;
  datos: PuntosAlPagar;
  items: readonly CartItem[];
}) {
  const [cuenta, setCuenta] = useState<Cuenta>(null);

  useEffect(() => {
    let vigente = true;
    getMyAccount(restaurantId).then((c) => {
      if (!vigente) return;
      if (c.loggedIn && !c.loyalty) { setCuenta(null); return; }
      setCuenta(c.loggedIn
        ? { conCuenta: true, primero: (c.loyalty?.lifetimePoints ?? 0) === 0 }
        : { conCuenta: false, primero: null });
    }).catch(() => { /* sin conexión: no se dice nada */ });
    return () => { vigente = false; };
  }, [restaurantId]);

  const puntos = useMemo(
    () => puntosDelCarrito(items.map((i) => ({ productId: i.productId, price: i.price, quantity: i.quantity, rewardId: i.rewardId })), datos.regla, datos.propios),
    [items, datos],
  );

  if (!cuenta) return null;
  const linea = lineaDePuntos(puntos, datos.regalo, cuenta);
  if (!linea) return null;

  return (
    <div
      data-puntos-al-pagar
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 'var(--radius-lg)',
        background: 'var(--surface-2)', border: '1px solid var(--u-hair-2)', color: 'var(--u-text)',
        flexWrap: cuenta.conCuenta ? 'nowrap' : 'wrap',
      }}
    >
      <span aria-hidden style={{ display: 'grid', placeItems: 'center', width: 32, height: 32, flexShrink: 0, borderRadius: 10, background: 'var(--brand-accent)', color: 'var(--brand-on-accent)' }}>
        <Icon name={cuenta.conCuenta ? 'star' : 'gift'} size={16} />
      </span>
      <span style={{ flex: '1 1 180px', minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 'var(--m-fs-md)', lineHeight: 1.3 }}>{linea.titulo}</b>
        {linea.detalle && (
          <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', lineHeight: 1.35, marginTop: 2 }}>{linea.detalle}</span>
        )}
      </span>
      {!cuenta.conCuenta && <GoogleSignInButton label="Entrar con Google" compacto />}
    </div>
  );
}
