'use client';

/* ============================================================
   RECOMPENSAS — apartado de lealtad estilo "menú de canje"
   ------------------------------------------------------------
   Reusa EXACTAMENTE el look del menú (mismas tarjetas: foto o
   patrón de marca, tags, grid/lista según la config del
   restaurante) pero el precio se muestra en PUNTOS y arriba va
   el saldo del comensal. Canjear = agrega al carrito a Q0; los
   puntos se descuentan al confirmar el pedido. Estilo McDonald's.
   ============================================================ */

import AssetImage from '@/components/asset-image';
import { PRODUCT_ART_SIZES } from '@/lib/asset-image';
import { useCallback, useEffect, useState } from 'react';
import { Icon, ICON_PATHS } from '@/components/icons-carta';
import { MenuSurface, Tag } from '@/components/menu/ui';
import { BrandPattern, seedFromString } from '@/components/brand-pattern';
import { useCart } from '@/lib/cart-context';
import { useThemeConfig } from '@/lib/theme/context';
import { getMyAccount } from '@/lib/actions/loyalty';
import RecuperarPedidos from './recuperar-pedidos';
import GoogleSignInButton from '@/components/menu/google-signin';
import OverlayBackground from '@/components/menu/overlay-background';
import type { DinerLoyalty } from '@/lib/db/loyalty';

/* El cliente de Supabase se carga AL TOCAR, no con la página: son ~230 KB
   de JavaScript (58 KB comprimidos) que el menú bajaba y compilaba en cada
   visita —en el teléfono del comensal, con datos móviles— para usarlos
   solo quien entra o sale con Google. */
const loadDinerClient = () => import('@/lib/supabase/client').then((m) => m.createDinerClient());

export interface MenuReward {
  id: string;
  product_id: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  icon: string | null;
  tags: string[] | null;
  points_cost: number;
  stock: number | null;
}

interface Props {
  restaurantId: string;
  rewards: MenuReward[];
  googleAuthEnabled: boolean;
  ordersEnabled: boolean;
  /** Espacio extra abajo cuando la píldora de bolsa de la Vitrina está visible sobre la barra. */
  extraBottom?: boolean;
  onClose: () => void;
}

const fmtPts = (n: number) => n.toLocaleString('es-GT');
const pickIcon = (icon: string | null | undefined): string => (icon && ICON_PATHS[icon.trim()] ? icon.trim() : 'utensils');

export default function RewardsSection({ restaurantId, rewards, googleAuthEnabled, ordersEnabled, extraBottom = false, onClose }: Props) {
  const { items, addItem, removeItem, pointsToRedeem } = useCart();
  const [loyalty, setLoyalty] = useState<DinerLoyalty | null>(null);
  const [accountName, setAccountName] = useState<string | null>(null);
  // Evita el parpadeo de "Mira y canjea tus puntos" (estado no-logueado)
  // mientras getMyAccount todavía está resolviendo la sesión.
  const [loyaltyLoading, setLoyaltyLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => {
    setLoyaltyLoading(true);
    setLoyalty(null);
    setAccountName(null);
    setRevision((n) => n + 1);
  }, []);

  useEffect(() => {
    let vigente = true;
    getMyAccount(restaurantId).then((acc) => {
      if (!vigente) return;
      setLoyalty(acc.loyalty);
      setAccountName(acc.name);
    }).catch(() => {}).finally(() => {
      if (vigente) setLoyaltyLoading(false);
    });
    return () => { vigente = false; };
  }, [restaurantId, revision]);

  const loggedIn = !!loyalty?.loggedIn;
  const balance = loggedIn ? loyalty!.balance : null;
  const disponible = balance === null ? null : balance - pointsToRedeem;
  const rewardLineIds = new Set(items.filter((i) => i.rewardId).map((i) => i.rewardId));

  function toggle(r: MenuReward) {
    if (rewardLineIds.has(r.id)) { removeItem(`reward:${r.id}`); return; }
    if (!ordersEnabled || disponible === null || disponible < r.points_cost || (r.stock != null && r.stock <= 0)) return;
    addItem({
      productId: r.product_id ?? `reward-${r.id}`,
      name: r.title,
      price: 0,
      image_url: r.image_url,
      rewardId: r.id,
      pointsCost: r.points_cost,
    });
  }

  return (
    <RewardsMenu
      onClose={onClose}
      rewards={rewards}
      loyalty={loyalty}
      accountName={accountName}
      loyaltyLoading={loyaltyLoading}
      balance={balance}
      disponible={disponible}
      googleAuthEnabled={googleAuthEnabled}
      ordersEnabled={ordersEnabled}
      extraBottom={extraBottom}
      rewardLineIds={rewardLineIds}
      onToggle={toggle}
      onRefresh={refresh}
      restaurantId={restaurantId}
    />
  );
}

