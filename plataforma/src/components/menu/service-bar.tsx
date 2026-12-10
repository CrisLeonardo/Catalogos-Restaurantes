'use client';

/* ============================================================
   CÁPSULA DE SERVICIO — «¿Cómo vas a pedir?» desde el segundo 1
   ------------------------------------------------------------
   Aclara desde que abre la carta si pide a domicilio, para llevar
   o desde su mesa QR (y el tiempo estimado o cobertura), en vez de
   esperar a que llene el carrito para descubrirlo en el checkout.
   ============================================================ */

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/icons-carta';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useThemeConfig, useThemeContent } from '@/lib/theme/context';
import { tiempoEstimado, type OrderType as ConfigOrderType } from '@/lib/theme/defaults';
import { formatPrice } from '@/lib/theme/resolve';
import type { SavedServiceMode } from '@/lib/customer-local';

export interface ServiceBarProps {
  mode: SavedServiceMode;
  /** Aún no se lee la preferencia guardada: se reserva el espacio sin texto. */
  pendiente?: boolean;
  allowedTypes: ConfigOrderType[];
  tableNumber: number | null;
  mostrador: boolean;
  deliveryZonesCount?: number;
  onChangeMode: (m: SavedServiceMode) => void;
  onOpenTableCart?: () => void;
  /** Botón de llamar al mesero al costado cuando hay QR de mesa. */
  waiterSlot?: ReactNode;
}

