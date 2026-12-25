'use client';

/* La comanda de Ahora. Maqueta aprobada el 2026-12-22
   (docs/diseno/pedidos-restaurante-vivo).
   ------------------------------------------------------------------
   Dice de quién es, cuánto lleva y qué lleva, y trae UN botón con lo que
   sigue. Todo lo que se usa de vez en cuando va en «···». En la PC es una
   tarjeta de papel; en el teléfono, un renglón que se abre al tocarlo. */

import { useEffect, useRef, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons';
import { labelOf, countsAsCash } from '@/lib/payment-method';
import { updateOrderStatus, printReceiptViaAgent, reprintKitchenTicket, type IntentoPedido } from '@/lib/actions/orders';
import type { OrderStatus } from '@/types';
import { terminarPedidoDePrueba } from '@/lib/actions/primeros-pasos';
import type { OrderWithItems } from '@/lib/db/orders';
import { remainingQuantity } from '@/lib/pedido-cantidades';
import { printTicket } from '@/lib/printing';
import { buildReceiptEscPos, ticketTime, ticketDateTime, type TicketFormat } from '@/lib/escpos';
import { nextStatus, nextLabel, isCardTerminal, stageClock, fmtElapsed, STATUS_LABEL } from '@/lib/order-status';
import { sourceBadge } from '@/lib/order-source';
import { esHoy } from '@/lib/dates';
import { shortOrderNumber } from '@/lib/order-number';
import { fmtCurrency, type PanelCurrency } from '@/lib/money';
import { estadoDelCobro, type ResumenPedidoVivo } from '@/lib/pedidos-en-vivo';
import { estacionDe, lineasVivas } from '@/lib/cocina/tablero';
import { porPersona } from '@/lib/pedido-grupo';
import { quienDePedido, tiempoEnEtapa } from '@/components/pase/quien';
import AsignarRepartidor from '@/components/admin/asignar-repartidor';
import CobroPedido from '@/components/admin/cobro-pedido';
import VoidOrderDialog from '@/components/admin/void-order-dialog';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useToastManager } from '@/components/ui/toast';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { buildReceiptHtml, showsPayment } from './pedidos/tickets-navegador';
import css from './order-card.module.css';

const OrderLocationMap = dynamic(() => import('./order-location-map'), { ssr: false });

/** Moneda del restaurante (viene del tema resuelto en el servidor). */
export type { PanelCurrency };

const SIN_TELEFONO = '00000000';
const opcionesDe = (o: { choice: string; variant?: string }[] | null | undefined) =>
  (o ?? []).map((x) => (x.variant ? `${x.choice} (${x.variant})` : x.choice)).join(' · ');

export interface OrderCardProps {
  order: OrderWithItems;
  currency: PanelCurrency;
  restaurantName: string;
  /** Zona horaria + locale del restaurante — la hora del ticket es la del local. */
  ticketFormat: TicketFormat;
  /** Reloj compartido del panel. */
  now?: number | null;
  kitchenYellowMin?: number;
  kitchenRedMin?: number;
  /** El Agente Leogin imprime la comanda (servidor) → no imprimir también desde el navegador. */
  agentKitchen?: boolean;
  /** Estaciones que no imprimieron, por id de pedido (M-07). */
  fallosDeImpresion?: Record<string, { stationId: string; stationName: string }[]>;
  /** El Agente Leogin imprime el recibo (servidor) → el botón encola en vez de usar el navegador. */
  agentReceipt?: boolean;
  /** Repartidores activos. Vacío = no se ofrece asignar. */
  drivers?: { id: string; nombre: string }[];
  restaurantId: string;
  resumenPorPedido: Record<string, ResumenPedidoVivo>;
  onHistorial: (id: string) => void;
  onCambios: () => void;
  onError: (texto: string) => void;
  online: boolean;
  /** Un renglón que se abre al tocarlo (teléfono, y los ya cerrados). */
  compacto?: boolean;
  /** ¿Está abierto este renglón? (uno a la vez). */
  abierto?: boolean;
  onAbrir?: (id: string | null) => void;
  /** Quien prepara también entrega: «En cocina» pasa directo a la entrega. */
  saltarListo?: boolean;
  /** Sin pantalla en la cocina nadie marca estaciones: no se espera por ellas. */
  cocinaConPantalla?: boolean;
  /** Avance en su ventana de «Deshacer» (lo lleva el panel). */
  espera?: { destino: OrderStatus; vence: number } | null;
  /** El avance ya salió y falta que la lectura lo confirme. */
  avanceEnCurso?: boolean;
  onAvanzar: (order: OrderWithItems, destino: OrderStatus, intento: IntentoPedido) => void;
  onDeshacer: (id: string) => void;
}

