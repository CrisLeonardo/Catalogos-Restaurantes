'use client';

/* ============================================================
   PÍLDORA DE PEDIDO EN CURSO — Live Activity en el menú
   ------------------------------------------------------------
   Muestra el pedido activo en tiempo real con barra de avance y
   lleva directamente a la Comanda Viva en la pestaña «Pedidos»
   (o a /pedido/[token] si no se pasó callback).
   ============================================================ */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons-carta';
import { useCart } from '@/lib/cart-context';
import { useThemeContent } from '@/lib/theme/context';
import { getPublicOrder, getMyOrderRefs, getOrderRefByClientId } from '@/lib/actions/orders';
import { getLocalOrders, addLocalOrder } from '@/lib/customer-local';
import { useStableLinkPrefix } from '@/lib/tenant-client';
import { numeroCorto } from '@/components/checkout/checkout-model';
import type { OrderStatus } from '@/types';

const ACTIVE: OrderStatus[] = ['NEW', 'PREP', 'READY', 'TRANSIT'];
const POLL_MS = 15000;
const FRESH_MS = 12 * 60 * 60 * 1000;

interface ActiveSnap {
  token: string;
  orderNumber: string;
  status: OrderStatus;
  platos?: { listos: number; total: number } | null;
}

function progressPct(status: OrderStatus, platos?: { listos: number; total: number } | null): number {
  if (status === 'NEW') return 22;
  if (status === 'PREP') {
    if (platos && platos.total > 0) return Math.min(82, 42 + Math.round((platos.listos / platos.total) * 38));
    return 56;
  }
  if (status === 'READY') return 84;
  if (status === 'TRANSIT') return 92;
  return 100;
}

