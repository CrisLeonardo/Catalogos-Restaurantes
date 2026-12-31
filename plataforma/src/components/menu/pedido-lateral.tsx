'use client';

/* ============================================================
   «TU PEDIDO» A LA VISTA EN PC — persistente con miniaturas
   ------------------------------------------------------------
   Mantiene el enlace semántico a /checkout (compatible con Cmd+clic
   y accesibilidad), pero al hacer clic normal abre el Checkout
   Express nativo en hoja cuando está disponible.
   ============================================================ */

import type { ReactNode } from 'react';
import Link from 'next/link';
import AssetImage from '@/components/asset-image';
import { Icon } from '@/components/icons-carta';
import { iconoDePlatillo } from '@/lib/category-icon';
import { useTenantPrefix } from '@/lib/tenant-client';
import { useCart } from '@/lib/cart-context';
import { useThemeConfig, useThemeContent } from '@/lib/theme/context';
import { formatPrice } from '@/lib/theme/resolve';
import { FilaAbrirGrupo } from '@/components/menu/grupo/piezas';

export default function PedidoLateral({
  avisoCanje = null,
  onVer,
  onCheckout,
  onAbrirGrupo,
  aviso = null,
  soloAviso = false,
}: {
  avisoCanje?: string | null;
  onVer: () => void;
  /** Si se pasa, abrir el Checkout Express en hoja sin recargar página. */
  onCheckout?: () => void;
  /** «Pedir con más gente» (223); sin él no se ofrece. */
  onAbrirGrupo?: () => void;
  /** Un pedido confirmado que el restaurante todavía no tiene. */
  aviso?: ReactNode;
  /** Lo de la lista ya va en ese pedido: no se ofrece pagarlo otra vez. */
  soloAviso?: boolean;
}) {
  const { items, total, count } = useCart();
  const config = useThemeConfig();
  const content = useThemeContent();
  const checkoutHref = useTenantPrefix('/checkout');

  return (
    <aside className="m-pedido-lateral m-surface" aria-labelledby="pedido-lateral-t">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <h2 id="pedido-lateral-t" style={{ margin: 0, fontSize: 'var(--m-fs-lg)', fontWeight: 700 }}>Tu pedido</h2>
        {count > 0 && (
          <span
            className="t-mono"
            style={{
              padding: '2px 9px', borderRadius: 999, fontSize: 'var(--m-fs-xs)', fontWeight: 700,
              background: 'var(--surface-3)', color: 'var(--u-text-2)',
            }}
          >
            {count}
          </span>
        )}
      </div>

      {/* Con la bolsa vacía no hay lista bajo la cual ponerlo: va aquí. */}
      {(!soloAviso || count === 0) && aviso}

      {count === 0 ? (!aviso && (
        <div style={{ padding: '18px 8px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 42, height: 42, borderRadius: 'var(--m-r-md)', background: 'var(--surface-2)', display: 'grid', placeItems: 'center', color: 'var(--u-text-3)' }}>
            <Icon name="bag" size={18} />
          </span>
          <p style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-3)', lineHeight: 1.45 }}>
            Todavía vacío. Toca «+» en cualquier platillo para armar tu pedido.
          </p>
        </div>
      )) : (
        <>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', minHeight: 0 }}>
            {items.map((i) => (
              <li key={i.lineId} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 'var(--m-fs-sm)' }}>
                <span
                  className="m-img-ring"
                  style={{
                    width: 38, height: 38, borderRadius: 'var(--m-r-sm)', overflow: 'hidden', flexShrink: 0,
                    position: 'relative', background: 'var(--surface-2)', display: 'grid', placeItems: 'center', color: 'var(--u-text-3)',
                  }}
                >
                  {i.image_url ? (
                    <AssetImage src={i.image_url} alt="" fill sizes="40px" style={{ objectFit: 'cover' }} />
                  ) : (
                    <Icon name={i.rewardId ? 'gift' : iconoDePlatillo({ name: i.name })} size={15} />
                  )}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span className="t-mono" style={{ color: 'var(--u-text-3)', marginRight: 4 }}>{i.quantity}×</span>
                    {i.name}
                  </span>
                  {i.options && i.options.length > 0 && (
                    <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {i.options.map((o) => o.choiceName).join(' · ')}
                    </span>
                  )}
                </span>
                <span className="ct-price" style={{ whiteSpace: 'nowrap', fontSize: 'var(--m-fs-xs)', fontWeight: 700 }}>
                  {i.rewardId ? 'Gratis' : formatPrice(i.price * i.quantity, config)}
                </span>
              </li>
            ))}
          </ul>

          {soloAviso ? aviso : (<>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px solid var(--u-hair)', paddingTop: 10, fontWeight: 700 }}>
            <span>Total</span>
            <span className="ct-price" style={{ fontSize: 'var(--m-fs-lg)' }}>{formatPrice(total, config)}</span>
          </div>
          {onAbrirGrupo && <FilaAbrirGrupo onClick={onAbrirGrupo} />}

          {avisoCanje ? (
            <p role="status" style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger)', lineHeight: 1.45 }}>
              {avisoCanje}
            </p>
          ) : (
            <Link
              href={checkoutHref}
              onClick={(e) => {
                if (onCheckout && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onCheckout();
                }
              }}
              className={`press ${config.ctaStyle === 'accent' ? 'btn-accent' : 'btn-white'}`}
              style={{
                minHeight: 48, borderRadius: 'var(--m-r-lg)', fontWeight: 700, fontSize: 'var(--m-fs-md)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, textDecoration: 'none',
              }}
            >
              {content.cart.checkout}
              <Icon name="arrowRight" size={16} />
            </Link>
          )}
          <button
            type="button"
            onClick={onVer}
            className="press"
            style={{
              minHeight: 38, border: 'none', background: 'var(--surface-2)', borderRadius: 'var(--m-r-md)',
              color: 'var(--u-text-2)', fontSize: 'var(--m-fs-xs)', fontWeight: 700, cursor: 'pointer',
            }}
          >
            Editar bolsa
          </button>
          </>)}
        </>
      )}
    </aside>
  );
}
