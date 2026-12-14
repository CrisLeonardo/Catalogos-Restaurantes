'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { syncRealtimeAuth } from '@/lib/supabase/realtime-auth';
import OrderCard, { printKitchenTicket, type PanelCurrency } from '@/components/admin/order-card';
import { fmtCurrency } from '@/lib/money';
import { isKitchenAutoPrintEnabled, markKitchenPrinted } from '@/lib/printing';
import { Icon } from '@/components/icons';
import { getOrdersPdfData, exportOrdersXlsx, updateOrderStatus } from '@/lib/actions/orders';
import { createDoc, drawPdfHeader, brandedAutoTable, finalizePdf } from '@/lib/documents/pdf';
import { formatDocMoney, longDate } from '@/lib/documents/format';
import type { TicketFormat } from '@/lib/escpos';
import { Card } from '@/components/ui/card';
import { useToastManager } from '@/components/ui/toast';
import type { OrderWithItems } from '@/lib/db/orders';
import type { TimesData } from '@/components/admin/times-widget';
import ExportMenu from '@/components/admin/export-menu';
import type { Order } from '@/types';
import PedidoHistorial from '@/components/admin/pedido-historial';
import { incidenciasDePedido, type ResumenPedidoVivo } from '@/lib/pedidos-en-vivo';
import { shortOrderNumber } from '@/lib/order-number';
import styles from './pedidos-en-vivo.module.css';
import { esDeMesaSinConfirmar } from '@/lib/pedido/mesa-qr';
import { enEspera, etiquetaDia, faltaPara, hora12 } from '@/lib/programados';
import { aceptarProgramado } from '@/lib/actions/programados';
import Riel from '@/components/pase/riel';
import type { IntentoPedido } from '@/lib/actions/orders';
import type { OrderStatus } from '@/types';
import {
  avancesResueltos, conAvances, esSoloCambioDeEstado, ESPERA_DESHACER_MS, type AvanceDiferido,
} from '@/lib/pedido/avances-diferidos';

/* Lo único que se toma de un evento en vivo que solo cambia el estado: el
   evento no trae los platos y una columna larga puede llegar sin valor. */
const CAMPOS_DE_ESTADO = [
  'status', 'updated_at', 'accepted_at', 'ready_at', 'served_at', 'delivered_at', 'cancelled_at',
  'cocina_salida_at', 'programado_aceptado_at',
] as const;
const CERRADO = new Set<string>(['DELIVERED', 'CANCEL']);

/** Tipo de servicio tal como lo guarda la tabla `orders` (no confundir con el
 *  `OrderType` en minúsculas de la configuración del tema). */
type ServiceType = Order['order_type'];

interface Props {
  activeOrders:   OrderWithItems[];
  closedToday:    OrderWithItems[];
  restaurantId:   string;
  restaurantName: string;
  /** Pedidos de hoy (día de negocio). */
  pedidosHoy:     number;
  /** «Nuevo pedido»: Tomar pedido, o null si esta persona no puede abrirlo. */
  nuevoPedidoHref?: string | null;
  /** null cuando hoy no hubo pedidos cerrados suficientes para medir. */
  times?:         TimesData | null;
  /** Con qué comparar el día. null si no hay días iguales anteriores. */
  currency:       PanelCurrency;
  timezone:       string;
  /** Umbrales del semáforo de cocina (Personalización → Cocina). */
  kitchenYellowMin?: number;
  kitchenRedMin?:    number;
  /** El restaurante usa el Agente Leogin para cocina / caja (evita doble impresión). */
  agentKitchen?:      boolean;
  agentReceipt?:      boolean;
  /** Estaciones que no lograron imprimir, por id de pedido (M-07). */
  fallosDeImpresion: Record<string, { stationId: string; stationName: string }[]>;
  autoConfirmEnabled?: boolean;
  autoConfirmMinutes?: number;
  /** Repartidores activos, para asignar entregas (Fase 2). Lista vacía = el
   *  restaurante no usa reparto propio y no se muestra el selector. */
  drivers?: { id: string; nombre: string }[];
  resumenPorPedido: Record<string, ResumenPedidoVivo>;
  /** Ancho de ventana de este aparato (cookie), para pintar ya plegado o no. */
  anchoInicial?: number;
  /** Quien prepara también entrega (Ajustes › Pedidos y cobro). */
  saltarListo?: boolean;
  /** Hay pantalla en la cocina (Ajustes › Pedidos y cobro). */
  cocinaConPantalla?: boolean;
  leidoEn: string;
  lecturaIncompleta: boolean;
}

/* El sonido y el aviso visual de "pedido nuevo" ya NO viven aquí: los maneja
   NewOrdersAlert (components/admin/new-orders-alert.tsx), montado en el
   AdminShell y por tanto presente en todo el panel. Este componente sonaba en
   /admin/pedidos y notifications.tsx en el resto de pantallas, cada uno con su
   propio freno de ráfagas — dos dueños del mismo evento que podían encimarse.
   Ahora hay un solo dueño, con dedup por id de pedido y entre pestañas. Aquí
   solo queda refrescar los datos y programar la auto-confirmación. */

/** Formatea un monto con la moneda REAL del restaurante (no "Q" fijo). */
export const fmtMoney = fmtCurrency;

export default function OrdersPanel(props: Props) {
  return <OrdersPanelInner {...props} />;
}

/* ── Etapas del tablero ───────────────────────────────────────
   El tablero se lee de izquierda a derecha como avanza el servicio, y cada
   etapa dice qué hay que HACER con lo que tiene dentro. Antes era una sola
   rejilla de "En curso" mezclando pedidos recién entrados con pedidos ya
   listos esperando a que alguien los llevara: para saber qué atender había
   que leer tarjeta por tarjeta. */

