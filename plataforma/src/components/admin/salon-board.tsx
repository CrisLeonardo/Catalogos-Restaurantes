'use client';

/* PEDIDOS › MESAS — tu salón, y quién te espera.
   ------------------------------------------------------------------
   Maqueta aprobada: docs/diseno/pedidos-restaurante-vivo (22-dic-2026).

   A la izquierda, el local dibujado (o la lista). A la derecha, «Te
   necesitan»: lo que el salón pide AHORA, en orden y con su botón. Al
   tocar una mesa, ese mismo sitio enseña su cuenta; en el teléfono sube
   como hoja y «Te necesitan» es una tira sobre el plano.

   Se quitaron las cifras de arriba, los filtros, las fichas y la hoja de
   opciones: todo eso respondía «cómo quieres verlo» y no «qué te toca». */

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import Link from '@/components/admin/panel-link';
import { Icon } from '@/components/icons';
import { AvisoFlotante, type TonoAviso } from '@/components/ui/aviso-flotante';
import CuentaMesa, { type AccionesDeMesa, type DatosCuenta } from '@/components/admin/salon/cuenta-mesa';
import Acomodar from '@/components/admin/salon/plano/acomodar';
import PlanoLocal, { type MesaDelPlano } from '@/components/admin/salon/plano/plano-local';
import { useSalonLive } from '@/components/admin/salon/use-salon-live';
import { usePublicarBarra } from '@/components/admin/pedidos/barra';
import { useHojaEnHistorial } from '@/components/menu/use-hoja-en-historial';
import {
  getTableBill, serveTableReady, resolveTableCalls, undoServeTable, undoResolveTableCalls, updateOrderStatus,
} from '@/lib/actions/orders';
import { dejarMesaLibre } from '@/lib/actions/servicio';
import { seatTable, sentarDesdeRecepcion, unseatTable, updateSeating } from '@/lib/actions/table-sessions';
import { buildBillLines, billBreakdown } from '@/lib/bill-split';
import { fmtCurrency, type PanelCurrency } from '@/lib/money';
import { planoAutomatico } from '@/lib/plano-dibujo';
import { hayPlano, mesasDelNivel, nivelesConMesas } from '@/lib/servicio/plano-salon';
import { mesasDeServicio, type MesaServicio } from '@/lib/servicio/estado';
import { ordenDeLista, vistaEnPlano, type VistaEnPlano } from '@/lib/servicio/plano-estado';
import { teNecesitan, type Pendiente } from '@/lib/servicio/te-necesitan';
import { fmtMin, tableState, type SalonUmbrales } from '@/lib/table-state';
import { COOKIE_SALON_VISTA, guardarPreferencia } from '@/lib/preferencias-aparato';
import type { TableOccupancy, TableCall } from '@/lib/db/orders';
import type { ReservaEnSalon } from '@/lib/db/reservaciones';
import type { TableSeating, WaiterOption } from '@/lib/db/table-sessions';
import type { FloorPlan } from '@/lib/theme/defaults';
import css from './salon-board.module.css';

interface Props {
  restaurantId: string;
  tableCount: number;
  occupancy: Record<number, TableOccupancy>;
  calls: Record<number, TableCall>;
  seatings: Record<number, TableSeating>;
  reservas?: Record<number, ReservaEnSalon>;
  waiters: WaiterOption[];
  currency: PanelCurrency;
  /** Tomar pedido, o null si el plan o el puesto no lo abren. */
  waiterHref: string | null;
  conPedir?: boolean;
  conCobrar?: boolean;
  verCuenta?: boolean;
  /** Quien mira puede mover las mesas de sitio. */
  puedeAcomodar?: boolean;
  cupoMesas?: number | 'unlimited';
  settingsHref?: string;
  floorPlan: FloorPlan | null;
  turnsToday: number;
  umbrales?: SalonUmbrales;
  /** Minutos en cocina desde los que una mesa va tarde (el rojo de Cocina). */
  tardeMin?: number;
  /** Abre directo en Acomodar (`?acomodar=1`, desde Ajustes › Salón). */
  acomodar?: boolean;
  /** Lo que este aparato recuerda y la hora de la lectura: la pantalla sale
      ya en su forma, sin saltos. */
  vistaGuardada?: string | null;
  anchoInicial?: number;
  /** Ancho del contenido, sin la barra lateral. */
  anchoContenido?: number;
  ahoraInicial?: number;
}

