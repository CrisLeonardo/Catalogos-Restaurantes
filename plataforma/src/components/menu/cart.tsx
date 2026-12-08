'use client';

/* Carrito del cliente — barra inferior (resumen) + panel (bottom-sheet).
   Moneda y textos vienen del motor. Portado de ClientScreens.jsx. */

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons-carta';
import { Price, QtyStepper, PrimaryButton } from '@/components/menu/ui';
import { useCart } from '@/lib/cart-context';
import { useThemeContent, useThemeConfig, useText } from '@/lib/theme/context';
import { useTenantPrefix } from '@/lib/tenant-client';
import { Acompanantes, type Sugerencia } from '@/components/menu/pairings';
import { formatPrice } from '@/lib/theme/resolve';
import styles from '@/components/menu/bottom-nav.module.css';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useLocale } from '@/lib/locale/context';
import type { CartItem } from '@/types';
import MesaCompartida from '@/components/menu/mesa-compartida';

/* Barra inferior fija con el resumen del carrito. */
export function CartBar({ onOpen, cartIconHidden, navigationVisible = true }: {
  onOpen: () => void; cartIconHidden?: boolean; navigationVisible?: boolean;
}) {
  const { count, total } = useCart();
  const content = useThemeContent();
  const config = useThemeConfig();
  if (count === 0 || cartIconHidden) return null;

  const importe = formatPrice(total, config);
  /* Un solo botón que dice las tres cosas: cuántos llevas, qué hace y cuánto
     va. El estilo «contorno» es translúcido y aquí flota sobre la carta, así
     que cae al botón de tinta. */
  const tono = config.ctaStyle === 'accent' ? 'btn-accent' : 'btn-white';
  return (
    // data-carrito-destino: aquí cae el platillo que vuela al agregar
    // (lib/volar-al-carrito.ts).
    <div data-carrito-destino="" className={styles.cartDock} data-without-nav={!navigationVisible}>
      <button
        type="button"
        onClick={onOpen}
        className={`press ${tono} ${styles.cart}`}
        aria-label={`${content.cart.barCta} · ${count} ${count === 1 ? content.cart.itemsOne : content.cart.itemsMany} · ${importe}`}
      >
        <span className={styles.cartCount}>{count}</span>
        <span className={styles.cartLabel}>{content.cart.barCta}</span>
        <span className={styles.cartTotal}>{importe}</span>
      </button>
    </div>
  );
}

/* Panel del carrito (bottom-sheet).
   Auditoría 1.11 (M04, D08, E08, F10): la misma `HojaOperativa` que la ficha
   del platillo —foco dentro, Escape, devuelve el foco— sobre la superficie
   sólida del tema (antes era vidrio con desenfoque y un `div role="dialog"`
   sin manejo de foco). Cada platillo con opciones se puede «Cambiar» sin
   borrarlo ni rearmarlo; sus opciones dicen lo que suman. */
