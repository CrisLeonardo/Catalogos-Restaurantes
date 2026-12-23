'use client';

/* ============================================================
   MIS PEDIDOS — «Comanda Viva» + historial accionable
   ------------------------------------------------------------
   Muestra el pedido activo arriba como una comanda viva (estado
   en tiempo real, barra de 4 pasos con horas reales, avance de
   platos en cocina, avisos, cancelación y reseña al recibir),
   seguido del historial con resumen de platillos y «Pedir de
   nuevo» en 1 toque.
   ============================================================ */

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons-carta';
import { Price, PrimaryButton } from '@/components/menu/ui';
import { useThemeConfig, useThemeContent } from '@/lib/theme/context';
import { formatPrice } from '@/lib/theme/resolve';
import { tiempoEstimado } from '@/lib/theme/defaults';
import {
  getPublicOrder,
  getMyOrderRefs,
  getOrderRefByClientId,
  cancelPublicOrder,
  type PublicOrder,
} from '@/lib/actions/orders';
import { getLocalOrders, addLocalOrder, type LocalOrderRef } from '@/lib/customer-local';
import { useStableLinkPrefix } from '@/lib/tenant-client';
import { minutosSinAceptar, pasosDelSeguimiento } from '@/lib/pedido/seguimiento';
import { numeroCorto } from '@/components/checkout/checkout-model';
import { fraseProgramado } from '@/lib/programados';
import { waDigits } from '@/lib/reminder';
import type { LineaAnterior } from '@/lib/menu/pedir-de-nuevo';
import type { PedidoAnteriorDemo } from '@/lib/demo-pedidos';
import { AvisoRepetir } from '@/components/menu/aviso-repetir';
import type { OrderStatus } from '@/types';

const RatingBox = dynamic(
  () => import('@/components/checkout/checkout-success').then((m) => m.RatingBox),
  { ssr: false },
);

const LIVE_STATUSES: OrderStatus[] = ['NEW', 'PREP', 'READY', 'TRANSIT'];
const TERMINAL_STATUSES: OrderStatus[] = ['SERVED', 'DELIVERED', 'CANCEL'];
const STATUS_LOOKUPS = 8;
const POLL_MS = 8_000;
const RECENT_DONE_MS = 2 * 60 * 60 * 1000;

const CARD_RADIUS: React.CSSProperties = { borderRadius: 20 };

const hhmm = (iso: string | null) => {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return null;
  }
};

function tipoLabel(t?: 'PICKUP' | 'DELIVERY' | 'DINE_IN'): string {
  if (t === 'DELIVERY') return 'A domicilio';
  if (t === 'DINE_IN') return 'En mesa';
  if (t === 'PICKUP') return 'Para llevar';
  return '';
}

function summarizeItems(items: PublicOrder['items']): string {
  return items
    .slice(0, 3)
    .map((i) => `${i.quantity}× ${i.name}`)
    .join(' · ') + (items.length > 3 ? ` +${items.length - 3}` : '');
}

const DEMO_STEPS: OrderStatus[] = ['NEW', 'PREP', 'READY', 'DELIVERED'];

function buildDemoOrder(stepIndex: number, now: number): PublicOrder {
  const status = DEMO_STEPS[stepIndex % DEMO_STEPS.length];
  return {
    orderId: 'demo-live-128',
    orderNumber: 'ORD-0128',
    status,
    orderType: 'DELIVERY',
    customerName: 'Sofía',
    subtotal: 124,
    deliveryFee: 15,
    discount: 0,
    loyaltyDiscount: 0,
    loyaltyPoints: 0,
    total: 139,
    createdAt: new Date(now - 14 * 60_000).toISOString(),
    acceptedAt: stepIndex >= 1 ? new Date(now - 11 * 60_000).toISOString() : null,
    readyAt: stepIndex >= 2 ? new Date(now - 3 * 60_000).toISOString() : null,
    finishedAt: stepIndex >= 3 ? new Date(now).toISOString() : null,
    platos: stepIndex === 1 ? { listos: 2, total: 3 } : null,
    esPrueba: false,
    programadoPara: null,
    programadoAceptado: false,
    puntosGanados: stepIndex >= 3 ? { compra: 28, bienvenida: 0 } : undefined,
    items: [
      { name: 'Doble Bacon', quantity: 1, subtotal: 68, options: [{ group: 'Término', choice: 'Medio', priceDelta: 0 }, { group: 'Extras', choice: 'Queso cheddar extra', priceDelta: 12 }] },
      { name: 'Papas con trufa', quantity: 1, subtotal: 34, options: null },
      { name: 'Limonada con hierbabuena', quantity: 1, subtotal: 22, options: null },
    ],
  };
}

export interface MyOrdersProps {
  restaurantId: string;
  onBack?: () => void;
  /** Dentro de la pestaña nativa del menú: sin <main> duplicado ni flecha arriba. */
  embed?: boolean;
  /** Rearma el pedido en el carrito; devuelve el aviso si no se agregó nada. */
  onReorder?: (items: LineaAnterior[]) => string | null;
  /** Historial de la demo, armado con la carta que se está enseñando. */
  demoAnteriores?: PedidoAnteriorDemo[];
  whatsappNumber?: string | null;
  encuestasActive?: boolean;
  googleReviewUrl?: string | null;
  demoMode?: boolean;
  /** Estado controlado opcional para persistir la simulación demo entre pestañas. */
  demoStep?: number;
  onDemoAdvance?: () => void;
  /** Al incrementar tras confirmar un pedido en Checkout Express, recarga la lista. */
  refreshKey?: number;
}

