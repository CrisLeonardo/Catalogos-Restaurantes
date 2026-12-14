'use client';

/* ============================================================
   EL SALÓN DEL DUEÑO — qué está pasando ahora mismo
   ------------------------------------------------------------
   Rediseño móvil-first (2026-12-11):
     · Una barra compacta arriba (Fichas · Plano + opciones/ajustes)
       y 3 KPIs filtrables que caben sin desbordarse en 390 px.
     · Sin botón «Tomar pedido» duplicado en móvil (ya está el FAB
       central); visible en escritorio.
     · Al tocar una mesa en móvil/tablet se abre en `HojaOperativa`
       (nativo `<dialog>` con trampa de foco, Escape y arrastre).
     · Aviso flotante inferior con «Deshacer» (cero layout shift).
   ============================================================ */

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import Link from '@/components/admin/panel-link';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { fmtMoney } from '@/components/admin/orders-panel';
import type { PanelCurrency } from '@/components/admin/order-card';
import BillPanel, { type BillData } from '@/components/admin/salon/bill-panel';
import SalonCanvas, { useSalonView, type SalonView } from '@/components/admin/salon/salon-canvas';
import { SalonPlano, hayPlano, nivelesConMesas, ocupacionPorNivel } from '@/components/admin/servicio/salon';
import { mesasDeServicio } from '@/lib/servicio/estado';
import { buildSalonTables, estadoDeFicha, type SalonTable } from '@/components/admin/salon/pieces';
import { useSalonLive } from '@/components/admin/salon/use-salon-live';
import {
  getTableBill, serveTableReady, resolveTableCalls,
  undoServeTable, undoResolveTableCalls,
} from '@/lib/actions/orders';
import { seatTable, updateSeating, unseatTable } from '@/lib/actions/table-sessions';
import { buildBillLines, billBreakdown } from '@/lib/bill-split';
import { fmtMin, METRICA_LABEL, METRICA_POR_PUESTO, type SalonUmbrales, type SalonMetrica } from '@/lib/table-state';
import type { TableOccupancy, TableCall } from '@/lib/db/orders';
import type { TableSeating, WaiterOption } from '@/lib/db/table-sessions';
import type { FloorPlan } from '@/lib/theme/defaults';
import { useHojaEnHistorial } from '@/components/menu/use-hoja-en-historial';
import { COOKIE_SALON_METRICA, COOKIE_SALON_VISTA, guardarPreferencia } from '@/lib/preferencias-aparato';

const esMetrica = (v: unknown): v is SalonMetrica => v === 'total' || v === 'tiempo' || v === 'pax' || v === 'etapa';

interface Props {
  tableCount: number;
  occupancy: Record<number, TableOccupancy>;
  calls: Record<number, TableCall>;
  seatings: Record<number, TableSeating>;
  waiters: WaiterOption[];
  currency: PanelCurrency;
  restaurantId: string;
  waiterHref: string | null;
  settingsHref?: string;
  floorPlan: FloorPlan | null;
  turnsToday: number;
  umbrales?: SalonUmbrales;
  /** Lo que este aparato recuerda (cookies) y la hora de la lectura: la
      pantalla sale ya en su forma, sin saltos (auditoría 12-dic, P0-5). */
  vistaGuardada?: string | null;
  metricaGuardada?: string | null;
  anchoInicial?: number;
  ahoraInicial?: number;
}

function debe(t: { occ?: { total: number; paid?: number } | null }): number {
  return Math.max(0, (t.occ?.total ?? 0) - (t.occ?.paid ?? 0));
}

