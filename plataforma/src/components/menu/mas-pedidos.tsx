'use client';

/* ============================================================
   CARRIL «PARA PEDIR RÁPIDO» — Lo de siempre + Lo más pedido
   ------------------------------------------------------------
   Une en UNA sola fila horizontal deslizable el pedido de la
   última vez (a 1 toque) y los platillos más pedidos de la
   semana, evitando apilar múltiples franjas arriba de la carta.
   ============================================================ */

import AssetImage from '@/components/asset-image';
import { Icon } from '@/components/icons-carta';
import { iconoDePlatillo } from '@/lib/category-icon';
import { Price } from '@/components/menu/ui';
import { useLocale, useLocalized } from '@/lib/locale/context';
import { useThemeConfig } from '@/lib/theme/context';
import { formatPriceCarta } from '@/lib/theme/resolve';
import type { DestacadoVentas } from '@/lib/menu/mas-pedidos';
import type { PedidoRearmado } from '@/lib/menu/lo-de-siempre';
import { marcarOrigen } from '@/lib/menu/origen-ficha';

interface Pieza {
  id: string;
  name: string;
  name_en?: string | null;
  price: number;
  image_url?: string | null;
  icon?: string | null;
}

export default function MasPedidos<P extends Pieza>({
  items,
  onOpen,
  deSiempre = null,
  onRepetir,
}: {
  items: DestacadoVentas<P>[];
  onOpen: (p: P) => void;
  /** «Lo de la última vez» integrado como primera tarjeta del carril. */
  deSiempre?: PedidoRearmado | null;
  onRepetir?: () => void;
}) {
  const { locale } = useLocale();
  const config = useThemeConfig();
  const en = locale === 'en';
  const showRepeat = !!deSiempre && deSiempre.lineas.length > 0 && !!onRepetir;
  if (!showRepeat && items.length === 0) return null;

  const heading = showRepeat && items.length > 0
    ? (en ? 'Quick picks' : 'Para pedir rápido')
    : showRepeat
      ? (en ? 'Order again' : 'Tu último pedido')
      : (en ? 'Most ordered this week' : 'Lo más pedido esta semana');

  return (
    <section aria-labelledby="mas-pedidos-t" style={{ margin: '12px 0 4px' }}>
      <h2
        id="mas-pedidos-t"
        className="opt-title"
        style={{ margin: '0 0 8px', fontSize: 'var(--m-fs-sm)', fontWeight: 700, color: 'var(--u-text-2)' }}
      >
        {heading}
      </h2>
      <div className="m-acomp m-rail-fade u-noscroll" style={{ gap: 10, paddingRight: 16 }}>
        {showRepeat && deSiempre && (
          <button
            type="button"
            className="press m-acomp-pieza m-mp-pieza"
            onClick={onRepetir}
            style={{
              flex: '0 0 236px',
              borderColor: 'color-mix(in srgb, var(--brand-accent) 40%, var(--u-hair))',
              background: 'color-mix(in srgb, var(--brand-accent) 8%, var(--surface-2))',
            }}
          >
            <span
              style={{
                flex: '0 0 48px', width: 48, height: 48, borderRadius: 'var(--m-r-sm)',
                display: 'grid', placeItems: 'center',
                background: 'var(--brand-accent)', color: 'var(--brand-on-accent, #fff)',
              }}
            >
              <Icon name="rotate" size={20} />
            </span>
            <span className="m-mp-texto">
              <span className="m-acomp-nombre" style={{ fontWeight: 700 }}>
                {en ? 'Order again' : 'Lo de la última vez'}
              </span>
              <span className="m-mp-dato">
                {deSiempre.lineas.map((l) => `${l.quantity}× ${l.item.name}`).join(' · ')}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, gap: 6 }}>
                <span className="ct-price" style={{ fontSize: 13, fontWeight: 700 }}>
                  {formatPriceCarta(deSiempre.total, config)}
                </span>
                <span
                  style={{
                    fontSize: 'var(--m-fs-xs)', fontWeight: 700,
                    color: 'var(--brand-accent-ink, var(--brand-accent))',
                  }}
                >
                  + {en ? 'Repeat' : 'Repetir'}
                </span>
              </span>
            </span>
          </button>
        )}
        {items.map((d) => (
          <PiezaVentas key={d.producto.id} d={d} en={en} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

function PiezaVentas<P extends Pieza>({ d, en, onOpen }: { d: DestacadoVentas<P>; en: boolean; onOpen: (p: P) => void }) {
  const nombre = useLocalized(d.producto.name, d.producto.name_en);
  const dato = d.vendidos !== null
    ? (en ? `${d.vendidos} sold` : `${d.vendidos} vendidos`)
    : null;
  return (
    <button
      type="button"
      onClick={(e) => { marcarOrigen(e.currentTarget); onOpen(d.producto); }}
      className="press m-acomp-pieza m-mp-pieza"
      aria-label={`${en ? 'No.' : 'N.º'} ${d.puesto}: ${nombre}${dato ? `, ${dato} ${en ? 'this week' : 'esta semana'}` : ''}`}
    >
      <span className="m-acomp-foto m-mp-foto">
        {d.producto.image_url
          ? <AssetImage src={d.producto.image_url} alt="" fill sizes="64px" style={{ objectFit: 'cover' }} />
          : <Icon name={iconoDePlatillo(d.producto)} size={22} />}
      </span>
      <span className="m-mp-texto" aria-hidden>
        <span className="m-mp-dato" style={{ color: 'var(--brand-accent-ink, var(--u-text-3))', fontWeight: 700 }}>
          #{d.puesto}{dato ? ` · ${dato}` : ''}
        </span>
        <span className="m-acomp-nombre">{nombre}</span>
        <span className="m-acomp-precio"><Price amount={Number(d.producto.price)} size={14} /></span>
      </span>
    </button>
  );
}