export default function MyOrders({
  restaurantId,
  onBack,
  embed = false,
  onReorder,
  demoAnteriores = [],
  whatsappNumber = null,
  encuestasActive = false,
  googleReviewUrl = null,
  demoMode = false,
  demoStep: controlledDemoStep,
  onDemoAdvance: controlledDemoAdvance,
  refreshKey = 0,
}: MyOrdersProps) {
  const content = useThemeContent();
  const stablePrefix = useStableLinkPrefix();
  const tp = (path: string) => (stablePrefix ? `${stablePrefix}${path}` : path);

  /** El pedido que se quiso repetir y no se pudo, con lo que se le dice. */
  const [sinRepetir, setSinRepetir] = useState<{ id: string; texto: string } | null>(null);
  const repetir = (id: string, items: LineaAnterior[]) => {
    const texto = onReorder?.(items) ?? null;
    setSinRepetir(texto ? { id, texto } : null);
  };
  const avisoSinRepetir = (id: string) => (
    <AvisoRepetir texto={sinRepetir?.id === id ? sinRepetir.texto : null}>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="press"
          style={{
            minHeight: 40, padding: '0 14px', borderRadius: 999, border: '1px solid var(--u-hair-2)',
            background: 'var(--surface-2)', color: 'var(--u-text)', cursor: 'pointer',
            fontWeight: 700, fontSize: 13, fontFamily: 'inherit',
          }}
        >
          Ver la carta
        </button>
      )}
    </AvisoRepetir>
  );

  const [orders, setOrders] = useState<LocalOrderRef[]>([]);
  const [details, setDetails] = useState<Record<string, PublicOrder>>({});
  const [loaded, setLoaded] = useState(false);
  /* Hasta saber en qué estado va cada pedido no se pinta el historial: un
     pedido en curso salía primero como «Tu historial» y al segundo saltaba a
     la Comanda Viva. Solo la primera carga espera; los refrescos no. */
  const [estadosListos, setEstadosListos] = useState(false);
  const [localDemoStep, setLocalDemoStep] = useState(1);
  const demoStep = controlledDemoStep ?? localDemoStep;
  const advanceDemo = controlledDemoAdvance ?? (() => setLocalDemoStep((s) => (s + 1) % DEMO_STEPS.length));

  /* Reloj cada 30 s para el aviso de «aún no lo aceptan». */
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  /* Carga inicial + combinación local + cuenta Google. */
  useEffect(() => {
    if (demoMode) {
      setLoaded(true);
      return;
    }
    const local = getLocalOrders(restaurantId);
    setOrders(local);
    setLoaded(true);

    let cancelled = false;
    (async () => {
      let list = local;
      try {
        const remote = await getMyOrderRefs(restaurantId);
        if (remote.length) {
          const seen = new Set(local.map((o) => o.token));
          const merged = local.map((l) => {
            const match = remote.find((r) => r.token === l.token);
            return match ? { ...l, itemsSummary: l.itemsSummary || match.itemsSummary, orderType: l.orderType || match.orderType } : l;
          });
          list = [...merged, ...remote.filter((o) => !seen.has(o.token))]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          if (!cancelled) setOrders(list);
        }
      } catch { /* sin sesión o sin enlace */ }

      const recent = list.filter((o) => !!o.token).slice(0, STATUS_LOOKUPS);
      const results = await Promise.all(
        recent.map(async (o) => {
          try {
            const order = await getPublicOrder(o.token, restaurantId);
            return [o.token, order] as const;
          } catch {
            return [o.token, null] as const;
          }
        }),
      );
      if (cancelled) return;
      const map: Record<string, PublicOrder> = {};
      for (const [token, ord] of results) {
        if (ord) map[token] = ord;
      }
      setDetails(map);
      setEstadosListos(true);
    })();

    return () => { cancelled = true; };
  }, [restaurantId, demoMode, refreshKey]);

  /* Resuelve pedidos offline pendientes de sincronizar por clientId. */
  useEffect(() => {
    if (demoMode) return;
    const pending = orders.filter((o) => !o.token && o.clientId);
    if (pending.length === 0) return;

    let cancelled = false;
    const timer = setInterval(async () => {
      for (const o of pending) {
        if (!o.clientId) continue;
        try {
          const resolved = await getOrderRefByClientId(restaurantId, o.clientId);
          if (!resolved || cancelled) continue;
          const updated: LocalOrderRef = {
            token: resolved.token,
            orderNumber: resolved.orderNumber || o.orderNumber,
            createdAt: o.createdAt,
            total: resolved.total || o.total,
            itemsSummary: o.itemsSummary,
            orderType: o.orderType,
            clientId: o.clientId,
          };
          addLocalOrder(restaurantId, updated);
          setOrders((prev) => [updated, ...prev.filter((p) => p.clientId !== o.clientId && p.token !== updated.token)]);
          getPublicOrder(resolved.token, restaurantId)
            .then((ord) => { if (ord && !cancelled) setDetails((prev) => ({ ...prev, [resolved.token]: ord })); })
            .catch(() => {});
        } catch { /* reintenta en el siguiente ciclo */ }
      }
    }, POLL_MS);

    return () => { cancelled = true; clearInterval(timer); };
  }, [orders, restaurantId, demoMode]);

  const statusLabel = (s: OrderStatus | undefined) => {
    switch (s) {
      case 'NEW':       return content.tracking.statusNew;
      case 'PREP':      return content.tracking.statusPrep;
      case 'READY':     return content.tracking.statusReady;
      case 'TRANSIT':   return content.tracking.statusTransit;
      case 'SERVED':    return content.tracking.statusServed;
      case 'DELIVERED': return content.tracking.statusDelivered;
      case 'CANCEL':    return content.tracking.statusCancel;
      default:          return '';
    }
  };

  /* Pedido protagonista para «Comanda Viva»: el más reciente si está en curso
     o si se entregó hace menos de 2 horas. */
  const heroRef = (() => {
    if (demoMode) return null;
    for (const o of orders) {
      if (!o.token) continue;
      const d = details[o.token];
      if (!d) continue;
      if (LIVE_STATUSES.includes(d.status)) return { ref: o, order: d };
      const age = ahora - new Date(d.finishedAt || d.createdAt).getTime();
      if ((d.status === 'DELIVERED' || d.status === 'SERVED') && age < RECENT_DONE_MS) {
        return { ref: o, order: d };
      }
      break;
    }
    return null;
  })();

  const demoOrder = demoMode ? buildDemoOrder(demoStep, ahora) : null;
  const activeHero = demoMode
    ? (demoOrder ? { token: '', order: demoOrder } : null)
    : (heroRef ? { token: heroRef.ref.token, order: heroRef.order } : null);

  /* Polling vivo para el pedido protagonista mientras no sea terminal. */
  const heroToken = heroRef?.ref.token ?? '';
  const heroStatus = heroRef?.order.status;
  const heroStatusRef = useRef<OrderStatus | undefined>(heroStatus);
  useEffect(() => { heroStatusRef.current = heroStatus; }, [heroStatus]);

  useEffect(() => {
    if (demoMode || !heroToken || !heroStatus || TERMINAL_STATUSES.includes(heroStatus)) return;
    let stopped = false;

    const tick = async () => {
      if (stopped || (heroStatusRef.current && TERMINAL_STATUSES.includes(heroStatusRef.current))) return;
      try {
        const fresh = await getPublicOrder(heroToken, restaurantId);
        if (fresh && !stopped) {
          if (heroStatusRef.current && fresh.status !== heroStatusRef.current) {
            try { navigator.vibrate?.([90, 60, 90]); } catch {}
            try {
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification('Tu pedido avanzó', { body: `${numeroCorto(fresh.orderNumber)} · ${statusLabel(fresh.status)}`, tag: heroToken });
              }
            } catch {}
          }
          setDetails((prev) => ({ ...prev, [heroToken]: fresh }));
        }
      } catch {}
    };

    const interval = setInterval(tick, POLL_MS);
    const onVisible = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroToken, heroStatus, restaurantId, demoMode]);

  const pastOrders = useMemo(() => {
    if (demoMode) return [];
    return orders.filter((o) => !heroRef || o.token !== heroRef.ref.token);
  }, [orders, heroRef, demoMode]);

  const Wrapper = embed ? 'section' : 'main';
  const wrapStyle: React.CSSProperties = embed
    ? { width: '100%', padding: '4px 0 36px', display: 'flex', flexDirection: 'column', gap: 18 }
    : {
        width: '100%', maxWidth: 460, margin: '0 auto',
        padding: `calc(16px + env(safe-area-inset-top, 0px)) 16px ${onBack ? 'calc(96px + env(safe-area-inset-bottom, 0px))' : '80px'}`,
        display: 'flex', flexDirection: 'column', gap: 18,
      };

  return (
    <Wrapper className="anim-fade-up themed-type" style={wrapStyle} aria-label="Mis pedidos">
      {/* Cabecera */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          {!embed && (
            onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="press m-tap"
                style={{ borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair)', background: 'var(--surface-2)', color: 'var(--u-text)', cursor: 'pointer', flexShrink: 0 }}
                aria-label="Volver al menú"
              >
                <Icon name="chevronLeft" size={20} />
              </button>
            ) : (
              <Link
                href={tp('/')}
                className="press m-tap"
                style={{ borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair)', background: 'var(--surface-2)', color: 'var(--u-text)', textDecoration: 'none', flexShrink: 0 }}
                aria-label="Volver al menú"
              >
                <Icon name="chevronLeft" size={20} />
              </Link>
            )
          )}
          <div>
            <div className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>Seguimiento en vivo</div>
            <h1 className="t-display" style={{ fontSize: 'var(--m-fs-2xl)', lineHeight: 1.05, margin: 0 }}>Pedidos</h1>
          </div>
        </div>
        {demoMode && (
          <span
            style={{
              fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 999,
              background: 'var(--surface-2)', border: '1px solid var(--u-hair)', color: 'var(--u-text-3)',
            }}
          >
            Vista previa
          </span>
        )}
      </div>

      {/* Estado vacío (solo fuera de demo) */}
      {!demoMode && loaded && orders.length === 0 && (
        <div className="m-card-surface" style={{ ...CARD_RADIUS, padding: '32px 22px', textAlign: 'center' }}>
          <div
            style={{
              width: 54, height: 54, borderRadius: 16, margin: '0 auto 14px',
              display: 'grid', placeItems: 'center',
              background: 'var(--surface-2)', color: 'var(--u-text-3)',
            }}
          >
            <Icon name="receipt" size={26} strokeWidth={1.6} />
          </div>
          <h2 className="t-display" style={{ fontSize: 'var(--m-fs-xl)', marginBottom: 6 }}>Aún no tienes pedidos</h2>
          <p style={{ fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-3)', lineHeight: 1.5, maxWidth: 300, margin: '0 auto 18px' }}>
            Cuando hagas tu primer pedido, aquí verás su avance en cocina minuto a minuto.
          </p>
          {onBack ? (
            <PrimaryButton onClick={onBack}>{content.cart.emptyCta}</PrimaryButton>
          ) : (
            <PrimaryButton href={tp('/')}>{content.cart.emptyCta}</PrimaryButton>
          )}
        </div>
      )}

      {/* Esqueleto mientras se consulta el estado de los pedidos */}
      {!demoMode && !estadosListos && orders.some((o) => o.token) && (
        <div
          className="m-card-surface"
          role="status"
          aria-busy="true"
          aria-label="Cargando tus pedidos"
          style={{ ...CARD_RADIUS, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          {[44, 70, 100, 56].map((w, i) => (
            <span
              key={i}
              aria-hidden
              style={{ display: 'block', height: i === 1 ? 22 : 12, width: `${w}%`, borderRadius: 8, background: 'var(--surface-2)' }}
            />
          ))}
        </div>
      )}

      {/* COMANDA VIVA (pedido activo o recién entregado) */}
      {activeHero && (
        <ComandaVivaCard
          order={activeHero.order}
          token={activeHero.token}
          restaurantId={restaurantId}
          ahora={ahora}
          whatsappNumber={whatsappNumber}
          encuestasActive={encuestasActive}
          googleReviewUrl={googleReviewUrl}
          tp={tp}
          demoMode={demoMode}
          onDemoAdvance={demoMode ? advanceDemo : undefined}
          onCancelled={(tk) => {
            setDetails((prev) => (prev[tk] ? { ...prev, [tk]: { ...prev[tk], status: 'CANCEL' } } : prev));
          }}
        />
      )}

      {/* HISTORIAL REAL */}
      {!demoMode && pastOrders.length > 0 && (estadosListos || !orders.some((o) => o.token)) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
            <h2 style={{ fontSize: 'var(--m-fs-sm)', fontWeight: 700, color: 'var(--u-text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>
              {activeHero ? 'Pedidos anteriores' : 'Tu historial'}
            </h2>
            <span className="t-mono" style={{ fontSize: 12, color: 'var(--u-text-4)' }}>{pastOrders.length}</span>
          </div>

          {pastOrders.map((o) => {
            const pending = !o.token;
            const detail = o.token ? details[o.token] : undefined;
            const status = detail?.status;
            const isActive = status !== undefined && LIVE_STATUSES.includes(status);
            const summary = o.itemsSummary || (detail?.items?.length ? summarizeItems(detail.items) : '');
            const modeText = tipoLabel(detail?.orderType ?? o.orderType);
            const date = new Date(o.createdAt);
            let when = '';
            try {
              when = date.toLocaleDateString('es', { day: 'numeric', month: 'short' }) +
                ' · ' + date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
            } catch {}

            const canReorder = !pending && !!onReorder && !!detail?.items?.length;

            return (
              <div
                key={o.clientId || o.token}
                className="m-card-surface"
                style={{
                  ...CARD_RADIUS,
                  padding: '14px 16px',
                  display: 'flex', flexDirection: 'column', gap: 10,
                  opacity: pending ? 0.78 : 1,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="t-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--u-text)' }}>
                        {numeroCorto(o.orderNumber)}
                      </span>
                      {pending ? (
                        <span style={{ fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 99, background: 'var(--surface-2)', color: 'var(--u-text-3)' }}>
                          Sincronizando…
                        </span>
                      ) : status ? (
                        <span
                          style={{
                            fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                            background: isActive ? 'var(--c-ok-bg)' : status === 'CANCEL' ? 'var(--c-danger-bg)' : 'var(--surface-2)',
                            color: isActive ? 'var(--c-ok)' : status === 'CANCEL' ? 'var(--c-danger)' : 'var(--u-text-3)',
                          }}
                        >
                          {statusLabel(status)}
                        </span>
                      ) : null}
                      {modeText && (
                        <span style={{ fontSize: 12, color: 'var(--u-text-3)' }}>{modeText}</span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--u-text-4)', marginTop: 3 }}>{when}</div>
                  </div>
                  {o.total > 0 && <Price amount={o.total} size={15} />}
                </div>

                {summary && (
                  <p style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', lineHeight: 1.4 }}>
                    {summary}
                  </p>
                )}

                {!pending && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 2 }}>
                    {canReorder && (
                      <button
                        type="button"
                        onClick={() => repetir(o.token, detail!.items)}
                        className="press"
                        style={{
                          minHeight: 40, padding: '0 14px', borderRadius: 999,
                          background: 'var(--brand-accent)', color: 'var(--brand-on-accent, #fff)',
                          border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13,
                          display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
                        }}
                      >
                        <Icon name="rotate" size={14} /> Pedir de nuevo
                      </button>
                    )}
                    <Link
                      href={tp(`/pedido/${o.token}`)}
                      className="press"
                      style={{
                        minHeight: 40, padding: '0 12px', borderRadius: 999,
                        border: '1px solid var(--u-hair)', background: 'var(--surface-2)',
                        color: 'var(--u-text-2)', textDecoration: 'none',
                        fontWeight: 600, fontSize: 13,
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                      }}
                    >
                      Ver recibo <Icon name="chevronRight" size={14} />
                    </Link>
                  </div>
                )}
                {canReorder && avisoSinRepetir(o.token)}
              </div>
            );
          })}
        </div>
      )}

      {/* HISTORIAL DEMO (permite probar «Pedir de nuevo» en local) */}
      {demoMode && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ fontSize: 'var(--m-fs-sm)', fontWeight: 700, color: 'var(--u-text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 2px' }}>
            Pedidos anteriores
          </h2>
          {demoAnteriores.map((h) => {
            const d = new Date(ahora - h.diasAtras * 86_400_000);
            const when = d.toLocaleDateString('es', { day: 'numeric', month: 'short' }) + ' · 19:40';
            return (
              <div key={h.id} className="m-card-surface" style={{ ...CARD_RADIUS, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="t-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--u-text)' }}>
                        {numeroCorto(h.orderNumber)}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--surface-2)', color: 'var(--u-text-3)' }}>
                        {statusLabel(h.status)}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--u-text-3)' }}>{tipoLabel(h.orderType)}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--u-text-4)', marginTop: 3 }}>{when}</div>
                  </div>
                  <Price amount={h.total} size={15} />
                </div>
                <p style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', lineHeight: 1.4 }}>
                  {h.items.map((i) => `${i.quantity}× ${i.name}`).join(' · ')}
                </p>
                {onReorder && (
                  <div>
                    <button
                      type="button"
                      onClick={() => repetir(h.id, h.items)}
                      className="press"
                      style={{
                        minHeight: 40, padding: '0 14px', borderRadius: 999,
                        background: 'var(--brand-accent)', color: 'var(--brand-on-accent, #fff)',
                        border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13,
                        display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
                      }}
                    >
                      <Icon name="rotate" size={14} /> Pedir de nuevo
                    </button>
                  </div>
                )}
                {onReorder && avisoSinRepetir(h.id)}
              </div>
            );
          })}
        </div>
      )}
    </Wrapper>
  );
}

