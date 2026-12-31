'use client';

/* Carrito + Checkout Express nativo en la misma hoja (bottom-sheet).
   Miniaturas de platillos, pronóstico de puntos, Mesa Compartida en pestaña
   propia (cero botones compitiendo) y paso fluido a Confirmar pedido sin
   salir de la carta ni recargar página. */

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import AssetImage from '@/components/asset-image';
import { AvisoRepetir } from '@/components/menu/aviso-repetir';
import { Icon } from '@/components/icons-carta';
import { iconoDePlatillo } from '@/lib/category-icon';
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
import type { CheckoutMenuData } from '@/lib/checkout-data';
import type { SavedServiceMode } from '@/lib/customer-local';
import type { ReglaPuntos } from '@/lib/puntos-platillo';
import { puntosDePlatillo } from '@/lib/puntos-platillo';
import MesaCompartida from '@/components/menu/mesa-compartida';
import { useGrupo } from '@/lib/grupo-context';
import { AbrirGrupo, CabeceraAnfitrion, FilaAbrirGrupo, PieAnfitrion, type Envio } from '@/components/menu/grupo/piezas';

/* El motor de checkout solo baja cuando el comensal pulsa «Continuar al pago». */
const CheckoutForm = dynamic(() => import('@/components/checkout-form'), {
  loading: () => (
    <div style={{ padding: '28px 8px', textAlign: 'center', color: 'var(--u-text-3)', fontSize: 'var(--m-fs-sm)' }}>
      Preparando tu pedido…
    </div>
  ),
});