type StageId = 'nuevos' | 'cocina' | 'listos';

const STAGES: { id: StageId; title: string; hint: string; statuses: string[] }[] = [
  /* Los mismos tres nombres que la pantalla de Cocina (2026-12-12): antes
     un mismo pedido estaba «Por enviar a cocina» aquí y «Por aceptar» allá. */
  { id: 'nuevos', title: 'Nuevos',    hint: 'Revísalos y mándalos a cocina', statuses: ['NEW'] },
  { id: 'cocina', title: 'En cocina', hint: 'Preparándose ahora',            statuses: ['PREP'] },
  { id: 'listos', title: 'Listos',    hint: 'Sácalos ya: se enfrían',        statuses: ['READY', 'TRANSIT'] },
];

const TYPE_FILTERS: { id: 'ALL' | ServiceType; label: string; icon: string }[] = [
  { id: 'ALL',      label: 'Todos',       icon: 'list' },
  { id: 'DINE_IN',  label: 'Comer en local', icon: 'utensils' },
  { id: 'PICKUP',   label: 'Para llevar', icon: 'bag' },
  { id: 'DELIVERY', label: 'A domicilio', icon: 'truck' },
];

function OrdersPanelInner({
  activeOrders: activosNuevos, closedToday: cerradosNuevos, restaurantId, restaurantName, pedidosHoy, nuevoPedidoHref = null, times, currency, timezone,
  kitchenYellowMin = 10, kitchenRedMin = 20,
  agentKitchen = false, agentReceipt = false,
  fallosDeImpresion: fallosNuevos,
  autoConfirmEnabled = false, autoConfirmMinutes = 1,
  drivers = [],
  resumenPorPedido: resumenNuevo, leidoEn: nuevaHora, lecturaIncompleta,
  saltarListo = false, cocinaConPantalla = true, anchoInicial = 1440,
}: Props) {
  const router = useRouter();
  /* Tecla N: «Nuevo pedido», salvo escribiendo o con una hoja abierta. */
  useEffect(() => {
    if (!nuevoPedidoHref) return;
    const destino = nuevoPedidoHref;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'n' && e.key !== 'N') return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      router.push(destino);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nuevoPedidoHref, router]);
  const toastManager = useToastManager();
  const lectura = useMemo(() => ({ activeOrders: activosNuevos, closedToday: cerradosNuevos,
    fallosDeImpresion: fallosNuevos, resumenPorPedido: resumenNuevo, leidoEn: nuevaHora,
  }), [activosNuevos, cerradosNuevos, fallosNuevos, resumenNuevo, nuevaHora]);
  const [ultimaLectura, setUltimaLectura] = useState(lectura);
  useEffect(() => {
    if (lecturaIncompleta) return;
    const guardar = setTimeout(() => setUltimaLectura(lectura), 0);
    return () => clearTimeout(guardar);
  }, [lectura, lecturaIncompleta]);
  const { activeOrders: activosLeidos, closedToday: cerradosLeidos, fallosDeImpresion, resumenPorPedido, leidoEn } = lecturaIncompleta ? ultimaLectura : lectura;

  /* Cambios de estado que llegaron en vivo (auditoría 12-dic, P0-2): se
     aplican sobre la comanda que ya se tiene en lugar de volver a leer la
     pantalla entera —medido: 30 peticiones por toque—. La lectura del
     servidor manda en cuanto trae algo igual o más nuevo. */
  const [parches, setParches] = useState<Record<string, Partial<Order> & { updated_at: string }>>({});
  const { activeOrders, closedToday } = useMemo(() => {
    const ids = Object.keys(parches);
    if (!ids.length) return { activeOrders: activosLeidos, closedToday: cerradosLeidos };
    const activos: OrderWithItems[] = [];
    const cerrados: OrderWithItems[] = [];
    const movidos: OrderWithItems[] = [];
    const aplicar = (o: OrderWithItems) => {
      const p = parches[o.id];
      return p && Date.parse(p.updated_at) > Date.parse(o.updated_at) ? { ...o, ...p } as OrderWithItems : o;
    };
    for (const o of activosLeidos) {
      const v = aplicar(o);
      if (CERRADO.has(v.status)) movidos.push(v); else activos.push(v);
    }
    for (const o of cerradosLeidos) cerrados.push(aplicar(o));
    return { activeOrders: activos, closedToday: movidos.length ? [...movidos, ...cerrados] : cerrados };
  }, [activosLeidos, cerradosLeidos, parches]);
  /* Lo que la lectura ya alcanzó, fuera. */
  useEffect(() => {
    const leidos = new Map([...activosLeidos, ...cerradosLeidos].map((o) => [o.id, o.updated_at]));
    const t = setTimeout(() => setParches((p) => {
      const viejos = Object.keys(p).filter((id) => { const u = leidos.get(id); return u === undefined || Date.parse(u) >= Date.parse(p[id].updated_at); });
      if (!viejos.length) return p;
      const sig = { ...p };
      for (const id of viejos) delete sig[id];
      return sig;
    }), 0);
    return () => clearTimeout(t);
  }, [activosLeidos, cerradosLeidos]);
  const pedidosRef = useRef(new Map<string, OrderWithItems>());
  useEffect(() => {
    pedidosRef.current = new Map([...activeOrders, ...closedToday].map((o) => [o.id, o]));
  }, [activeOrders, closedToday]);

  const ticketFormat: TicketFormat = useMemo(
    () => ({ timezone, locale: currency.locale || 'es-GT' }),
    [timezone, currency.locale],
  );

  // Reloj compartido: UN intervalo para todas las tarjetas (no uno por tarjeta).
  // Arranca con la hora de la lectura del servidor: servidor y primer render
  // pintan lo mismo y el riel, la barra de edad y las incidencias ya están
  // en el primer pintado (antes aparecían después y empujaban el tablero,
  // auditoría 12-dic, P0-5).
  const [now, setNow] = useState<number | null>(() => Date.parse(nuevaHora));
  useEffect(() => {
    const t0 = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => { clearTimeout(t0); clearInterval(id); };
  }, []);

  const [typeFilter, setTypeFilter] = useState<'ALL' | ServiceType>('ALL');
  const [showClosed, setShowClosed] = useState(false);
  const [pedidoAbierto, setPedidoAbierto] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  /* «Conectando» no pinta nada: antes arrancaba en «Actualización de
     respaldo · Sin incidencias» y al segundo cambiaba (P0-5). */
  const [conexion, setConexion] = useState<'conectando' | 'viva' | 'respaldo'>('conectando');
  const enVivo = conexion === 'viva';
  useEffect(() => {
    const t = setTimeout(() => setConexion((c) => (c === 'conectando' ? 'respaldo' : c)), 10_000);
    return () => clearTimeout(t);
  }, []);
  const enVivoRef = useRef(false);
  useEffect(() => { enVivoRef.current = enVivo; }, [enVivo]);
  const [conflicto, setConflicto] = useState('');
  const [aceptando, setAceptando] = useState<ReadonlySet<string>>(() => new Set());

  // Coalescer de router.refresh() (mismo patrón que admin/notifications.tsx):
  // en una ráfaga (15 pedidos sincronizando de golpe al volver la señal, o
  // sus 15 auto-confirmaciones venciendo juntas un minuto después) cada
  // evento disparaba un re-render COMPLETO del server component — el panel
  // se congelaba justo en el momento de mayor presión. Máximo un refresh
  // cada 2.5 s; el último evento de la ráfaga siempre queda cubierto.
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRefresh  = useRef(0);
  const refreshSoon = useCallback(() => {
    if (refreshTimer.current) return;
    const wait = Math.max(0, 2500 - (Date.now() - lastRefresh.current));
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      if (!navigator.onLine) return;
      lastRefresh.current = Date.now();
      router.refresh();
    }, wait);
  }, [router]);
  useEffect(() => {
    function red() { setOnline(navigator.onLine); if (navigator.onLine) refreshSoon(); }
    const inicial = setTimeout(red, 0);
    /* Respaldo, no mecanismo (auditoría 28-nov, PERF-01): con Realtime vivo
       el tablero se refrescaba igual cada 25 s —router.refresh() más el
       re-prefetch de cada enlace visible, ~18 peticiones por minuto por
       aparato—. Ahora: cada 25 s solo sin canal, y con canal cada 2 min, y
       nunca con la pestaña oculta. */
    let tick = 0;
    const respaldo = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      tick += 1;
      if (!enVivoRef.current || tick % 5 === 0) refreshSoon();
    }, 25_000);
    window.addEventListener('online', red);
    window.addEventListener('offline', red);
    return () => {
      clearTimeout(inicial);
      clearInterval(respaldo);
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
      window.removeEventListener('online', red);
      window.removeEventListener('offline', red);
    };
  }, [refreshSoon]);

  /* Reloj de los programados (209): cada 30 s se vuelve a pintar para que
     el que llegó a su hora salga de «Programados» y entre al tablero. */
  const [reloj, setReloj] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setReloj(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // ── Auto-confirm timers ────────────────────────────────────────
  const autoTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const autoConfirmEnabledRef = useRef(autoConfirmEnabled);
  const autoConfirmMinutesRef = useRef(autoConfirmMinutes);
  useEffect(() => { autoConfirmEnabledRef.current = autoConfirmEnabled; }, [autoConfirmEnabled]);
  useEffect(() => { autoConfirmMinutesRef.current = autoConfirmMinutes; }, [autoConfirmMinutes]);

  const cancelAutoConfirm = useCallback((orderId: string) => {
    const t = autoTimers.current.get(orderId);
    if (t) { clearTimeout(t); autoTimers.current.delete(orderId); }
  }, []);

  const scheduleAutoConfirm = useCallback((order: Order) => {
    if (!autoConfirmEnabledRef.current || autoTimers.current.has(order.id)) return;
    /* Un pedido de mesa por QR lo confirma siempre una persona (MENU-07). */
    if (esDeMesaSinConfirmar(order)) return;
    /* Un programado que espera su hora (209) no se manda a cocina: con la
       confirmación automática se ACEPTA y pasa solo a su hora. */
    const programado = enEspera(order, new Date());
    if (programado && order.programado_aceptado_at) return;
    const elapsed = Date.now() - new Date(order.created_at).getTime();
    const delay   = Math.max(0, autoConfirmMinutesRef.current * 60_000 - elapsed);
    const intento = { id: crypto.randomUUID(), estado: order.status, version: order.updated_at };
    autoTimers.current.set(order.id, setTimeout(async () => {
      try {
        if (navigator.onLine && autoConfirmEnabledRef.current) {
          const resultado = programado ? await aceptarProgramado(order.id) : await updateOrderStatus(order.id, 'PREP', intento);
          if (!resultado.error) refreshSoon();
        }
      } catch { /* La próxima lectura recupera el estado vigente. */ }
      finally { autoTimers.current.delete(order.id); }
    }, delay));
  }, [refreshSoon]);

  // Programar para pedidos NEW que ya llegaron al montar el panel.
  useEffect(() => {
    if (autoConfirmEnabled && online && !lecturaIncompleta) activeOrders.filter((o) => o.status === 'NEW').forEach(scheduleAutoConfirm);
  }, [activeOrders, autoConfirmEnabled, online, lecturaIncompleta, scheduleAutoConfirm]);
  useEffect(() => {
    const timers = autoTimers.current;
    return () => { timers.forEach(clearTimeout); timers.clear(); };
  }, []);
  /* ── Comanda por navegador (Web USB), para locales sin Agente ───────────
     Antes la disparaba el botón "Confirmar" de la tarjeta. Eso dejaba fuera
     todo pedido que entrara a cocina por otra vía: el que toma un mesero (que
     ya nace enviado a cocina), el que confirma la pantalla de cocina y el que
     sincroniza la cola offline. Ahora el disparador es el HECHO —"este pedido
     está en cocina"— y no un botón concreto. Una sola vez por pedido y por
     dispositivo (markKitchenPrinted). */
  const printedSweep = useRef(false);
  useEffect(() => {
    if (agentKitchen) return;              // lo imprime el Agente en el servidor
    if (!isKitchenAutoPrintEnabled()) return; // este dispositivo no imprime cocina
    const inKitchen = activeOrders.filter((o) => o.status === 'PREP');

    if (!printedSweep.current) {
      // Primera pasada tras abrir/recargar la pantalla: lo que ya llevaba rato
      // en cocina es historial y su papel ya salió — se marca como impreso sin
      // imprimir, o abrir el panel escupiría una pila de comandas viejas. Solo
      // se imprime lo que acaba de entrar (menos de 2 minutos).
      printedSweep.current = true;
      const RECIENTE_MS = 2 * 60_000;
      inKitchen.forEach((o) => {
        const firedAt = new Date(o.accepted_at ?? o.created_at).getTime();
        if (Date.now() - firedAt > RECIENTE_MS) markKitchenPrinted(o.id);
      });
    }

    inKitchen.forEach((o) => printKitchenTicket(o, restaurantName, ticketFormat));
  }, [activeOrders, agentKitchen, restaurantName, ticketFormat]);

  /* «Enviar todos a cocina» (auditoría 28-nov, PED-02): con ocho pedidos
     nuevos eran ocho toques y ocho scrolls. Mismo intento idempotente que
     la confirmación automática. */
  const [enviandoTodos, startEnviarTodos] = useTransition();
  const [errorTodos, setErrorTodos] = useState<string | null>(null);
  function enviarTodosACocina(pedidos: Order[]) {
    setErrorTodos(null);
    startEnviarTodos(async () => {
      let fallidos = 0;
      for (const order of pedidos) {
        const intento = { id: crypto.randomUUID(), estado: order.status, version: order.updated_at };
        try {
          const r = await updateOrderStatus(order.id, 'PREP', intento);
          if (r.error) fallidos += 1;
        } catch { fallidos += 1; }
      }
      if (fallidos) setErrorTodos(`${fallidos} ${fallidos === 1 ? 'pedido no se pudo enviar' : 'pedidos no se pudieron enviar'}. Revisa cada uno.`);
      refreshSoon();
    });
  }
  /* ── Avances con «Deshacer» (EH-09 + auditoría 12-dic, P0-1) ─────────
     La comanda se pinta YA en su columna nueva y el servidor se entera a
     los 4 s; deshecho antes, no salió nada. La espera vive aquí y no en la
     tarjeta porque al cambiar de columna la tarjeta se vuelve a montar. */
  const [avances, setAvances] = useState<Record<string, AvanceDiferido>>({});
  const avancesRef = useRef(avances);
  useEffect(() => { avancesRef.current = avances; }, [avances]);
  const colaAvances = useRef(new Map<string, { destino: OrderStatus; intento: IntentoPedido; timer: ReturnType<typeof setTimeout> }>());

  const soltarAvance = useCallback((id: string) => {
    setAvances((a) => { if (!a[id]) return a; const sig = { ...a }; delete sig[id]; return sig; });
  }, []);

  const enviarAvance = useCallback((id: string) => {
    const p = colaAvances.current.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    colaAvances.current.delete(id);
    setAvances((a) => (a[id] ? { ...a, [id]: { ...a[id], enviadoEn: Date.now() } } : a));
    // La comanda por navegador NO se dispara aquí: la imprime el efecto de
    // arriba al ver que el pedido entró a cocina, venga de donde venga.
    const fallo = (texto: string) => { setConflicto(texto); soltarAvance(id); refreshSoon(); };
    updateOrderStatus(id, p.destino, p.intento).then((res) => {
      if (res.error) { fallo(res.error); return; }
      /* Con el canal vivo, el propio evento confirma el cambio sin volver a
         leer la pantalla. Sin canal, o si el evento se pierde, una lectura. */
      if (!enVivoRef.current) refreshSoon();
      else setTimeout(() => { if (avancesRef.current[id]) refreshSoon(); }, 3000);
    }).catch(() => fallo('Se perdió la respuesta. Revisa el estado. Si la acción sigue disponible, vuelve a pulsarla para recuperar el resultado.'));
  }, [refreshSoon, soltarAvance]);

  const avanzar = useCallback((order: OrderWithItems, destino: OrderStatus, intento: IntentoPedido) => {
    if (colaAvances.current.has(order.id) || avancesRef.current[order.id]) return;
    const timer = setTimeout(() => enviarAvance(order.id), ESPERA_DESHACER_MS);
    colaAvances.current.set(order.id, { destino, intento, timer });
    setAvances((a) => ({ ...a, [order.id]: { desde: order.status, destino, vence: Date.now() + ESPERA_DESHACER_MS, enviadoEn: null } }));
  }, [enviarAvance]);

  const deshacer = useCallback((id: string) => {
    const p = colaAvances.current.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    colaAvances.current.delete(id);
    soltarAvance(id);
  }, [soltarAvance]);

  /* Si se cierra la pantalla con algo en espera, sale ya: era lo que se quiso. */
  useEffect(() => {
    const pendientes = colaAvances.current;
    const vaciar = () => {
      pendientes.forEach((p, id) => {
        clearTimeout(p.timer);
        void updateOrderStatus(id, p.destino, p.intento).catch(() => {});
      });
      pendientes.clear();
    };
    window.addEventListener('pagehide', vaciar);
    return () => { window.removeEventListener('pagehide', vaciar); vaciar(); };
  }, []);

  /* El avance confirmado (o que otra pantalla adelantó) deja de pintarse. */
  useEffect(() => {
    if (!Object.keys(avances).length) return;
    const estados = new Map([...activeOrders, ...closedToday].map((o) => [o.id, o.status]));
    const revisar = () => {
      const listos = avancesResueltos(avancesRef.current, (id) => estados.get(id), Date.now());
      if (listos.length) setAvances((a) => { const sig = { ...a }; for (const id of listos) delete sig[id]; return sig; });
    };
    const t = setTimeout(revisar, 0);
    const id = setInterval(revisar, 5000);
    return () => { clearTimeout(t); clearInterval(id); };
  }, [avances, activeOrders, closedToday]);

  const [isExportingXls, startExportXls] = useTransition();
  const [isExportingPdf, startExportPdf] = useTransition();

  const showToast = useCallback((msg: string, type: 'error' | 'success' | 'info' = 'info') => {
    toastManager.add({ title: msg, type });
  }, [toastManager]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;

    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 2000;
    // RLS filtra los eventos por usuario: sin el JWT de la sesión en el
    // canal realtime no llega NADA, y ese JWT debe refrescarse o caduca
    // a la hora (ver lib/supabase/realtime-auth.ts).
    const { ready, stop: stopAuthSync } = syncRealtimeAuth(supabase);

    function connect() {
      // Guarda contra re-entradas: unsubscribe()/removeChannel() puede disparar
      // el mismo callback de status de forma síncrona (p. ej. pasa a 'CLOSED'
      // en la misma pila que lo originó) — sin este freno, se llamaría a sí
      // mismo indefinidamente hasta reventar el stack ("Maximum call stack
      // size exceeded"). Ver admin/notifications.tsx.
      let closing = false;
      // Topic único por montaje (ver admin/notifications.tsx).
      const ch = supabase
        .channel(`orders-${restaurantId}-${crypto.randomUUID().slice(0, 8)}`)
        .on(
          'postgres_changes',
          // Filtrado por restaurante en el servidor (auditoría 12-dic, P1-4);
          // el handler lo vuelve a comprobar.
          { event: 'INSERT', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` },
          (payload) => {
            const newOrder = payload.new as Order;
            if (newOrder.restaurant_id !== restaurantId) return;
            // Sin chime ni toast: NewOrdersAlert ya muestra una tarjeta
            // persistente y suena una sola vez por pedido.
            if (newOrder.status === 'NEW') scheduleAutoConfirm(newOrder);
            refreshSoon();
          },
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restaurantId}` },
          (payload) => {
            const updated = payload.new as Order;
            if (updated.restaurant_id !== restaurantId) return;
            // Si el pedido ya no está en NEW, cancelar su timer de auto-confirm.
            if (updated.status !== 'NEW') cancelAutoConfirm(updated.id);
            const local = pedidosRef.current.get(updated.id);
            if (local && updated.updated_at && esSoloCambioDeEstado(local, updated)) {
              const parche: Partial<Order> & { updated_at: string } = { updated_at: updated.updated_at };
              for (const k of CAMPOS_DE_ESTADO) if (k in updated) (parche as Record<string, unknown>)[k] = updated[k];
              setParches((p) => ({ ...p, [updated.id]: parche }));
              return;
            }
            refreshSoon();
          },
        )
        .subscribe((status) => {
          if (cancelled || closing) return;
          if (status === 'SUBSCRIBED') { retryDelay = 2000; setConexion('viva'); refreshSoon(); return; }
          // Sin reintento el canal puede quedar muerto en silencio (red
          // inestable, laptop en suspensión) hasta recargar la página
          // (ver admin/notifications.tsx). Backoff exponencial, máx 30s.
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setConexion('respaldo');
            closing = true;
            supabase.removeChannel(ch);
            retryTimer = setTimeout(() => { if (!cancelled) connect(); }, retryDelay);
            retryDelay = Math.min(retryDelay * 2, 30_000);
          }
        });
      channel = ch;
    }

    (async () => {
      await ready;
      if (cancelled) return;
      connect();
    })();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (channel) supabase.removeChannel(channel);
      stopAuthSync();
    };
  }, [restaurantId, refreshSoon, scheduleAutoConfirm, cancelAutoConfirm]);

  function downloadExcel() {
    startExportXls(async () => {
      const res = await exportOrdersXlsx(restaurantId, 30);
      if (res.error || !res.xlsx) { showToast(res.error ?? 'No se pudo exportar.', 'error'); return; }
      const binary = atob(res.xlsx);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename ?? 'pedidos.xlsx';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Excel descargado', 'success');
    });
  }

  function downloadPdf() {
    startExportPdf(async () => {
      const res = await getOrdersPdfData(restaurantId, 30);
      if ('error' in res) { showToast(res.error, 'error'); return; }
      const { rows, branding, filename } = res;

      const doc = await createDoc({ format: 'a4', orientation: 'l' });
      const y = await drawPdfHeader(doc, {
        branding,
        title: 'Listado de pedidos',
        subtitle: `Últimos 30 días · ${rows.length} pedido${rows.length === 1 ? '' : 's'}`,
      });

      await brandedAutoTable(doc, branding, {
        startY: y,
        head: [['Número', 'Fecha', 'Hora', 'Cliente', 'Teléfono', 'Tipo', 'Estado', 'Platillos', 'Subtotal', 'Envío', 'Total', 'Notas']],
        body: rows.map((r) => [
          r.orderNumber, r.date, r.time, r.customerName, r.customerPhone, r.orderType, r.status, r.items,
          formatDocMoney(r.subtotal, branding), formatDocMoney(r.deliveryFee, branding), formatDocMoney(r.total, branding), r.notes,
        ]),
        styles: { fontSize: 7.5, cellPadding: 1.6 },
        columnStyles: { 8: { halign: 'right' }, 9: { halign: 'right' }, 10: { halign: 'right' } },
      });

      finalizePdf(doc, { branding, generatedAtLabel: longDate(new Date().toISOString()) });
      doc.save(`${filename}.pdf`);
      showToast('PDF descargado', 'success');
    });
  }

  const mostrados = conAvances(activeOrders, avances);
  const visibleActive = typeFilter === 'ALL'
    ? mostrados
    : mostrados.filter((o) => o.order_type === typeFilter);
  /* Programados que esperan su hora (209): fuera del tablero, en su propio
     grupo arriba. A su hora pasan solos al tablero (el reloj vuelve a
     pintar; el paso a cocina lo hace el panel o la PC del local). */
  const ahoraTablero = new Date(reloj);
  const programados = visibleActive
    .filter((o) => enEspera(o, ahoraTablero))
    .sort((a, b) => String(a.programado_para).localeCompare(String(b.programado_para)));
  const enTablero = programados.length ? visibleActive.filter((o) => !enEspera(o, ahoraTablero)) : visibleActive;
  const visibleClosed = typeFilter === 'ALL'
    ? closedToday
    : closedToday.filter((o) => o.order_type === typeFilter);
  /* Entregar no es cobrar (26-nov): lo entregado con saldo cae en «Cerrados
     hoy», que va plegado. El encabezado lo dice para que no se olvide. */
  const cerradosPorCobrar = visibleClosed.filter((o) => o.status === 'DELIVERED' && o.order_type !== 'DINE_IN'
    && Number(o.total) - (resumenPorPedido[o.id]?.cobrado ?? 0) > 0.004).length;

  // SERVED es un limbo útil: el plato ya está en la mesa pero la cuenta sigue
  // abierta. No estorba en el tablero de etapas (no hay nada que hacer con él
  // hasta que el mesero cierre la mesa), pero tampoco está cerrado.
  const servedOpen = visibleActive.filter((o) => o.status === 'SERVED');

  /* PED-02 (maqueta del 29-nov): en teléfono y tablet, un renglón por
     pedido con su acción a la mano; al tocarlo se abre entero, uno a la vez.
     En la PC (1024 px o más) el tablero de tres columnas no cambia. */
  /* Empieza con el ancho que el servidor ya conoce (cookie del aparato):
     antes empezaba en «PC» y en el teléfono las tarjetas se plegaban
     después de pintar (P0-5). */
  const [compacto, setCompacto] = useState(anchoInicial < 1024);
  const [pedidoDesplegado, setPedidoDesplegado] = useState<string | null>(null);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023.98px)');
    const ver = () => setCompacto(mq.matches);
    ver();
    mq.addEventListener('change', ver);
    return () => mq.removeEventListener('change', ver);
  }, []);

  const cardProps = {
    compacto, abierto: false, onAbrir: setPedidoDesplegado,
    currency, restaurantName, ticketFormat, now,
    kitchenYellowMin, kitchenRedMin,
    agentKitchen, agentReceipt,
    fallosDeImpresion,
    drivers, restaurantId,
    resumenPorPedido,
    onHistorial: setPedidoAbierto,
    onCambios: refreshSoon,
    onAvanzar: avanzar,
    onDeshacer: deshacer,
    onError: setConflicto,
    online: online && !lecturaIncompleta,
    saltarListo, cocinaConPantalla,
  };

  const avanceDe = (id: string) => {
    const a = avances[id];
    if (!a) return {};
    return a.enviadoEn == null ? { espera: { destino: a.destino, vence: a.vence } } : { avanceEnCurso: true };
  };

  const todos = [...activeOrders, ...closedToday];
  const seleccionado = todos.find((o) => o.id === pedidoAbierto);
  const incidencias = todos.flatMap((o) => {
    const motivos = incidenciasDePedido(o, now, kitchenYellowMin, kitchenRedMin,
      !!fallosDeImpresion[o.id]?.length, !!resumenPorPedido[o.id]?.avisoFallido);
    return motivos.length ? [{ o, motivos }] : [];
  });
  const ocultas = incidencias.filter(({ o }) => (typeFilter !== 'ALL' && o.order_type !== typeFilter)
    || (!showClosed && (o.status === 'CANCEL' || o.status === 'DELIVERED'))).length;

  const estadoConexion: 'viva' | 'conectando' | 'aviso' = !online || lecturaIncompleta || conexion === 'respaldo'
    ? 'aviso' : conexion;
  const textoConexion = !online ? 'Sin conexión · última lectura' : lecturaIncompleta ? 'Lectura incompleta'
    : conexion === 'respaldo' ? 'Actualización de respaldo' : 'En vivo';
  const horaLectura = new Intl.DateTimeFormat(currency.locale || 'es-GT', {
    timeZone: timezone, hour: '2-digit', minute: '2-digit',
  }).format(new Date(leidoEn));

  const countByType = (t: 'ALL' | ServiceType) =>
    t === 'ALL' ? activeOrders.length : activeOrders.filter((o) => o.order_type === t).length;

  const exportar = (
    <ExportMenu onExcel={downloadExcel} onPdf={downloadPdf}
      busy={isExportingXls ? 'excel' : isExportingPdf ? 'pdf' : null} compact />
  );

  return (
    <>
      {/* NADA SATURADO (2026-11-10): cuando todo va bien esta pantalla no lo
          anuncia. La conexión es un punto en el renglón de datos (maqueta
          del 12-dic) y este bloque solo existe si un pedido necesita
          atención; el servidor ya lo sabe, así que no aparece ni se va
          después de pintar. El título lo dice la barra del panel. */}
      <h1 className="sr-only">Pedidos ahora</h1>
      {incidencias.length > 0 && <section className={styles.operacion} aria-label="Pedidos que requieren atención">
        <details className={styles.incidencias}>
          <summary><strong>{incidencias.length} {incidencias.length === 1 ? 'pedido requiere atención' : 'pedidos requieren atención'}</strong>
            {ocultas > 0 && <span>{ocultas} fuera de la vista actual</span>}
          </summary>
          <ul>{incidencias.map(({ o, motivos }) => <li key={o.id}>
            <button type="button" className={styles.accion} onClick={() => {
              if (typeFilter !== 'ALL' && typeFilter !== o.order_type) setTypeFilter(o.order_type);
              if (o.status === 'DELIVERED' || o.status === 'CANCEL') setShowClosed(true);
              setPedidoAbierto(o.id);
            }}>{shortOrderNumber(o.order_number)} · {o.customer_name}</button>
            <span>{motivos.join(' · ')}</span>
          </li>)}</ul>
        </details>
      </section>}
      {/* Lo único que queda de las cifras: un renglón. «En curso» ya lo dicen
          los contadores de los filtros y los listos suben arriba del tablero. */}
      <p className={styles.dato}>
        <span><strong>{pedidosHoy}</strong> {pedidosHoy === 1 ? 'pedido hoy' : 'pedidos hoy'}</span>
        {times && <span><strong>{times.avgTotal} min</strong> a la mesa</span>}
        {times && times.slow > 0 && <span data-aviso="1"><strong>{times.slow}</strong> pasaron de 30 min</span>}
        <span className={styles.datoHora}>
          <span className={styles.vivo} data-estado={estadoConexion} role="status">{textoConexion}</span>
          <span>{horaLectura}</span>
        </span>
      </p>
      {conflicto && <div className="note note-warn mb-4" role="status">
        <span>{conflicto}</span><button type="button" className={styles.accion} onClick={() => setConflicto('')}>Cerrar aviso</button>
      </div>}
      {seleccionado && <PedidoHistorial key={seleccionado.id} pedido={seleccionado} restaurante={restaurantId}
        resumen={resumenPorPedido[seleccionado.id]} moneda={currency} zona={timezone} leidoEn={leidoEn}
        cerrar={() => setPedidoAbierto(null)} />}
      {/* Board + sidebar */}
      <div className="orders-grid">
        {/* Left: tablero de pedidos por etapa */}
        <div style={{ minWidth: 0 }}>
          {/* Filtro por tipo de servicio: un local con mucho domicilio necesita
              poder mirar SOLO domicilio sin que el resto le estorbe. */}
          <div className={styles.filtros}>
            <div className={`u-noscroll ${styles.tipos}`}>
              {TYPE_FILTERS.map((f) => (
                <button key={f.id} type="button" className={styles.tipo} onClick={() => setTypeFilter(f.id)}
                  aria-pressed={typeFilter === f.id} data-pase-filtro>
                  {f.label}
                  <span>{countByType(f.id)}</span>
                </button>
              ))}
            </div>
            {/* Exportar: nadie exporta en mitad del servicio. En escritorio
                queda como icono al final de la fila; en el teléfono baja al
                pie de la lista. */}
            <div className="max-md:hidden">{exportar}</div>
            {/* En la PC no había entrada a Tomar pedido (el botón «+» es del
                teléfono): maqueta aprobada del 12-dic, lámina 1. */}
            {nuevoPedidoHref && (
              <Link href={nuevoPedidoHref} className={`press btn-accent ${styles.nuevo}`} aria-keyshortcuts="N">
                <Icon name="plus" size={16} strokeWidth={2.4} aria-hidden />
                Nuevo pedido
                <kbd className={styles.tecla}>N</kbd>
              </Link>
            )}
          </div>

          {programados.length > 0 && (
            <details className={styles.programados} open>
              <summary>
                <Icon name="clock" size={16} />
                <span>Programados</span>
                <em>{programados.length}</em>
                <small>Pasan a cocina solos, antes de su hora</small>
              </summary>
              <ul>
                {programados.map((o) => (
                  <li key={o.id}>
                    <span className={styles.progHora}>
                      {etiquetaDia(new Date(o.programado_para!), ahoraTablero, timezone)} {hora12(new Date(o.programado_para!), timezone)}
                      <small>{faltaPara(o.programado_para!, ahoraTablero)}</small>
                    </span>
                    <button type="button" className={styles.progQuien} onClick={() => setPedidoAbierto(o.id)}>
                      {shortOrderNumber(o.order_number)} · {o.customer_name} · {o.order_type === 'DELIVERY' ? 'a domicilio' : 'para recoger'}
                      <small>{o.items.length} {o.items.length === 1 ? 'platillo' : 'platillos'}</small>
                    </button>
                    <span className={styles.progTotal}>{fmtCurrency(Number(o.total ?? 0), currency)}</span>
                    {o.programado_aceptado_at
                      ? <span className={styles.progAceptado}>Aceptado</span>
                      : (
                        /* Bloqueado mientras se guarda: dos toques ya no mandan
                           dos aceptaciones (auditoría 12-dic, P1-12). El texto
                           cambia sin cambiar el ancho del botón. */
                        <button type="button" className={`press ${styles.progAceptar}`}
                          disabled={!online || aceptando.has(o.id)} aria-busy={aceptando.has(o.id) || undefined}
                          onClick={async () => {
                            setAceptando((a) => new Set(a).add(o.id));
                            try {
                              const r = await aceptarProgramado(o.id);
                              if (r.error) showToast(r.error, 'error'); else refreshSoon();
                            } finally {
                              setAceptando((a) => { const b = new Set(a); b.delete(o.id); return b; });
                            }
                          }}>
                          <span className={styles.progAceptarTexto} data-ocupado={aceptando.has(o.id) ? '1' : undefined}>Aceptar</span>
                        </button>
                      )}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {/* El riel del tiempo («El pase», R6): quién espera más, sin leer
              tarjeta por tarjeta. Solo con dos o más pedidos: con uno no hay
              a quién comparar. */}
          {enTablero.length > 1 && (
            <Riel pedidos={enTablero} now={now} amarilloMin={kitchenYellowMin} rojoMin={kitchenRedMin} />
          )}

          {enTablero.length === 0 ? (
            <Card className="mb-7 p-10 text-center" style={{ color: 'var(--u-text-3)', fontSize: 14 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--u-text-2)', marginBottom: 4 }}>Todo al día</div>
              No hay pedidos en curso{typeFilter !== 'ALL' ? ' de este tipo' : ''}.
            </Card>
          ) : (
            /* El tablero (PED-06, maqueta D-2): en escritorio, una columna por
               etapa —Por enviar · En cocina · Listos— y el turno entero a la
               vista sin bajar; antes eran grupos apilados en una página de
               2.900 px. En el teléfono y la tablet, los grupos uno debajo de
               otro, como siempre (el corte vive en admin.css). */
            <div className="orders-board">
              {STAGES.map((stage) => {
                const orders = enTablero.filter((o) => stage.statuses.includes(o.status));
                return (
                  <section key={stage.id} className="orders-col" data-empty={orders.length === 0 ? '1' : '0'}>
                    <div className="orders-col-head">
                      {/* Encabezado de grupo como el resto del panel, no en letra de
                          cartel en mayúsculas (auditoría 2026-10-02, PED-04/T-10). */}
                      <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--u-text)', margin: 0 }}>
                        {stage.title}
                        <span className="pase-cuenta" data-etapa={stage.id}>{orders.length}</span>
                      </h2>
                      <span className="adm-label">{stage.hint}</span>
                      {stage.id === 'nuevos' && orders.length > 1 && (
                        <button type="button" className="press" disabled={enviandoTodos || !online}
                          onClick={() => enviarTodosACocina(orders)}
                          style={{ minHeight: 40, padding: '0 12px', borderRadius: 'var(--radius-full)', border: '1px solid var(--adm-border-2)', background: 'var(--adm-card)', color: 'var(--u-text)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                          {enviandoTodos ? 'Enviando…' : `Enviar los ${orders.length} a cocina`}
                        </button>
                      )}
                      {stage.id === 'nuevos' && errorTodos && <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--c-danger)' }}>{errorTodos}</p>}
                    </div>
                    {orders.length === 0
                      ? <div className="orders-col-empty">Nada por aquí</div>
                      : (
                        <div className="orders-col-cards">
                          {orders.map((order) => <OrderCard key={order.id} order={order} {...cardProps} {...avanceDe(order.id)} abierto={pedidoDesplegado === order.id} />)}
                        </div>
                      )}
                  </section>
                );
              })}
            </div>
          )}

          {servedOpen.length > 0 && (
            <section style={{ marginBottom: 26 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--u-text)', margin: 0 }}>
                  Servidos, mesa abierta
                  <span style={{ marginLeft: 8, fontSize: 13, color: 'var(--u-text-3)', fontFamily: 'var(--ui-font-mono)' }}>
                    {servedOpen.length}
                  </span>
                </h2>
                <span className="adm-label">Se cierran al liberar la mesa</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: 12 }}>
                {servedOpen.map((order) => <OrderCard key={order.id} order={order} {...cardProps} {...avanceDe(order.id)} abierto={pedidoDesplegado === order.id} />)}
              </div>
            </section>
          )}

          {visibleClosed.length > 0 && (
            <section>
              <button
                type="button"
                onClick={() => setShowClosed((v) => !v)}
                className="press pase-cerrados"
                aria-expanded={showClosed}
              >
                <Icon name={showClosed ? 'chevronDown' : 'chevronRight'} size={14} />
                Cerrados hoy
                <strong>{visibleClosed.length}</strong>
                {cerradosPorCobrar > 0 && (
                  <span data-cobrar="1">{cerradosPorCobrar} por cobrar</span>
                )}
              </button>
              {showClosed && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: 12 }}>
                  {visibleClosed.map((order) => <OrderCard key={order.id} order={order} {...cardProps} {...avanceDe(order.id)} abierto={pedidoDesplegado === order.id} />)}
                </div>
              )}
            </section>
          )}
          <div className="mt-5 flex justify-center md:hidden">{exportar}</div>
        </div>

      </div>
    </>
  );
}
