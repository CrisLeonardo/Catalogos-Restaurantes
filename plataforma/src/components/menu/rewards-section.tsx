'use client';

/* ============================================================
   PUNTOS — Tarjeta del Club + Premios accionables + Movimientos
   ------------------------------------------------------------
   Muestra la tarjeta de miembro con barra de progreso hacia la
   próxima recompensa, reglas claras («¿Cómo gano?»), premios
   separados en «Puedes canjear ahora» y «Sigue juntando» (con
   progreso exacto por tarjeta), historial de movimientos y
   confirmación inmediata al canjear.
   ============================================================ */

import AssetImage from '@/components/asset-image';
import { PRODUCT_ART_SIZES } from '@/lib/asset-image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, ICON_PATHS } from '@/components/icons-carta';
import { MenuSurface, Tag } from '@/components/menu/ui';
import { BrandPattern, seedFromString } from '@/components/brand-pattern';
import { useCart } from '@/lib/cart-context';
import { useThemeConfig } from '@/lib/theme/context';
import { formatPrice } from '@/lib/theme/resolve';
import { getMyAccount, getMyLoyaltyMovements, type MovimientoPuntos } from '@/lib/actions/loyalty';
import RecuperarPedidos from './recuperar-pedidos';
import GoogleSignInButton from '@/components/menu/google-signin';
import OverlayBackground from '@/components/menu/overlay-background';
import type { DinerLoyalty } from '@/lib/db/loyalty';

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
  extraBottom?: boolean;
  /** Dentro de la pestaña nativa del menú: sin cortina fixed ni flecha redundante. */
  embed?: boolean;
  onClose: () => void;
  onOpenBag?: () => void;
  onUnlockedChange?: (hasUnlocked: boolean) => void;
  demoMode?: boolean;
}

const fmtPts = (n: number) => n.toLocaleString('es-GT');
const pickIcon = (icon: string | null | undefined): string =>
  icon && ICON_PATHS[icon.trim()] ? icon.trim() : 'utensils';

const DEMO_MOVEMENTS: MovimientoPuntos[] = [
  { id: 'dm-1', points: 28, tipo: 'earn', note: 'Pedido #128 entregado', order_id: null, created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() },
  { id: 'dm-2', points: -50, tipo: 'redeem', note: 'Canje: Papas con trufa', order_id: null, created_at: new Date(Date.now() - 6 * 86_400_000).toISOString() },
  { id: 'dm-3', points: 57, tipo: 'earn', note: 'Pedido #114 entregado', order_id: null, created_at: new Date(Date.now() - 9 * 86_400_000).toISOString() },
  { id: 'dm-4', points: 50, tipo: 'signup', note: 'Bono de bienvenida', order_id: null, created_at: new Date(Date.now() - 15 * 86_400_000).toISOString() },
];

function reasonText(m: MovimientoPuntos): string {
  if (m.note && m.note.trim()) return m.note.trim();
  if (m.tipo === 'signup') return 'Bono de bienvenida';
  if (m.tipo === 'redeem' || m.points < 0) return 'Canje de recompensa';
  if (m.tipo === 'earn' || m.tipo === 'order') return 'Puntos por compra';
  return 'Movimiento de puntos';
}