export default function SalonBoard({
  tableCount, occupancy, calls, seatings, waiters, currency, restaurantId,
  waiterHref, settingsHref = '/admin/ajustes/salon', floorPlan, turnsToday, umbrales,
  vistaGuardada = null, metricaGuardada = null, anchoInicial = 1440, ahoraInicial,
}: Props) {
  const router = useRouter();

  const [now, setNow] = useState<number | null>(ahoraInicial ?? null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);


  const [view, elegirVista] = useSalonView('leogin:salon-vista', vistaGuardada, COOKIE_SALON_VISTA, 'fichas');
  const [opcionesAbiertas, setOpcionesAbiertas] = useState(false);

  const [metrica, setMetrica] = useState<SalonMetrica>(
    esMetrica(metricaGuardada) ? metricaGuardada : METRICA_POR_PUESTO.mando);
  useEffect(() => {
    if (metricaGuardada != null) return;
    try {
      const v = localStorage.getItem('leogin:salon-metrica');
      if (esMetrica(v)) { setMetrica(v); guardarPreferencia(COOKIE_SALON_METRICA, v); }
    } catch { /* preferencia opcional */ }
  }, [metricaGuardada]);
  const elegirMetrica = useCallback((m: SalonMetrica) => {
    setMetrica(m);
    guardarPreferencia(COOKIE_SALON_METRICA, m);
    try { localStorage.setItem('leogin:salon-metrica', m); } catch { /* no-op */ }
  }, []);

  const [comoHoja, setComoHoja] = useState(anchoInicial <= 1180);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1180px)');
    const apply = () => setComoHoja(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  const money = useCallback((n: number) => fmtMoney(n, currency), [currency]);
  const moneyCorto = useCallback((n: number) => (
    n >= 1000
      ? `${currency.position === 'suffix' ? '' : currency.symbol}${(n / 1000).toFixed(1)}k${currency.position === 'suffix' ? currency.symbol : ''}`
      : fmtMoney(n, currency, 0)
  ), [currency]);

  const salon = useMemo(
    () => buildSalonTables({
      tableCount, occupancy, calls, now, floorPlan, money, moneyShort: moneyCorto, umbrales,
      seatings, puesto: 'mando', metrica,
    }),
    [tableCount, occupancy, calls, now, floorPlan, money, moneyCorto, umbrales, seatings, metrica],
  );

  const urgentes = useMemo(() => salon.filter((t) => t.state.level === 'alarma'), [salon]);
  const abiertas = useMemo(() => salon.filter((t) => t.occ || t.seat), [salon]);
  const sinCobrar = useMemo(() => abiertas.reduce((s, t) => s + debe(t), 0), [abiertas]);
  const totalMesas = useMemo(() => Math.max(tableCount, salon.length), [tableCount, salon.length]);

  const mesasServicio = useMemo(() => mesasDeServicio({
    tableCount, occupancy, calls, seatings,
    sinEnviar: {}, totalSinEnviar: {},
    floorPlan, now,
  }), [tableCount, occupancy, calls, seatings, floorPlan, now]);

  const conPlano = hayPlano(floorPlan);
  const nivelesPlano = useMemo(() => nivelesConMesas(floorPlan), [floorPlan]);
  const [nivel, setNivel] = useState<string | null>(null);
  const nivelActivo = nivel ?? nivelesPlano[0]?.id ?? '';
  const ocupacionNiveles = useMemo(
    () => (floorPlan ? ocupacionPorNivel(floorPlan, mesasServicio) : new Map<string, { con: number; total: number }>()),
    [floorPlan, mesasServicio],
  );

  const [filtro, setFiltro] = useState<'todas' | 'urgentes' | 'abiertas' | 'sin-cobrar'>('todas');
  const alFiltrar = useCallback((f: 'urgentes' | 'abiertas' | 'sin-cobrar') => {
    setFiltro((prev) => (prev === f ? 'todas' : f));
  }, []);

  const salonVisible = useMemo(() => {
    if (filtro === 'urgentes') return salon.filter((t) => t.state.level === 'alarma');
    if (filtro === 'abiertas') return salon.filter((t) => t.occ || t.seat);
    if (filtro === 'sin-cobrar') return salon.filter((t) => debe(t) > 0.004);
    return salon;
  }, [salon, filtro]);

  const [sel, setSel] = useState<number | null>(null);
  /* En el teléfono la mesa se abre en una hoja: «Atrás» la cierra en vez de
     salir de Mesas (auditoría 12-dic, P0-10). */
  useHojaEnHistorial({
    hoja: comoHoja && sel != null ? 'mesa' : null,
    cerrarTodo: () => setSel(null),
    cerrarArriba: () => setSel(null),
  });
  const [bill, setBill] = useState<BillData | null>(null);
  const [billLoading, setBillLoading] = useState(false);
  const [billError, setBillError] = useState<string | null>(null);

  const elegida = sel != null ? salon.find((s) => s.n === sel) ?? null : null;

  /* La cuenta se pide por mesa Y por versión: si cambia el total, los platos
     o el estado, se vuelve a pedir. Antes se pedía una sola vez por mesa y
     un tic del reloj descartaba la respuesta: la hoja se quedaba en
     «Cargando la cuenta…» o cobraba con un total viejo (auditoría 12-dic, P0-8). */
  const versionCuenta = elegida?.occ
    ? `${elegida.n}:${elegida.occ.total}:${elegida.occ.itemCount}:${elegida.occ.status}`
    : null;

  useEffect(() => {
    if (sel == null || versionCuenta == null) {
      setBill(null);
      setBillError(null);
      setBillLoading(false);
      return;
    }
    let vivo = true;
    setBillLoading(true);
    setBillError(null);
    getTableBill(restaurantId, sel).then((res) => {
      if (!vivo) return;
      if ('error' in res) { setBillError(res.error); setBill(null); return; }
      setBill({ lines: buildBillLines(res.orders), breakdown: billBreakdown(res.orders) });
    }).catch(() => {
      if (!vivo) return;
      setBillError('No se pudo traer la cuenta. Revisa la conexión y vuelve a tocar la mesa.');
      setBill(null);
    }).finally(() => {
      if (vivo) setBillLoading(false);
    });
    return () => { vivo = false; };
  }, [sel, versionCuenta, restaurantId]);

  /* Cada mesa lleva su propio «en curso»: tocar una no bloquea las demás y
     un doble toque en la misma no envía dos veces (auditoría 12-dic, P0-9). */
  const [ocupadas, setOcupadas] = useState<ReadonlySet<number>>(() => new Set());
  const [accionEnCurso, startAction] = useTransition();
  useSalonLive(`salon-${restaurantId}`, restaurantId, accionEnCurso);
  const [aviso, setAviso] = useState<{ text: string; undo?: () => void } | null>(null);

  const enMesa = (n: number, trabajo: () => Promise<void>) => {
    if (ocupadas.has(n)) return;
    setOcupadas((antes) => new Set(antes).add(n));
    startAction(async () => {
      try {
        await trabajo();
      } catch {
        setAviso({ text: `Mesa ${n}: no se pudo guardar. Revisa la conexión e inténtalo otra vez.` });
      } finally {
        setOcupadas((antes) => {
          const quedan = new Set(antes);
          quedan.delete(n);
          return quedan;
        });
      }
    });
  };

  const irAlMesero = useCallback((n: number | null, intent?: 'cobrar' | 'dividir' | 'agregar') => {
    if (!waiterHref) return;
    const q = new URLSearchParams();
    if (n != null) q.set('mesa', String(n));
    /* «Agregar» abre la carta de esa mesa; «cobrar» y «dividir», la hoja de
       cobro. `ir=agregar` no lo leía nadie (auditoría 12-dic, P0-10). */
    if (intent === 'agregar') q.set('vista', 'carta');
    else if (intent) q.set('ir', intent);
    q.set('volver', 'salon');
    router.push(`${waiterHref}?${q.toString()}`);
  }, [waiterHref, router]);

  const deshacerServir = (n: number, ids: string[]) => {
    enMesa(n, async () => {
      const res = await undoServeTable(restaurantId, ids);
      setAviso({ text: res.error ?? `Mesa ${n}: deshecho. La comida vuelve a estar lista.` });
    });
  };

  const deshacerAtender = (n: number, ids: string[]) => {
    enMesa(n, async () => {
      const res = await undoResolveTableCalls(restaurantId, ids);
      setAviso({ text: res.error ?? `Mesa ${n}: deshecho. Vuelve a estar llamando.` });
    });
  };

  const conMesa = (n: number, fn: () => Promise<{ error?: string }>, hecho: string) => {
    enMesa(n, async () => {
      const res = await fn();
      setAviso({ text: res.error ?? hecho });
    });
  };

  const sentar = (n: number, pax: number | null, waiterId: string | null) => {
    const quien = waiters.find((w) => w.id === waiterId)?.name;
    conMesa(
      n,
      () => seatTable(restaurantId, n, { partySize: pax, waiterId }),
      `Mesa ${n}: sentada${pax ? ` · ${pax} ${pax === 1 ? 'persona' : 'personas'}` : ''}${quien ? ` · atiende ${quien}` : ''}.`,
    );
  };

  const sentarYPedir = (n: number, pax: number | null, waiterId: string | null) => {
    enMesa(n, async () => {
      const res = await seatTable(restaurantId, n, { partySize: pax, waiterId });
      if (res.error) { setAviso({ text: res.error }); return; }
      irAlMesero(n, 'agregar');
    });
  };

  const asignar = (n: number, waiterId: string | null) => {
    const quien = waiters.find((w) => w.id === waiterId)?.name;
    conMesa(
      n,
      () => updateSeating(restaurantId, n, { waiterId }),
      quien ? `Mesa ${n}: la atiende ${quien}.` : `Mesa ${n}: sin mesero asignado.`,
    );
  };

  const cambiarPersonas = (n: number, pax: number | null) => {
    conMesa(
      n,
      () => updateSeating(restaurantId, n, { partySize: pax }),
      pax ? `Mesa ${n}: ${pax} ${pax === 1 ? 'persona' : 'personas'}.` : `Mesa ${n}: sin contar personas.`,
    );
  };

  const soltar = (n: number) => {
    conMesa(n, () => unseatTable(restaurantId, n), `Mesa ${n}: libre otra vez.`);
    setSel(null);
  };

  const hacer = (t: SalonTable) => {
    switch (t.action.kind) {
      case 'llevar':
        enMesa(t.n, async () => {
          const res = await serveTableReady(restaurantId, t.n);
          if (res.error) { setAviso({ text: res.error }); return; }
          const ids = res.ids ?? [];
          setAviso({
            text: `Mesa ${t.n}: comida marcada como servida.`,
            undo: ids.length > 0 ? () => deshacerServir(t.n, ids) : undefined,
          });
        });
        return;
      case 'atender':
        enMesa(t.n, async () => {
          const res = await resolveTableCalls(restaurantId, t.n);
          if (res.error) { setAviso({ text: res.error }); return; }
          const ids = res.ids ?? [];
          setAviso({
            text: `Mesa ${t.n}: llamada atendida.`,
            undo: ids.length > 0 ? () => deshacerAtender(t.n, ids) : undefined,
          });
        });
        return;
      case 'cobrar':
        irAlMesero(t.n, 'cobrar');
        return;
      case 'revisar':
      case 'sentar':
        setSel(t.n);
        return;
      case 'tomar':
      case 'agregar':
      case 'abrir':
      default:
        irAlMesero(t.n, 'agregar');
    }
  };

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.undo ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const accionDeshabilitada = useCallback(
    (t: SalonTable) => !waiterHref && (
      t.action.kind === 'cobrar' || t.action.kind === 'agregar'
      || t.action.kind === 'abrir' || t.action.kind === 'tomar'
    ),
    [waiterHref],
  );

  if (tableCount <= 0) {
    return (
      <div className="salon-empty">
        <p>Todavía no hay mesas configuradas. Ponles número en Ajustes › Salón y el salón aparece aquí.</p>
        <Link href={settingsHref} className="press btn-accent salon-empty-cta">
          <Icon name="settings" size={16} />
          Configurar salón
        </Link>
      </div>
    );
  }

  const sentadosDe = (t: SalonTable) => {
    const a = t.seat?.seatedAt;
    const b = t.occ?.since;
    const desde = a && b ? (a < b ? a : b) : a ?? b;
    if (!desde || now == null) return null;
    return fmtMin((now - new Date(desde).getTime()) / 60000);
  };

  const billProps = elegida ? {
    t: elegida,
    data: bill,
    loading: billLoading,
    error: billError,
    money,
    sentados: sentadosDe(elegida),
    canWaiter: !!waiterHref,
    waiters,
    busy: ocupadas.has(elegida.n),
    onClose: () => setSel(null),
    onCobrar: () => irAlMesero(elegida.n, 'cobrar'),
    onDividir: () => irAlMesero(elegida.n, 'dividir'),
    onAgregar: () => irAlMesero(elegida.n, 'agregar'),
    onSentar: (pax: number | null, waiterId: string | null) => sentar(elegida.n, pax, waiterId),
    onSentarYPedir: (pax: number | null, waiterId: string | null) => sentarYPedir(elegida.n, pax, waiterId),
    onAsignar: (waiterId: string | null) => asignar(elegida.n, waiterId),
    onPersonas: (pax: number | null) => cambiarPersonas(elegida.n, pax),
    onSoltar: () => soltar(elegida.n),
  } : null;

  const panelEscritorio = billProps && !comoHoja ? <BillPanel key={billProps.t.n} {...billProps} /> : null;

  const vistas: { id: SalonView; icon: 'grid' | 'home' | 'list'; label: string }[] = [
    { id: 'fichas', icon: 'grid', label: 'Fichas' },
    { id: 'plano', icon: 'home', label: 'Plano' },
    { id: 'lista', icon: 'list', label: 'Lista' },
  ];

  return (
    <div className="salon-root">
      {/* ── Cabecera compacta: en móvil 1 fila de control + 3 KPIs que caben sin corte ── */}
      <div className="salon-top">
        <div className="salon-toolbar">
          <div className="salon-seg" role="tablist" aria-label="Cómo ver el salón">
            {vistas.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={view === v.id}
                data-on={view === v.id ? '1' : '0'}
                className={v.id === 'lista' ? 'salon-tab-desk' : undefined}
                onClick={() => elegirVista(v.id)}
              >
                <Icon name={v.icon} size={15} />
                {v.label}
              </button>
            ))}
          </div>

          <div className="salon-toolbar-right">
            <button
              type="button"
              className="salon-gear press"
              onClick={() => setOpcionesAbiertas(true)}
              aria-label="Opciones y ajustes del salón"
              title="Vista, métrica y ajustes del salón"
            >
              <Icon name="settings" size={18} />
            </button>

            <button
              type="button"
              onClick={() => irAlMesero(sel)}
              disabled={!waiterHref}
              className="press btn-accent salon-cta-desk"
            >
              <Icon name="plus" size={17} strokeWidth={2} />
              {sel != null ? `Tomar pedido · Mesa ${sel}` : 'Tomar pedido'}
            </button>
          </div>
        </div>

        {/* 3 KPIs filtrables — caben los 3 completos en 390 px sin máscara que corte texto */}
        <div className="salon-kpis" role="group" aria-label="Filtrar mesas del salón">
          <button
            type="button"
            className="salon-kpi press"
            data-urgent={urgentes.length > 0 ? '1' : '0'}
            aria-pressed={filtro === 'urgentes'}
            disabled={urgentes.length === 0 && filtro !== 'urgentes'}
            onClick={() => alFiltrar('urgentes')}
          >
            <span className="salon-kpi-label">Te necesitan</span>
            <strong className="salon-kpi-val t-mono">
              {urgentes.length} {urgentes.length === 1 ? 'mesa' : 'mesas'}
            </strong>
          </button>

          <button
            type="button"
            className="salon-kpi press"
            aria-pressed={filtro === 'abiertas'}
            disabled={abiertas.length === 0 && filtro !== 'abiertas'}
            onClick={() => alFiltrar('abiertas')}
          >
            <span className="salon-kpi-label">Ocupadas</span>
            <strong className="salon-kpi-val t-mono">{abiertas.length} / {totalMesas}</strong>
          </button>

          <button
            type="button"
            className="salon-kpi press"
            aria-pressed={filtro === 'sin-cobrar'}
            disabled={sinCobrar <= 0 && filtro !== 'sin-cobrar'}
            onClick={() => alFiltrar('sin-cobrar')}
          >
            <span className="salon-kpi-label">Sin cobrar</span>
            <strong className="salon-kpi-val t-mono">{moneyCorto(sinCobrar)}</strong>
          </button>
        </div>
      </div>

      {filtro !== 'todas' && (
        <div role="status" className="salon-filter-bar">
          <span>
            Viendo {salonVisible.length} {salonVisible.length === 1 ? 'mesa' : 'mesas'} de {salon.length}:{' '}
            {filtro === 'urgentes' ? 'te necesitan ahora'
              : filtro === 'abiertas' ? 'con gente'
                : 'pendientes de cobro'}.
          </span>
          <button type="button" onClick={() => setFiltro('todas')} className="salon-filter-clear press">
            Ver todas
          </button>
        </div>
      )}

      {/* ── Lienzo del salón ── */}
      {view === 'plano' && conPlano && floorPlan ? (
        <div className="salon-floor salon-floor-plano">
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {nivelesPlano.length > 1 && (
              <div className="salon-niveles" role="tablist" aria-label="Zona del salón">
                {nivelesPlano.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="tab"
                    aria-selected={nivelActivo === l.id}
                    data-on={nivelActivo === l.id ? '1' : '0'}
                    onClick={() => setNivel(l.id)}
                  >
                    {l.name}
                    {ocupacionNiveles.has(l.id) && (
                      <span className="t-mono">{ocupacionNiveles.get(l.id)!.con}/{ocupacionNiveles.get(l.id)!.total}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <SalonPlano
              mesas={mesasServicio}
              sel={sel}
              onPick={setSel}
              money={moneyCorto}
              floorPlan={floorPlan}
              nivel={nivelActivo}
            />
          </div>
          {panelEscritorio}
        </div>
      ) : (
        <SalonCanvas
          view={view}
          tables={salonVisible}
          floorPlan={floorPlan}
          selected={sel}
          onOpen={setSel}
          onAction={hacer}
          actionDisabled={accionDeshabilitada}
          busyTables={ocupadas}
          aside={panelEscritorio}
        />
      )}

      {/* ── Hoja nativa (<dialog>) de la mesa elegida en móvil y tablet ── */}
      {comoHoja && billProps && (
        <HojaOperativa
          label={`Mesa ${billProps.t.n}`}
          title={`Mesa ${billProps.t.n}${billProps.t.nombre ? ` · ${billProps.t.nombre}` : ''}`}
          resumen={
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--u-text-3)' }}>
              {estadoDeFicha(billProps.t, true)}
              {billProps.t.pax ? ` · ${billProps.t.pax.replace(' pers', ' personas')}` : ''}
            </span>
          }
          onClose={() => setSel(null)}
          closeLabel="Cerrar cuenta"
          deslizarParaCerrar
          className="salon-hoja-mesa"
          footer={null}
        >
          <BillPanel key={billProps.t.n} {...billProps} enHoja />
        </HojaOperativa>
      )}

      {/* ── Hoja nativa de opciones del salón (vista Lista, métrica, vueltas, Ajustes) ── */}
      {opcionesAbiertas && (
        <HojaOperativa
          label="Opciones del salón"
          title="Opciones del salón"
          onClose={() => setOpcionesAbiertas(false)}
          deslizarParaCerrar
          className="salon-hoja-opciones"
          footer={null}
        >
          <div className="salon-opt-body">
            <div className="salon-opt-group">
              <span className="adm-label">Cómo ver el salón</span>
              <div className="salon-seg salon-seg-full" role="group" aria-label="Modo de vista">
                {vistas.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    data-on={view === v.id ? '1' : '0'}
                    aria-pressed={view === v.id}
                    onClick={() => { elegirVista(v.id); setOpcionesAbiertas(false); }}
                  >
                    <Icon name={v.icon} size={15} />
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {view !== 'plano' && (
              <div className="salon-opt-group">
                <span className="adm-label">Dato principal en cada ficha</span>
                <div className="salon-seg salon-seg-full" role="group" aria-label="Qué dato enseña cada mesa">
                  {(['tiempo', 'total', 'pax', 'etapa'] as SalonMetrica[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      data-on={metrica === m ? '1' : '0'}
                      aria-pressed={metrica === m}
                      onClick={() => elegirMetrica(m)}
                    >
                      {METRICA_LABEL[m]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="salon-opt-stat">
              <span>Mesas cerradas hoy</span>
              <strong className="t-mono">
                {turnsToday}
                {tableCount > 0 && turnsToday > 0 ? ` · ${(turnsToday / tableCount).toFixed(1)} vueltas/mesa` : ''}
              </strong>
            </div>

            <Link
              href={settingsHref}
              onClick={() => setOpcionesAbiertas(false)}
              className="salon-opt-link press"
            >
              <span className="salon-opt-link-ic">
                <Icon name="settings" size={16} />
              </span>
              <span className="salon-opt-link-txt">
                <strong>Configuración del salón</strong>
                <span>Mesas, sillas, códigos QR/NFC, plano por niveles y propina</span>
              </span>
              <Icon name="chevronRight" size={17} />
            </Link>
          </div>
        </HojaOperativa>
      )}

      {/* ── Toast flotante con Deshacer (cero layout shift) ── */}
      {aviso && (
        <div role="status" className="salon-toast">
          <span>{aviso.text}</span>
          {aviso.undo && (
            <button type="button" onClick={aviso.undo} className="salon-toast-undo press">
              Deshacer
            </button>
          )}
          <button
            type="button"
            onClick={() => setAviso(null)}
            className="salon-toast-close press"
            aria-label="Cerrar aviso"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