/* Barra inferior fija con el resumen del carrito (kiosko / sin barra inferior). */
export function CartBar({ onOpen, cartIconHidden, navigationVisible = true }: {
  onOpen: () => void; cartIconHidden?: boolean; navigationVisible?: boolean;
}) {
  const { count, total } = useCart();
  const content = useThemeContent();
  const config = useThemeConfig();
  if (count === 0 || cartIconHidden) return null;

  const importe = formatPrice(total, config);
  const tono = config.ctaStyle === 'accent' ? 'btn-accent' : 'btn-white';
  return (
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

export function CartPanel({
  avisoCanje = null,
  avisoRepetir = null,
  onClose,
  sugerencias = [],
  onPedirDemo,
  onEditar,
  mesaCompartida = null,
  initialStep = 'bolsa',
  initialSubTab = 'mio',
  restaurantId,
  restaurantLat = null,
  restaurantLng = null,
  deliveryRadiusKm = null,
  googleReviewUrl = null,
  checkoutData = null,
  serviceMode = null,
  onServiceMode,
  puntosCarta = null,
  onOrderConfirmed,
  ofrecerGrupo = false,
}: {
  avisoCanje?: string | null;
  /** «Ya no está disponible: … Agregamos el resto.» (Pedir de nuevo). */
  avisoRepetir?: string | null;
  onClose: () => void;
  mesaCompartida?: { restaurantId: string; mesa: number } | null;
  sugerencias?: Sugerencia[];
  onPedirDemo?: () => void;
  onEditar?: (item: CartItem) => void;
  /** Permite abrir directamente en Checkout Express (p. ej. desde PC «Tu pedido»). */
  initialStep?: 'bolsa' | 'pago' | 'grupo';
  /** Permite abrir directo en la pestaña «Toda la mesa». */
  initialSubTab?: 'mio' | 'mesa';
  restaurantId?: string;
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  deliveryRadiusKm?: number | null;
  googleReviewUrl?: string | null;
  checkoutData?: CheckoutMenuData | null;
  serviceMode?: SavedServiceMode | null;
  /** Cambió la modalidad dentro del pago: la carta la sigue. */
  onServiceMode?: (m: SavedServiceMode) => void;
  puntosCarta?: ReglaPuntos | null;
  /** Cuando el Checkout Express confirma un pedido: avisa para ir a Comanda Viva. */
  onOrderConfirmed?: (token: string | null) => void;
  /** Enseña «Pedir con más gente» (migración 223). */
  ofrecerGrupo?: boolean;
}) {
  const { items, addItem, updateQuantity, removeItem, total, count, pointsToRedeem } = useCart();
  const [paso, setPaso] = useState<'bolsa' | 'pago' | 'grupo'>(() =>
    initialStep !== 'bolsa' && checkoutData && !checkoutData.blockedReason && !onPedirDemo ? initialStep : 'bolsa',
  );
  /* Pedido entre amigos: quien lo abrió ve siempre la lista de todos con el
     pago debajo; su carrito es una parte de ella. */
  const grupo = useGrupo();
  const [envio, setEnvio] = useState<Envio>(null);
  const [subTab, setSubTab] = useState<'mio' | 'mesa'>(initialSubTab);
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

  const canInlineCheckout = !!checkoutData && !checkoutData.blockedReason && !!restaurantId && !onPedirDemo;
  const puntosEstimados = puntosCarta
    ? items.filter((i) => !i.rewardId).reduce((s, i) => s + puntosDePlatillo(i.price, null, puntosCarta) * i.quantity, 0)
    : 0;

  if (paso === 'grupo' && !grupo.esAnfitrion && restaurantId) {
    return (
      <HojaOperativa
        label="¿Hasta qué hora pueden agregar?"
        title={<span className="t-display" style={{ fontSize: 20 }}>¿Hasta qué hora pueden agregar?</span>}
        closeLabel={es ? 'Cerrar' : 'Close'}
        className="hoja-platillo hoja-carrito hoja-checkout"
        deslizarParaCerrar
        onClose={onClose}
        footer={null}
      >
        <AbrirGrupo restaurantId={restaurantId} onAbierto={(e) => { setEnvio(e); setPaso('pago'); }} />
      </HojaOperativa>
    );
  }

  // En Checkout Express el botón de confirmar vive dentro de CheckoutForm.
  if ((paso === 'pago' || grupo.esAnfitrion) && canInlineCheckout && checkoutData && restaurantId) {
    const tituloGrupo = grupo.vista && grupo.esAnfitrion ? `Pedido de ${grupo.vista.anfitrion}` : null;
    return (
      <HojaOperativa
        label={tituloGrupo ?? content.checkout.title}
        title={tituloGrupo ? <span className="t-display" style={{ fontSize: 22 }}>{tituloGrupo}</span> : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => setPaso('bolsa')}
              aria-label={es ? 'Volver a tu bolsa' : 'Back to bag'}
              className="press"
              style={{
                width: 34, height: 34, borderRadius: 999, border: '1px solid var(--u-hair)',
                background: 'var(--surface-2)', color: 'var(--u-text)',
                display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0,
              }}
            >
              <Icon name="chevronLeft" size={16} />
            </button>
            <span className="t-display" style={{ fontSize: 20 }}>{content.checkout.title}</span>
          </span>
        )}
        closeLabel={es ? 'Cerrar' : 'Close'}
        className="hoja-platillo hoja-carrito hoja-checkout"
        onClose={onClose}
        footer={null}
      >
        {tituloGrupo && <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}><CabeceraAnfitrion envio={envio} /></div>}
        <CheckoutForm
          restaurantId={restaurantId}
          restaurantName={checkoutData.restaurantName}
          slug={checkoutData.slug}
          whatsappNumber={checkoutData.whatsappNumber}
          deliveryZones={checkoutData.deliveryZones}
          restaurantLat={restaurantLat}
          restaurantLng={restaurantLng}
          deliveryRadiusKm={deliveryRadiusKm}
          hasCoupons={checkoutData.hasCoupons}
          mostrador={checkoutData.mostrador}
          encuestasActive={checkoutData.encuestasActive}
          googleReviewUrl={googleReviewUrl}
          hubUrl={checkoutData.hubUrl}
          hubToken={checkoutData.hubToken}
          programados={checkoutData.programados}
          puntosAlPagar={checkoutData.puntosAlPagar}
          allowedOrderTypes={checkoutData.allowedOrderTypes}
          initialMode={serviceMode}
          onModalidad={onServiceMode}
          enHoja
          onPedidoConfirmado={(done) => {
            onOrderConfirmed?.(done.trackToken || null);
          }}
          onVolverMenu={onClose}
        />
        {tituloGrupo && <PieAnfitrion envio={envio} onEnvio={setEnvio} onCancelado={() => setPaso('bolsa')} />}
      </HojaOperativa>
    );
  }

  const enMesaCompartida = !!mesaCompartida && subTab === 'mesa';

  const pie = enMesaCompartida ? (
    <button
      type="button"
      onClick={onClose}
      className="press"
      style={{
        width: '100%', minHeight: 46, borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair-2)',
        background: 'var(--surface-2)', color: 'var(--u-text)', fontWeight: 700, fontSize: 'var(--m-fs-sm)', cursor: 'pointer',
      }}
    >
      Seguir viendo el menú
    </button>
  ) : items.length === 0 ? (
    <PrimaryButton onClick={onClose} size="lg" full>{content.cart.emptyCta}</PrimaryButton>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {pointsToRedeem > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--m-fs-sm)', color: 'var(--brand-accent-ink)', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Icon name="gift" size={14} /> Puntos a canjear</span>
          <span className="t-mono">{pointsToRedeem.toLocaleString('es-GT')} pts</span>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontWeight: 700, fontSize: 'var(--m-fs-md)', color: 'var(--u-text)' }}>{content.cart.total}</span>
        <Price amount={total} size={20} />
      </div>
      {avisoCanje && (
        <p role="status" style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger)', lineHeight: 1.45 }}>
          {avisoCanje}
        </p>
      )}
      {onPedirDemo ? (
        <PrimaryButton onClick={onPedirDemo} size="lg" full iconRight="arrowRight">Enviar mi pedido de prueba</PrimaryButton>
      ) : canInlineCheckout ? (
        <PrimaryButton onClick={() => setPaso('pago')} disabled={!!avisoCanje} size="lg" full iconRight="arrowRight">
          {content.cart.checkout}
        </PrimaryButton>
      ) : (
        <PrimaryButton href={checkoutHref} disabled={!!avisoCanje} onClick={onClose} size="lg" full iconRight="arrowRight">
          {content.cart.checkout}
        </PrimaryButton>
      )}
    </div>
  );

  return (
    <HojaOperativa
      label={content.cart.title}
      title={<span className="t-display" style={{ ...titleT.vars, fontSize: 22 * titleT.size }}>{content.cart.title}</span>}
      closeLabel={es ? 'Cerrar' : 'Close'}
      className="hoja-platillo hoja-carrito"
      deslizarParaCerrar
      onClose={onClose}
      footer={pie}
    >
      {/* En mesa compartida: pestañas limpias para que nunca compitan dos botones de envío */}
      {mesaCompartida && (
        <div role="group" aria-label="Tipo de bolsa" className="m-segmento" style={{ marginBottom: 14 }}>
          <button type="button" aria-pressed={subTab === 'mio'} onClick={() => setSubTab('mio')}>
            Mi pedido{count > 0 ? ` (${count})` : ''}
          </button>
          <button type="button" aria-pressed={subTab === 'mesa'} onClick={() => setSubTab('mesa')}>
            Mesa {mesaCompartida.mesa}
          </button>
        </div>
      )}

      {enMesaCompartida && mesaCompartida ? (
        <MesaCompartida restaurantId={mesaCompartida.restaurantId} mesa={mesaCompartida.mesa} />
      ) : (
        <>
          <AvisoRepetir texto={avisoRepetir} />
          {quitado && (
            <div role="status" className="m-surface anim-fade-up" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', marginBottom: 'var(--m-sp-3)', borderRadius: 'var(--m-r-md)', fontSize: 'var(--m-fs-sm)' }}>
              <span style={{ flex: 1, minWidth: 0, color: 'var(--u-text-2)' }}>{es ? 'Quitaste' : 'Removed'} {quitado.name}</span>
              <button type="button" className="press" onClick={deshacer}
                style={{ minHeight: 40, padding: '0 8px', background: 'none', border: 'none', color: 'var(--brand-accent-ink, var(--brand-accent))', fontWeight: 700, fontSize: 'var(--m-fs-sm)', cursor: 'pointer' }}>
                {es ? 'Deshacer' : 'Undo'}
              </button>
            </div>
          )}

          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <span style={{ width: 58, height: 58, borderRadius: 'var(--m-r-lg)', background: 'var(--surface-2)', display: 'grid', placeItems: 'center', color: 'var(--u-text-3)' }}>
                <Icon name="bag" size={28} strokeWidth={1.6} />
              </span>
              <p className="t-mute" style={{ fontSize: 'var(--m-fs-md)', margin: 0 }}>{content.cart.empty}</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {items.map((item) => (
                <div key={item.lineId} className="m-surface m-row" style={{ alignItems: 'center', padding: 10, gap: 11 }}>
                  {/* Miniatura del platillo */}
                  <div
                    className="m-img-ring"
                    style={{
                      width: 54, height: 54, borderRadius: 'var(--m-r-sm)', overflow: 'hidden',
                      flexShrink: 0, position: 'relative', background: 'var(--surface-3)',
                      display: 'grid', placeItems: 'center', color: 'var(--u-text-3)',
                    }}
                  >
                    {item.image_url ? (
                      <AssetImage src={item.image_url} alt="" fill sizes="56px" style={{ objectFit: 'cover' }} />
                    ) : (
                      <Icon name={item.rewardId ? 'gift' : iconoDePlatillo({ name: item.name })} size={20} />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ct-product-name m-name" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 'var(--m-fs-md)' }}>
                      {item.rewardId && <Icon name="gift" size={14} style={{ color: 'var(--brand-accent-ink)' }} />}
                      {item.name}
                    </div>
                    {item.options && item.options.length > 0 && (
                      <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', marginTop: 2, lineHeight: 1.35 }}>
                        {item.options.map((o) => {
                          const nombre = o.variantName ? `${o.choiceName} (${o.variantName})` : o.choiceName;
                          return o.priceDelta ? `${nombre} ${o.priceDelta > 0 ? '+' : '−'}${formatPrice(Math.abs(o.priceDelta), config)}` : nombre;
                        }).join(' · ')}
                      </div>
                    )}
                    {item.note && (
                      <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-2)', marginTop: 2, fontStyle: 'italic' }}>
                        {es ? 'Nota' : 'Note'}: {item.note}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 3 }}>
                      {item.rewardId ? (
                        <span style={{ fontSize: 'var(--m-fs-xs)', fontWeight: 700, color: 'var(--brand-accent-ink)' }}>
                          Gratis · {(item.pointsCost ?? 0).toLocaleString('es-GT')} pts
                        </span>
                      ) : (
                        <Price amount={item.price * item.quantity} size={14} />
                      )}
                      {onEditar && !item.rewardId && ((item.options && item.options.length > 0) || !!item.note) && (
                        <button type="button" className="press" onClick={() => onEditar(item)}
                          aria-label={`${es ? 'Cambiar' : 'Change'} ${item.name}`}
                          style={{ padding: '2px 0', background: 'none', border: 'none', color: 'var(--brand-accent-ink)', fontWeight: 700, fontSize: 'var(--m-fs-xs)', cursor: 'pointer' }}>
                          {es ? 'Cambiar' : 'Change'}
                        </button>
                      )}
                    </div>
                  </div>

                  {item.rewardId ? (
                    <button
                      type="button"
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

              {ofrecerGrupo && canInlineCheckout && grupo.disponible && (
                <FilaAbrirGrupo es={es} onClick={() => setPaso('grupo')} />
              )}

              {/* Pronóstico de puntos dentro de la bolsa */}
              {puntosEstimados > 0 && (
                <div
                  style={{
                    display: 'flex', alignItems: 'center', gap: 9, padding: '10px 13px',
                    borderRadius: 'var(--m-r-md)',
                    background: 'color-mix(in srgb, var(--brand-accent) 12%, transparent)',
                    border: '1px solid color-mix(in srgb, var(--brand-accent) 28%, transparent)',
                    color: 'var(--brand-accent-ink, var(--brand-accent))',
                    fontSize: 'var(--m-fs-xs)', fontWeight: 700, lineHeight: 1.4,
                  }}
                >
                  <Icon name="sparkle" size={15} style={{ flexShrink: 0 }} />
                  <span>
                    Con este pedido sumas <strong>+{puntosEstimados} {puntosEstimados === 1 ? 'punto' : 'puntos'}</strong> con tu cuenta.
                  </span>
                </div>
              )}

              {/* Acompañantes sugeridos */}
              {sugerencias.length > 0 && (
                <div style={{ marginTop: 4 }}>
                  <Acompanantes
                    items={sugerencias}
                    onToggle={(a) => addItem({ productId: a.id, name: a.name, price: a.price, image_url: a.image_url ?? null })}
                    nota={{ es: 'Toca para agregar', en: 'Tap to add' }}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </HojaOperativa>
  );
}