/* ── Comanda Viva: tarjeta protagonista del pedido actual ── */
function ComandaVivaCard({
  order,
  token,
  restaurantId,
  ahora,
  whatsappNumber,
  encuestasActive,
  googleReviewUrl,
  tp,
  demoMode,
  onDemoAdvance,
  onCancelled,
}: {
  order: PublicOrder;
  token: string;
  restaurantId: string;
  ahora: number;
  whatsappNumber: string | null;
  encuestasActive: boolean;
  googleReviewUrl: string | null;
  tp: (path: string) => string;
  demoMode: boolean;
  onDemoAdvance?: () => void;
  onCancelled: (token: string) => void;
}) {
  const config = useThemeConfig();
  const content = useThemeContent();
  const [showItems, setShowItems] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, startCancel] = useTransition();
  const [notifPerm, setNotifPerm] = useState<'default' | 'granted' | 'denied' | 'unsupported'>('unsupported');

  useEffect(() => {
    if (typeof Notification !== 'undefined') setNotifPerm(Notification.permission);
  }, []);

  const isLive = LIVE_STATUSES.includes(order.status);
  const isDone = order.status === 'DELIVERED' || order.status === 'SERVED';
  const cancelled = order.status === 'CANCEL';
  const programado = order.status === 'NEW' && order.programadoPara ? order.programadoPara : null;
  const sinAceptar = programado || demoMode ? null : minutosSinAceptar(order, ahora);
  const wa = waDigits(whatsappNumber);

  const allPasos = pasosDelSeguimiento(order, {
    recibido: content.tracking.statusNew,
    preparando: content.tracking.statusPrep,
    listo: content.tracking.statusReady,
    listoRecoger: content.tracking.statusReadyPickup,
    camino: content.tracking.statusTransit,
    servido: content.tracking.statusServed,
    entregado: content.tracking.statusDelivered,
  });

  // Compacta los 4-5 hitos visuales horizontales (omite «Aceptado» como nodo
  // aparte porque en el riel horizontal «Recibido → Cocina → Listo → Final»
  // se lee de un vistazo, conservando la hora de cocina/aceptado).
  const acceptedHora = allPasos.find((p) => p.clave === 'aceptado')?.hora ?? null;
  const railPasos = allPasos
    .filter((p) => p.clave !== 'aceptado')
    .map((p) => (p.clave === 'preparando' && !p.hora ? { ...p, hora: acceptedHora } : p));

  const activePaso = allPasos.find((p) => p.estado === 'activo') ?? allPasos[allPasos.length - 1];
  const doneCount = railPasos.filter((p) => p.estado === 'hecho').length;
  const activeIdx = railPasos.findIndex((p) => p.estado === 'activo');
  const progressRatio = railPasos.length > 1
    ? Math.min(1, Math.max(0, (activeIdx >= 0 ? activeIdx : doneCount) / (railPasos.length - 1)))
    : 1;

  const ICONO: Record<string, string> = {
    recibido: 'receipt',
    preparando: 'flame',
    listo: 'bag',
    camino: 'truck',
    final: 'check',
  };

  async function enableNotifications() {
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
      if (res === 'granted') {
        new Notification('Avisos activados', { body: 'Te avisamos cuando tu pedido avance.' });
      }
    } catch {}
  }

  function confirmCancel() {
    if (!token) return;
    startCancel(async () => {
      const res = await cancelPublicOrder(token, restaurantId);
      if (res.error) {
        setCancelError(res.error);
        setShowCancelConfirm(false);
      } else {
        setShowCancelConfirm(false);
        onCancelled(token);
      }
    });
  }

  const totalItems = order.items.reduce((s, it) => s + it.quantity, 0);

  return (
    <article
      className="m-card-surface"
      style={{
        ...CARD_RADIUS,
        overflow: 'hidden',
        borderColor: isLive ? 'color-mix(in srgb, var(--brand-accent) 45%, var(--u-hair-2))' : undefined,
      }}
      aria-label={`Pedido ${numeroCorto(order.orderNumber)}`}
    >
      {/* Cabecera de la Comanda */}
      <div style={{ padding: '18px 18px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '4px 10px', borderRadius: 999,
                fontSize: 12, fontWeight: 700,
                background: isLive ? 'var(--c-ok-bg)' : cancelled ? 'var(--c-danger-bg)' : 'var(--surface-2)',
                color: isLive ? 'var(--c-ok)' : cancelled ? 'var(--c-danger)' : 'var(--u-text-2)',
              }}
            >
              {isLive && (
                <span
                  aria-hidden
                  style={{
                    width: 7, height: 7, borderRadius: '50%',
                    background: 'var(--c-ok)',
                    boxShadow: '0 0 0 3px color-mix(in srgb, var(--c-ok) 25%, transparent)',
                  }}
                />
              )}
              {isLive ? 'En curso' : cancelled ? content.tracking.statusCancel : 'Completado'}
            </span>
            <span
              style={{
                fontSize: 12, fontWeight: 600, color: 'var(--u-text-3)',
                padding: '4px 9px', borderRadius: 999, background: 'var(--surface-2)',
              }}
            >
              {tipoLabel(order.orderType)}
            </span>
          </div>
          <span className="t-mono" style={{ fontSize: 16, fontWeight: 800, color: 'var(--u-text)' }} title={order.orderNumber}>
            {numeroCorto(order.orderNumber)}
          </span>
        </div>

        {/* Titular de estado + tiempo / platos listos */}
        <div>
          <h2 className="t-display" style={{ fontSize: 'var(--m-fs-xl)', lineHeight: 1.15, margin: 0, color: 'var(--u-text)' }}>
            {cancelled ? content.tracking.statusCancel : activePaso?.label || content.tracking.title}
          </h2>
          {programado ? (
            <p style={{ margin: '6px 0 0', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', lineHeight: 1.45 }}>
              <strong>{fraseProgramado(programado, new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)}</strong>{' '}
              {order.programadoAceptado ? 'Ya fue aceptado.' : 'Esperando confirmación.'}
            </p>
          ) : isLive ? (
            <p style={{ margin: '5px 0 0', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-3)', lineHeight: 1.45 }}>
              {order.status === 'PREP' && order.platos && order.platos.total > 0
                ? `${order.platos.listos} de ${order.platos.total} ${order.platos.total === 1 ? 'platillo listo' : 'platillos listos'} en cocina`
                : tiempoEstimado(config, order.orderType)
                  ? `Suele tardar ${tiempoEstimado(config, order.orderType)} · se actualiza solo`
                  : 'Se actualiza automáticamente con cocina'}
            </p>
          ) : null}

          {/* Barra de avance de cocina cuando hay desglose por platillo */}
          {order.status === 'PREP' && order.platos && order.platos.total > 0 && (
            <div style={{ height: 6, borderRadius: 999, background: 'var(--u-hair)', marginTop: 10, overflow: 'hidden' }} aria-hidden>
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(12, Math.round((order.platos.listos / order.platos.total) * 100))}%`,
                  background: 'var(--brand-accent)',
                  borderRadius: 999,
                  transition: 'width 320ms var(--ease-out)',
                }}
              />
            </div>
          )}
        </div>

        {/* Riel horizontal de hitos */}
        {!cancelled && (
          <div style={{ position: 'relative', paddingTop: 4 }} aria-label="Etapas del pedido">
            {/* Línea de fondo y progreso */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                top: 20, left: 22, right: 22, height: 2,
                background: 'var(--u-hair)', borderRadius: 999,
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.round(progressRatio * 100)}%`,
                  background: 'var(--brand-accent)',
                  borderRadius: 999,
                  transition: 'width 360ms var(--ease-out)',
                }}
              />
            </div>

            <ol
              style={{
                listStyle: 'none', margin: 0, padding: 0, position: 'relative',
                display: 'grid', gridTemplateColumns: `repeat(${railPasos.length}, minmax(0, 1fr))`, gap: 4,
              }}
            >
              {railPasos.map((paso) => {
                const done = paso.estado === 'hecho';
                const active = paso.estado === 'activo';
                const hora = hhmm(paso.hora);
                const shortLabel = paso.clave === 'preparando' ? 'Cocina'
                  : paso.clave === 'listo' ? 'Listo'
                  : paso.clave === 'camino' ? 'En camino'
                  : paso.clave === 'recibido' ? 'Recibido'
                  : order.orderType === 'DINE_IN' ? 'Servido' : 'Entregado';

                return (
                  <li key={paso.clave} aria-current={active ? 'step' : undefined} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 6 }}>
                    <span
                      style={{
                        width: 34, height: 34, borderRadius: 11,
                        display: 'grid', placeItems: 'center',
                        background: active ? 'var(--brand-accent)' : done ? 'var(--u-text)' : 'var(--brand-bg)',
                        color: active ? 'var(--brand-on-accent, #fff)' : done ? 'var(--brand-bg)' : 'var(--u-text-4)',
                        border: active || done ? 'none' : '1px solid var(--u-hair-2)',
                        boxShadow: active ? '0 0 0 4px color-mix(in srgb, var(--brand-accent) 22%, transparent)' : undefined,
                        transition: 'all 260ms var(--ease-out)',
                      }}
                    >
                      <Icon name={done ? 'check' : ICONO[paso.clave] ?? 'check'} size={15} strokeWidth={done ? 2.6 : 2} />
                    </span>
                    <span style={{ fontSize: 12, fontWeight: active ? 700 : 600, color: active ? 'var(--u-text)' : done ? 'var(--u-text-2)' : 'var(--u-text-4)', lineHeight: 1.2 }}>
                      {shortLabel}
                    </span>
                    {hora && (
                      <span className="t-mono" style={{ fontSize: 11, color: 'var(--u-text-4)', marginTop: -3 }}>
                        {hora}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Alerta empática si pasa 10 min sin aceptar */}
        {sinAceptar !== null && (
          <div role="status" style={{ padding: '12px 14px', borderRadius: 14, background: 'var(--c-warn-bg)', border: '1px solid var(--c-warn-line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text)', lineHeight: 1.45 }}>
              <strong>El restaurante aún no lo acepta</strong> (hace {sinAceptar} min).{' '}
              {order.orderType === 'DINE_IN' ? 'Pregunta al personal de tu mesa.' : wa ? 'Si tienes prisa, escríbele:' : 'Comunícate con el restaurante.'}
            </p>
            {wa && (
              <a
                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hola, hice el pedido ${order.orderNumber} hace ${sinAceptar} min y aún aparece como recibido. ¿Me ayudan?`)}`}
                target="_blank" rel="noopener noreferrer" className="press"
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: 12, fontWeight: 700, fontSize: 13.5, textDecoration: 'none', color: '#fff', background: '#25D366' }}
              >
                <Icon name="whatsapp" size={17} /> Escribir por WhatsApp
              </a>
            )}
          </div>
        )}

        {/* Sello de puntos ganados al entregar */}
        {order.puntosGanados && (order.puntosGanados.compra > 0 || order.puntosGanados.bienvenida > 0) && (
          <div
            role="status"
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
              borderRadius: 14,
              background: 'color-mix(in srgb, var(--brand-accent) 12%, var(--brand-bg))',
              border: '1px solid color-mix(in srgb, var(--brand-accent) 28%, transparent)',
              color: 'var(--u-text)', fontSize: 'var(--m-fs-sm)', fontWeight: 600,
            }}
          >
            <Icon name="star" size={17} style={{ color: 'var(--brand-accent-ink, var(--brand-accent))', flexShrink: 0 }} />
            <span>
              Ganaste{' '}
              <strong>+{order.puntosGanados.compra + order.puntosGanados.bienvenida} pts</strong>{' '}
              con este pedido.
            </span>
          </div>
        )}

        {/* Acciones rápidas de la comanda */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {demoMode && onDemoAdvance && (
            <button
              type="button"
              onClick={onDemoAdvance}
              className="press"
              style={{
                minHeight: 40, padding: '0 14px', borderRadius: 999,
                background: 'var(--u-text)', color: 'var(--brand-bg)',
                border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 13,
                display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
              }}
            >
              {isDone ? <><Icon name="rotate" size={14} /> Reiniciar demo</> : <>Simular avance de cocina <Icon name="arrowRight" size={14} /></>}
            </button>
          )}
          {!demoMode && isLive && notifPerm === 'default' && (
            <button
              type="button"
              onClick={enableNotifications}
              className="press"
              style={{
                minHeight: 40, padding: '0 13px', borderRadius: 999,
                border: '1px solid var(--u-hair-2)', background: 'var(--surface-2)',
                color: 'var(--u-text)', fontWeight: 600, fontSize: 13,
                display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              <Icon name="bell" size={14} /> Avisarme al avanzar
            </button>
          )}
          {!demoMode && order.status === 'NEW' && !showCancelConfirm && (
            <button
              type="button"
              onClick={() => { setCancelError(null); setShowCancelConfirm(true); }}
              className="press"
              style={{
                minHeight: 40, padding: '0 13px', borderRadius: 999,
                border: '1px solid var(--c-danger-line)', background: 'var(--c-danger-bg)',
                color: 'var(--c-danger)', fontWeight: 600, fontSize: 13,
                display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              <Icon name="x" size={13} strokeWidth={2.5} /> Cancelar
            </button>
          )}
          {!demoMode && token && (
            <Link
              href={tp(`/pedido/${token}`)}
              className="press"
              style={{
                minHeight: 40, padding: '0 12px', borderRadius: 999,
                color: 'var(--u-text-3)', fontWeight: 600, fontSize: 13,
                textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4,
                marginLeft: 'auto',
              }}
            >
              Enlace <Icon name="chevronRight" size={14} />
            </Link>
          )}
        </div>

        {/* Confirmación de cancelación */}
        {cancelError && <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--c-danger)' }}>{cancelError}</p>}
        {showCancelConfirm && (
          <div style={{ padding: '13px 14px', borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--u-hair-2)' }}>
            <p style={{ margin: '0 0 10px', fontSize: 13.5, fontWeight: 700, color: 'var(--u-text)' }}>
              ¿Cancelar tu pedido {numeroCorto(order.orderNumber)}?
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setShowCancelConfirm(false)}
                disabled={isCancelling}
                className="press"
                style={{
                  flex: 1, minHeight: 42, borderRadius: 11, border: '1px solid var(--u-hair)',
                  background: 'var(--brand-bg)', color: 'var(--u-text)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                Mantener
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                disabled={isCancelling}
                className="press"
                style={{
                  flex: 1, minHeight: 42, borderRadius: 11, border: '1px solid var(--c-danger-line)',
                  background: 'var(--c-danger-bg)', color: 'var(--c-danger)', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                {isCancelling ? 'Cancelando…' : 'Sí, cancelar'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Corte de ticket */}
      <div className="m-ticket-cut" aria-hidden />

      {/* Desglose plegable de platillos */}
      <div style={{ padding: '12px 18px 16px' }}>
        <button
          type="button"
          onClick={() => setShowItems((v) => !v)}
          aria-expanded={showItems}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
            background: 'none', border: 'none', padding: '4px 0', minHeight: 36,
            cursor: 'pointer', color: 'var(--u-text)', fontFamily: 'inherit', textAlign: 'left',
          }}
        >
          <span style={{ fontSize: 'var(--m-fs-sm)', fontWeight: 600, color: 'var(--u-text-2)' }}>
            {totalItems} {totalItems === 1 ? 'platillo' : 'platillos'} · {formatPrice(order.total, config)}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 600, color: 'var(--u-text-3)' }}>
            {showItems ? 'Ocultar' : 'Ver detalle'}
            <Icon name="chevronDown" size={15} style={{ transform: showItems ? 'rotate(180deg)' : undefined, transition: 'transform 180ms' }} />
          </span>
        </button>

        {showItems && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, paddingTop: 10, marginTop: 6, borderTop: '1px dashed var(--u-hair-2)' }}>
            {order.items.map((item, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <span style={{ fontSize: 13.5, color: 'var(--u-text-2)', minWidth: 0 }}>
                  <strong>{item.quantity}×</strong> {item.name}
                  {item.options && item.options.length > 0 && (
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--u-text-3)', marginTop: 1 }}>
                      {item.options.map((o) => (o.variant ? `${o.choice} (${o.variant})` : o.choice)).join(' · ')}
                    </span>
                  )}
                </span>
                <Price amount={item.subtotal} size={13.5} muted />
              </div>
            ))}
            {order.deliveryFee > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--u-text-3)', paddingTop: 6, borderTop: '1px solid var(--u-hair)' }}>
                <span>{content.cart.shipping}</span>
                <Price amount={order.deliveryFee} size={13} muted />
              </div>
            )}
            {order.discount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--c-ok)' }}>
                <span>Descuento</span>
                <span className="t-mono">−{formatPrice(order.discount, config)}</span>
              </div>
            )}
            {order.loyaltyDiscount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--c-ok)' }}>
                <span>{order.loyaltyPoints} pts canjeados</span>
                <span className="t-mono">−{formatPrice(order.loyaltyDiscount, config)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 6, borderTop: '1px solid var(--u-hair)' }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--u-text)' }}>{content.cart.total}</span>
              <Price amount={order.total} size={17} />
            </div>
          </div>
        )}

        {/* Encuesta inline al entregarse (solo pedidos reales) */}
        {!demoMode && encuestasActive && !order.esPrueba && isDone && (
          <div style={{ marginTop: 14 }}>
            <RatingBox
              restaurantId={restaurantId}
              orderId={order.orderId}
              customerName={order.customerName}
              googleReviewUrl={googleReviewUrl}
            />
          </div>
        )}
      </div>
    </article>
  );
}