export default function RewardsSection({
  restaurantId,
  rewards,
  googleAuthEnabled,
  ordersEnabled,
  extraBottom = false,
  embed = false,
  onClose,
  onOpenBag,
  onUnlockedChange,
  demoMode = false,
}: Props) {
  const config = useThemeConfig();
  const { items, addItem, removeItem, pointsToRedeem } = useCart();

  const [loyalty, setLoyalty] = useState<DinerLoyalty | null>(null);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [loyaltyLoading, setLoyaltyLoading] = useState(!demoMode);
  const [revision, setRevision] = useState(0);

  const [demoAsMember, setDemoAsMember] = useState(true);
  const [subTab, setSubTab] = useState<'premios' | 'movimientos'>('premios');
  const [showRules, setShowRules] = useState(false);
  const [movements, setMovements] = useState<MovimientoPuntos[] | null>(null);
  const [movLoading, setMovLoading] = useState(false);
  const [toast, setToast] = useState<{ title: string; added: boolean } | null>(null);

  const refresh = useCallback(() => {
    if (demoMode) return;
    setLoyaltyLoading(true);
    setLoyalty(null);
    setAccountName(null);
    setMovements(null);
    setRevision((n) => n + 1);
  }, [demoMode]);

  useEffect(() => {
    if (demoMode) {
      setLoyaltyLoading(false);
      return;
    }
    let vigente = true;
    getMyAccount(restaurantId)
      .then((acc) => {
        if (!vigente) return;
        setLoyalty(acc.loyalty);
        setAccountName(acc.name);
      })
      .catch(() => {})
      .finally(() => {
        if (vigente) setLoyaltyLoading(false);
      });
    return () => { vigente = false; };
  }, [restaurantId, revision, demoMode]);

  // Solo bloquea scroll del body si se abre como diálogo independiente (no embed).
  useEffect(() => {
    if (embed) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [embed]);

  // Efectivo (real o vista previa demo)
  const effectiveLoyalty: DinerLoyalty | null = demoMode
    ? {
        active: true,
        loggedIn: demoAsMember,
        identified: demoAsMember,
        name: demoAsMember ? 'Sofía Morales' : null,
        balance: demoAsMember ? 85 : 0,
        lifetimePoints: demoAsMember ? 165 : 0,
        redeemValue: 1,
        minRedeem: 10,
        signupBonus: 30,
        earnRate: 1,
        earnAmount: 10,
        primerPedidoDoble: true,
      }
    : loyalty;

  const loggedIn = !!effectiveLoyalty?.loggedIn;
  const identified = !!effectiveLoyalty?.identified;
  const balance = loggedIn ? effectiveLoyalty!.balance : null;
  const disponible = balance === null ? null : Math.max(0, balance - pointsToRedeem);
  const displayName = (effectiveLoyalty?.name || accountName || '').trim().split(' ')[0] || null;
  const signupBonus = effectiveLoyalty?.signupBonus ?? 0;
  const earnRate = effectiveLoyalty?.earnRate ?? 1;
  const earnAmount = effectiveLoyalty?.earnAmount ?? 10;
  const primerDoble = !!effectiveLoyalty?.primerPedidoDoble;

  // Carga perezosa del historial al cambiar a la subpestaña «Movimientos».
  useEffect(() => {
    if (subTab !== 'movimientos' || !loggedIn) return;
    if (demoMode) {
      setMovements(DEMO_MOVEMENTS);
      return;
    }
    if (movements !== null) return;
    let vigente = true;
    setMovLoading(true);
    getMyLoyaltyMovements(restaurantId)
      .then((rows) => { if (vigente) setMovements(rows); })
      .catch(() => { if (vigente) setMovements([]); })
      .finally(() => { if (vigente) setMovLoading(false); });
    return () => { vigente = false; };
  }, [subTab, loggedIn, demoMode, movements, restaurantId]);

  const rewardLineIds = useMemo(
    () => new Set(items.filter((i) => i.rewardId).map((i) => i.rewardId)),
    [items],
  );

  // Separa premios alcanzables y próximos para eliminar frustración visual.
  const { reachable, locked, nextReward } = useMemo(() => {
    const sorted = [...rewards].sort((a, b) => a.points_cost - b.points_cost);
    if (!loggedIn || disponible === null) {
      return { reachable: sorted, locked: [] as MenuReward[], nextReward: sorted.find((r) => r.stock == null || r.stock > 0) ?? null };
    }
    const ok: MenuReward[] = [];
    const pending: MenuReward[] = [];
    for (const r of sorted) {
      const soldOut = r.stock != null && r.stock <= 0;
      const inCart = rewardLineIds.has(r.id);
      if (inCart || (!soldOut && disponible >= r.points_cost)) ok.push(r);
      else pending.push(r);
    }
    const next = pending.find((r) => r.stock == null || r.stock > 0) ?? null;
    return { reachable: ok, locked: pending, nextReward: next };
  }, [rewards, loggedIn, disponible, rewardLineIds]);

  // Informa a la barra inferior si ya hay al menos 1 premio desbloqueado.
  useEffect(() => {
    if (!onUnlockedChange) return;
    const hasUnlocked = loggedIn && disponible !== null && rewards.some((r) => (r.stock == null || r.stock > 0) && r.points_cost <= disponible);
    onUnlockedChange(hasUnlocked);
  }, [loggedIn, disponible, rewards, onUnlockedChange]);

  // Autocierre del toast de canje
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  function toggleReward(r: MenuReward) {
    if (rewardLineIds.has(r.id)) {
      removeItem(`reward:${r.id}`);
      setToast({ title: r.title, added: false });
      return;
    }
    if (!ordersEnabled || disponible === null || disponible < r.points_cost || (r.stock != null && r.stock <= 0)) return;
    addItem({
      productId: r.product_id ?? `reward-${r.id}`,
      name: r.title,
      price: 0,
      image_url: r.image_url,
      rewardId: r.id,
      pointsCost: r.points_cost,
    });
    setToast({ title: r.title, added: true });
  }

  const progressRatio = loggedIn && disponible !== null && nextReward
    ? Math.min(1, Math.max(0.06, disponible / nextReward.points_cost))
    : loggedIn && reachable.length > 0
      ? 1
      : 0;

  const Wrapper = embed ? 'section' : 'main';
  const mainStyle: React.CSSProperties = embed
    ? { width: '100%', padding: '4px 0 36px', display: 'flex', flexDirection: 'column', gap: 16 }
    : {
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: 460, boxSizing: 'border-box', overflowWrap: 'anywhere', margin: '0 auto',
        padding: `calc(16px + env(safe-area-inset-top, 0px)) 16px calc(${extraBottom ? 156 : 88}px + env(safe-area-inset-bottom, 0px))`,
        display: 'flex', flexDirection: 'column', gap: 16,
      };

  const inner = (
    <Wrapper className="anim-fade-up themed-type" style={mainStyle} aria-label="Puntos y recompensas">
      {/* Cabecera */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          {!embed && (
            <button
              type="button"
              onClick={onClose}
              className="press m-tap"
              style={{ borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair)', background: 'var(--surface-2)', color: 'var(--u-text)', cursor: 'pointer', flexShrink: 0 }}
              aria-label="Volver al menú"
            >
              <Icon name="chevronLeft" size={20} />
            </button>
          )}
          <div style={{ minWidth: 0 }}>
            <div className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>Club de puntos</div>
            <h1 className="t-display" style={{ fontSize: 'var(--m-fs-2xl)', lineHeight: 1.05, margin: 0 }}>Puntos</h1>
          </div>
        </div>
        {demoMode && (
          <button
            type="button"
            onClick={() => setDemoAsMember((v) => !v)}
            className="press"
            style={{
              minHeight: 34, padding: '0 11px', borderRadius: 999,
              border: '1px solid var(--u-hair-2)', background: 'var(--surface-2)',
              color: 'var(--u-text-2)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            {demoAsMember ? 'Ver como invitado' : 'Ver como miembro'}
          </button>
        )}
      </div>

      {/* TARJETA DEL CLUB (Hero) */}
      <div
        className={loggedIn ? undefined : 'm-card-surface'}
        style={{
          borderRadius: 22,
          padding: '20px 20px 18px',
          background: loggedIn
            ? 'linear-gradient(145deg, var(--u-text) 0%, color-mix(in srgb, var(--u-text) 86%, var(--brand-accent)) 100%)'
            : undefined,
          color: loggedIn ? 'var(--brand-bg)' : 'var(--u-text)',
          border: loggedIn ? 'none' : undefined,
          boxShadow: loggedIn ? '0 14px 32px -18px rgb(0 0 0 / 0.5)' : undefined,
          display: 'flex', flexDirection: 'column', gap: 14,
        }}
      >
        {loyaltyLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: 0.55 }}>
            <div style={{ width: '40%', height: 12, borderRadius: 6, background: 'var(--surface-2)' }} />
            <div style={{ width: '55%', height: 36, borderRadius: 8, background: 'var(--surface-2)' }} />
            <div style={{ width: '100%', height: 8, borderRadius: 99, background: 'var(--surface-2)' }} />
          </div>
        ) : loggedIn ? (
          <>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', opacity: 0.72 }}>
                  Club {config.brandName}{displayName ? ` · ${displayName}` : ''}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: 'calc(44px * var(--font-scale))',
                      fontWeight: 800,
                      lineHeight: 0.92,
                      fontVariantNumeric: 'tabular-nums',
                      letterSpacing: '-0.03em',
                    }}
                  >
                    {fmtPts(disponible ?? 0)}
                  </span>
                  <span style={{ fontSize: 'var(--m-fs-md)', opacity: 0.82, fontWeight: 600 }}>
                    {(disponible ?? 0) === 1 ? 'punto' : 'puntos'}
                  </span>
                </div>
                {pointsToRedeem > 0 && (
                  <div style={{ fontSize: 12, opacity: 0.78, marginTop: 4 }}>
                    Tienes {fmtPts(pointsToRedeem)} pts reservados en tu pedido actual
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowRules((v) => !v)}
                aria-expanded={showRules}
                className="press"
                style={{
                  minHeight: 34, padding: '0 11px', borderRadius: 999,
                  background: 'color-mix(in srgb, var(--brand-bg) 16%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--brand-bg) 25%, transparent)',
                  color: 'var(--brand-bg)', fontSize: 12, fontWeight: 600,
                  display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit',
                }}
              >
                <Icon name="helpCircle" size={14} /> ¿Cómo gano?
              </button>
            </div>

            {/* Progreso hacia el siguiente premio */}
            {rewards.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(progressRatio * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Avance hacia tu próximo premio"
                  style={{
                    height: 8, borderRadius: 999,
                    background: 'color-mix(in srgb, var(--brand-bg) 18%, transparent)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.round(progressRatio * 100)}%`,
                      background: 'var(--brand-accent)',
                      borderRadius: 999,
                      transition: 'width 380ms var(--ease-out)',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5, opacity: 0.9, flexWrap: 'wrap' }}>
                  {nextReward && disponible !== null ? (
                    <span>
                      Te faltan <strong>{fmtPts(Math.max(0, nextReward.points_cost - disponible))} pts</strong> para{' '}
                      <strong>{nextReward.title}</strong>
                    </span>
                  ) : (
                    <span>¡Ya te alcanza para cualquier premio disponible!</span>
                  )}
                  {reachable.length > 0 && (
                    <span style={{ fontWeight: 700, opacity: 0.95 }}>
                      {reachable.length} {reachable.length === 1 ? 'listo' : 'listos'}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Reglas desplegables («¿Cómo gano?») */}
            {showRules && (
              <div
                style={{
                  padding: '11px 13px', borderRadius: 13,
                  background: 'color-mix(in srgb, var(--brand-bg) 12%, transparent)',
                  fontSize: 12.5, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 4,
                }}
              >
                <div>
                  • Ganas <strong>{earnRate} {earnRate === 1 ? 'punto' : 'puntos'}</strong> por cada{' '}
                  <strong>{formatPrice(earnAmount, config)}</strong> que pides.
                </div>
                {primerDoble && (
                  <div>• Tu primer pedido con cuenta suma <strong>puntos dobles</strong>.</div>
                )}
                {!identified && signupBonus > 0 && (
                  <div>• Bono de bienvenida: <strong>+{fmtPts(signupBonus)} pts</strong> al completar tu primer pedido.</div>
                )}
                <div style={{ opacity: 0.85 }}>• Los puntos se acreditan automáticamente al entregarte tu pedido.</div>
              </div>
            )}

            {!identified && !demoMode && (
              <div style={{ background: 'var(--brand-bg)', color: 'var(--u-text)', borderRadius: 14, padding: '2px 12px 12px' }}>
                <RecuperarPedidos restaurantId={restaurantId} onLinked={refresh} />
              </div>
            )}
          </>
        ) : (
          /* Estado invitado */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 44, height: 44, borderRadius: 14, flexShrink: 0,
                  display: 'grid', placeItems: 'center',
                  background: 'color-mix(in srgb, var(--brand-accent) 16%, var(--brand-bg))',
                  color: 'var(--brand-accent-ink, var(--brand-accent))',
                }}
              >
                <Icon name="gift" size={22} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="t-display" style={{ fontSize: 'var(--m-fs-lg)', fontWeight: 700, lineHeight: 1.2 }}>
                  {signupBonus > 0
                    ? `Empieza con +${fmtPts(signupBonus)} pts de regalo`
                    : `Únete al club de ${config.brandName}`}
                </div>
                <p className="t-mute" style={{ fontSize: 'var(--m-fs-sm)', margin: '4px 0 0', lineHeight: 1.45 }}>
                  Ganas {earnRate} {earnRate === 1 ? 'punto' : 'puntos'} por cada {formatPrice(earnAmount, config)} y los cambias por platillos gratis.
                </p>
              </div>
            </div>
            {googleAuthEnabled && !demoMode ? (
              <GoogleSignInButton full returnTab="fidelidad" />
            ) : demoMode ? (
              <button
                type="button"
                onClick={() => setDemoAsMember(true)}
                className="press btn-accent"
                style={{ minHeight: 46, borderRadius: 13, border: 'none', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}
              >
                Probar como miembro (85 pts)
              </button>
            ) : (
              <p className="t-mute" style={{ fontSize: 'var(--m-fs-sm)', margin: 0 }}>
                El acceso al club estará disponible muy pronto.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Sub-pestañas: Premios | Movimientos */}
      {loggedIn && (
        <div
          role="tablist"
          aria-label="Secciones de puntos"
          style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, padding: 4,
            borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--u-hair)',
          }}
        >
          {(['premios', 'movimientos'] as const).map((tab) => {
            const active = subTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab)}
                className="press"
                style={{
                  minHeight: 38, borderRadius: 10, border: 'none', cursor: 'pointer',
                  background: active ? 'var(--brand-bg)' : 'transparent',
                  color: active ? 'var(--u-text)' : 'var(--u-text-3)',
                  fontWeight: active ? 700 : 600, fontSize: 13.5, fontFamily: 'inherit',
                  boxShadow: active ? '0 1px 4px rgb(0 0 0 / 0.14)' : undefined,
                }}
              >
                {tab === 'premios' ? `Premios (${rewards.length})` : 'Movimientos'}
              </button>
            );
          })}
        </div>
      )}

      {/* CONTENIDO: PREMIOS */}
      {(subTab === 'premios' || !loggedIn) && (
        rewards.length === 0 ? (
          <div className="m-surface" style={{ borderRadius: 'var(--m-r-lg)', padding: '28px 20px', textAlign: 'center', color: 'var(--u-text-3)', fontSize: 'var(--m-fs-md)' }}>
            Aún no hay recompensas activas. ¡Sigue juntando puntos en cada pedido!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {loggedIn && reachable.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <SectionLabel title="Puedes canjear ahora" count={reachable.length} highlight />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {reachable.map((r) => (
                    <RewardCard
                      key={r.id}
                      r={r}
                      disponible={disponible}
                      loggedIn={loggedIn}
                      loading={loyaltyLoading}
                      inCart={rewardLineIds.has(r.id)}
                      ordersEnabled={ordersEnabled}
                      onToggle={toggleReward}
                    />
                  ))}
                </div>
              </div>
            )}

            {loggedIn && locked.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <SectionLabel title="Sigue juntando" count={locked.length} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {locked.map((r) => (
                    <RewardCard
                      key={r.id}
                      r={r}
                      disponible={disponible}
                      loggedIn={loggedIn}
                      loading={loyaltyLoading}
                      inCart={rewardLineIds.has(r.id)}
                      ordersEnabled={ordersEnabled}
                      onToggle={toggleReward}
                    />
                  ))}
                </div>
              </div>
            )}

            {!loggedIn && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <SectionLabel title="Premios del club" count={rewards.length} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {reachable.map((r) => (
                    <RewardCard
                      key={r.id}
                      r={r}
                      disponible={disponible}
                      loggedIn={false}
                      loading={loyaltyLoading}
                      inCart={false}
                      ordersEnabled={ordersEnabled}
                      onToggle={toggleReward}
                    />
                  ))}
                </div>
              </div>
            )}

            <p className="t-mute" style={{ fontSize: 12, textAlign: 'center', lineHeight: 1.5, margin: 0 }}>
              Toca un premio disponible para agregarlo gratis a tu bolsa. Los puntos se descuentan al confirmar tu pedido.
            </p>
          </div>
        )
      )}

      {/* CONTENIDO: MOVIMIENTOS */}
      {loggedIn && subTab === 'movimientos' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {movLoading ? (
            <div className="m-surface" style={{ borderRadius: 16, padding: '24px 18px', textAlign: 'center', color: 'var(--u-text-3)', fontSize: 13.5 }}>
              Cargando movimientos…
            </div>
          ) : !movements || movements.length === 0 ? (
            <div className="m-surface" style={{ borderRadius: 16, padding: '26px 18px', textAlign: 'center', color: 'var(--u-text-3)', fontSize: 13.5 }}>
              Aún no tienes movimientos registrados. Haz tu primer pedido para empezar a sumar puntos.
            </div>
          ) : (
            <div
              className="m-card-surface"
              style={{
                borderRadius: 18,
                overflow: 'hidden',
              }}
            >
              {movements.map((m, idx) => {
                const pos = m.points >= 0;
                let when = '';
                try {
                  when = new Date(m.created_at).toLocaleDateString('es', { day: 'numeric', month: 'short' });
                } catch {}
                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '13px 15px',
                      borderTop: idx > 0 ? '1px solid var(--u-hair)' : undefined,
                    }}
                  >
                    <span
                      style={{
                        width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                        display: 'grid', placeItems: 'center',
                        background: pos ? 'var(--c-ok-bg)' : 'var(--surface-2)',
                        color: pos ? 'var(--c-ok)' : 'var(--u-text-3)',
                      }}
                    >
                      <Icon name={pos ? 'star' : 'gift'} size={16} />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--u-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {reasonText(m)}
                      </div>
                      {when && <div style={{ fontSize: 12, color: 'var(--u-text-4)', marginTop: 1 }}>{when}</div>}
                    </div>
                    <span
                      className="t-mono"
                      style={{
                        fontSize: 14, fontWeight: 700, flexShrink: 0,
                        color: pos ? 'var(--c-ok)' : 'var(--u-text-2)',
                      }}
                    >
                      {pos ? `+${fmtPts(m.points)}` : fmtPts(m.points)} pts
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Toast inmediato al canjear — montado en body vía portal para que el
          transform de `.anim-fade-up` no atrape su `position: fixed`. */}
      {toast && typeof document !== 'undefined' && createPortal(
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed', left: 16, right: 16,
            top: 'calc(14px + env(safe-area-inset-top, 0px))',
            zIndex: 95, display: 'flex', justifyContent: 'center', pointerEvents: 'none',
          }}
        >
          <div
            style={{
              pointerEvents: 'auto', maxWidth: 420, width: '100%',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
              padding: '11px 14px', borderRadius: 14,
              background: 'var(--u-text)', color: 'var(--brand-bg)',
              boxShadow: '0 12px 28px -8px rgb(0 0 0 / 0.45)',
              fontSize: 13.5, fontWeight: 600,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Icon name={toast.added ? 'checkCircle' : 'x'} size={17} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {toast.added ? `${toast.title} agregado gratis` : `${toast.title} quitado`}
              </span>
            </span>
            {toast.added && onOpenBag && (
              <button
                type="button"
                onClick={() => { setToast(null); onOpenBag(); }}
                className="press"
                style={{
                  background: 'var(--brand-accent)', color: 'var(--brand-on-accent, #fff)',
                  border: 'none', borderRadius: 999, padding: '6px 12px',
                  fontSize: 12.5, fontWeight: 700, cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit',
                }}
              >
                Ver bolsa
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </Wrapper>
  );

  if (embed) return inner;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'var(--brand-bg)', overflowY: 'auto', overflowX: 'hidden' }} role="dialog" aria-modal="true" aria-label="Recompensas">
      <OverlayBackground />
      {inner}
    </div>
  );
}

function SectionLabel({ title, count, highlight = false }: { title: string; count: number; highlight?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
      <h2
        style={{
          fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', margin: 0,
          color: highlight ? 'var(--brand-accent-ink, var(--brand-accent))' : 'var(--u-text-3)',
        }}
      >
        {title}
      </h2>
      <span className="t-mono" style={{ fontSize: 12, color: 'var(--u-text-4)' }}>{count}</span>
    </div>
  );
}

/* ── Tarjeta de recompensa con barra de avance individual ── */
function RewardCard({
  r, disponible, loggedIn, loading, inCart, ordersEnabled, onToggle,
}: {
  r: MenuReward;
  disponible: number | null;
  loggedIn: boolean;
  loading: boolean;
  inCart: boolean;
  ordersEnabled: boolean;
  onToggle: (r: MenuReward) => void;
}) {
  const config = useThemeConfig();
  const soldOut = r.stock != null && r.stock <= 0;
  const affordable = disponible !== null && disponible >= r.points_cost;
  const missing = disponible !== null ? Math.max(0, r.points_cost - disponible) : r.points_cost;
  const pct = disponible !== null && r.points_cost > 0 ? Math.min(100, Math.round((disponible / r.points_cost) * 100)) : 0;
  const canTap = inCart || (ordersEnabled && !soldOut && affordable);

  return (
    <MenuSurface
      className="m-row"
      style={{
        padding: '12px', gap: 13, alignItems: 'center',
        border: inCart
          ? '1px solid var(--u-text)'
          : affordable && !soldOut
            ? '1px solid color-mix(in srgb, var(--brand-accent) 40%, var(--u-hair))'
            : undefined,
      }}
      unavailable={soldOut}
      onClick={canTap ? () => onToggle(r) : undefined}
      ariaLabel={`${inCart ? 'Quitar' : 'Canjear'} ${r.title}`}
    >
      <div className="m-row-art m-img-ring" style={{ width: 72, height: 72, borderRadius: 13 }}>
        {r.image_url && config.productArt !== 'pattern' ? (
          <AssetImage src={r.image_url} alt={r.title} fill style={{ objectFit: 'cover' }} sizes={PRODUCT_ART_SIZES} />
        ) : (
          <div style={{ position: 'absolute', inset: 0, color: 'var(--u-text)' }}>
            <BrandPattern icon={pickIcon(r.icon)} seed={seedFromString(r.id)} iconScale={0.9} />
          </div>
        )}
      </div>

      <div className="m-row-body" style={{ gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <div className="ct-product-name" style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>{r.title}</div>
          {config.showTags && r.tags?.[0] && <Tag label={r.tags[0]} small />}
        </div>
        {r.description && (
          <div className="line-clamp-2" style={{ fontSize: 12.5, color: 'var(--u-text-3)', lineHeight: 1.35 }}>
            {r.description}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
          <span
            className="t-mono"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              fontSize: 13.5, fontWeight: 800,
              color: affordable || inCart ? 'var(--brand-accent-ink, var(--brand-accent))' : 'var(--u-text-3)',
            }}
          >
            <Icon name="star" size={13} /> {fmtPts(r.points_cost)} pts
          </span>

          {ordersEnabled && !loading && (
            inCart ? (
              <span
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '5px 11px', borderRadius: 999,
                  background: 'var(--u-text)', color: 'var(--brand-bg)',
                  fontSize: 12, fontWeight: 700,
                }}
              >
                <Icon name="check" size={12} strokeWidth={3} /> En tu bolsa
              </span>
            ) : soldOut ? (
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--u-text-4)' }}>Agotado</span>
            ) : loggedIn && affordable ? (
              <span
                className="btn-accent"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '6px 12px', borderRadius: 999,
                  fontSize: 12.5, fontWeight: 700,
                }}
              >
                <Icon name="gift" size={13} /> Canjear gratis
              </span>
            ) : loggedIn ? (
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--u-text-3)' }}>
                Faltan {fmtPts(missing)} pts
              </span>
            ) : null
          )}
        </div>

        {/* Barra de avance individual cuando todavía faltan puntos */}
        {loggedIn && !affordable && !inCart && !soldOut && (
          <div style={{ height: 4, borderRadius: 999, background: 'var(--u-hair)', marginTop: 4, overflow: 'hidden' }} aria-hidden>
            <div style={{ height: '100%', width: `${Math.max(5, pct)}%`, background: 'var(--brand-accent)', borderRadius: 999 }} />
          </div>
        )}
      </div>
    </MenuSurface>
  );
}