export function CartPanel({ avisoCanje = null, onClose, sugerencias = [], onPedirDemo, onEditar, mesaCompartida = null }: {
  avisoCanje?: string | null;
  onClose: () => void;
  /** El pedido de la mesa (migración 190): restaurante y mesa, o null. */
  mesaCompartida?: { restaurantId: string; mesa: number } | null;
  /** «Acompáñalo con…» con lo que todavía no lleva (CAT-13). */
  sugerencias?: Sugerencia[];
  /** En la demo no hay checkout: el botón abre «Pídelo tú mismo». */
  onPedirDemo?: () => void;
  /** «Cambiar» una línea: abre su ficha con lo elegido (M04). */
  onEditar?: (item: CartItem) => void;
}) {
  const { items, addItem, updateQuantity, removeItem, total, pointsToRedeem } = useCart();
  /* Bajar a 0 quitaba el platillo sin aviso (auditoría 28-nov, MENU-06):
     «Quitaste X · Deshacer» durante 4 s, como el «agotado» del panel. */
  const [quitado, setQuitado] = useState<CartItem | null>(null);
  useEffect(() => {
    if (!quitado) return;
    const t = setTimeout(() => setQuitado(null), 4000);
    return () => clearTimeout(t);
  }, [quitado]);
  const bajar = (item: CartItem) => {
    if (item.quantity <= 1) setQuitado(item);
    updateQuantity(item.lineId, item.quantity - 1);
  };
  const deshacer = () => {
    if (!quitado) return;
    const { lineId: _l, quantity: _q, ...resto } = quitado;
    void _l; void _q;
    addItem(resto, 1);
    setQuitado(null);
  };
  const content = useThemeContent();
  const config = useThemeConfig();
  const titleT = useText('heading', 'cartTitle');
  const checkoutHref = useTenantPrefix('/checkout');
  const { locale } = useLocale();
  const es = locale !== 'en';

  const pie = items.length === 0 ? (
    <PrimaryButton onClick={onClose} size="lg" full>{content.cart.emptyCta}</PrimaryButton>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {pointsToRedeem > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--m-fs-sm)', color: 'var(--brand-accent-ink)', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icon name="gift" size={14} /> Puntos a canjear</span>
          <span>{pointsToRedeem.toLocaleString('es-GT')} pts</span>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontWeight: 700, fontSize: 'var(--m-fs-lg)', color: 'var(--u-text)' }}>{content.cart.total}</span>
        <Price amount={total} size={22} />
      </div>
      {avisoCanje && (
        <p role="status" style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger)', lineHeight: 1.45 }}>
          {avisoCanje}
        </p>
      )}
      {onPedirDemo
        ? <PrimaryButton onClick={onPedirDemo} size="lg" full iconRight="arrowRight">Enviar mi pedido de prueba</PrimaryButton>
        : <PrimaryButton href={checkoutHref} disabled={!!avisoCanje} onClick={onClose} size="lg" full iconRight="arrowRight">{content.cart.checkout}</PrimaryButton>}
    </div>
  );

  return (
    <HojaOperativa
      label={content.cart.title}
      title={<span className="t-display" style={{ ...titleT.vars, fontSize: 24 * titleT.size }}>{content.cart.title}</span>}
      closeLabel={es ? 'Cerrar' : 'Close'}
      className="hoja-platillo hoja-carrito"
      onClose={onClose}
      footer={pie}
    >
      {mesaCompartida && <MesaCompartida restaurantId={mesaCompartida.restaurantId} mesa={mesaCompartida.mesa} />}
      {quitado && (
        <div role="status" className="m-surface anim-slide-up" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', marginBottom: 'var(--m-sp-2)', borderRadius: 'var(--m-r-md)', fontSize: 'var(--m-fs-sm)' }}>
          <span style={{ flex: 1, minWidth: 0, color: 'var(--u-text-2)' }}>{es ? 'Quitaste' : 'Removed'} {quitado.name}</span>
          <button type="button" className="press" onClick={deshacer}
            style={{ minHeight: 40, padding: '0 6px', background: 'none', border: 'none', color: 'var(--brand-accent-ink, var(--brand-accent))', fontWeight: 700, fontSize: 'var(--m-fs-sm)', cursor: 'pointer' }}>
            {es ? 'Deshacer' : 'Undo'}
          </button>
        </div>
      )}
      {items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <Icon name="bag" size={48} strokeWidth={1.3} style={{ color: 'var(--u-text-4)' }} />
          <p className="t-mute" style={{ fontSize: 'var(--m-fs-md)', margin: 0 }}>{content.cart.empty}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--m-sp-2)' }}>
          {items.map((item) => (
            <div key={item.lineId} className="m-surface m-row" style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ct-product-name m-name" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {item.rewardId && <Icon name="gift" size={14} style={{ color: 'var(--brand-accent-ink)' }} />}
                  {item.name}
                </div>
                {item.options && item.options.length > 0 && (
                  <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', marginTop: 3, lineHeight: 1.4 }}>
                    {item.options.map((o) => {
                      const nombre = o.variantName ? `${o.choiceName} (${o.variantName})` : o.choiceName;
                      return o.priceDelta ? `${nombre} ${o.priceDelta > 0 ? '+' : '−'}${formatPrice(Math.abs(o.priceDelta), config)}` : nombre;
                    }).join(' · ')}
                  </div>
                )}
                {item.note && (
                  <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-2)', marginTop: 3, fontStyle: 'italic' }}>
                    {es ? 'Nota' : 'Note'}: {item.note}
                  </div>
                )}
                {item.rewardId ? (
                  <div style={{ marginTop: 3, fontSize: 'var(--m-fs-sm)', fontWeight: 700, color: 'var(--brand-accent-ink)' }}>
                    Gratis · {(item.pointsCost ?? 0).toLocaleString('es-GT')} pts
                  </div>
                ) : (
                  /* En bloque: el nombre es `inline-flex` (por el regalo) y el
                     precio, un <span>; seguidos salían pegados en el mismo
                     renglón («Lox del BarrioQ62.00»). */
                  <Price amount={item.price * item.quantity} size={14} style={{ marginTop: 3, display: 'block' }} />
                )}
                {onEditar && !item.rewardId && ((item.options && item.options.length > 0) || !!item.note) && (
                  <button type="button" className="press" onClick={() => onEditar(item)}
                    aria-label={`${es ? 'Cambiar' : 'Change'} ${item.name}`}
                    style={{ marginTop: 4, padding: '8px 0', minHeight: 40, background: 'none', border: 'none', color: 'var(--brand-accent-ink)', fontWeight: 600, fontSize: 'var(--m-fs-sm)', cursor: 'pointer' }}>
                    {es ? 'Cambiar' : 'Change'}
                  </button>
                )}
              </div>
              {item.rewardId ? (
                <button
                  onClick={() => removeItem(item.lineId)}
                  className="press m-tap"
                  style={{ borderRadius: 'var(--m-r-sm)', border: '1px solid var(--u-hair)', background: 'var(--surface-2)', color: 'var(--u-text-3)', cursor: 'pointer' }}
                  aria-label="Quitar recompensa"
                >
                  <Icon name="trash" size={17} />
                </button>
              ) : (
                <QtyStepper
                  value={item.quantity}
                  onMinus={() => bajar(item)}
                  onPlus={() => updateQuantity(item.lineId, item.quantity + 1)}
                />
              )}
            </div>
          ))}

          {/* Aquí se agregan al tocar: ya es el carrito. Lo agregado sale
              de la lista de arriba y deja de sugerirse. */}
          <div style={{ marginTop: 'var(--m-sp-3)' }}>
            <Acompanantes
              items={sugerencias}
              onToggle={(a) => addItem({ productId: a.id, name: a.name, price: a.price, image_url: a.image_url ?? null })}
              nota={{ es: 'Toca para agregar', en: 'Tap to add' }}
            />
          </div>
        </div>
      )}
    </HojaOperativa>
  );
}