/* ── Arte del producto (idéntico al menú: foto o patrón de marca) ── */
function RewardArt({ r, icon, scale = 1 }: { r: MenuReward; icon: string; scale?: number }) {
  const config = useThemeConfig();
  const usePhoto = r.image_url && config.productArt !== 'pattern';
  if (usePhoto) {
    return <AssetImage src={r.image_url!} alt={r.title} fill style={{ objectFit: 'cover' }} sizes={PRODUCT_ART_SIZES} />;
  }
  return (
    <div style={{ position: 'absolute', inset: 0, color: 'var(--u-text)' }}>
      <BrandPattern icon={icon} seed={seedFromString(r.id)} iconScale={scale} />
    </div>
  );
}

/* ── "Precio" en puntos ─────────────────────────────────────── */
function PointsPrice({ cost, size = 15, dim = false }: { cost: number; size?: number; dim?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800, fontSize: size, color: dim ? 'var(--u-text-4)' : 'var(--brand-accent)', whiteSpace: 'nowrap', fontFamily: 'var(--ui-font-mono)' }}>
      <Icon name="star" size={size * 0.85} /> {fmtPts(cost)} <span style={{ fontSize: size * 0.7, opacity: 0.8, fontWeight: 700 }}>pts</span>
    </span>
  );
}

/* ── Control de canje (esquina, como el "+" del menú) ───────── */
function RedeemControl({ inCart, affordable, soldOut, loggedIn, loading }: { inCart: boolean; affordable: boolean; soldOut: boolean; loggedIn: boolean; loading: boolean }) {
  if (inCart) {
    return (
      <span className="t-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 'var(--m-r-pill)', background: 'var(--u-text)', color: 'var(--brand-bg)', fontWeight: 700, fontSize: 'var(--m-fs-xs)', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        <Icon name="check" size={11} strokeWidth={3} /> En carrito
      </span>
    );
  }
  if (soldOut) {
    return <span style={{ fontSize: 'var(--m-fs-xs)', fontWeight: 700, color: 'var(--u-text-4)' }}>Agotado</span>;
  }
  if (loading) return null;
  if (!loggedIn) {
    return <span style={{ fontSize: 'var(--m-fs-xs)', fontWeight: 700, color: 'var(--u-text-4)' }}>Inicia sesión</span>;
  }
  if (!affordable) {
    return <span style={{ fontSize: 'var(--m-fs-xs)', fontWeight: 700, color: 'var(--u-text-4)' }}>Te faltan puntos</span>;
  }
  return (
    <span className="btn-accent" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 'var(--m-r-pill)', fontWeight: 700, fontSize: 'var(--m-fs-sm)', whiteSpace: 'nowrap', maxWidth: '100%' }}>
      <Icon name="gift" size={13} /> Canjear
    </span>
  );
}

function RewardTile({ r, balance, loggedIn, loading, inCart, ordersEnabled, onToggle }: { r: MenuReward; balance: number | null; loggedIn: boolean; loading: boolean; inCart: boolean; ordersEnabled: boolean; onToggle: (r: MenuReward) => void }) {
  const config = useThemeConfig();
  const soldOut = r.stock != null && r.stock <= 0;
  const affordable = balance !== null && balance >= r.points_cost;
  const canTap = inCart || (ordersEnabled && !soldOut && affordable);
  return (
    <MenuSurface
      className="m-tile"
      style={{ height: '100%', minWidth: 0 }}
      unavailable={soldOut}
      onClick={canTap ? () => onToggle(r) : undefined}
      ariaLabel={`${inCart ? 'Quitar' : 'Canjear'} ${r.title}`}
    >
      <div className="m-tile-art" style={{ aspectRatio: '1.25' }}>
        <RewardArt r={r} icon={pickIcon(r.icon)} />
        {config.showTags && r.tags && r.tags.length > 0 && (
          <div className="m-art-corner">
            {r.tags.slice(0, 2).map((t) => <Tag key={t} label={t} small />)}
          </div>
        )}
      </div>
      <div className="m-tile-body" style={{ minWidth: 0 }}>
        <div className="ct-product-name m-name">{r.title}</div>
        <div className="m-foot" style={{ flexWrap: 'wrap', minWidth: 0 }}>
          <PointsPrice cost={r.points_cost} dim={!affordable && !inCart} />
          {ordersEnabled && <RedeemControl inCart={inCart} affordable={affordable} soldOut={soldOut} loggedIn={loggedIn} loading={loading} />}
        </div>
      </div>
    </MenuSurface>
  );
}