/** Desde aquí la cuenta cabe al lado del plano. */
const CON_PANEL = 1180;

export default function SalonBoard({
  restaurantId, tableCount, occupancy, calls, seatings, reservas, waiters, currency,
  waiterHref, conPedir = !!waiterHref, conCobrar = !!waiterHref, verCuenta = true, puedeAcomodar = false, cupoMesas = 'unlimited',
  settingsHref = '/admin/ajustes/salon', floorPlan, turnsToday, umbrales, tardeMin = 20, acomodar = false,
  vistaGuardada = null, anchoInicial = 1440, anchoContenido = anchoInicial, ahoraInicial,
}: Props) {
  const router = useRouter();

  const [now, setNow] = useState<number | null>(ahoraInicial ?? null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const [vista, setVista] = useState<'plano' | 'lista'>(vistaGuardada === 'lista' ? 'lista' : 'plano');
  const elegirVista = (v: 'plano' | 'lista') => { setVista(v); guardarPreferencia(COOKIE_SALON_VISTA, v); };

  const [comoHoja, setComoHoja] = useState(anchoInicial <= CON_PANEL);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${CON_PANEL}px)`);
    const aplicar = () => setComoHoja(mq.matches);
    aplicar();
    mq.addEventListener('change', aplicar);
    return () => mq.removeEventListener('change', aplicar);
  }, []);

  const money = useCallback((n: number) => fmtCurrency(n, currency), [currency]);

  /* ── El salón ───────────────────────────────────────────── */
  const mesas = useMemo(() => mesasDeServicio({
    tableCount, occupancy, calls, seatings, reservas, sinEnviar: {}, totalSinEnviar: {}, floorPlan, now,
  }), [tableCount, occupancy, calls, seatings, reservas, floorPlan, now]);
  const vistas = useMemo(() => new Map(mesas.map((m) => [m.n, vistaEnPlano(m, tardeMin)])), [mesas, tardeMin]);
  const pendientes = useMemo(() => teNecesitan(
    mesas.map((mesa) => ({ mesa, estado: tableState(occupancy[mesa.n], calls[mesa.n], now, umbrales, seatings[mesa.n]) })),
    { now, money, conPedir, conCobrar },
  ), [mesas, occupancy, calls, seatings, now, umbrales, money, conPedir, conCobrar]);

  const dibujado = hayPlano(floorPlan);
  const plano = useMemo(
    () => (dibujado ? floorPlan! : planoAutomatico(Array.from({ length: Math.max(0, tableCount) }, (_, i) => i + 1))),
    [dibujado, floorPlan, tableCount],
  );
  const niveles = useMemo(() => nivelesConMesas(plano), [plano]);
  const [nivelElegido, setNivel] = useState<string | null>(null);
  const nivel = niveles.find((l) => l.id === nivelElegido)?.id ?? niveles[0]?.id ?? plano.levels[0]?.id ?? '';
  const colocadas = useMemo(() => new Set(plano.tables.map((t) => t.n)), [plano]);
  const sinLugar = useMemo(() => mesas.filter((m) => !colocadas.has(m.n)), [mesas, colocadas]);
  const enPlano = useMemo<MesaDelPlano[]>(() => mesas.map((m) => ({
    n: m.n, vista: vistas.get(m.n)!, descripcion: describir(m, vistas.get(m.n)!, money),
  })), [mesas, vistas, money]);
  const listos = useMemo(() => mesas.filter((m) => vistas.get(m.n)!.tono === 'listo').length, [mesas, vistas]);
  const conGente = mesas.filter((m) => m.estado !== 'libre' && m.estado !== 'limpieza').length;
  const sinCobrar = useMemo(() => mesas.reduce((s, m) => s + m.saldo, 0), [mesas]);

  /* ── La mesa abierta ────────────────────────────────────── */
  const [sel, setSel] = useState<number | null>(null);
  const elegida = sel != null ? mesas.find((m) => m.n === sel) ?? null : null;
  const abrir = (n: number) => setSel((antes) => (antes === n && !comoHoja ? null : n));
  usePublicarBarra({ mesas: new Set(pendientes.map((p) => p.n)).size, mesa: sel });
  // En el teléfono «Atrás» cierra la hoja en vez de salir de Mesas.
  useHojaEnHistorial({
    hoja: comoHoja && sel != null ? 'mesa' : null,
    cerrarTodo: () => setSel(null),
    cerrarArriba: () => setSel(null),
  });
  useEffect(() => {
    if (sel == null || comoHoja) return;
    const tecla = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== 'Escape' || e.defaultPrevented || (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector('dialog[open], [role="dialog"]')) return;
      setSel(null);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [sel, comoHoja]);

  /* La cuenta se pide por mesa Y por versión: si cambia el total, los platos
     o el estado, se vuelve a pedir. Con un total viejo se cobraría mal. */
  const occ = sel != null ? occupancy[sel] : undefined;
  const version = occ ? `${sel}:${occ.total}:${occ.itemCount}:${occ.status}` : null;
  const [cuenta, setCuenta] = useState<DatosCuenta | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorCuenta, setErrorCuenta] = useState<string | null>(null);
  useEffect(() => {
    if (sel == null || version == null || !verCuenta) { setCuenta(null); setErrorCuenta(null); setCargando(false); return; }
    let vivo = true;
    setCargando(true);
    setErrorCuenta(null);
    getTableBill(restaurantId, sel).then((res) => {
      if (!vivo) return;
      if ('error' in res) { setErrorCuenta(res.error); setCuenta(null); return; }
      setCuenta({ lines: buildBillLines(res.orders), breakdown: billBreakdown(res.orders), porConfirmar: res.orders.filter((o) => o.status === 'NEW').map((o) => o.id) });
    }).catch(() => {
      if (!vivo) return;
      setErrorCuenta('No se pudo traer la cuenta. Revisa la conexión y vuelve a tocar la mesa.');
      setCuenta(null);
    }).finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [sel, version, restaurantId, verCuenta]);

  /* ── Lo que se hace desde aquí ──────────────────────────────
     Cada mesa lleva su propio «en camino»: tocar una no bloquea las demás y
     un doble toque no envía dos veces. */
  const [enCamino, setEnCamino] = useState<ReadonlySet<number>>(() => new Set());
  const [ocupado, startAction] = useTransition();
  useSalonLive(`salon-${restaurantId}`, restaurantId, ocupado);
  const [aviso, setAviso] = useState<{ tono: TonoAviso; titulo: string; deshacer?: () => void } | null>(null);
  const cerrarAviso = useCallback(() => setAviso(null), []);

  const enMesa = (n: number, trabajo: () => Promise<{ error?: string } | void>, hecho?: string, deshacer?: () => (() => void) | undefined) => {
    if (enCamino.has(n)) return;
    setEnCamino((antes) => new Set(antes).add(n));
    startAction(async () => {
      try {
        const res = await trabajo();
        if (res?.error) setAviso({ tono: 'error', titulo: res.error });
        else if (hecho) setAviso({ tono: 'ok', titulo: hecho, deshacer: deshacer?.() });
      } catch {
        setAviso({ tono: 'error', titulo: `Mesa ${n}: no se pudo guardar. Revisa la conexión e inténtalo otra vez.` });
      } finally {
        setEnCamino((antes) => { const quedan = new Set(antes); quedan.delete(n); return quedan; });
      }
    });
  };

  const irAPedir = (n: number, que: 'agregar' | 'cobrar') => {
    if (!waiterHref) return;
    const q = new URLSearchParams({ mesa: String(n), ...(que === 'cobrar' ? { ir: 'cobrar' } : { vista: 'carta' }), volver: 'salon' });
    router.push(`${waiterHref}?${q}`);
  };

  const servir = (n: number) => {
    let ids: string[] = [];
    enMesa(n, async () => {
      const res = await serveTableReady(restaurantId, n);
      ids = res.ids ?? [];
      return res;
    }, `Mesa ${n}: servida`, () => (ids.length === 0 ? undefined : () => enMesa(n, () => undoServeTable(restaurantId, ids), `Mesa ${n}: la comida vuelve a estar lista`)));
  };
  const atender = (n: number) => {
    let ids: string[] = [];
    enMesa(n, async () => {
      const res = await resolveTableCalls(restaurantId, n);
      ids = res.ids ?? [];
      return res;
    }, `Mesa ${n}: atendida`, () => (ids.length === 0 ? undefined : () => enMesa(n, () => undoResolveTableCalls(restaurantId, ids), `Mesa ${n}: vuelve a estar llamando`)));
  };
  const liberar = (n: number) => {
    let libre = true;
    enMesa(n, async () => {
      const res = await dejarMesaLibre(restaurantId, n);
      libre = res.libre !== false;
      setAviso(res.error ? { tono: 'error', titulo: res.error } : { tono: 'ok', titulo: libre ? `Mesa ${n} libre` : `Mesa ${n}: por limpiar` });
      if (!res.error && libre) setSel((s) => (s === n ? null : s));
    });
  };
  const confirmar = (n: number) => {
    const ids = cuenta?.porConfirmar ?? [];
    if (ids.length === 0) return;
    enMesa(n, async () => {
      for (const id of ids) {
        const res = await updateOrderStatus(id, 'PREP');
        if (res.error) return res;
      }
    }, `Mesa ${n}: pedido enviado a cocina`);
  };
  const gente = (p: number | null) => (p ? ` · ${p} ${p === 1 ? 'persona' : 'personas'}` : '');

  const accionesDe = (m: MesaServicio): AccionesDeMesa => ({
    atender: () => atender(m.n),
    servir: () => servir(m.n),
    liberar: () => liberar(m.n),
    confirmar: () => confirmar(m.n),
    cobrar: () => irAPedir(m.n, 'cobrar'),
    agregar: () => irAPedir(m.n, 'agregar'),
    sentar: (p, w) => enMesa(m.n, () => seatTable(restaurantId, m.n, { partySize: p, waiterId: w }), `Mesa ${m.n} ocupada${gente(p)}`),
    sentarYPedir: (p, w) => {
      if (!p && !w) { irAPedir(m.n, 'agregar'); return; }
      enMesa(m.n, async () => {
        const res = await seatTable(restaurantId, m.n, { partySize: p, waiterId: w });
        if (!res.error) irAPedir(m.n, 'agregar');
        return res;
      });
    },
    llegaron: () => {
      const r = m.reserva;
      if (!r) return;
      enMesa(m.n, () => (r.id
        ? sentarDesdeRecepcion(restaurantId, m.n, r.id, 'reservation')
        : seatTable(restaurantId, m.n, { partySize: r.personas, note: r.nombre, source: 'reservation' })), `Mesa ${m.n}: llegó ${r.nombre}`);
    },
    asignar: (w) => {
      const quien = waiters.find((x) => x.id === w)?.name;
      enMesa(m.n, () => updateSeating(restaurantId, m.n, { waiterId: w }), quien ? `Mesa ${m.n}: atiende ${quien}` : `Mesa ${m.n}: sin mesero`);
    },
    personas: (p) => enMesa(m.n, () => updateSeating(restaurantId, m.n, { partySize: p })),
    soltar: () => enMesa(m.n, async () => {
      const res = await unseatTable(restaurantId, m.n);
      if (!res.error) setSel(null);
      return res;
    }, `Mesa ${m.n} libre`),
  });

  const resolver = (p: Pendiente) => {
    if (p.boton === 'Ver') { setSel(p.n); return; }
    switch (p.clase) {
      case 'llamada': atender(p.n); return;
      case 'lista': servir(p.n); return;
      case 'limpieza': liberar(p.n); return;
      case 'sin-pedir': irAPedir(p.n, 'agregar'); return;
      case 'cuenta':
      case 'sin-cobrar': irAPedir(p.n, 'cobrar'); return;
      default: setSel(p.n);
    }
  };

  /* ── Acomodar ───────────────────────────────────────────── */
  const [acomodando, setAcomodando] = useState(acomodar && puedeAcomodar);
  const salirDeAcomodar = () => {
    setAcomodando(false);
    if (!acomodar) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('acomodar');
    window.history.replaceState(window.history.state, '', url);
  };
  const abrirAcomodar = () => { setSel(null); setAcomodando(true); };

  const avisoFlotante = aviso && (
    <AvisoFlotante
      tono={aviso.tono} titulo={aviso.titulo} onCerrar={cerrarAviso}
      accion={aviso.deshacer ? { etiqueta: 'Deshacer', onClick: aviso.deshacer } : undefined}
    />
  );

  const telefono = anchoInicial <= 820;
  if (acomodando) {
    return (
      <div className={`adm-alto ${css.raiz}`} data-acomodando>
        <Acomodar
          restaurantId={restaurantId}
          inicial={floorPlan && floorPlan.tables.length > 0 ? floorPlan : null}
          mesas={tableCount}
          cupo={cupoMesas}
          nivelInicial={nivel}
          tamInicial={telefono ? { w: anchoInicial - 30, h: 420 } : { w: anchoContenido - 290, h: 560 }}
          onListo={(texto) => { salirDeAcomodar(); setAviso({ tono: 'ok', titulo: texto }); router.refresh(); }}
          onSalir={salirDeAcomodar}
        />
        {avisoFlotante}
      </div>
    );
  }

  if (tableCount <= 0 && mesas.length === 0) {
    return (
      <div className={css.nada}>
        <h2>Todavía no hay mesas</h2>
        <p>Pon las tuyas y el local se dibuja solo.</p>
        {puedeAcomodar
          ? <button type="button" className="pase-boton" data-pri data-alto onClick={abrirAcomodar}>Poner mis mesas</button>
          : <Link href={settingsHref} className="pase-boton" data-pri data-alto>Configurar salón</Link>}
        {avisoFlotante}
      </div>
    );
  }

  const panel = elegida && (
    <CuentaMesa
      key={elegida.n}
      m={elegida} vista={vistas.get(elegida.n)!} datos={cuenta} cargando={cargando} error={errorCuenta} money={money}
      meseros={waiters} ocupada={enCamino.has(elegida.n)} conPedir={conPedir} conCobrar={conCobrar} enPlan={!!waiterHref} verCuenta={verCuenta}
      enHoja={comoHoja} acciones={accionesDe(elegida)} onCerrar={() => setSel(null)}
    />
  );
  const resumen = (
    <p className={css.resumen}><b>{conGente}</b> de {mesas.length} mesas ocupadas</p>
  );

  return (
    <div className={`adm-alto ${css.raiz}`}>
      <div className="pase-mandos">
        {vista === 'plano' && niveles.length > 1 ? (
          <div className="pase-fichas" role="group" aria-label="Nivel del local">
            {niveles.map((l) => {
              const suyas = mesasDelNivel(plano, l.id, mesas);
              return (
                <button key={l.id} type="button" className="pase-ficha" aria-pressed={l.id === nivel} onClick={() => setNivel(l.id)}>
                  {l.name}
                  <span>{suyas.filter((m) => m.estado !== 'libre').length}/{suyas.length}</span>
                </button>
              );
            })}
          </div>
        ) : resumen}
        <div className="pase-seg" role="group" aria-label="Cómo ver el salón">
          <button type="button" aria-pressed={vista === 'plano'} aria-label="Plano" title="Plano" onClick={() => elegirVista('plano')}><Icon name="layout" size={17} /><span>Plano</span></button>
          <button type="button" aria-pressed={vista === 'lista'} aria-label="Lista" title="Lista" onClick={() => elegirVista('lista')}><Icon name="list" size={17} /><span>Lista</span></button>
        </div>
        {puedeAcomodar && <button type="button" className={`pase-boton ${css.soloPc}`} onClick={abrirAcomodar}>Acomodar</button>}
      </div>

      {comoHoja && pendientes.length > 0 && (
        <div className={css.tira} role="group" aria-label={`Te necesitan ${pendientes.length}`}>
          <Pendientes lista={pendientes} enCamino={enCamino} onAbrir={setSel} onHacer={resolver} />
        </div>
      )}

      <div className={css.salon} data-panel={comoHoja ? undefined : '1'}>
        {vista === 'plano' ? (
          <div className={css.local}>
            <PlanoLocal
              plano={plano} nivel={nivel} mesas={enPlano} sel={sel} onPick={abrir} listos={listos} className={css.plano}
              tamInicial={telefono ? { w: anchoInicial - 28, h: 470 } : { w: anchoContenido - 48 - (comoHoja ? 0 : 334), h: 600 }}
            />
            {sinLugar.length > 0 && (
              <div className={css.sinLugar}>
                <span>Sin lugar en el plano</span>
                {sinLugar.map((m) => (
                  <button
                    key={m.n} type="button" className={css.numero} data-tono={vistas.get(m.n)!.tono} aria-pressed={sel === m.n}
                    aria-label={describir(m, vistas.get(m.n)!, money)} title={describir(m, vistas.get(m.n)!, money)} onClick={() => abrir(m.n)}
                  >
                    {m.n}
                  </button>
                ))}
              </div>
            )}
            {!dibujado && puedeAcomodar && (
              <p className={css.automatico}>
                Este plano es automático.
                <button type="button" onClick={abrirAcomodar}>Acomódalo como tu local</button>
              </p>
            )}
          </div>
        ) : (
          <div className={css.listaCaja}>
            <ul className={css.lista}>
              {[...mesas].sort((a, b) => ordenDeLista(a, vistas.get(a.n)!) - ordenDeLista(b, vistas.get(b.n)!) || a.n - b.n).map((m) => {
                const v = vistas.get(m.n)!;
                const nombre = m.nombre || m.alias;
                const detalle = [
                  m.zona && niveles.length > 1 ? m.zona : null,
                  m.estado !== 'libre' && m.estado !== 'limpieza' && m.personas ? `${m.personas} ${m.personas === 1 ? 'persona' : 'personas'}` : null,
                  m.estado === 'libre' && m.sillas ? `${m.sillas} sillas` : null,
                  m.estado !== 'libre' && m.estado !== 'limpieza' && m.minutos != null ? fmtMin(m.minutos) : null,
                  m.estado !== 'libre' ? m.mesero : null,
                ].filter(Boolean).join(' · ');
                return (
                  <li key={m.n}>
                    <button type="button" aria-pressed={sel === m.n} onClick={() => abrir(m.n)}>
                      <span className={css.numero} data-tono={v.tono} aria-hidden>{m.n}</span>
                      <span className={css.textos}>
                        <b data-tono={v.pide ? v.tono : undefined}>
                          <span className="sr-only">Mesa {m.n}: </span>
                          {m.estado === 'libre' && v.tono === 'libre' ? 'Libre' : v.dice}{nombre ? ` · ${nombre}` : ''}
                        </b>
                        {detalle && <small>{detalle}</small>}
                      </span>
                      {m.saldo > 0 && <i>{money(m.saldo)}</i>}
                    </button>
                  </li>
                );
              })}
            </ul>
            {puedeAcomodar && comoHoja && (
              <button type="button" className={css.enlace} onClick={abrirAcomodar}>Acomodar las mesas en el plano</button>
            )}
          </div>
        )}

        {!comoHoja && (
          <div className={css.lado}>
            {panel ?? (
              <section className={css.tarjeta} aria-labelledby="te-necesitan">
                <h2 id="te-necesitan">Te necesitan{pendientes.length > 0 && <span className="pase-n">{pendientes.length}</span>}</h2>
                {pendientes.length > 0
                  ? <Pendientes lista={pendientes} enCamino={enCamino} onAbrir={setSel} onHacer={resolver} conNumero />
                  : <p className={css.calma}>Nadie te espera.</p>}
                <div className={css.pie}>
                  <div><span>Sin cobrar</span><strong>{money(sinCobrar)}</strong></div>
                  {turnsToday > 0 && <small>{turnsToday === 1 ? '1 mesa cerrada hoy' : `${turnsToday} mesas cerradas hoy`}</small>}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {comoHoja && panel}
      {avisoFlotante}
    </div>
  );
}

/** La mesa dicha entera, para quien no la ve. */
function describir(m: MesaServicio, v: VistaEnPlano, money: (n: number) => string): string {
  const vacia = m.estado === 'libre' || m.estado === 'limpieza';
  return [
    `Mesa ${m.n}`,
    m.nombre || m.alias,
    m.estado === 'libre' && v.tono === 'libre' ? 'Libre' : v.dice,
    !vacia && m.personas ? `${m.personas} ${m.personas === 1 ? 'persona' : 'personas'}` : null,
    !vacia && m.minutos != null ? fmtMin(m.minutos) : null,
    m.saldo > 0 ? money(m.saldo) : null,
  ].filter(Boolean).join(' · ');
}

function Pendientes({ lista, enCamino, onAbrir, onHacer, conNumero = false }: {
  lista: Pendiente[];
  enCamino: ReadonlySet<number>;
  onAbrir: (n: number) => void;
  onHacer: (p: Pendiente) => void;
  conNumero?: boolean;
}) {
  return (
    <ul className={css.pendientes}>
      {lista.map((p, i) => (
        <li key={`${p.n}${p.clase}`}>
          {conNumero && <span className={css.numero} aria-hidden>{p.n}</span>}
          <button type="button" className={css.que} data-clase={p.clase} onClick={() => onAbrir(p.n)}>
            <b>Mesa {p.n}</b>
            <span>{p.texto}</span>
          </button>
          <button
            type="button" className="pase-boton" data-pri={i === 0 ? true : undefined} disabled={enCamino.has(p.n)}
            aria-label={`${p.boton}, mesa ${p.n}`} onClick={() => onHacer(p)}
          >
            {p.boton}
          </button>
        </li>
      ))}
    </ul>
  );
}