export default function ActiveOrderChip({
  restaurantId,
  enLinea = false,
  onOpenPedidos,
  onActiveChange,
  refreshKey = 0,
}: {
  restaurantId: string;
  enLinea?: boolean;
  /** Abre directamente la pestaña Pedidos (Comanda Viva) sin recargar página. */
  onOpenPedidos?: () => void;
  /** Informa si existe un pedido en curso (para el punto verde en la barra). */
  onActiveChange?: (hasActive: boolean) => void;
  /** Se incrementa al crear un pedido desde el Checkout Express para refrescar al instante. */
  refreshKey?: number;
}) {
  const content = useThemeContent();
  const { count } = useCart();
  const stablePrefix = useStableLinkPrefix();
  const [active, setActive] = useState<ActiveSnap | null>(null);
  const stopped = useRef(false);

  useEffect(() => {
    onActiveChange?.(!!active);
  }, [active, onActiveChange]);

  useEffect(() => {
    stopped.current = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    let onVisible: (() => void) | undefined;

    (async () => {
      const local = getLocalOrders(restaurantId);
      let all = local;
      try {
        const remote = await getMyOrderRefs(restaurantId);
        if (remote.length) {
          const seen = new Set(local.map((o) => o.token));
          all = [...local, ...remote.filter((o) => !seen.has(o.token))];
        }
      } catch { /* sin sesión o sin cuenta enlazada: se queda con lo local */ }
      if (stopped.current) return;

      const candidates = all
        .filter((o) => Date.now() - new Date(o.createdAt).getTime() < FRESH_MS)
        .slice(0, 3);
      if (candidates.length === 0) {
        if (!stopped.current) setActive(null);
        return;
      }

      async function check(force = false) {
        if (stopped.current || (document.hidden && !force)) return;
        for (const c of candidates) {
          try {
            if (!c.token && c.clientId) {
              const resolved = await getOrderRefByClientId(restaurantId, c.clientId);
              if (!resolved) continue;
              c.token = resolved.token;
              addLocalOrder(restaurantId, {
                token: resolved.token,
                orderNumber: resolved.orderNumber || c.orderNumber,
                createdAt: c.createdAt,
                total: resolved.total || c.total,
                clientId: c.clientId,
                itemsSummary: c.itemsSummary,
                orderType: c.orderType,
              });
            }
            const order = await getPublicOrder(c.token, restaurantId);
            if (order && ACTIVE.includes(order.status)) {
              if (!stopped.current) {
                setActive({
                  token: c.token,
                  orderNumber: order.orderNumber,
                  status: order.status,
                  platos: order.platos,
                });
              }
              return;
            }
          } catch {}
        }
        if (!stopped.current) setActive(null);
      }

      check(true);
      interval = setInterval(() => check(), POLL_MS);
      onVisible = () => { if (!document.hidden) check(); };
      document.addEventListener('visibilitychange', onVisible);
    })();

    return () => {
      stopped.current = true;
      if (interval) clearInterval(interval);
      if (onVisible) document.removeEventListener('visibilitychange', onVisible);
    };
  }, [restaurantId, refreshKey]);

  if (!active) return null;

  const label =
    active.status === 'NEW' ? content.tracking.statusNew
    : active.status === 'PREP' ? (active.platos && active.platos.total > 0 ? `${content.tracking.statusPrep} · ${active.platos.listos}/${active.platos.total} listos` : content.tracking.statusPrep)
    : active.status === 'READY' ? content.tracking.statusReady
    : content.tracking.statusTransit;

  const pct = progressPct(active.status, active.platos);
  const href = stablePrefix ? `${stablePrefix}/pedido/${active.token}` : `/pedido/${active.token}`;

  if (enLinea) {
    const inner = (
      <>
        <span
          aria-hidden
          style={{
            width: 10, height: 10, borderRadius: 99, flexShrink: 0,
            background: 'var(--c-ok-solid, #22c55e)',
            boxShadow: '0 0 0 4px color-mix(in srgb, var(--c-ok-solid, #22c55e) 26%, transparent)',
          }}
        />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 'var(--m-fs-sm)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {numeroCorto(active.orderNumber)} · {label}
          </span>
          <span
            aria-hidden
            style={{
              display: 'block', height: 4, borderRadius: 99, marginTop: 6, overflow: 'hidden',
              background: 'color-mix(in srgb, var(--brand-bg) 22%, transparent)',
            }}
          >
            <span
              style={{
                display: 'block', height: '100%', width: `${pct}%`, borderRadius: 99,
                background: 'var(--c-ok-solid, #22c55e)',
                transition: 'width 320ms cubic-bezier(0.23, 1, 0.32, 1)',
              }}
            />
          </span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0, fontSize: 'var(--m-fs-xs)', fontWeight: 700, opacity: 0.9 }}>
          Seguir <Icon name="chevronRight" size={14} />
        </span>
      </>
    );

    const pillStyle: React.CSSProperties = {
      display: 'flex', alignItems: 'center', gap: 11, width: '100%', margin: '10px 0 0',
      padding: '10px 14px', minHeight: 52, borderRadius: 'var(--m-r-lg)',
      background: 'var(--u-text)', color: 'var(--brand-bg)', border: 'none',
      textDecoration: 'none', textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer',
      boxShadow: '0 10px 24px -12px rgb(0 0 0 / 0.45)',
    };

    if (onOpenPedidos) {
      return (
        <button type="button" onClick={onOpenPedidos} className="press" style={pillStyle}>
          {inner}
        </button>
      );
    }
    return (
      <Link href={href} className="press" style={pillStyle}>
        {inner}
      </Link>
    );
  }

  /* Flotante (Vitrina): sobre la barra de abajo y, si hay algo en la bolsa,
     sobre la píldora de la bolsa. Antes medía 84 px fijos (la barra de antes),
     se cortaba en «Recibi…» por un tope de ancho pensado para otra bolsa, y
     salía de la carta hacia /pedido aunque hubiera pestaña Pedidos. */
  const floatStyle: React.CSSProperties = {
    position: 'fixed',
    bottom: `calc(var(--m-nav-h) + ${count > 0 ? 84 : 12}px + env(safe-area-inset-bottom, 0px))`,
    left: 'max(16px, calc(50% - var(--menu-max, 460px) / 2 + var(--menu-pad, 16px)))',
    zIndex: 70, display: 'flex', alignItems: 'center', gap: 10,
    padding: '0 18px', minHeight: 'var(--m-tap)', borderRadius: 'var(--m-r-pill)', textDecoration: 'none',
    maxWidth: 'calc(100vw - 32px)', whiteSpace: 'nowrap', fontFamily: 'inherit', cursor: 'pointer',
    border: '1px solid var(--u-hair-2)',
    transition: 'bottom 200ms var(--ease-out)',
  };
  const floatInner = (
    <>
      <span
        aria-hidden
        style={{
          width: 9, height: 9, borderRadius: 99, flexShrink: 0,
          background: 'var(--c-ok-solid, #22c55e)',
        }}
      />
      <span style={{ fontSize: 'var(--m-fs-sm)', fontWeight: 700, color: 'var(--u-text)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {numeroCorto(active.orderNumber)} · {label}
      </span>
      <Icon name="chevronRight" size={15} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
    </>
  );
  if (onOpenPedidos) {
    return (
      <button type="button" onClick={onOpenPedidos} className="glass-solid press anim-slide-up" style={floatStyle}>
        {floatInner}
      </button>
    );
  }
  return (
    <Link href={href} className="glass-solid press anim-slide-up" style={floatStyle}>
      {floatInner}
    </Link>
  );
}