function RewardRow({ r, balance, loggedIn, loading, inCart, ordersEnabled, onToggle }: { r: MenuReward; balance: number | null; loggedIn: boolean; loading: boolean; inCart: boolean; ordersEnabled: boolean; onToggle: (r: MenuReward) => void }) {
  const config = useThemeConfig();
  const soldOut = r.stock != null && r.stock <= 0;
  const affordable = balance !== null && balance >= r.points_cost;
  const canTap = inCart || (ordersEnabled && !soldOut && affordable);
  return (
    <MenuSurface className="m-row" style={{ flexWrap: 'wrap', minWidth: 0 }} unavailable={soldOut} onClick={canTap ? () => onToggle(r) : undefined} ariaLabel={`${inCart ? 'Quitar' : 'Canjear'} ${r.title}`}>
      <div className="m-row-art">
        <RewardArt r={r} icon={pickIcon(r.icon)} scale={0.9} />
      </div>
      <div className="m-row-body">
        <div style={{ display: 'flex', gap: 'var(--m-sp-2)', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="ct-product-name m-name">{r.title}</div>
          {config.showTags && r.tags?.[0] && <Tag label={r.tags[0]} small />}
        </div>
        {r.description && <div className="line-clamp-2 ct-product-desc m-desc">{r.description}</div>}
        <PointsPrice cost={r.points_cost} dim={!affordable && !inCart} />
      </div>
      {ordersEnabled && <div style={{ flexShrink: 0 }}><RedeemControl inCart={inCart} affordable={affordable} soldOut={soldOut} loggedIn={loggedIn} loading={loading} /></div>}
    </MenuSurface>
  );
}

function RewardsMenu({
  onClose, rewards, loyalty, accountName, loyaltyLoading, balance, disponible, googleAuthEnabled, ordersEnabled, extraBottom,
  rewardLineIds, onToggle, onRefresh, restaurantId,
}: {
  onClose: () => void;
  rewards: MenuReward[];
  loyalty: DinerLoyalty | null;
  accountName: string | null;
  loyaltyLoading: boolean;
  balance: number | null;
  disponible: number | null;
  googleAuthEnabled: boolean;
  ordersEnabled: boolean;
  extraBottom: boolean;
  rewardLineIds: Set<string | undefined>;
  onToggle: (r: MenuReward) => void;
  onRefresh: () => void;
  restaurantId: string;
}) {
  const config = useThemeConfig();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const identified = !!loyalty?.identified;
  const loggedIn = !!loyalty?.loggedIn;
  const displayName = (loyalty?.name || accountName || '').trim().split(' ')[0] || null;
  const signupBonus = loyalty?.signupBonus ?? 0;

  async function signOut() {
    setBusy(true);
    try { await (await loadDinerClient()).auth.signOut({ scope: 'local' }); } catch {}
    onRefresh();
    setBusy(false);
  }

  const cols = config.catalogColumns;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'var(--brand-bg)', overflowY: 'auto', overflowX: 'hidden' }} role="dialog" aria-modal="true" aria-label="Recompensas">
      <OverlayBackground />
      <main className="themed-type" style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 460, boxSizing: 'border-box', overflowWrap: 'anywhere', margin: '0 auto', padding: `calc(16px + env(safe-area-inset-top, 0px)) 16px calc(${extraBottom ? 156 : 88}px + env(safe-area-inset-bottom, 0px))` }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <button onClick={onClose} className="press m-tap" style={{ borderRadius: 'var(--m-r-sm)', border: '1px solid var(--u-hair)', background: 'var(--surface-2)', color: 'var(--u-text)', cursor: 'pointer', flexShrink: 0 }} aria-label="Volver al menú">
            <Icon name="chevronLeft" size={20} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>Programa de lealtad</div>
            <h1 className="t-display" style={{ fontSize: 'var(--m-fs-2xl)', lineHeight: 1 }}>Recompensas</h1>
          </div>
        </div>

        {/* Tarjeta de saldo / identidad (estilo "tarjeta de puntos") */}
        <div className="m-surface" style={{ borderRadius: 'var(--m-r-lg)', padding: 'var(--m-sp-4) var(--m-sp-5)', marginBottom: 'var(--m-sp-4)', background: 'linear-gradient(135deg, color-mix(in srgb, var(--brand-accent) 22%, transparent), var(--surface-2) 75%)' }}>
          {loyaltyLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: 0.6 }}>
              <div style={{ width: '40%', height: 10, borderRadius: 'var(--m-r-xs)', background: 'var(--surface-2)' }} />
              <div style={{ width: '55%', height: 30, borderRadius: 'var(--m-r-sm)', background: 'var(--surface-2)' }} />
            </div>
          ) : loggedIn ? (
            <>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>Tus puntos{displayName ? ` · ${displayName}` : ''}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 'calc(42px * var(--font-scale))', fontWeight: 800, color: 'var(--brand-accent-ink)', lineHeight: 0.9, fontVariantNumeric: 'tabular-nums' }}>{fmtPts(balance ?? 0)}</span>
                    <span className="t-mute" style={{ fontSize: 'var(--m-fs-md)' }}>{(balance ?? 0) === 1 ? 'punto' : 'puntos'}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
                  <Icon name="gift" size={30} style={{ color: 'var(--brand-accent-ink)' }} />
                  <button onClick={signOut} disabled={busy} className="press" style={{ background: 'none', border: 'none', color: 'var(--u-text-3)', fontSize: 'var(--m-fs-xs)', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>Cerrar sesión</button>
                </div>
              </div>
              {!identified && signupBonus > 0 && (
                <p className="t-mute" style={{ fontSize: 'var(--m-fs-xs)', margin: '10px 0 0', lineHeight: 1.45 }}>
                  Al recibir tu primer pedido ganas {fmtPts(signupBonus)} {signupBonus === 1 ? 'punto' : 'puntos'} de bienvenida además de los de tu compra.
                </p>
              )}
              {!identified && <RecuperarPedidos restaurantId={restaurantId} onLinked={onRefresh} />}
            </>
          ) : (
            <div>
              <div className="t-display" style={{ fontSize: 'var(--m-fs-lg)', fontWeight: 700 }}>Mira y canjea tus puntos</div>
              <p className="t-mute" style={{ fontSize: 'var(--m-fs-sm)', marginTop: 4, marginBottom: 13, lineHeight: 1.5 }}>
                {googleAuthEnabled
                  ? 'Inicia sesión con Google para ver tu saldo y canjear tus puntos.'
                  : 'El programa de lealtad estará disponible muy pronto.'}
              </p>
              {googleAuthEnabled && <GoogleSignInButton full returnTab="fidelidad" />}
            </div>
          )}
        </div>

        {/* Catálogo de canje (mismas tarjetas del menú, precio en puntos) */}
        {rewards.length === 0 ? (
          <div className="m-surface" style={{ borderRadius: 'var(--m-r-lg)', padding: 'var(--m-sp-6) var(--m-sp-5)', textAlign: 'center', color: 'var(--u-text-3)', fontSize: 'var(--m-fs-md)' }}>
            Aún no hay recompensas disponibles. ¡Sigue acumulando puntos en cada pedido!
          </div>
        /* Sigue la forma del catálogo: las formas "de lista" (fila y carta
           impresa) se leen mejor apiladas; el resto va en rejilla. */
        ) : config.cardStyle !== 'fila' && config.cardStyle !== 'texto' ? (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, max(144px, calc((100% - ${(cols - 1) * 12}px) / ${cols}))), 1fr))`, gap: 12 }}>
            {rewards.map((r, i) => (
              <div key={r.id} className={config.animations ? 'anim-fade-up' : ''} style={{ minWidth: 0, animationDelay: config.animations ? `${Math.min(i, 8) * 35}ms` : undefined }}>
                <RewardTile r={r} balance={disponible} loggedIn={loggedIn} loading={loyaltyLoading} inCart={rewardLineIds.has(r.id)} ordersEnabled={ordersEnabled} onToggle={onToggle} />
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {rewards.map((r, i) => (
              <div key={r.id} className={config.animations ? 'anim-fade-up' : ''} style={{ minWidth: 0, animationDelay: config.animations ? `${Math.min(i, 8) * 35}ms` : undefined }}>
                <RewardRow r={r} balance={disponible} loggedIn={loggedIn} loading={loyaltyLoading} inCart={rewardLineIds.has(r.id)} ordersEnabled={ordersEnabled} onToggle={onToggle} />
              </div>
            ))}
          </div>
        )}

        <p className="t-mute" style={{ fontSize: 'var(--m-fs-xs)', textAlign: 'center', lineHeight: 1.5, marginTop: 18 }}>
          Toca una recompensa para agregarla a tu pedido. Los puntos se descuentan al confirmar.
        </p>
      </main>

    </div>
  );
}