export default function ServiceBar({
  mode,
  pendiente = false,
  allowedTypes,
  tableNumber,
  mostrador,
  deliveryZonesCount = 0,
  onChangeMode,
  onOpenTableCart,
  waiterSlot = null,
}: ServiceBarProps) {
  const config = useThemeConfig();
  const content = useThemeContent();
  const [open, setOpen] = useState(false);

  const options: Array<{
    id: SavedServiceMode;
    icon: string;
    label: string;
    sub: string;
    eta: string | null;
  }> = [];

  if (allowedTypes.includes('dine_in') && (tableNumber || mostrador)) {
    options.push({
      id: 'DINE_IN',
      icon: 'utensils',
      label: tableNumber ? `Mesa ${tableNumber}` : content.checkout.dineIn,
      sub: tableNumber
        ? (config.pedidoDeMesa ? 'Tu pedido llega aquí · pedido compartido activo' : 'Tu pedido llega directo a esta mesa')
        : 'Para comer en el local',
      eta: null,
    });
  }
  if (allowedTypes.includes('delivery')) {
    const eta = tiempoEstimado(config, 'DELIVERY');
    const feeText = deliveryZonesCount > 0
      ? 'Tarifa según zona'
      : config.deliveryFee > 0
        ? `Envío ${formatPrice(config.deliveryFee, config)}`
        : 'Envío sin recargo';
    options.push({
      id: 'DELIVERY',
      icon: 'truck',
      label: content.checkout.delivery,
      sub: [eta, feeText].filter(Boolean).join(' · '),
      eta,
    });
  }
  if (allowedTypes.includes('pickup')) {
    const eta = tiempoEstimado(config, 'PICKUP');
    options.push({
      id: 'PICKUP',
      icon: 'bag',
      label: content.checkout.pickup,
      sub: [eta, 'Recoges en el local'].filter(Boolean).join(' · '),
      eta,
    });
  }

  if (options.length === 0) return null;

  const active = options.find((o) => o.id === mode) ?? options[0];
  const canSwitch = options.length > 1;
  const pillSummary = active.id === 'DINE_IN' && tableNumber
    ? `Mesa ${tableNumber} · Pedir aquí`
    : [active.label, active.eta].filter(Boolean).join(' · ');

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <button
          type="button"
          className="press m-surface"
          aria-busy={pendiente || undefined}
          onClick={() => {
            if (canSwitch) setOpen(true);
            else if (active.id === 'DINE_IN' && config.pedidoDeMesa && onOpenTableCart) onOpenTableCart();
          }}
          disabled={!canSwitch && !(active.id === 'DINE_IN' && config.pedidoDeMesa && onOpenTableCart)}
          aria-haspopup={canSwitch ? 'dialog' : undefined}
          style={{
            flex: 1, minWidth: 0, minHeight: 44, padding: '6px 12px 6px 8px',
            borderRadius: 'var(--m-r-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
            cursor: canSwitch || (active.id === 'DINE_IN' && config.pedidoDeMesa) ? 'pointer' : 'default',
            color: 'var(--u-text)', fontFamily: 'inherit', textAlign: 'left',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, opacity: pendiente ? 0 : 1, transition: 'opacity 160ms cubic-bezier(.22,1,.36,1)' }}>
            <span
              style={{
                width: 30, height: 30, borderRadius: 'calc(var(--m-r-sm) - 2px)', flexShrink: 0,
                display: 'grid', placeItems: 'center',
                background: 'color-mix(in srgb, var(--brand-accent) 16%, transparent)',
                color: 'var(--brand-accent-ink, var(--brand-accent))',
              }}
            >
              <Icon name={active.icon} size={15} />
            </span>
            <span style={{ fontSize: 'var(--m-fs-sm)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {pillSummary}
            </span>
          </span>
          {canSwitch ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0, fontSize: 'var(--m-fs-xs)', fontWeight: 600, color: 'var(--u-text-3)' }}>
              Cambiar
              <Icon name="chevronDown" size={14} />
            </span>
          ) : active.id === 'DINE_IN' && config.pedidoDeMesa ? (
            <span style={{ flexShrink: 0, fontSize: 'var(--m-fs-xs)', fontWeight: 700, color: 'var(--brand-accent-ink)' }}>
              Mesa compartida
            </span>
          ) : null}
        </button>
        {waiterSlot}
      </div>

      {open && (
        <HojaOperativa
          label="Modalidad de pedido"
          title={<span className="t-display" style={{ fontSize: 20 }}>¿Cómo vas a pedir?</span>}
          closeLabel="Cerrar"
          className="hoja-platillo"
          deslizarParaCerrar
          onClose={() => setOpen(false)}
          footer={
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="press"
              style={{
                width: '100%', minHeight: 46, borderRadius: 'var(--m-r-md)', border: 'none',
                background: 'var(--u-text)', color: 'var(--brand-bg)', fontWeight: 700, fontSize: 'var(--m-fs-sm)', cursor: 'pointer',
              }}
            >
              Listo
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {options.map((opt) => {
              const selected = opt.id === active.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className="press"
                  aria-pressed={selected}
                  onClick={() => {
                    onChangeMode(opt.id);
                    setOpen(false);
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px', width: '100%',
                    borderRadius: 'var(--m-r-lg)', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                    background: selected ? 'color-mix(in srgb, var(--brand-accent) 12%, var(--surface-2))' : 'var(--surface-2)',
                    border: `1.5px solid ${selected ? 'var(--brand-accent)' : 'var(--u-hair)'}`,
                    color: 'var(--u-text)',
                  }}
                >
                  <span
                    style={{
                      width: 40, height: 40, borderRadius: 'var(--m-r-md)', flexShrink: 0, display: 'grid', placeItems: 'center',
                      background: selected ? 'var(--brand-accent)' : 'var(--surface-3)',
                      color: selected ? 'var(--brand-on-accent, #fff)' : 'var(--u-text)',
                    }}
                  >
                    <Icon name={opt.icon} size={18} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--m-fs-md)' }}>{opt.label}</span>
                    <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', marginTop: 2 }}>{opt.sub}</span>
                  </span>
                  {selected && (
                    <span style={{ color: 'var(--brand-accent-ink, var(--brand-accent))', flexShrink: 0 }}>
                      <Icon name="check" size={18} strokeWidth={2.8} />
                    </span>
                  )}
                </button>
              );
            })}
            {active.id === 'DINE_IN' && config.pedidoDeMesa && onOpenTableCart && (
              <button
                type="button"
                className="press m-surface"
                onClick={() => { setOpen(false); onOpenTableCart(); }}
                style={{
                  marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  minHeight: 46, borderRadius: 'var(--m-r-md)', cursor: 'pointer',
                  fontSize: 'var(--m-fs-sm)', fontWeight: 700, color: 'var(--u-text)',
                }}
              >
                <Icon name="users" size={16} /> Ver pedido compartido de la mesa
              </button>
            )}
          </div>
        </HojaOperativa>
      )}
    </>
  );
}