export default function OrderCard({
  order, currency, restaurantName, ticketFormat, now = null,
  kitchenYellowMin = 10, kitchenRedMin = 20,
  agentKitchen = false, agentReceipt = false, fallosDeImpresion = {},
  drivers = [], restaurantId, resumenPorPedido,
  onHistorial, onCambios, onError, online,
  compacto = false, abierto = false, onAbrir,
  saltarListo = false, cocinaConPantalla = true,
  espera = null, avanceEnCurso = false, onAvanzar, onDeshacer,
}: OrderCardProps) {
  const { add: toast } = useToastManager();
  const [isPending, start] = useTransition();
  const [mapa, setMapa] = useState(false);
  const [anular, setAnular] = useState<null | 'elegir' | 'pedido' | { id: string; name: string; remainingQty: number }>(null);
  const [aviso, setAviso] = useState<{ text: string; ok: boolean } | null>(null);
  const [printing, setPrinting] = useState<'receipt' | 'kitchen' | null>(null);
  const [hojaCobro, setHojaCobro] = useState<null | 'entregar' | 'cobrar'>(null);
  const enviando = useRef(false);
  const ultimoIntento = useRef<IntentoPedido | null>(null);

  const money = (n: number) => fmtCurrency(n, currency);
  const numero = shortOrderNumber(order.order_number);
  const total = Number(order.total);
  const resumen = resumenPorPedido[order.id];
  const flujo = { saltarListo };
  const next = nextStatus(order.status, order.order_type, flujo);
  const cerrado = isCardTerminal(order.status);
  /* Pedido de prueba del dueño (ficha 2.2, migración 183): recorre aceptar,
     cocina y listo como cualquiera; al final se TERMINA en vez de entregarse
     y no cuenta en cifras, caja, puntos ni existencias. */
  const esPrueba = order.es_prueba === true;
  const terminaPrueba = esPrueba && (order.status === 'READY' || order.status === 'TRANSIT');
  /* Entregar no es cobrar (auditoría 26-nov, migración 207): un pedido en
     línea con saldo abre la hoja de cobro al entregarse, y uno entregado
     sin cobro ofrece cobrarlo. Las mesas se cobran en Tomar pedido. */
  const porCobrar = Math.max(0, Math.round((total - (resumen?.cobrado ?? 0)) * 100) / 100);
  const pideCobro = !esPrueba && order.order_type !== 'DINE_IN' && total > 0 && porCobrar > 0.004;
  const enCocina = order.status === 'PREP' ? lineasVivas(order) : [];
  const esperaEstaciones = cocinaConPantalla
    && new Set(enCocina.map(estacionDe)).size > 1 && enCocina.some((l) => !l.cocina_preparada_at);
  const fallos = fallosDeImpresion[order.id] ?? [];

  function avisar(text: string, ok: boolean) {
    setAviso({ text, ok });
    setTimeout(() => setAviso(null), 4500);
  }

  async function imprimirRecibo() {
    setAviso(null);
    // Con agente: el recibo se genera e imprime en el servidor (funciona en el teléfono).
    if (agentReceipt) {
      setPrinting('receipt');
      const res = await printReceiptViaAgent(order.id);
      setPrinting(null);
      avisar(res.error ?? 'Recibo enviado a la impresora de caja.', !res.error);
      return;
    }
    void printTicket(
      'receipt',
      buildReceiptHtml(order, currency, restaurantName, ticketFormat),
      () => buildReceiptEscPos(order, currency, restaurantName, ticketFormat),
    );
  }

  /** Copia de la comanda, marcada «NO COCINAR» para que no salga el plato dos
   *  veces. Con `stationId` reintenta SOLO esa estación: si la barra no
   *  imprimió, sacar la comanda entera pondría a la plancha a cocinar otra vez. */
  async function copiarComanda(stationId?: string, stationName?: string) {
    setAviso(null);
    setPrinting('kitchen');
    const res = await reprintKitchenTicket(order.id, stationId);
    setPrinting(null);
    avisar(res.error ?? (stationName ? `Comanda reenviada a ${stationName}.` : 'Copia de la comanda enviada a cocina.'), !res.error);
  }

  function intentoActual(): IntentoPedido {
    if (ultimoIntento.current?.version !== order.updated_at) {
      ultimoIntento.current = { id: crypto.randomUUID(), estado: order.status, version: order.updated_at };
    }
    return ultimoIntento.current;
  }

  /** La entrega desde la hoja de cobro: devuelve el error, o null. */
  async function entregarDesdeCobro(): Promise<string | null> {
    if (!next) return 'Este pedido ya no se puede entregar.';
    try {
      const res = await updateOrderStatus(order.id, next, intentoActual());
      return res.error ?? null;
    } catch {
      return 'Se perdió la respuesta. Revisa el estado del pedido.';
    }
  }

  /* DESHACER ANTES DE QUE OCURRA (auditoría de error humano, EH-09): el
     servidor solo deja ir hacia adelante (mig. 176) y entregar mueve puntos,
     existencias y factura, así que el cambio espera unos segundos con
     «Deshacer» y solo entonces sale. La espera la lleva el PANEL, no la
     tarjeta: al cambiar de columna la tarjeta se vuelve a montar. */
  function avanzar() {
    if (!next || !online || enviando.current || espera || avanceEnCurso) return;
    if (next === 'DELIVERED' && pideCobro && !terminaPrueba) { setHojaCobro('entregar'); return; }
    onError('');
    onAvanzar(order, next, intentoActual());
  }

  const [ahoraEspera, setAhoraEspera] = useState(() => Date.now());
  const quedan = espera ? Math.max(1, Math.ceil((espera.vence - ahoraEspera) / 1000)) : 0;
  useEffect(() => {
    if (!espera) return;
    const t0 = setTimeout(() => setAhoraEspera(Date.now()), 0);
    const id = setInterval(() => setAhoraEspera(Date.now()), 250);
    return () => { clearTimeout(t0); clearInterval(id); };
  }, [espera]);

  function terminarPrueba() {
    if (!online || enviando.current) return;
    enviando.current = true;
    onError('');
    start(async () => {
      try {
        const res = await terminarPedidoDePrueba(restaurantId, order.id);
        if ('error' in res) onError(res.error);
      } catch { onError('Se perdió la respuesta. Revisa el estado del pedido.'); }
      finally { enviando.current = false; onCambios(); }
    });
  }

  /* ── Lo que se lee ─────────────────────────────────────── */
  const quien = quienDePedido(order);
  const canal = sourceBadge(order.source);
  const detalle = [...quien.detalle, ...(canal ? [canal.text] : [])];
  const tiempo = tiempoEnEtapa(order, now, kitchenYellowMin, kitchenRedMin);
  const reloj = stageClock(order, kitchenYellowMin, kitchenRedMin);
  const hora = esHoy(order.created_at, ticketFormat.timezone)
    ? ticketTime(order.created_at, ticketFormat) : ticketDateTime(order.created_at, ticketFormat);
  const lineas = order.items.map((item) => {
    const quedanN = remainingQuantity(item, order.voids ?? []);
    return { item, quedan: quedanN, anuladas: item.quantity - quedanN, precio: (item.quantity > 0 ? Number(item.subtotal) / item.quantity : 0) * quedanN };
  });
  const platillos = lineas.reduce((n, l) => n + l.quedan, 0);
  const cobro = estadoDelCobro(resumen, total, order.cash_collected);
  const pagado = cobro === 'Cobro registrado' && total > 0;
  const conTelefono = !!order.customer_phone && order.customer_phone !== SIN_TELEFONO;
  const extras: [string, number][] = ([
    ['Envío', Number(order.delivery_fee)],
    ['Propina', Number(order.tip)],
    [order.coupon_code ? `Cupón ${order.coupon_code}` : 'Descuento', -Number(order.discount)],
    [`${Number(order.loyalty_points_redeemed)} puntos canjeados`, -Number(order.loyalty_discount)],
  ] as [string, number][]).filter(([, n]) => !!n);
  const vuelto = Number(order.cash_amount) - total;
  const formaDePago = showsPayment(order) && !pagado
    ? countsAsCash(order.payment_method) && Number(order.cash_amount) > 0
      ? `${labelOf(order.payment_method)} · paga con ${money(Number(order.cash_amount))}${vuelto > 0 ? `, vuelto ${money(vuelto)}` : ''}`
      : labelOf(order.payment_method)
    : null;

  /* ── Piezas ────────────────────────────────────────────── */
  const etapa = order.status === 'NEW' ? { 'data-pri': true } : order.status === 'PREP' ? {} : { 'data-ok': true };
  const relojVisible = reloj && (
    <span className={css.reloj} data-nivel={tiempo?.nivel ?? 'bien'}
      title={`${reloj.label} desde ${ticketTime(reloj.since, ticketFormat)} · entró ${hora}`}>
      {tiempo ? fmtElapsed(tiempo.ms) : '—'}
    </span>
  );
  const principal = espera ? (
    <button type="button" className="pase-boton" onClick={() => onDeshacer(order.id)} aria-live="polite">
      <Icon name="undo" size={16} /> Deshacer · {quedan} s
    </button>
  ) : !cerrado && esperaEstaciones ? (
    <a href="./cocina" className="pase-boton" title="Lo preparan varias estaciones: se marca en Cocina">{compacto ? 'Ver en Cocina' : 'Completar en Cocina'}</a>
  ) : !cerrado && next ? (
    <button type="button" className="pase-boton" {...etapa} onClick={terminaPrueba ? terminarPrueba : avanzar}
      disabled={isPending || !online || avanceEnCurso}>
      {isPending ? '…' : terminaPrueba ? 'Terminar la prueba'
        : next === 'DELIVERED' && pideCobro ? 'Entregar y cobrar' : nextLabel(order.status, order.order_type, flujo)}
    </button>
  ) : order.status === 'DELIVERED' && pideCobro ? (
    <button type="button" className="pase-boton" data-pri onClick={() => setHojaCobro('cobrar')} disabled={!online}>Cobrar {money(porCobrar)}</button>
  ) : null;

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger className="pase-boton" data-ico aria-label={`Más acciones del pedido ${numero}`} disabled={isPending || !online}>
        <Icon name="more" size={18} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onHistorial(order.id)} className="min-h-11"><Icon name="clock" size={15} /> Historial del pedido</DropdownMenuItem>
        <DropdownMenuItem onClick={imprimirRecibo} disabled={printing !== null} className="min-h-11"><Icon name="print" size={15} /> Imprimir recibo</DropdownMenuItem>
        {agentKitchen && (
          <DropdownMenuItem onClick={() => copiarComanda()} disabled={printing !== null} className="min-h-11"><Icon name="print" size={15} /> Copia de comanda</DropdownMenuItem>
        )}
        {!cerrado && <DropdownMenuSeparator />}
        {!cerrado && esPrueba && <DropdownMenuItem onClick={terminarPrueba} className="min-h-11"><Icon name="check" size={15} /> Terminar la prueba</DropdownMenuItem>}
        {!cerrado && !esPrueba && platillos > 1 && (
          <DropdownMenuItem onClick={() => setAnular('elegir')} className="min-h-11"><Icon name="minus" size={15} /> Anular un platillo</DropdownMenuItem>
        )}
        {!cerrado && !esPrueba && (
          <DropdownMenuItem onClick={() => setAnular('pedido')} variant="destructive" className="min-h-11"><Icon name="x" size={15} /> Anular pedido</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  /* Lo que salió mal se ve siempre, con su remedio al lado. */
  const avisos = (
    <>
      {fallos.map((f) => (
        <div key={f.stationId} className={css.fallo} role="alert">
          <Icon name="alertCircle" size={16} /><span>{f.stationName}: no imprimió</span>
          <button type="button" onClick={() => copiarComanda(f.stationId || undefined, f.stationName)} disabled={printing !== null}>
            {printing === 'kitchen' ? 'Enviando…' : 'Reintentar'}
          </button>
        </div>
      ))}
      {resumen?.avisoFallido && (
        <div className={css.fallo}>
          <Icon name="alertCircle" size={16} /><span>No le llegó un aviso al cliente</span>
          <button type="button" onClick={() => onHistorial(order.id)}>Ver</button>
        </div>
      )}
      {aviso && <p className={`note ${aviso.ok ? 'note-ok' : 'note-danger'}`} role="status">{aviso.text}</p>}
    </>
  );
  const hayAvisos = fallos.length > 0 || !!resumen?.avisoFallido || !!aviso;

  const cuerpo = (
    <>
      {order.order_type === 'DELIVERY' && order.address && (
        <p className={css.dato}><Icon name="mapPin" size={15} />
          <span>{order.address}
            {order.delivery_lat && order.delivery_lng && (
              <button type="button" onClick={() => setMapa((v) => !v)} aria-expanded={mapa}>{mapa ? 'Ocultar mapa' : 'Ver mapa'}</button>
            )}
          </span>
        </p>
      )}
      {mapa && order.delivery_lat && order.delivery_lng && <OrderLocationMap lat={order.delivery_lat} lng={order.delivery_lng} />}
      {order.notes && <p className={css.nota}>{order.notes}</p>}

      <ul className={css.lineas}>
        {(porPersona(lineas, (l) => l.item.persona) ?? [{ persona: null, items: lineas }]).map((g) => [
          g.persona && <li key={`p-${g.persona}`} data-persona>{g.persona}</li>,
          ...g.items.map(({ item, quedan: q, anuladas, precio }) => (
          <li key={item.id} data-anulada={q === 0 || undefined}>
            <b>{q || item.quantity}×</b>
            <span>
              {item.name_snapshot}
              {!!item.options_snapshot?.length && <small>{opcionesDe(item.options_snapshot)}</small>}
              {item.note && <em>{item.note}</em>}
              {anuladas > 0 && <small data-mal>{q === 0 ? 'Anulado' : `${anuladas} anulado${anuladas === 1 ? '' : 's'}`}</small>}
            </span>
            <i>{money(precio)}</i>
          </li>
          )),
        ])}
        {extras.map(([texto, monto]) => (
          <li key={texto} data-extra><b /><span>{texto}</span><i>{monto < 0 ? `−${money(-monto)}` : money(monto)}</i></li>
        ))}
      </ul>
      {order.sorpresa && <p className={css.dato}><Icon name="gift" size={15} /><span><strong>Regalo de la casa:</strong> {order.sorpresa}</span></p>}

      {drivers.length > 0 && order.order_type === 'DELIVERY' && order.status !== 'NEW' && order.status !== 'DELIVERED' && order.status !== 'CANCEL' && (
        <AsignarRepartidor restaurantId={restaurantId} orderId={order.id} driverId={order.driver_id ?? null} drivers={drivers} online={online} />
      )}

      <div className={css.total}>
        <span>{pagado ? <mark>Pagado</mark> : 'Total'}</span>
        <strong>{money(total)}</strong>
      </div>
      {/* Que no esté cobrado es lo normal mientras se prepara: no se anuncia. */}
      {!pagado && cobro !== 'Sin cobro registrado' && <p className={css.pago}>{cobro}{resumen && resumen.cobrado > 0 && ` · faltan ${money(porCobrar)}`}</p>}
      {formaDePago && order.status !== 'CANCEL' && <p className={css.pago}>{formaDePago}</p>}
      {conTelefono && order.status !== 'CANCEL' && (
        <a className={css.telefono} href={`tel:${order.customer_phone}`}><Icon name="phone" size={15} /> {order.customer_phone}</a>
      )}
    </>
  );

  const sub = (
    <p className={css.sub}>
      <span title={quien.tipo}><Icon name={quien.icono} size={14} /><span className="sr-only">{quien.tipo}</span></span>
      {detalle.length > 0 && <span>{detalle.join(' · ')}</span>}
      <button type="button" className="tap44" onClick={() => onHistorial(order.id)} aria-label={`Historial de ${numero}`}>{numero}</button>
      {esPrueba && <span className="chip chip-info">Prueba</span>}
      {order.synced_from_hub && <span className="chip chip-warn" title="Se tomó sin internet y se sincronizó al volver la señal.">Sin conexión</span>}
    </p>
  );

  const hojas = (
    <>
      {hojaCobro && (
        <CobroPedido
          restaurantId={restaurantId}
          orderId={order.id}
          numero={numero}
          saldo={porCobrar}
          metodoIndicado={order.payment_method}
          pagaCon={order.cash_amount != null ? Number(order.cash_amount) : null}
          entregar={hojaCobro === 'entregar' ? entregarDesdeCobro : undefined}
          money={money}
          onClose={() => setHojaCobro(null)}
          onListo={(texto, vuelto) => {
            setHojaCobro(null);
            /* En el aviso del panel y no en la tarjeta: al entregarse, el
               pedido sale de la columna y se llevaba el vuelto con él. */
            const mal = texto.includes('No se');
            toast({
              title: vuelto ? `Entrega ${vuelto} de vuelto` : texto,
              description: vuelto ? texto : undefined,
              type: mal ? 'error' : 'success',
              timeout: mal ? 0 : vuelto ? 10_000 : undefined,
            });
            onCambios();
          }}
        />
      )}
      {anular === 'elegir' && (
        <Dialog open onOpenChange={(v) => { if (!v) setAnular(null); }}>
          <DialogContent>
            <DialogTitle>Anular un platillo</DialogTitle>
            <DialogDescription>{quien.titulo} · {numero}</DialogDescription>
            <ul className={css.elegir}>
              {lineas.filter((l) => l.quedan > 0).map(({ item, quedan: q }) => (
                <li key={item.id}>
                  <button type="button" onClick={() => setAnular({ id: item.id, name: item.name_snapshot, remainingQty: q })}>
                    <b>{q}×</b><span>{item.name_snapshot}</span><Icon name="chevronRight" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      )}
      {anular && anular !== 'elegir' && (
        <VoidOrderDialog
          orderId={order.id}
          orderStatus={order.status}
          version={order.updated_at}
          cobro={resumen && resumen.movimientos > 0 ? money(resumen.cobrado) : undefined}
          item={anular === 'pedido' ? null : anular}
          onClose={() => setAnular(null)}
          onDone={() => { setAnular(null); onCambios(); }}
        />
      )}
    </>
  );

  const raiz = {
    id: `pedido-${order.id}`,
    'aria-label': `Pedido ${numero}`,
    'data-estado': order.status,
    'data-tarde': tiempo?.nivel === 'tarde' || undefined,
  };

  if (compacto) {
    return (
      <article {...raiz} className={`adm-pedido ${css.tk}`} data-fila>
        <div className={css.fila}>
          <button type="button" className={css.filaTexto} aria-expanded={abierto} onClick={() => onAbrir?.(abierto ? null : order.id)}>
            <b>{quien.titulo}</b>
            <span>
              {relojVisible}
              <small>{[cerrado ? `${STATUS_LABEL[order.status]} · ${hora}` : null, `${platillos} ${platillos === 1 ? 'platillo' : 'platillos'}`, money(total)].filter(Boolean).join(' · ')}</small>
            </span>
          </button>
          {principal}
        </div>
        {hayAvisos && <div className={css.cuerpo}>{avisos}</div>}
        {abierto && <div className={css.cuerpo}>{sub}{cuerpo}<footer className={css.pie}>
          <button type="button" className="pase-boton" onClick={imprimirRecibo} disabled={printing !== null}>{printing === 'receipt' ? 'Enviando…' : 'Imprimir recibo'}</button>{menu}
        </footer></div>}
        {hojas}
      </article>
    );
  }

  return (
    <article {...raiz} className={`adm-pedido ${css.tk}`}>
      <header className={css.cabeza}>
        <div><h3>{quien.titulo}</h3>{sub}</div>
        {relojVisible}
      </header>
      {tiempo && (
        <div className={css.edad} data-nivel={tiempo.nivel} aria-hidden><i style={{ width: `${Math.min(tiempo.proporcion, 1) * 100}%` }} /></div>
      )}
      <div className={css.cuerpo}>
        {avisos}
        {cuerpo}
        <footer className={css.pie}>{principal}{menu}</footer>
      </div>
      {hojas}
    </article>
  );
}
