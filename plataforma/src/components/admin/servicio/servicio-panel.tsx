'use client';

/* ════════════════════════════════════════════════════════════
   MÓDULO DE SERVICIO — tomar pedidos y mesas
   ------------------------------------------------------------
   Un solo sitio para todo el turno: ver el salón, abrir una mesa,
   armar la comanda, mandarla a cocina, marcar lo servido y cobrar.

   Tres ramas del mismo árbol, decididas por el ancho:

     · < 900 px  una cosa a la vez: Salón → Comanda → Pedido.
     · ≥ 900 px  tres columnas: riel de salón, carta y comanda, y ya
                 no te mueves de esta pantalla en todo el turno.

   QUÉ SE CONSERVÓ DE LO QUE HABÍA, y por qué el handoff no lo dibujaba:

     · el CARRITO ES UN MAPA por mesa — cambiar de mesa no borra lo que
       se estaba apuntando en otra;
     · el BORRADOR sobrevive a cerrar la tablet (6 h, un turno);
     · la COLA SIN CONEXIÓN con respaldo al hub del local: el pedido se
       guarda ANTES de tocar la red y solo sale de la cola con un
       resultado definitivo;
     · el ARTÍCULO LIBRE (M-09) y ANULAR CON MOTIVO Y PIN (mig. 079);
     · la mesa SENTADA sin pedido (mig. 128), que el diseño habría
       pintado libre.

   Y qué se corrigió del propio prototipo: los botones primarios traían
   `color:var(--brand-bg-2)fff` (CSS inválido, el color no se aplicaba),
   la rejilla se colapsaba a un resultado al teclear «2 pep», la
   confirmación de «liberar» no caducaba nunca, los pedidos para llevar
   reusaban el número al cobrar uno y el dictado era un `setTimeout` con
   dos platos quemados.
   ════════════════════════════════════════════════════════════ */

import type { AgotadoHasta } from '@/lib/product-availability';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';

import { Icon } from '@/components/icons';
import { useConfirm } from '@/components/ui/confirm-dialog';
import {
  ChipEstado, Ghost, Key, Kicker, Pill, Toast, atajo, useReloj, useTeclaMod, type Aviso,
} from '@/components/admin/servicio/pieces';
import { LeyendaSalon, SalonFichas, SalonPlano, SalonRiel, hayPlano, nivelesConMesas, ocupacionPorNivel } from '@/components/admin/servicio/salon';
import Carta from '@/components/admin/servicio/carta';
import Comanda from '@/components/admin/servicio/comanda';
import HojaCobro from '@/components/admin/servicio/hoja-cobro';
import HojaRevisar from '@/components/admin/servicio/hoja-revisar';
import {
  HojaAtajos, HojaLibre, HojaLinea, HojaLlevar, HojaMesa, HojaVoz,
} from '@/components/admin/servicio/hojas';
import HojaOpciones from '@/components/admin/servicio/hoja-opciones';
import { esPersonalizable } from '@/lib/servicio/carta';
import { HojaTurno } from '@/components/admin/servicio/hoja-turno';
import { leerPuestos, prepararPuestos, type PreferenciasServicio, type PuestosServicio, type RolServicio } from '@/lib/servicio/turno';
import Paleta, { type AccionPaleta } from '@/components/admin/servicio/paleta';
import VoidOrderDialog from '@/components/admin/void-order-dialog';
import { useSalonLive } from '@/components/admin/salon/use-salon-live';
import { useServiceMode } from '@/components/admin/service-mode';
import { lineDetail, money as fmtMoney, newLineId, LIBRE_ID, type CartLine } from '@/components/admin/waiter/cart';
import type { PanelCurrency } from '@/components/admin/order-card';

import {
  comandaDeMesa, resumirComanda, unidadDeCarrito,
  type EnvioEnVuelo, type LineaServicio,
} from '@/lib/servicio/comanda';
import {
  mesasDeServicio, pasaFiltro, porUrgencia, resumenDelSalon, subtituloDeMesa,
  FILTROS, type FiltroSalon,
} from '@/lib/servicio/estado';
import { leerIntento, prepararIntento, resolverIntento, type ContextoCobroMesa, type PagoCobro, type SolicitudCobro } from '@/lib/cobro-intento';
import { reconocimientoDisponible } from '@/lib/servicio/voz';
import {
  createWaiterOrder, freeTable, getTableBill, moveTableOrders, resolveTableCalls,
  updateOrderStatus, printTableBillShare, printReceiptViaAgent, setItemSeat,
} from '@/lib/actions/orders';
import {
  cobrarParteDeMesa, cobrarPedidoParaLlevar, cobradoDeMesa, deshacerServirLineas,
  ejecutarAbonoMesa, guardarPartesMesa, leerContextoCobroMesa,
  marcarAgotado, moverPlatoDeMesa, ponerAlergiaDeMesa, ponerNombreDeMesa, servirLineas, transicionDeMesa,
} from '@/lib/actions/servicio';
import { tryHubOrder, warmUpHub } from '@/lib/hub-fallback';
import { otraRonda, ultimaRonda } from '@/lib/servicio/ronda';
import { causaNoGuardado, getQueuedOrders, saveQueuedOrder, removeQueuedOrder } from '@/lib/order-queue';
import { billBreakdown, type BillBreakdown } from '@/lib/bill-split';
import { remainingQuantity, type OrderWithItems, type TableOccupancy, type TableCall } from '@/lib/db/orders';
import type { TableSeating } from '@/lib/db/table-sessions';
import { seatTable } from '@/lib/actions/table-sessions';
import type { ReservaEnSalon } from '@/lib/db/reservaciones';
import type { FloorPlan } from '@/lib/theme/defaults';
import type { Category, OrderStatus, Product } from '@/types';
import { assetSrc } from '@/lib/asset-image';
import { panelBaseFrom, panelHref } from '@/lib/panel-links';
import { useRouter } from 'next/navigation';
import { useHojaEnHistorial } from '@/components/menu/use-hoja-en-historial';
import { COOKIE_ANCHO_SERVICIO, COOKIE_PUNTERO, COOKIE_SERVICIO_VISTA, guardarPreferencia } from '@/lib/preferencias-aparato';
import { shortOrderNumber } from '@/lib/order-number';

/* ── Borrador del pedido en curso ──────────────────────────────
   El carrito vive en memoria: sin esto, salir de la pantalla a media
   comanda se llevaba por delante una orden de doce platos sin decir una
   palabra. Se guarda en el propio aparato —es un borrador, no un
   pedido— y caduca en seis horas, que es un turno. */
const DRAFT_TTL_MS = 6 * 60 * 60 * 1000;
const SIN_PLATOS_PAGADOS: string[] = [];

type CartMap = Record<string, CartLine[]>;

function draftKey(restaurantId: string, waiterId: string): string {
  return `leogin:servicio-draft:${restaurantId}:${waiterId}`;
}

function contarCarts(carts: CartMap): number {
  return Object.values(carts).reduce((s, c) => s + c.reduce((n, l) => n + l.quantity, 0), 0);
}

/**
 * Qué está elegido. Una sola cosa a la vez.
 *
 * `pedido` es un PARA LLEVAR ya enviado. El handoff los trataba como
 * mesas numeradas L1, L2… y los borraba al cobrar, con lo que el
 * siguiente reusaba el número — dos «L1» en el mismo turno. Aquí la
 * identidad es el pedido de verdad y su número correlativo, que no se
 * repite nunca.
 */
type Sel =
  | { kind: 'none' }
  | { kind: 'mesa'; n: number }
  | { kind: 'llevar'; id: string }
  | { kind: 'pedido'; id: string };

function cartKey(sel: Sel): string {
  if (sel.kind === 'mesa') return `mesa-${sel.n}`;
  if (sel.kind === 'llevar') return `llevar:${sel.id}`;
  return '';
}

/* Pedidos de mostrador SIN ENVIAR (maqueta de pedidos guardados, 2026-11-30).
   Había un solo carrito «llevar»: abrir otro «para llevar» con el primero a
   medias mezclaba los dos pedidos. Ahora cada uno tiene su id y su carrito
   (`llevar:<id>`), y el que queda a medias aparece en «Sin enviar». */
type LlevarMeta = {
  nombre: string;
  /** Cuándo se abrió, para «hace 3 min». */
  desde: number;
  /** «¿Cuándo pasa?» (209): null = ahora. */
  programadoPara: string | null;
};
const nuevoIdLlevar = () => Math.random().toString(36).slice(2, 10);
/** «13:00», en la hora del aparato (que está en el local). */
const horaCorta = (iso: string) => new Date(iso).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Las tres pantallas del teléfono. */
type Pantalla = 'sala' | 'comanda' | 'ticket';
type VistaSalon = 'plano' | 'mesas';

type Hoja =
  | null
  /* `volver`: se abrió desde el resumen antes de enviar y vuelve a él. */
  | { k: 'mods'; product: Product; qty: number; line?: CartLine; volver?: 'revisar' }
  | { k: 'revisar' }
  | { k: 'cobrar' }
  | { k: 'mesa' }
  | { k: 'llevar' }
  | { k: 'voz' }
  | { k: 'atajos' }
  | { k: 'turno' }
  | { k: 'libre'; nombre: string }
  | { k: 'linea'; linea: LineaServicio }
  | { k: 'anular'; orderId: string; orderStatus: OrderStatus; item: { id: string; name: string; remainingQty: number } | null };

export interface ServicioPanelProps {
  waiterId: string;
  waiterName: string;
  restaurantId: string;
  restaurantName: string;
  logoUrl?: string | null;
  categories: Category[];
  products: Product[];
  /** Ids de los platos más vendidos, en orden. Alimenta «los más pedidos». */
  masPedidos: string[];
  preferencias: PreferenciasServicio;
  rolServicio: RolServicio;
  initialOrders: OrderWithItems[];
  occupancy: Record<number, TableOccupancy>;
  calls: Record<number, TableCall>;
  seatings: Record<number, TableSeating>;
  reservas: Record<number, ReservaEnSalon>;
  tableCount: number;
  pickupEnabled: boolean;
  tipEnabled: boolean;
  tipEnabledPickup: boolean;
  currency: PanelCurrency;
  floorPlan: FloorPlan | null;
  hubUrl: string | null;
  hubToken: string | null;
  /** Tiene permiso de carta: puede marcar un plato agotado desde aquí. */
  puedeAgotar?: boolean;
  puedeGestionarCuenta?: boolean;
  /** Toma pedidos (`mesero`). El puesto Caja entra sólo a cobrar. */
  puedeTomarPedidos?: boolean;
  /** Cobra cuentas (`caja.cobrar`). El dueño se lo puede quitar a un mesero. */
  puedeCobrarCuentas?: boolean;
  /** Ajustes › Salón (MES-03): sin paso de limpieza, la mesa pagada y
      entregada se libera de un toque. */
  pasoLimpieza?: boolean;
  /** Ancho del módulo que este aparato recuerda (o estimado) y su vista del
      salón (cookies), más la hora de la lectura: la pantalla sale ya en su
      forma, sin saltos (auditoría 12-dic, P0-5). */
  anchoInicial?: number;
  vistaGuardada?: string | null;
  ahoraInicial?: number;
  /** Ratón o dedo y la tecla modificadora, deducidos en el servidor. */
  punteroFinoInicial?: boolean;
  teclaModInicial?: string;
}

export default function ServicioPanel({
  waiterId, waiterName, restaurantId, restaurantName, logoUrl,
  categories, products: productosServidor, masPedidos, preferencias, rolServicio, initialOrders,
  occupancy, calls, seatings, reservas, tableCount,
  pickupEnabled, tipEnabled, tipEnabledPickup, currency, floorPlan, hubUrl, hubToken,
  puedeAgotar = false, puedeGestionarCuenta = false,
  puedeTomarPedidos = true, puedeCobrarCuentas = true, pasoLimpieza = true,
  anchoInicial, vistaGuardada = null, ahoraInicial, punteroFinoInicial = false, teclaModInicial,
}: ServicioPanelProps) {
  const servicio = useServiceMode();
  const now = useReloj(30_000, ahoraInicial ?? null);
  const mod = useTeclaMod(teclaModInicial);

  /* ── La carta, con lo que se agotó en ESTE aparato ──────────
     Marcar agotado se ve al instante aquí; la respuesta de la acción
     trae el catálogo nuevo y entonces la corrección local sobra. */
  const [agotadosLocal, setAgotadosLocal] = useState<Record<string, boolean>>({});
  useEffect(() => { setAgotadosLocal({}); }, [productosServidor]);
  const products = useMemo(
    () => (Object.keys(agotadosLocal).length === 0
      ? productosServidor
      : productosServidor.map((p) => (p.id in agotadosLocal ? { ...p, is_available: !agotadosLocal[p.id] } : p))),
    [productosServidor, agotadosLocal],
  );
  const clavePuestos = `leogin:puestos-servicio:${restaurantId}:${waiterId}:${rolServicio}`;
  const [turnoLocal, setTurnoLocal] = useState<{ clave: string; puestos: PuestosServicio } | null>(null);
  const puestos = turnoLocal?.clave === clavePuestos ? turnoLocal.puestos : null;
  useEffect(() => {
    if (puestos) return;
    const inicial = prepararPuestos(preferencias.favoritos[rolServicio], masPedidos, productosServidor);
    let vigente = inicial;
    try {
      const guardado = leerPuestos(JSON.parse(localStorage.getItem(clavePuestos) ?? 'null'));
      vigente = guardado ?? inicial;
      if (!guardado && vigente.length > 0) localStorage.setItem(clavePuestos, JSON.stringify(vigente));
    } catch { /* el turno actual conserva los puestos en memoria */ }
    if (vigente.length > 0 || preferencias.favoritos[rolServicio]) setTurnoLocal({ clave: clavePuestos, puestos: vigente });
  }, [clavePuestos, masPedidos, preferencias, productosServidor, puestos, rolServicio]);

  /* ── Qué está elegido ─────────────────────────────────────── */
  const [sel, setSel] = useState<Sel>({ kind: 'none' });
  const [pantalla, setPantalla] = useState<Pantalla>('sala');
  const [filtro, setFiltroEstado] = useState<FiltroSalon>('Todas');
  /* El filtro se recuerda en el aparato: quien trabaja con «Mis mesas» lo
     quiere puesto cada vez que abre la tablet, como la sección en Toast. */
  useEffect(() => {
    try {
      const f = localStorage.getItem('leogin:servicio-filtro');
      if (f && (FILTROS as readonly string[]).includes(f)) setFiltroEstado(f as FiltroSalon);
    } catch { /* sin almacenamiento */ }
  }, []);
  const setFiltro = useCallback((f: FiltroSalon) => {
    setFiltroEstado(f);
    try { localStorage.setItem('leogin:servicio-filtro', f); } catch { /* sin almacenamiento */ }
  }, []);
  const [vistaCarta, setVistaCarta] = useState(false);
  const [nivel, setNivel] = useState<string | null>(null);
  /* PLANO o MESAS, a gusto de quien toma el pedido y recordado en el
     aparato. Sin elección previa, el teléfono abre en mesas (caben todas y
     no hay que encuadrar nada) y la tablet o la PC en el plano. */
  const [vistaElegida, setVistaElegida] = useState<VistaSalon | null>(
    vistaGuardada === 'plano' || vistaGuardada === 'mesas' ? vistaGuardada : null);
  useEffect(() => {
    if (vistaGuardada != null) return;
    try {
      const v = localStorage.getItem('leogin:servicio-vista');
      if (v === 'plano' || v === 'mesas') { setVistaElegida(v); guardarPreferencia(COOKIE_SERVICIO_VISTA, v); }
    } catch { /* sin almacenamiento */ }
  }, [vistaGuardada]);
  const elegirVista = useCallback((v: VistaSalon) => {
    setVistaElegida(v);
    guardarPreferencia(COOKIE_SERVICIO_VISTA, v);
    try { localStorage.setItem('leogin:servicio-vista', v); } catch { /* sin almacenamiento */ }
  }, []);

  /* ── El pedido que se está apuntando ──────────────────────── */
  const [carts, setCarts] = useState<CartMap>({});
  /* A nombre de quién va el pedido de mostrador. Vive aparte del carrito
     porque no es un plato: es el rótulo que cocina lee en el papel. */
  const [llevarMeta, setLlevarMeta] = useState<Record<string, LlevarMeta>>({});
  const nombreLlevar = sel.kind === 'llevar' ? llevarMeta[sel.id]?.nombre ?? '' : '';
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [hoja, setHoja] = useState<Hoja>(null);
  /* «Atrás» de Android cierra la hoja abierta en vez de salir de Tomar
     pedido (auditoría 12-dic, P0-10). Esc ya la cerraba el propio diálogo. */
  useHojaEnHistorial({
    hoja: hoja?.k ?? null,
    cerrarTodo: () => setHoja(null),
    cerrarArriba: () => setHoja((h) => (h?.k === 'mods' && h.volver ? { k: h.volver } : null)),
  });
  /* Se llegó desde el tablero de Mesas (`?volver=salon`): se ofrece volver. */
  const router = useRouter();
  const [volverASalon, setVolverASalon] = useState(false);
  const cerrarHoja = useCallback(() => setHoja(null), []);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  /* Los platillos que ya van camino a cocina. Frena el doble toque (el mismo
     carrito dos veces antes de que React lo vacíe), no una ronda nueva:
     antes el candado era por MESA y duraba hasta releerla, así que una
     segunda ronda enviada en ese segundo se quedaba en el carrito sin aviso
     y la hoja se cerraba como si hubiera salido (2026-12-12). */
  const lineasEnCamino = useRef(new WeakSet<object>());
  const [aprendiz, setAprendiz] = useState(false);
  const [paleta, setPaleta] = useState(false);
  const [trabajando, startWork] = useTransition();
  /* Comandas mandadas a cocina que la nube todavía no confirma, por mesa
     (misma clave que el carrito). Ver «Enviar a cocina», más abajo. */
  const [enVuelo, setEnVuelo] = useState<Record<string, EnvioEnVuelo[]>>({});

  /* ── La mesa abierta, desde la base ───────────────────────── */
  const [mesaOrders, setMesaOrders] = useState<OrderWithItems[]>([]);
  const [lecturaCobro, setLecturaCobro] = useState<{
    mesa: number; contexto: ContextoCobroMesa | null; datos: Awaited<ReturnType<typeof cobradoDeMesa>>;
  } | null>(null);
  const cuentaMesa = sel.kind === 'mesa' && lecturaCobro?.mesa === sel.n ? lecturaCobro : null;
  const contextoCobro = cuentaMesa?.contexto ?? null;
  const pagadas = cuentaMesa?.datos.lineasPagadas ?? SIN_PLATOS_PAGADOS;
  const saldosPlatos = cuentaMesa?.datos.lineasPendientes ?? {};
  const cobrado = cuentaMesa?.datos.total ?? 0;
  const [cargandoMesa, setCargandoMesa] = useState(false);

  /* Cuántos pedidos esperan a que vuelva la señal. Se dice en voz alta y
     no en silencio: un pedido encolado es comida que cocina no ha visto,
     y el mesero tiene que saberlo para avisar a mano. */
  const [enCola, setEnCola] = useState(0);
  const contarCola = useCallback(() => {
    try { setEnCola(getQueuedOrders(restaurantId, 'waiter').length); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);
  useEffect(() => {
    contarCola();
    const id = setInterval(contarCola, 15_000);
    window.addEventListener('online', contarCola);
    return () => { clearInterval(id); window.removeEventListener('online', contarCola); };
  }, [contarCola]);

  /* ── QUÉ ANCHO TIENE EL MÓDULO ────────────────────────────
     Se mide el MÓDULO y no la ventana, porque dentro del panel no son lo
     mismo: la barra lateral del administrador se lleva 244 px. Medido en
     pantalla con el salón real, a 1.150 px de ventana el módulo medía
     906, el riel y la comanda se quedaban con los anchos de PC y la
     carta caía a 298 px con la rejilla en UNA columna — la primera regla
     dura del handoff, rota.

     Un `ResizeObserver` sobre el armazón, con los MISMOS cortes que las
     `@container` de la hoja de estilos, para que el JavaScript y el CSS
     no puedan discrepar.

     `conTeclado` sí va por PUNTERO y no por ancho: una tablet de 1.280 px
     sigue siendo un dedo, y las pistas de ⌘K no llevan a ningún sitio
     ahí. Sale del servidor (cookie o navegador) y se confirma al montar:
     antes arrancaba en «no» y en la PC las pistas y los favoritos
     aparecían un instante después, moviendo la pantalla (P0-5). */
  const [conTeclado, setConTeclado] = useState(punteroFinoInicial);
  const [hayVoz, setHayVoz] = useState(false);
  const [anchoServicio, setAnchoServicio] = useState(anchoInicial ?? Infinity);
  const movil = anchoServicio <= (vistaCarta ? 680 : 620);
  const estrecho = anchoServicio <= 1099;
  /* Se observa la RAÍZ y no el armazón: un elemento con `container-type`
     no le reporta sus propios cambios de tamaño a un `ResizeObserver`
     —comprobado en pantalla: el ancho pasó de 906 a 700 px y el
     observador no recibió un solo evento—. La raíz mide exactamente lo
     mismo y sí avisa. */
  const raiz = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const fino = window.matchMedia('(pointer: fine)');
    const aplicarPuntero = () => {
      setConTeclado(fino.matches);
      guardarPreferencia(COOKIE_PUNTERO, fino.matches ? 'fino' : 'grueso');
    };
    aplicarPuntero();
    fino.addEventListener('change', aplicarPuntero);
    setHayVoz(reconocimientoDisponible());

    const el = raiz.current;
    if (!el) return () => fino.removeEventListener('change', aplicarPuntero);

    const medir = (ancho: number) => {
      /* Un 0 es un contenedor todavía sin medir (o un panel oculto): se
         ignora. Sin esto el módulo parpadea a la rama del teléfono en el
         primer fotograma de una PC. */
      if (ancho <= 0) return;
      setAnchoServicio(ancho);
      clearTimeout(guardarAncho);
      guardarAncho = setTimeout(() => guardarPreferencia(COOKIE_ANCHO_SERVICIO, `${window.innerWidth}x${Math.round(ancho)}`), 300);
    };
    let guardarAncho: ReturnType<typeof setTimeout> | undefined;
    medir(el.clientWidth);
    const ro = new ResizeObserver((entradas) => {
      for (const e of entradas) medir(e.contentRect.width);
    });
    ro.observe(el);

    /* Y un respaldo por `resize` de ventana. Un `ResizeObserver` entrega
       sus avisos al final de un fotograma, así que en una pestaña que no
       está pintando —en segundo plano, o minimizada— puede tardar. El
       evento de ventana sí llega, y volver a medir es gratis. */
    const alRedimensionar = () => medir(el.clientWidth);
    window.addEventListener('resize', alRedimensionar);

    return () => {
      fino.removeEventListener('change', aplicarPuntero);
      window.removeEventListener('resize', alRedimensionar);
      clearTimeout(guardarAncho);
      ro.disconnect();
    };
  }, []);

  /* El salón cambia aunque nadie toque esta pantalla. */
  useSalonLive(`servicio-${restaurantId}`, restaurantId, trabajando);
  useEffect(() => { if (hubUrl) warmUpHub(hubUrl); }, [hubUrl]);

  /* ── «Mostrar ayuda» (antes «Modo aprendiz»): se recuerda por aparato.
     Solo enciende indicaciones; NO aísla pedidos (SALON-01). Practicar sin
     tocar el restaurante es /admin/mesero/practica. ── */
  useEffect(() => {
    try { setAprendiz(localStorage.getItem('leogin:servicio-aprendiz') === '1'); } catch { /* sin almacenamiento */ }
  }, []);
  const cambiarAprendiz = useCallback(() => {
    setAprendiz((a) => {
      try { localStorage.setItem('leogin:servicio-aprendiz', a ? '0' : '1'); } catch { /* da igual */ }
      return !a;
    });
  }, []);

  /* ── LA MESA VIVE TAMBIÉN EN LA URL ───────────────────────
     Para que recargar la tablet a media comanda no pierda la mesa, y para
     que el salón del encargado pueda mandar aquí con una mesa puesta
     (`?mesa=7`, y `?ir=cobrar` para aterrizar en el cobro).

     Se escribe con `history.replaceState` y NO con el router: lo segundo
     vuelve a pedir la página al servidor en cada toque de mesa, y en una
     tablet eso son cientos de viajes por turno para no cambiar un dato. */
  const urlLeida = useRef(false);
  useEffect(() => {
    if (urlLeida.current) return;
    urlLeida.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('volver') === 'salon') setVolverASalon(true);
    const n = Number(params.get('mesa'));
    if (!Number.isInteger(n) || n < 1) return;
    setSel({ kind: 'mesa', n });
    const abrirCarta = params.get('vista') === 'carta' && !seatings[n]?.limpiezaDesde;
    setVistaCarta(abrirCarta);
    if (params.get('ir') === 'cobrar' || params.get('ir') === 'dividir') setHoja({ k: 'cobrar' });
    setPantalla(abrirCarta ? 'comanda' : 'ticket');
  }, [seatings]);

  useEffect(() => {
    const p = new URLSearchParams();
    if (sel.kind === 'mesa') {
      p.set('mesa', String(sel.n));
      if (vistaCarta && pantalla === 'comanda') p.set('vista', 'carta');
    }
    if (volverASalon) p.set('volver', 'salon');
    const q = p.size ? `?${p.toString()}` : '';
    const actual = `${window.location.pathname}${window.location.search}`;
    const siguiente = `${window.location.pathname}${q}`;
    /* Se conserva el estado de la entrada: el de Next y la marca de la hoja
       abierta. Con `null` se perdían los dos. */
    if (actual !== siguiente) window.history.replaceState(window.history.state, '', siguiente);
  }, [sel, vistaCarta, pantalla, volverASalon]);

  /* ── El borrador ──────────────────────────────────────────── */
  const rescatado = useRef(false);
  useEffect(() => {
    if (rescatado.current) return;
    rescatado.current = true;
    try {
      const raw = localStorage.getItem(draftKey(restaurantId, waiterId));
      if (!raw) return;
      const d = JSON.parse(raw) as { carts: CartMap; savedAt: number; version?: number; llevar?: Record<string, LlevarMeta> };
      if (!d?.carts || Date.now() - (d.savedAt ?? 0) > DRAFT_TTL_MS) {
        localStorage.removeItem(draftKey(restaurantId, waiterId));
        return;
      }
      if (contarCarts(d.carts) === 0) return;
      const precios = new Map(productosServidor.map((p) => [p.id, p.price]));
      const recuperados = (d.version ?? 1) >= 2 ? { ...d.carts } : Object.fromEntries(Object.entries(d.carts).map(([k, lineas]) => [
        k, lineas.map((l) => l.open || l.options.length === 0 ? l : { ...l, price: precios.get(l.productId) ?? l.price }),
      ]));
      /* El borrador de antes (versión 1 y 2) tenía UN carrito «llevar»: pasa
         a ser un pedido sin enviar más, sin nombre. */
      const metas: Record<string, LlevarMeta> = { ...(d.llevar ?? {}) };
      if (recuperados.llevar?.length) {
        const id = nuevoIdLlevar();
        recuperados[`llevar:${id}`] = recuperados.llevar;
        metas[id] = { nombre: '', desde: d.savedAt ?? Date.now(), programadoPara: null };
      }
      delete recuperados.llevar;
      /* Un carrito de mostrador sin su nombre se recupera igual, sin nombre. */
      for (const key of Object.keys(recuperados)) {
        const id = key.startsWith('llevar:') ? key.slice('llevar:'.length) : null;
        if (id && !metas[id]) metas[id] = { nombre: '', desde: d.savedAt ?? Date.now(), programadoPara: null };
      }
      setCarts(recuperados);
      setLlevarMeta(metas);
      const n = contarCarts(d.carts);
      setAviso({ text: n === 1 ? 'Se recuperó 1 platillo sin enviar.' : `Se recuperaron ${n} platillos sin enviar.` });
    } catch { /* modo privado: el borrador es un extra */ }
  }, [restaurantId, waiterId, productosServidor]);

  useEffect(() => {
    const k = draftKey(restaurantId, waiterId);
    try {
      if (contarCarts(carts) === 0) { localStorage.removeItem(k); return; }
      localStorage.setItem(k, JSON.stringify({ carts, llevar: llevarMeta, savedAt: Date.now(), version: 3 }));
    } catch { /* cuota llena */ }
  }, [carts, llevarMeta, restaurantId, waiterId]);

  /* ── La mesa elegida se lee de la base ────────────────────── */
  /* La selección y la última lectura pedida, para las respuestas que
     llegan tarde. Sin esto, abrir la Mesa 1 y saltar enseguida a la 2
     podía pintar los platos de la 1 bajo el rótulo de la 2 si su lectura
     llegaba después — y con el envío sin espera, «recargar la mesa al
     confirmar» llega casi siempre después de que el mesero ya siguió. */
  const selRef = useRef(sel);
  useEffect(() => { selRef.current = sel; }, [sel]);
  const lecturaRef = useRef(0);

  const cargarMesa = useCallback(async (n: number) => {
    const yo = ++lecturaRef.current;
    setCargandoMesa(true);
    try {
      const [bill, lectura] = await Promise.all([
        getTableBill(restaurantId, n),
        leerContextoCobroMesa(restaurantId, n),
      ]);
      const contexto = 'contexto' in lectura ? lectura.contexto : null;
      const datos: Awaited<ReturnType<typeof cobradoDeMesa>> = 'contexto' in lectura ? lectura.contexto
        : lectura.needsMigration ? await cobradoDeMesa(restaurantId, n) : lectura;
      // Una lectura más nueva ya salió (o la mesa cambió): esta sobra.
      if (yo !== lecturaRef.current || selRef.current.kind !== 'mesa' || selRef.current.n !== n) return;
      setMesaOrders('orders' in bill ? bill.orders : []);
      setLecturaCobro(datos.error || 'error' in bill ? null : { mesa: n, contexto, datos });
      if ('error' in bill) setAviso({ text: bill.error, bad: true });
      else if (datos.error) setAviso({ text: datos.error, bad: true });
      else if (datos.avisoCuotas) setAviso({ text: datos.avisoCuotas, bad: true });
    } catch {
      /* Sin conexión la mesa se queda con lo que hubiera: lo apuntado en
         este aparato se sigue viendo y se puede seguir tomando el pedido,
         que es de lo que trata la cola sin conexión. */
      if (yo === lecturaRef.current) {
        setLecturaCobro(null);
        setAviso({ text: 'No se pudo leer la mesa. Lo que apuntes se guarda igual.', bad: true });
      }
    } finally {
      if (yo === lecturaRef.current) setCargandoMesa(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if (sel.kind !== 'mesa') {
      lecturaRef.current++;
      setMesaOrders([]);
      setLecturaCobro(null);
      setCargandoMesa(false);
      return;
    }
    void cargarMesa(sel.n);
  }, [sel, cargarMesa]);

  /* Cuando el salón cambia por Realtime, la mesa abierta también.
     `occupancy` llega del servidor, así que su identidad cambia con cada
     refresco: es la señal de «vuelve a leer la mesa» más barata que hay. */
  useEffect(() => {
    if (sel.kind === 'mesa') void cargarMesa(sel.n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occupancy]);

  /* ── El salón ─────────────────────────────────────────────── */
  const key = cartKey(sel);
  const carrito = useMemo(() => carts[key] ?? [], [carts, key]);

  const sinEnviarPorMesa = useMemo(() => {
    const out: Record<number, number> = {};
    for (const [k, lineas] of Object.entries(carts)) {
      if (!k.startsWith('mesa-')) continue;
      const n = Number(k.slice(5));
      if (!Number.isFinite(n)) continue;
      const total = lineas.reduce((s, l) => s + l.quantity, 0);
      if (total > 0) out[n] = total;
    }
    return out;
  }, [carts]);

  const totalSinEnviarPorMesa = useMemo(() => {
    const out: Record<number, number> = {};
    for (const [k, lineas] of Object.entries(carts)) {
      if (!k.startsWith('mesa-')) continue;
      const n = Number(k.slice(5));
      if (!Number.isFinite(n)) continue;
      out[n] = lineas.reduce((s, l) => s + unidadDeCarrito(l) * l.quantity, 0);
    }
    return out;
  }, [carts]);

  /* Pedidos que llegaron por QR y cocina no ha aceptado: `NEW` sin mesero.
     Un pedido sin `waiter_id` en una mesa es el comensal pidiendo desde su
     teléfono, que es justo el caso que el aviso azul atiende. */
  const qrPendientePorMesa = useMemo(() => {
    const out: Record<number, number> = {};
    for (const [k, occ] of Object.entries(occupancy)) {
      if (occ.status === 'NEW' && occ.waiterName == null) out[Number(k)] = occ.itemCount;
    }
    return out;
  }, [occupancy]);

  const mesas = useMemo(() => mesasDeServicio({
    tableCount, occupancy, calls, seatings, reservas,
    sinEnviar: sinEnviarPorMesa, totalSinEnviar: totalSinEnviarPorMesa,
    qrPendiente: qrPendientePorMesa, floorPlan, now,
  }), [tableCount, occupancy, calls, seatings, reservas, sinEnviarPorMesa, totalSinEnviarPorMesa, qrPendientePorMesa, floorPlan, now]);

  const misMesas = useMemo(() => mesas.filter((m) => m.meseroId === waiterId).length, [mesas, waiterId]);

  const mesasVisibles = useMemo(
    () => porUrgencia(mesas.filter((m) => pasaFiltro(m, filtro, waiterId))),
    [mesas, filtro, waiterId],
  );

  const mesaSel = sel.kind === 'mesa' ? mesas.find((m) => m.n === sel.n) ?? null : null;

  /* ── Los «para llevar» en marcha ──────────────────────────
     Sin esto, el mostrador era una puerta de un solo sentido: se mandaba
     el pedido y desaparecía de la pantalla, sin forma de servirlo ni de
     cobrarlo desde aquí. */
  const llevarActivos = useMemo(
    () => initialOrders.filter((o) => o.order_type === 'PICKUP'
      && o.status !== 'DELIVERED' && o.status !== 'CANCEL'),
    [initialOrders],
  );
  const pedidoSel = sel.kind === 'pedido'
    ? llevarActivos.find((o) => o.id === sel.id) ?? null
    : null;

  /* ── La comanda ───────────────────────────────────────────── */
  const pagadasSet = useMemo(() => new Set(pagadas), [pagadas]);

  /* Lo del QR se aparta de la comanda: no está aceptado todavía, así que
     no puede contar como «falta servir» ni sumar al total. */
  const [ordersQr, ordersVivos] = useMemo(() => {
    const qr: OrderWithItems[] = [];
    const vivos: OrderWithItems[] = [];
    const fuente = pedidoSel ? [pedidoSel] : mesaOrders;
    for (const o of fuente) {
      if (o.status === 'NEW' && !o.waiter_id) qr.push(o); else vivos.push(o);
    }
    return [qr, vivos];
  }, [mesaOrders, pedidoSel]);

  const vueloAqui = useMemo(() => enVuelo[key] ?? [], [enVuelo, key]);
  /* Con un envío en vuelo la mesa no se cobra ni se cierra hasta que la
     nube lo confirme (medio segundo, normalmente): si no, el pedido podía
     llegar a una mesa ya liberada. */
  const envioPendiente = vueloAqui.length > 0;
  const lineas = useMemo(
    () => comandaDeMesa(sel.kind === 'llevar' ? [] : ordersVivos, carrito, pagadasSet, sel.kind === 'mesa' ? vueloAqui : []),
    [sel.kind, ordersVivos, carrito, pagadasSet, vueloAqui],
  );
  const resumen = useMemo(() => resumirComanda(lineas), [lineas]);

  /* ── Otra ronda ───────────────────────────────────────────── */
  const unidadesRonda = useMemo(() => {
    const r = sel.kind === 'mesa' ? ultimaRonda(ordersVivos) : null;
    return r ? r.items.reduce((s, it) => s + remainingQuantity(it, r.voids), 0) : 0;
  }, [sel.kind, ordersVivos]);

  const desglose: BillBreakdown | null = useMemo(
    () => (ordersVivos.length ? billBreakdown(ordersVivos) : null),
    [ordersVivos],
  );

  /* LOS DOS TOTALES, y confundirlos hace que el botón prometa un número y
     el sistema cobre otro.
     ------------------------------------------------------------------
     `resumen` suma LÍNEAS, así que se queda en el consumo: no sabe de
     propina ni de descuentos, que viven en el pedido. `freeTable` cierra
     la mesa cobrando `orders.total`. Aquí se junta lo uno con lo otro:
     lo ya enviado vale lo que valen sus pedidos, y lo apuntado sin enviar
     vale lo que suman sus líneas (todavía no es un pedido). */
  const valorEnviado = desglose ? desglose.grandTotal : resumen.totalEnviado;
  const totalMesa = Math.round((valorEnviado + resumen.totalNuevo) * 100) / 100;
  const porCobrarReal = Math.max(0, contextoCobro?.saldo ?? Math.round((valorEnviado - cobrado) * 100) / 100);
  const enLimpieza = mesaSel?.estado === 'limpieza';
  const puedeCobrar = puedeCobrarCuentas && !enLimpieza && (sel.kind === 'pedido' || !!contextoCobro)
    && resumen.nNuevas === 0 && !envioPendiente
    && (porCobrarReal > 0 || !!contextoCobro?.saldada);
  const etiquetaCobro = contextoCobro?.saldada ? 'Ver pagos' : 'Cobrar mesa';

  const pendientesQr = useMemo(() => {
    if (ordersQr.length === 0) return null;
    const items = ordersQr.flatMap((o) => o.items);
    return {
      id: ordersQr[0].id,
      unidades: items.reduce((s, i) => s + i.quantity, 0),
      texto: items.map((i) => `${i.quantity}× ${i.name_snapshot}`).join(' · '),
    };
  }, [ordersQr]);

  /* ── Dinero ───────────────────────────────────────────────── */
  const money = useCallback((n: number) => fmtMoney(n, currency), [currency]);
  const resumenCobro = cuentaMesa && desglose
    ? `Consumo ${money(desglose.items)} · pagado ${money(cobrado)} · por cobrar ${money(porCobrarReal)}`
    : null;
  const redondear = useCallback((n: number) => fmtMoney(n, currency, 0), [currency]);

  /* ── Añadir al carrito ────────────────────────────────────── */
  const tocaMesa = useCallback(() => {
    setAviso({ text: 'Elige una mesa primero', bad: true });
  }, []);

  /* Agregar un plato no saca aviso por omisión (EH-03): el número sobre la
     tarjeta y el botón «Revisar pedido · N» ya lo dicen, y un aviso por
     toque tapaba la carta mientras se seguía pidiendo. */
  const empujar = useCallback((linea: CartLine, aviso = false) => {
    if (sel.kind === 'none') { tocaMesa(); return; }
    if (enLimpieza) { setAviso({ text: 'La mesa está por limpiar. Elige otra para agregar platillos.', bad: true }); return; }
    const k = cartKey(sel);
    setCarts((prev) => {
      const actual = prev[k] ?? [];
      /* Se agrupa con la línea idéntica: mismo plato, mismas opciones,
         misma nota. Sin esto, tocar cinco veces el mismo plato deja cinco
         renglones y la comanda deja de leerse. */
      const firma = (l: CartLine) => JSON.stringify([
        l.productId, l.name, [...l.options.map((o) => o.choiceId)].sort(), l.note ?? '', !!l.open, l.price,
      ]);
      const mia = firma(linea);
      const ya = actual.find((l) => firma(l) === mia);
      const siguiente = ya
        ? actual.map((l) => (l === ya ? { ...l, quantity: l.quantity + linea.quantity } : l))
        : [...actual, linea];
      return { ...prev, [k]: siguiente };
    });
    if (aviso) {
      setAviso({ text: `${linea.quantity > 1 ? `${linea.quantity}× ` : ''}${linea.name}` });
    }
  }, [sel, tocaMesa, enLimpieza]);

  const agregarProducto = useCallback((p: Product, qty: number) => {
    if (sel.kind === 'none') { tocaMesa(); return; }
    if (!p.is_active || !p.is_available) {
      setAviso({ text: `${p.name} está agotado o retirado de la carta.`, bad: true });
      return;
    }
    /* Un plato PERSONALIZABLE abre su hoja, igual que la ficha del comensal:
       antes solo lo hacía si un grupo era obligatorio y lo demás entraba
       «pelado», con los extras, el combo y los tamaños escondidos tras un
       «⋯» de 28 px que en el teléfono nadie veía. Lo que no tiene nada que
       elegir sigue siendo un toque por plato. */
    if (esPersonalizable(p)) { setHoja({ k: 'mods', product: p, qty }); return; }
    empujar({
      lineId: newLineId(p.id),
      productId: p.id,
      name: p.name,
      price: p.price,
      quantity: qty,
      options: [],
    });
  }, [sel, empujar, tocaMesa]);

  const paso = useCallback((l: LineaServicio, delta: number) => {
    const k = cartKey(sel);
    if (!k || !l.carrito) return;
    setCarts((prev) => {
      const actual = prev[k] ?? [];
      const siguiente = actual
        .map((x) => (x.lineId === l.id ? { ...x, quantity: x.quantity + delta } : x))
        .filter((x) => x.quantity > 0);
      const out = { ...prev };
      if (siguiente.length) out[k] = siguiente; else delete out[k];
      return out;
    });
  }, [sel]);

  /** «−» en la tarjeta del plato: quita UNA unidad de lo apuntado sin enviar.
      Si el plato está en varias líneas (con opciones distintas), sale de la
      última que se apuntó, que es la que el mesero acaba de tocar. Lo ya
      enviado no se toca desde aquí: eso es anular, con motivo y PIN. */
  const quitarUno = useCallback((p: Product) => {
    const k = cartKey(sel);
    if (!k) return;
    setCarts((prev) => {
      const actual = prev[k] ?? [];
      const i = actual.map((l) => l.productId).lastIndexOf(p.id);
      if (i < 0) return prev;
      const siguiente = actual
        .map((l, j) => (j === i ? { ...l, quantity: l.quantity - 1 } : l))
        .filter((l) => l.quantity > 0);
      const out = { ...prev };
      if (siguiente.length) out[k] = siguiente; else delete out[k];
      return out;
    });
  }, [sel]);

  /** El 86 de Toast: se acabó, se apaga en todo el local (y «Ya hay» lo devuelve). */
  const agotar = useCallback(async (p: Product, agotado: boolean, hasta: AgotadoHasta = 'manana') => {
    setAgotadosLocal((prev) => ({ ...prev, [p.id]: agotado }));
    setHoja(null);
    const res = await marcarAgotado(restaurantId, p.id, agotado, hasta);
    if (res.error) {
      setAgotadosLocal((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== p.id)));
      setAviso({ text: res.error, bad: true });
      return;
    }
    setAviso({ text: agotado
      ? `${p.name} · agotado ${hasta === 'manana' ? 'hasta mañana' : hasta === 'reponer' ? 'hasta reponer' : 'hasta que lo actives'}`
      : `${p.name} · disponible otra vez` });
  }, [restaurantId]);

  /** Copia la última ronda al carrito contra la carta de hoy y dice qué no se pudo. */
  const repetirRonda = useCallback(() => {
    if (enLimpieza) return;
    const { lineas: copia, faltan } = otraRonda(ordersVivos, products);
    if (copia.length === 0) {
      setAviso({ text: faltan.length ? `No se pudo repetir: ${faltan.join(', ')} ya no está disponible.` : 'No hay ronda que repetir.', bad: true });
      return;
    }
    for (const l of copia) empujar(l, false);
    const n = copia.reduce((s, l) => s + l.quantity, 0);
    setAviso({
      text: faltan.length
        ? `Otra ronda: ${n} al carrito. Sin ${faltan.join(', ')} (agotado o cambió en la carta).`
        : `Otra ronda: ${n} ${n === 1 ? 'platillo' : 'platillos'} al carrito. Revisa y envía.`,
      bad: faltan.length > 0,
    });
  }, [ordersVivos, products, empujar, enLimpieza]);

  const qtyOf = useCallback(
    (productId: string) => carrito.filter((l) => l.productId === productId).reduce((s, l) => s + l.quantity, 0),
    [carrito],
  );

  /* ── La cola del aparato se REENVÍA ──────────────────────────
     Auditoría 2026-11-03, ficha 0.11. Desde el rediseño de Tomar pedidos
     la cola solo se CONTABA: nadie la reenviaba, y el aviso prometía «se
     enviará solo al volver la señal». El panel anterior sí lo hacía (se
     perdió al reemplazarlo). Ahora se reenvía al abrir el panel, al volver
     la señal y cada 15 s mientras haya algo guardado, con su MISMO
     clientId: el servidor es idempotente por él (migración 061), así que
     un reenvío nunca duplica. Lo que está en vuelo en este momento se
     deja a su propio envío. */
  const enVueloRef = useRef(enVuelo);
  useEffect(() => { enVueloRef.current = enVuelo; }, [enVuelo]);
  const reenviando = useRef(false);
  const reenviarCola = useCallback(async () => {
    if (reenviando.current) return;
    reenviando.current = true;
    try {
      const enCurso = new Set(Object.values(enVueloRef.current).flat().map((e) => e.clientId));
      for (const q of getQueuedOrders(restaurantId, 'waiter')) {
        if (enCurso.has(q.clientId)) continue;
        const cliente = (q.payload as { customer?: { name?: string; tableNumber?: number } } | null)?.customer;
        const lugar = cliente?.name || 'Pedido';
        let res: Awaited<ReturnType<typeof createWaiterOrder>>;
        try {
          res = await createWaiterOrder(q.payload);
        } catch {
          break; // sigue sin señal: el próximo intento lo vuelve a probar
        }
        removeQueuedOrder(restaurantId, q.clientId, 'waiter');
        if (res.error) {
          setAviso({ text: `Un pedido guardado sin señal no entró a cocina · ${lugar}: ${res.error} Vuelve a apuntarlo.`, bad: true });
          continue;
        }
        setAviso({ text: `El pedido guardado sin señal ya está en cocina · ${lugar}` });
        const ahora = selRef.current;
        const n = cliente?.tableNumber;
        if (n && ahora.kind === 'mesa' && ahora.n === n) await cargarMesa(n);
      }
    } finally {
      reenviando.current = false;
      contarCola();
    }
  }, [restaurantId, cargarMesa, contarCola]);
  useEffect(() => {
    void reenviarCola();
    const onOnline = () => { void reenviarCola(); };
    window.addEventListener('online', onOnline);
    const id = setInterval(() => {
      try { if (getQueuedOrders(restaurantId, 'waiter').length > 0) void reenviarCola(); } catch { /* sin almacenamiento */ }
    }, 15_000);
    return () => { clearInterval(id); window.removeEventListener('online', onOnline); };
  }, [reenviarCola, restaurantId]);

  /* ── Enviar a cocina ──────────────────────────────────────── */
  const enviar = useCallback(() => {
    if (sel.kind === 'none' || carrito.length === 0 || enLimpieza) return;
    const mesa = sel.kind === 'mesa' ? sel.n : null;
    const alergiaMesa = mesa ? mesas.find((m) => m.n === mesa)?.alergia ?? null : null;
    const k = cartKey(sel);
    if (carrito.some((l) => lineasEnCamino.current.has(l))) return;
    const aEnviar = [...carrito];
    /* UUID de verdad, no una cadena con pinta de id: `orders.client_id` es
       una columna `uuid` y el esquema la valida con `z.string().uuid()`.
       Con un `srv-<mesero>-<hora>` el envío moría con «Invalid uuid» —
       visto tal cual contra la base local, con la comanda ya apuntada y
       sin forma de mandarla. */
    const clientId = crypto.randomUUID();
    const subtotal = aEnviar.reduce((s, l) => s + unidadDeCarrito(l) * l.quantity, 0);
    const aplicaPropina = mesa ? tipEnabled : tipEnabledPickup;
    const idLlevar = sel.kind === 'llevar' ? sel.id : null;
    const metaEnviada = idLlevar ? llevarMeta[idLlevar] ?? null : null;

    const input = {
      restaurantId,
      clientId,
      waiterId,
      /* «¿Cuándo pasa?» (209): el servidor lo deja en espera y lo pasa solo
         a cocina a su hora. */
      ...(metaEnviada?.programadoPara ? { programadoPara: metaEnviada.programadoPara } : {}),
      items: aEnviar.filter((l) => !l.open).map((l) => ({
        productId: l.productId,
        name: l.name,
        price: l.price,
        quantity: l.quantity,
        options: l.options.map((o) => ({
          groupId: o.groupId, choiceId: o.choiceId, ...(o.variantId ? { variantId: o.variantId } : {}),
        })),
        ...(l.note ? { note: l.note } : {}),
      })),
      /* Los artículos libres viajan aparte: `items` se contrasta contra el
         catálogo —precio autoritativo desde la base— y un artículo libre no
         tiene con qué contrastarse. Ese es su motivo de existir (M-09). */
      openItems: aEnviar.filter((l) => l.open).map((l) => ({
        name: l.name, price: l.price, quantity: l.quantity, ...(l.note ? { note: l.note } : {}),
      })),
      customer: {
        name: mesa ? `Mesa ${mesa}` : (nombreLlevar || 'Mostrador'),
        phone: '',
        type: (mesa ? 'DINE_IN' : 'PICKUP') as 'PICKUP' | 'DINE_IN',
        ...(mesa ? { tableNumber: mesa } : {}),
        /* La alergia de la mesa viaja en la nota del PEDIDO: es la que el
           agente imprime («NOTA: …») y la que enseña la pantalla de cocina.
           En cada envío, no solo en el primero. */
        ...(mesa && alergiaMesa ? { notes: `ALERGIA: ${alergiaMesa}` } : {}),
      },
      tipAccepted: aplicaPropina && subtotal > 0,
    };

    /* ENVÍO SIN ESPERA. El mesero no se queda mirando «Enviando…»: el
       carrito se vacía al tocar, sus líneas pasan a «Falta servir» marcadas
       como enviándose (ver EnvioEnVuelo) y puede seguir con la siguiente
       mesa mientras la nube contesta. Es seguro por lo mismo que ya lo era
       el modo sin conexión:
         · WRITE-AHEAD: el pedido se guarda en la cola del aparato ANTES de
           tocar la red y solo sale de ella con un resultado definitivo;
         · el `clientId` idempotente (migración 061) impide duplicarlo.
       Si la nube lo RECHAZA (un plato que se agotó, un permiso), las líneas
       vuelven al carrito de su mesa con el motivo: nada se pierde en
       silencio. Y mientras una mesa tiene un envío en vuelo no se puede
       cobrar ni cerrar (puedeCobrar / busy): cerrarla antes de que llegue el
       pedido lo dejaría colgando de una mesa ya libre. */
    const unidades = aEnviar.reduce((s, l) => s + l.quantity, 0);
    const lugar = mesa ? `Mesa ${mesa}` : 'Para llevar';

    const quitarDelVuelo = () => setEnVuelo((prev) => {
      const quedan = (prev[k] ?? []).filter((e) => e.clientId !== clientId);
      const out = { ...prev };
      if (quedan.length) out[k] = quedan; else delete out[k];
      return out;
    });
    /* Las líneas rechazadas vuelven DELANTE de lo que se haya apuntado
       mientras tanto en esa mesa: son lo que se pidió primero. */
    const devolverAlCarrito = (error: string) => {
      const identificaPlato = aEnviar.some((l) => error.includes(`"${l.name}"`));
      const lineas = aEnviar.map((l) => ({
        ...l, errorEnvio: !identificaPlato || error.includes(`"${l.name}"`)
          ? error : 'Pendiente. Corrige el platillo señalado antes de reenviar.',
      }));
      setCarts((prev) => ({ ...prev, [k]: [...lineas, ...(prev[k] ?? [])] }));
      if (idLlevar && metaEnviada) setLlevarMeta((prev) => ({ ...prev, [idLlevar]: prev[idLlevar] ?? metaEnviada }));
    };

    for (const l of aEnviar) lineasEnCamino.current.add(l);
    const soltar = () => { for (const l of aEnviar) lineasEnCamino.current.delete(l); };
    /* Si el aparato no puede guardarla (memoria llena, modo privado), no se
       envía: sin copia local, un corte de red la perdería (1.4 + 0.11). */
    const guardado = saveQueuedOrder(restaurantId, { clientId, payload: input, queuedAt: new Date().toISOString() }, 'waiter');
    if (!guardado.ok) {
      soltar();
      setAviso({ text: `No se pudo proteger la comanda en este aparato porque ${causaNoGuardado(guardado.motivo)}. El borrador sigue abierto.`, bad: true });
      return;
    }
    setCarts((prev) => { const out = { ...prev }; delete out[k]; return out; });
    setEnVuelo((prev) => ({ ...prev, [k]: [...(prev[k] ?? []), { clientId, lineas: aEnviar }] }));
    setAviso({ text: `Enviando ${unidades} a cocina · ${lugar}…` });
    setQ('');
    if (!mesa) {
      setSel({ kind: 'none' });
      if (idLlevar) setLlevarMeta((prev) => { const out = { ...prev }; delete out[idLlevar]; return out; });
    }
    /* En el teléfono vuelve al salón: el mesero sigue con la siguiente
       mesa. En pantalla grande se queda donde está, que es lo que hace
       que no haya que moverse en todo el turno. */
    if (movil && !mesa) setPantalla('sala');

    void (async () => {
      try {
        const res = await createWaiterOrder(input).catch((error) => {
          if (!navigator.onLine) throw error;
          return createWaiterOrder(input);
        });
        removeQueuedOrder(restaurantId, clientId, 'waiter');
        if (res.error) {
          devolverAlCarrito(res.error);
          setAviso({ text: `${res.error} La comanda volvió al carrito · ${lugar}.`, bad: true });
          return;
        }
        setAviso({ text: res.programado && metaEnviada?.programadoPara
          ? `Programado · ${lugar}: pasa solo a cocina antes de las ${horaCorta(metaEnviada.programadoPara)}`
          : `${unidades} a cocina · ${lugar}` });
        /* Sin `router.refresh()` aquí ni tras las demás acciones del
           servicio: todas llaman a revalidarSalon(), y una acción que
           revalida YA trae la pantalla nueva en su propia respuesta (Next
           la pinta dentro de la acción — action-handler.js,
           skipPageRendering). El refresh pedía una SEGUNDA pintura completa
           del panel —layout con sus consultas incluido— por cada toque.
           La mesa se relee solo si sigue abierta: si el mesero ya pasó a
           otra, la leerá al volver. */
        const ahora = selRef.current;
        if (mesa && ahora.kind === 'mesa' && ahora.n === mesa) await cargarMesa(mesa);
      } catch {
        /* La nube no respondió. Se intenta el hub local del restaurante,
           SALVO si el pedido lleva artículos libres: el hub arma el pedido
           contra su copia del menú y ese descorche se perdería en silencio
           —el mesero vería «impreso» y ese dinero no llegaría nunca—. */
        const conLibres = aEnviar.some((l) => l.open);
        if (hubUrl && !conLibres) {
          const hub = await tryHubOrder(hubUrl, hubToken, input);
          if (hub?.success) {
            removeQueuedOrder(restaurantId, clientId, 'waiter');
            setAviso({ text: `Pedido ${hub.orderNumber} impreso — se sincroniza solo al volver la señal.` });
            return;
          }
        }
        setAviso({
          text: conLibres
            ? `Sin confirmación de cocina: el pedido con artículo libre quedó guardado aquí y se reenviará entero al volver la señal. Avísale a cocina a mano · ${lugar}.`
            : `Sin confirmación de cocina: el pedido quedó guardado en este aparato y se reenviará solo al volver la señal · ${lugar}.`,
          bad: true,
        });
      } finally {
        soltar();
        quitarDelVuelo();
        contarCola();
      }
    })();
  }, [sel, carrito, nombreLlevar, llevarMeta, waiterId, restaurantId, tipEnabled, tipEnabledPickup, hubUrl, hubToken, movil, cargarMesa, contarCola, mesas, enLimpieza]);

  /* ── Servir ───────────────────────────────────────────────── */
  /* Un plato servido NO saca aviso (EH-03): pasa de «Falta servir» a «En
     la mesa» delante de quien lo tocó, y eso ya es el acuse. El aviso de 9 s
     que traía se posaba encima del siguiente «Servido». Si fue un error, se
     deshace tocando el renglón en «En la mesa» (hoja de la línea). */
  const servir = useCallback((l: LineaServicio) => {
    if (!l.orderId) return;
    startWork(async () => {
      const res = await servirLineas(restaurantId, [l.id]);
      if (res.error) {
        /* Sin la migración 133 no se puede marcar plato a plato: se cae a
           servir la RONDA entera, que es lo que este sistema sabía hacer
           antes, y se dice en voz alta para que nadie crea que marcó uno. */
        if (res.needsMigration && l.orderId) {
          const alt = await updateOrderStatus(l.orderId, 'SERVED');
          if (!alt?.error) {
            setAviso({ text: 'Se marcó la ronda entera como servida (falta la migración 133).' });
            if (sel.kind === 'mesa') void cargarMesa(sel.n);
            return;
          }
        }
        setAviso({ text: res.error, bad: true });
        return;
      }
      if (sel.kind === 'mesa') void cargarMesa(sel.n);
    });
  }, [restaurantId, sel, cargarMesa]);

  /* «Servir todo» (EH-04): sale la ronda entera y se marca de un toque.
     Aquí sí hay aviso, con «Deshacer»: son varios platos de golpe y un
     toque equivocado los movería todos. */
  const servirTodo = useCallback(() => {
    const listas = resumen.cocina.filter((l) => !l.enviando && l.orderId);
    if (listas.length === 0) return;
    const unidades = listas.reduce((s, l) => s + l.cantidad, 0);
    startWork(async () => {
      const res = await servirLineas(restaurantId, listas.map((l) => l.id));
      if (res.error) {
        if (res.needsMigration) {
          const pedidos = [...new Set(listas.map((l) => l.orderId as string))];
          const alts = await Promise.all(pedidos.map((id) => updateOrderStatus(id, 'SERVED')));
          const fallo = alts.find((a) => a?.error);
          if (!fallo) {
            setAviso({ text: `${unidades} en la mesa (falta la migración 133).` });
            if (sel.kind === 'mesa') void cargarMesa(sel.n);
            return;
          }
        }
        setAviso({ text: res.error, bad: true });
        return;
      }
      setAviso({
        text: `${unidades} ${unidades === 1 ? 'platillo' : 'platillos'} en la mesa`,
        undo: () => {
          void deshacerServirLineas(restaurantId, res.ids ?? [], res.pedidosServidos ?? [])
            .then(() => { if (sel.kind === 'mesa') void cargarMesa(sel.n); });
        },
      });
      if (sel.kind === 'mesa') void cargarMesa(sel.n);
    });
  }, [resumen.cocina, restaurantId, sel, cargarMesa]);

  const deshacerServir = useCallback((l: LineaServicio) => {
    startWork(async () => {
      const res = await deshacerServirLineas(restaurantId, [l.id], l.orderId ? [l.orderId] : []);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      setHoja(null);
      setAviso({ text: `${l.nombre} vuelve a «falta servir»` });
      if (sel.kind === 'mesa') void cargarMesa(sel.n);
    });
  }, [restaurantId, sel, cargarMesa]);

  /* ── El pedido del QR ─────────────────────────────────────── */
  const aceptarQr = useCallback(() => {
    if (!pendientesQr) return;
    startWork(async () => {
      for (const o of ordersQr) {
        const res = await updateOrderStatus(o.id, 'PREP');
        if (res?.error) { setAviso({ text: res.error, bad: true }); return; }
      }
      setAviso({ text: 'Pedido del QR aceptado y mandado a cocina' });
      if (sel.kind === 'mesa') void cargarMesa(sel.n);
    });
  }, [pendientesQr, ordersQr, sel, cargarMesa]);

  /* Rechazar un pedido del comensal es CANCELARLO, y este sistema exige
     motivo para eso (migración 079). El prototipo lo borraba y ya. */
  const rechazarQr = useCallback(() => {
    const o = ordersQr[0];
    if (!o) return;
    setHoja({ k: 'anular', orderId: o.id, orderStatus: o.status as OrderStatus, item: null });
  }, [ordersQr]);

  /* ── Cobrar ───────────────────────────────────────────────── */
  const cobroEnVuelo = useRef(false);
  const [cobrando, setCobrando] = useState(false);
  const ejecutarCobro = useCallback(async (solicitud?: SolicitudCobro) => {
    if (cobroEnVuelo.current) return;
    let intento: ReturnType<typeof leerIntento>;
    try {
      // Persistir ANTES de enviar. Al reintentar se usa todo el payload original,
      // aunque la lectura en vivo ya muestre el plato pagado o la mesa libre.
      intento = solicitud
        ? prepararIntento(localStorage, restaurantId, waiterId, solicitud)
        : leerIntento(localStorage, restaurantId, waiterId);
    } catch {
      setAviso({ text: 'No se pudo guardar o leer el intento de cobro en este aparato.', bad: true });
      return;
    }
    if (!intento) return;
    cobroEnVuelo.current = true;
    setCobrando(true);
    try {
      const original = intento.solicitud;
      const { mesa, operacion } = original;
      const res = operacion === 'abono' || operacion === 'pagada'
        ? await ejecutarAbonoMesa(restaurantId, original, intento.id)
        : operacion === 'parte'
          ? await cobrarParteDeMesa(restaurantId, mesa, original.items, original.pagos, intento.id)
          : await freeTable(restaurantId, mesa, original.pagos, intento.id);
      const sigueEnMesa = selRef.current.kind === 'mesa' && selRef.current.n === mesa;
      if (res.error) {
        if (res.incierto === false) {
          resolverIntento(localStorage, restaurantId, waiterId, intento.id);
          if (sigueEnMesa) await cargarMesa(mesa);
        }
        setAviso({ text: res.incierto
          ? 'Cobro sin confirmar. Reintenta o vuelve a abrir Servicio para recuperar el resultado.'
          : res.error, bad: true });
        return;
      }
      resolverIntento(localStorage, restaurantId, waiterId, intento.id);
      if (sigueEnMesa) setHoja(null);
      if (operacion === 'cierre' || operacion === 'pagada') {
        if (sigueEnMesa) {
          setSel({ kind: 'none' });
          setPantalla('sala');
        }
        setAviso({ text: operacion === 'pagada' ? `Cuenta pagada cerrada · Mesa ${mesa} libre`
          : `${money(res.cobrado ?? 0)} cobrado · Mesa ${mesa} libre` });
      } else {
        setAviso({ text: `${money(res.cobrado ?? 0)} cobrado · la mesa sigue abierta` });
        if (sigueEnMesa) await cargarMesa(mesa);
      }
    } catch {
      setAviso({ text: 'No se pudo confirmar el cobro. Reintenta desde este aparato para recuperar el resultado.', bad: true });
    } finally {
      cobroEnVuelo.current = false;
      setCobrando(false);
    }
  }, [restaurantId, waiterId, money, cargarMesa]);

  useEffect(() => {
    const recuperar = () => { void ejecutarCobro(); };
    recuperar();
    window.addEventListener('online', recuperar);
    return () => window.removeEventListener('online', recuperar);
  }, [ejecutarCobro]);

  const cobrarTodo = useCallback((pagos: PagoCobro[]) => {
    if (sel.kind !== 'mesa' || !contextoCobro) return;
    void ejecutarCobro({
      mesa: sel.n, operacion: 'abono', cuenta: contextoCobro.cuenta, reparto: null, partes: [], pagos,
    });
  }, [sel, contextoCobro, ejecutarCobro]);

  const cobrarParte = useCallback((parte: LineaServicio[], pagos: PagoCobro[]) => {
    if (sel.kind !== 'mesa') return;
    const solicitud: SolicitudCobro = { mesa: sel.n, operacion: 'parte', items: parte.map((l) => l.id), pagos };
    void ejecutarCobro(solicitud);
  }, [sel, ejecutarCobro]);

  const abonarMesa = (pagos: PagoCobro[], reparto: string | null, partes: string[]) => {
    if (sel.kind !== 'mesa' || !contextoCobro || !puedeCobrar) return;
    const { n: mesa } = sel;
    const { cuenta } = contextoCobro;
    void ejecutarCobro({ mesa, operacion: 'abono', cuenta, reparto, partes, pagos });
  };

  const repartirMesa = async (cantidad: number) => {
    if (sel.kind !== 'mesa' || !contextoCobro || !puedeCobrar || cobroEnVuelo.current) return;
    const mesa = sel.n;
    cobroEnVuelo.current = true;
    setCobrando(true);
    try {
      const res = await guardarPartesMesa(restaurantId, mesa, contextoCobro.cuenta,
        contextoCobro.reparto?.id ?? null, cantidad);
      if ('error' in res) setAviso({ text: res.error, bad: true });
    } catch {
      setAviso({ text: 'No se pudo confirmar el reparto. Revisa la cuenta antes de cobrar.', bad: true });
    } finally {
      if (selRef.current.kind === 'mesa' && selRef.current.n === mesa) await cargarMesa(mesa);
      cobroEnVuelo.current = false;
      setCobrando(false);
    }
  };

  const cobrarLlevar = useCallback((pagos: PagoCobro[]) => {
    if (!pedidoSel) return;
    const id = pedidoSel.id;
    const numero = pedidoSel.order_number;
    startWork(async () => {
      const res = await cobrarPedidoParaLlevar(restaurantId, id, {
        method: pagos[0].method,
        amount: pagos[0].amount,
        cashReceived: pagos[0].cashReceived,
      });
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      setHoja(null);
      setSel({ kind: 'none' });
      setPantalla('sala');
      setAviso({ text: `Pedido ${numero} cobrado y entregado` });
    });
  }, [pedidoSel, restaurantId]);

  /* ── La mesa ──────────────────────────────────────────────── */
  const cambiarEstadoMesa = (accion: Parameters<typeof transicionDeMesa>[4]) => {
    if (sel.kind !== 'mesa' || !contextoCobro || trabajando || cobrando || envioPendiente) return;
    const { n } = sel;
    const turno = seatings[n]?.id ?? null;
    startWork(async () => {
      const res = await transicionDeMesa(restaurantId, n, turno, contextoCobro.cuenta, accion).catch(() => ({
        error: 'No se pudo confirmar el estado. Actualiza la mesa antes de volver a intentarlo.',
      }));
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      if (accion === 'sin_cobro' || accion === 'liberar') {
        setCarts((prev) => ({ ...prev, [`mesa-${n}`]: [] }));
      }
      if (selRef.current.kind === 'mesa' && selRef.current.n === n) {
        setHoja(null);
        if (accion === 'liberar') {
          setSel({ kind: 'none' });
          setPantalla('sala');
        } else {
          setVistaCarta(false);
          setPantalla('ticket');
        }
      }
      const estado = {
        limpiar: 'por limpiar', liberar: 'limpia y libre', reabrir: 'reabierta',
        sin_cobro: 'por limpiar · salida sin cobrar registrada',
      };
      setAviso({ text: `Mesa ${n} ${estado[accion]}` });
    });
  };

  /* Sin paso de limpieza (MES-03): «Liberar mesa» hace las dos transiciones
     de siempre seguidas —por limpiar y liberada—, con la misma bitácora.
     Si la segunda falla, la mesa queda «por limpiar» y el pie lo dice. */
  const liberarSinLimpieza = () => {
    if (sel.kind !== 'mesa' || !contextoCobro || trabajando || cobrando || envioPendiente) return;
    const { n } = sel;
    const turno = seatings[n]?.id ?? null;
    const cuenta = contextoCobro.cuenta;
    startWork(async () => {
      const falla = { error: 'No se pudo liberar la mesa. Actualiza la mesa antes de volver a intentarlo.' };
      const uno = await transicionDeMesa(restaurantId, n, turno, cuenta, 'limpiar').catch(() => falla);
      if (uno.error) { setAviso({ text: uno.error, bad: true }); return; }
      const dos = await transicionDeMesa(restaurantId, n, 'turno' in uno ? uno.turno ?? null : turno, cuenta, 'liberar').catch(() => falla);
      if (dos.error) {
        setAviso({ text: `Mesa ${n} quedó por limpiar: ${dos.error}`, bad: true });
        if (selRef.current.kind === 'mesa' && selRef.current.n === n) void cargarMesa(n);
        return;
      }
      setCarts((prev) => ({ ...prev, [`mesa-${n}`]: [] }));
      if (selRef.current.kind === 'mesa' && selRef.current.n === n) {
        setHoja(null);
        setSel({ kind: 'none' });
        setPantalla('sala');
      }
      setAviso({ text: `Mesa ${n} libre` });
    });
  };

  /* Liberar una mesa con platos apuntados sin enviar los BORRA (EH-05).
     Antes era un toque; ahora pide confirmación con la lista de lo que se
     pierde, para que se lea antes y no después. */
  const { confirm: confirmar, dialog: dialogoConfirmar } = useConfirm();
  const liberarConPerdida = async () => {
    const perdidos = resumen.nuevas;
    if (perdidos.length > 0) {
      const n = resumen.nNuevas;
      const ok = await confirmar({
        title: `¿Descartar ${n} ${n === 1 ? 'platillo' : 'platillos'} sin enviar?`,
        description: perdidos.map((l) => `${l.cantidad}× ${l.nombre}`).join(', '),
        warning: 'No llegaron a cocina y no se pueden recuperar.',
        confirmLabel: `Descartar ${n} y liberar`,
        cancelLabel: 'Volver',
      });
      if (!ok) return;
    }
    cambiarEstadoMesa('liberar');
  };

  const mover = useCallback((destino: number, juntar: boolean) => {
    if (sel.kind !== 'mesa') return;
    const origen = sel.n;
    startWork(async () => {
      const res = await moveTableOrders(restaurantId, origen, destino, juntar);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      /* Lo que estaba apuntado sin enviar se muda también: si no, el
         mesero mueve la mesa y los tres platos que acababa de teclear se
         quedan en una mesa que ya está vacía. */
      setCarts((prev) => {
        const out = { ...prev };
        const suyo = out[`mesa-${origen}`];
        if (suyo?.length) {
          out[`mesa-${destino}`] = [...(out[`mesa-${destino}`] ?? []), ...suyo];
          delete out[`mesa-${origen}`];
        }
        return out;
      });
      setHoja(null);
      setSel({ kind: 'mesa', n: destino });
      setAviso({ text: juntar ? `Mesas ${origen} y ${destino} juntadas` : `Movido a la mesa ${destino}` });
    });
  }, [sel, restaurantId]);

  const nombrarMesa = useCallback((nombre: string) => {
    if (sel.kind !== 'mesa') return;
    const n = sel.n;
    startWork(async () => {
      const res = await ponerNombreDeMesa(restaurantId, n, nombre);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
    });
  }, [sel, restaurantId]);

  const anotarAlergia = useCallback((alergia: string) => {
    if (sel.kind !== 'mesa') return;
    const n = sel.n;
    startWork(async () => {
      const res = await ponerAlergiaDeMesa(restaurantId, n, alergia);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      setAviso({ text: alergia ? `Alergia anotada: saldrá en cada comanda de la mesa ${n}` : 'Alergia quitada' });
    });
  }, [sel, restaurantId]);

  /** «Ese pepián era de la 7»: pasa el plato a otra cuenta sin anularlo. */
  const moverPlato = useCallback((l: LineaServicio, destino: number, cantidad: number) => {
    if (sel.kind !== 'mesa') return;
    const n = sel.n;
    startWork(async () => {
      const res = await moverPlatoDeMesa(restaurantId, l.id, cantidad, destino);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      setHoja(null);
      setAviso({ text: `${cantidad}× ${l.nombre} pasó a la mesa ${destino}${res.origenCerrado ? '. Esta cuenta quedó vacía' : ''}` });
      await cargarMesa(n);
    });
  }, [sel, restaurantId, cargarMesa]);

  const cambiarAsiento = useCallback((l: LineaServicio, asiento: number | null) => {
    if (sel.kind !== 'mesa') return;
    const n = sel.n;
    startWork(async () => {
      const res = await setItemSeat(restaurantId, l.id, asiento);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      setHoja(null);
      setAviso({ text: asiento ? `${l.nombre} · asiento ${asiento}` : `${l.nombre} · de la mesa` });
      await cargarMesa(n);
    });
  }, [sel, restaurantId, cargarMesa]);

  /* Sentar sin pedir: la mesa pasa a «Sin pedir» y se queda en el salón.
     seatTable ya revalida el salón (revalidarSalon). */
  const sentar = useCallback((personas: number) => {
    if (sel.kind !== 'mesa') return;
    const n = sel.n;
    startWork(async () => {
      const res = await seatTable(restaurantId, n, { partySize: personas });
      if ('error' in res && res.error) { setAviso({ text: res.error, bad: true }); return; }
      setHoja(null);
      setAviso({ text: `Mesa ${n} · ${personas} ${personas === 1 ? 'persona' : 'personas'} sin pedir` });
    });
  }, [sel, restaurantId]);

  const atender = useCallback(() => {
    if (sel.kind !== 'mesa') return;
    const n = sel.n;
    startWork(async () => {
      const res = await resolveTableCalls(restaurantId, n);
      if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      setAviso({ text: 'Aviso atendido' });
    });
  }, [sel, restaurantId]);

  const imprimirCuenta = useCallback(() => {
    if (sel.kind !== 'mesa' || ordersVivos.length === 0) return;
    const n = sel.n;
    startWork(async () => {
      /* `personId: null` = la cuenta COMPLETA de la mesa. Los montos los
         recalcula el servidor desde los pedidos reales: aquí no se manda
         un solo número, para que lo impreso no pueda discrepar de lo que
         la mesa debe. */
      const res = await printTableBillShare({
        restaurantId,
        tableNumber: n,
        mode: 'single',
        peopleIds: [],
        names: {},
        assignment: {},
        personId: null,
      });
      setAviso(res?.error ? { text: res.error, bad: true } : { text: 'Cuenta enviada a la impresora' });
    });
  }, [sel, ordersVivos.length, restaurantId]);

  const reimprimirRecibos = () => {
    startWork(async () => {
      for (const pedido of ordersVivos) {
        const res = await printReceiptViaAgent(pedido.id);
        if (res.error) { setAviso({ text: res.error, bad: true }); return; }
      }
      setAviso({ text: 'Recibos enviados a la impresora' });
    });
  };

  /* ── Elegir mesa ──────────────────────────────────────────── */
  const elegir = useCallback((n: number) => {
    setSel({ kind: 'mesa', n });
    setQ('');
    setCat(null);
    setHoja(null);
    /* Una mesa LIBRE se toca para tomarle el pedido: va directo a la carta.
       Antes caía en una comanda vacía («Mesa abierta y sin nada») y había
       que tocar «Agregar platos»: un paso que no decidía nada. */
    const libre = puedeTomarPedidos && mesas.find((m) => m.n === n)?.estado === 'libre';
    const aLaCarta = (vistaCarta || libre) && !seatings[n]?.limpiezaDesde;
    setVistaCarta(aLaCarta);
    setPantalla(aLaCarta ? 'comanda' : 'ticket');
  }, [seatings, vistaCarta, mesas, puedeTomarPedidos]);

  /* Cada «Para llevar» es un pedido nuevo. El que estaba a medias no se
     toca: queda en «Sin enviar» con su nombre (antes se mezclaba con este). */
  const abrirLlevar = useCallback((nombre: string, programadoPara: string | null = null) => {
    const anterior = selRef.current;
    const guardado = anterior.kind === 'llevar' && (carts[cartKey(anterior)]?.length ?? 0) > 0
      ? (llevarMeta[anterior.id]?.nombre || 'Mostrador') : null;
    const id = nuevoIdLlevar();
    setLlevarMeta((prev) => ({ ...prev, [id]: { nombre, desde: Date.now(), programadoPara } }));
    setSel({ kind: 'llevar', id });
    setCarts((prev) => ({ ...prev, [`llevar:${id}`]: [] }));
    setHoja(null);
    setQ('');
    setVistaCarta(true);
    if (movil) setPantalla('comanda');
    if (guardado) setAviso({ text: `Lo de ${guardado} quedó guardado en «Sin enviar».` });
    else if (nombre) setAviso({ text: programadoPara ? `Pedido para ${nombre} · pasa a las ${horaCorta(programadoPara)}` : `Pedido para ${nombre}` });
  }, [movil, carts, llevarMeta]);

  /** Retoma un pedido de mostrador sin enviar, tal cual quedó. */
  const retomarLlevar = useCallback((id: string) => {
    setSel({ kind: 'llevar', id });
    setQ('');
    setVistaCarta(true);
    if (movil) setPantalla('comanda');
  }, [movil]);

  /* Los pedidos de mostrador con algo apuntado y sin enviar, del más viejo
     al más nuevo. Uno vacío no se lista: no hay nada que retomar. Se lee
     de los CARRITOS, no de los nombres: un carrito con platillos y sin
     nombre (borrador viejo, nombre perdido) sale como «Mostrador» en vez
     de quedar invisible. */
  const sinEnviar = useMemo(() => Object.entries(carts)
    .filter(([k, lineas]) => k.startsWith('llevar:') && lineas.length > 0)
    .map(([k, lineas]) => {
      const id = k.slice('llevar:'.length);
      const m = llevarMeta[id] ?? { nombre: '', desde: 0, programadoPara: null };
      return { id, ...m, lineas };
    })
    .sort((a, b) => a.desde - b.desde), [llevarMeta, carts]);

  /* ── Teclado ──────────────────────────────────────────────── */
  const favs = useMemo(() => {
    const porId = new Map(products.filter((p) => p.is_active).map((p) => [p.id, p]));
    return (puestos ?? []).map((id) => id ? porId.get(id) ?? null : null);
  }, [products, puestos]);

  const abiertas = useMemo(() => mesas.filter((m) => m.estado !== 'libre'), [mesas]);

  /* ⌘K / Ctrl K es de la PALETA del módulo, y de nadie más mientras el
     módulo esté abierto. El buscador global del panel escucha la misma
     tecla en `window`: sin esto se abrían LOS DOS a la vez, la paleta
     encima y el buscador debajo, y el foco se lo quedaba el de debajo —lo
     que se tecleaba iba a una caja que no se veía—. Se atiende en CAPTURA
     y se corta la propagación, así el otro ni se entera. */
  useEffect(() => {
    function onModK(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      e.stopPropagation();
      if ((e.target as HTMLElement | null)?.closest('dialog[open]')) return;
      setPaleta(true);
    }
    window.addEventListener('keydown', onModK, true);
    return () => window.removeEventListener('keydown', onModK, true);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const escribiendo = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      const mod = e.metaKey || e.ctrlKey;

      /* ⌘/Ctrl ⏎ ya no manda: abre el resumen (EH-01). Dentro del
         resumen, el mismo atajo lo envía. Dos veces a propósito. */
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        if (hoja?.k === 'revisar') { setHoja(null); enviar(); return; }
        if (!hoja && !paleta && resumen.nNuevas > 0) setHoja({ k: 'revisar' });
        return;
      }
      if (e.key === 'Escape') {
        if (paleta) { setPaleta(false); return; }
        if (hoja) return;                       // la hoja se cierra sola
        if (movil && pantalla !== 'sala') { setVistaCarta(false); setPantalla('sala'); return; }
        return;
      }
      /* A partir de aquí, nada mientras se escribe: un «3» dentro del
         buscador es parte de «3 limonadas», no el atajo del tercer
         favorito. */
      if (escribiendo || hoja || paleta) return;

      if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        if (puedeCobrar) setHoja({ k: 'cobrar' });
        return;
      }
      if (e.key === '?') { e.preventDefault(); setHoja({ k: 'atajos' }); return; }
      /* «/» vuelve al buscador de la carta. La hoja de atajos lo prometía
         y nadie lo atendía. */
      if (e.key === '/' && !mod) {
        const campo = document.querySelector<HTMLInputElement>('.sv-find > input');
        if (campo) { e.preventDefault(); campo.focus(); campo.select(); }
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (e.altKey) {
          /* Salta a la mesa abierta N **tal como se ven**: el prototipo
             usaba el orden del array y no el de la lista, así que Alt+3
             abría una mesa distinta de la tercera que se veía. */
          const m = abiertas[i];
          if (m) { e.preventDefault(); elegir(m.n); }
        } else {
          const p = favs[i];
          if (p && !e.repeat) { e.preventDefault(); agregarProducto(p, 1); }
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paleta, hoja, movil, pantalla, resumen.nNuevas, puedeCobrar, enviar, abiertas, favs, elegir, agregarProducto]);

  /* ── Lo que el pie puede hacer ────────────────────────────── */
  const tituloSel = sel.kind === 'mesa'
    ? (mesaSel?.etiqueta ?? `Mesa ${sel.n}`)
    : sel.kind === 'llevar' ? `Para llevar${nombreLlevar.trim() ? ` · ${nombreLlevar.trim()}` : ''}`
    : pedidoSel ? `Llevar · ${pedidoSel.customer_name}` : '';
  const programadoSel = sel.kind === 'llevar' ? llevarMeta[sel.id]?.programadoPara ?? null : null;
  const subSel = sel.kind === 'mesa' && mesaSel
    ? [subtituloDeMesa(mesaSel), ordersVivos.length ? `Ronda ${ordersVivos.length}` : null, mesaSel.mesero]
      .filter(Boolean).join(' · ')
    : sel.kind === 'llevar' ? (programadoSel ? `Mostrador · pasa a las ${horaCorta(programadoSel)}` : 'Mostrador · no ocupa mesa')
    : pedidoSel ? `${shortOrderNumber(pedidoSel.order_number)} · mostrador` : '';

  const nivelesPlano = useMemo(() => nivelesConMesas(floorPlan), [floorPlan]);
  const nivelActivo = nivel ?? nivelesPlano[0]?.id ?? '';
  const ocupacionNiveles = useMemo(
    () => (floorPlan ? ocupacionPorNivel(floorPlan, mesas) : new Map<string, { con: number; total: number }>()),
    [floorPlan, mesas],
  );
  const conPlano = hayPlano(floorPlan);
  const planoVisible = !vistaCarta;
  const vistaSalon: VistaSalon = vistaElegida ?? (movil ? 'mesas' : 'plano');
  /* El selector solo existe donde hay algo que elegir. */
  const eligeVista = conPlano && planoVisible;
  const sinEntrega = ordersVivos.some((pedido) => pedido.status !== 'SERVED') || !!pendientesQr;
  const puedeLimpiar = !!contextoCobro && !enLimpieza && !sinEntrega && !envioPendiente
    && resumen.nNuevas === 0 && (contextoCobro.saldada || (!!mesaSel?.desde && ordersVivos.length === 0));

  const accionesPaleta: AccionPaleta[] = useMemo(() => [
    { label: 'Revisar y enviar a cocina', hint: atajo(mod, '⏎'), run: () => { setPaleta(false); setHoja({ k: 'revisar' }); }, enabled: resumen.nNuevas > 0 },
    { label: etiquetaCobro, hint: 'Alt C', run: () => { setPaleta(false); setHoja({ k: 'cobrar' }); }, enabled: puedeCobrar },
    { label: 'Pedido para llevar', hint: 'sin mesa', run: () => { setPaleta(false); setHoja({ k: 'llevar' }); }, enabled: pickupEnabled },
    { label: 'Juntar o mover mesa', hint: 'la mesa abierta', run: () => { setPaleta(false); setHoja({ k: 'mesa' }); }, enabled: sel.kind === 'mesa' },
    { label: 'Cobrar algo que no está en la carta', hint: 'artículo libre', run: () => { setPaleta(false); setHoja({ k: 'libre', nombre: '' }); }, enabled: sel.kind !== 'none' },
    { label: 'Mostrar ayuda', hint: aprendiz ? 'activa' : 'apagada', run: () => { setPaleta(false); cambiarAprendiz(); } },
    { label: 'Modo servicio', hint: 'pantalla completa', run: () => { setPaleta(false); servicio?.toggle(); }, enabled: !!servicio && !servicio.active },
    { label: 'Atajos de teclado', hint: '?', run: () => { setPaleta(false); setHoja({ k: 'atajos' }); } },
    { label: 'Preparar turno', hint: 'favoritos', run: () => { setPaleta(false); setHoja({ k: 'turno' }); } },
    /* Ficha 2.5: practicar una mesa completa sin que nada cuente. */
    { label: 'Turno de práctica', hint: 'nada cuenta', run: () => {
      setPaleta(false);
      window.location.assign(panelHref(panelBaseFrom(window.location.pathname), '/admin/mesero/practica'));
    } },
  ], [resumen.nNuevas, puedeCobrar, etiquetaCobro, pickupEnabled, sel.kind, aprendiz, cambiarAprendiz, mod, servicio]);

  /* ══════════════════════════════════════════════════════════
     LO QUE SE DIBUJA
     ══════════════════════════════════════════════════════════ */

  const cartaProps = {
    products, categories, favs, alias: preferencias.alias, q, setQ, cat, setCat, qtyOf,
    onTurno: () => setHoja({ k: 'turno' }),
    onAdd: agregarProducto,
    onOpts: (p: Product, qty: number) => setHoja({ k: 'mods', product: p, qty }),
    onRemove: quitarUno,
    onReponer: puedeAgotar ? (p: Product) => { void agotar(p, false); } : undefined,
    onOpenItem: (nombre: string) => setHoja({ k: 'libre', nombre }),
    onVoz: () => setHoja({ k: 'voz' }),
    conTeclado, aprendiz, hayVoz, money,
  };

  const comandaProps = {
    resumen, money,
    pendientes: pendientesQr,
    onAceptarQr: aceptarQr,
    onRechazarQr: rechazarQr,
    atencion: mesaSel?.atencion ?? null,
    onAtender: atender,
    onStep: paso,
    onEditar: (l: LineaServicio) => {
      const p = products.find((x) => x.id === l.productId);
      if (!p || !l.carrito) {
        // Un artículo libre no tiene hoja de opciones: se edita con el ±.
        setAviso({ text: 'Este artículo se escribió a mano: cambia la cantidad con − y +.' });
        return;
      }
      setHoja({ k: 'mods', product: p, qty: l.cantidad, line: l.carrito, ...(hoja?.k === 'revisar' ? { volver: 'revisar' as const } : {}) });
    },
    onServir: servir,
    onServirTodo: servirTodo,
    onLinea: (l: LineaServicio) => setHoja({ k: 'linea', linea: l }),
    aprendiz,
    ocupado: trabajando,
    onOtraRonda: sel.kind === 'mesa' ? repetirRonda : undefined,
    unidadesRonda,
    alergia: sel.kind === 'mesa' ? mesaSel?.alergia ?? null : null,
  };

  /* La mesa se está leyendo y todavía no hay nada que enseñar. */
  const leyendo = cargandoMesa && lineas.length === 0;

  const pie = (
    <>
      <div className="sv-foot-row">
        <span className="sv-foot-label">Total</span>
        <span className="sv-foot-total">{leyendo ? '—' : money(totalMesa)}</span>
      </div>
      {desglose && desglose.tip > 0 && (
        <div className="sv-foot-note">Propina incluida: {money(desglose.tip)}</div>
      )}
      {resumenCobro && <div className="sv-foot-note">{resumenCobro}</div>}
      {enLimpieza && (
        <button type="button" className="sv-cta" disabled={trabajando || !contextoCobro}
          onClick={() => void liberarConPerdida()}>
          {mesaSel.sinEnviar > 0 ? `Descartar ${mesaSel.sinEnviar} sin enviar y liberar` : 'Confirmar limpieza y liberar'}
        </button>
      )}
      {puedeLimpiar && (pasoLimpieza ? (
        <button type="button" className="sv-cta" disabled={trabajando || cobrando}
          onClick={() => cambiarEstadoMesa('limpiar')}>Pasar a limpieza</button>
      ) : (
        <button type="button" className="sv-cta" data-tone="ok" disabled={trabajando || cobrando}
          onClick={liberarSinLimpieza}>Liberar mesa</button>
      ))}
      {contextoCobro?.saldada && sinEntrega && <div className="sv-foot-note">Pagada · quedan pedidos por entregar.</div>}
      {!enLimpieza && resumen.nNuevas > 0 && (
        <button type="button" className="sv-cta" onClick={() => setHoja({ k: 'revisar' })}>
          {`Revisar pedido · ${resumen.nNuevas}`}
          {conTeclado && <span className="sv-cta-key">{atajo(mod, '⏎')}</span>}
        </button>
      )}
      {puedeCobrar && !contextoCobro?.saldada && (
        <button type="button" className="sv-cta" data-tone="ok" onClick={() => setHoja({ k: 'cobrar' })}>
          {etiquetaCobro}
          {conTeclado && <span className="sv-cta-key">Alt C</span>}
        </button>
      )}
      {sel.kind === 'mesa' && (
        <div className="sv-mesa-acciones">
          {enLimpieza && puedeGestionarCuenta && (
            <button type="button" className="sv-cta" data-tone="quiet" disabled={trabajando || !contextoCobro}
              onClick={() => cambiarEstadoMesa('reabrir')}>Reabrir mesa</button>
          )}
          {puedeCobrar && contextoCobro?.saldada && (
            <button type="button" className="sv-cta" data-tone="quiet" onClick={() => setHoja({ k: 'cobrar' })}>Ver pagos</button>
          )}
          {contextoCobro?.saldada && (
            <button type="button" className="sv-cta" data-tone="quiet" disabled={trabajando}
              onClick={reimprimirRecibos}>Reimprimir recibos</button>
          )}
          {!enLimpieza && puedeTomarPedidos && (movil || planoVisible) && (
            <button type="button" className="sv-cta" data-tone="quiet"
              onClick={() => { setVistaCarta(true); setPantalla('comanda'); }}>
              <Icon name="plus" size={17} aria-hidden /> Agregar platillos
            </button>
          )}
        </div>
      )}
      {sel.kind === 'llevar' && resumen.nNuevas === 0 && (
        <div className="sv-foot-note">Toca un platillo para empezar el pedido de mostrador.</div>
      )}
      {conTeclado && (
        <div className="sv-foot-keys">
          1-9 los más pedidos · {atajo(mod, 'K')} buscar · {atajo(mod, '⏎')} enviar · Alt C cobrar · ? atajos
        </div>
      )}
    </>
  );

  return (
    <div className="sv" ref={raiz}>
      {/* El armazón es lo que se MIDE (`container-type` en `.sv-frame`).
          Las hojas y la paleta van fuera a propósito: son `position:
          fixed` y un contenedor de consulta las volvería relativas al
          módulo en vez de a la pantalla. */}
      <div className="sv-frame">
      {/* ── Barra superior: solo en tablet y PC ── */}
      {!movil && (
        <div className="sv-top">
          {!servicio?.active && <div className="sv-top-id">
            <span className="sv-top-mark">
              {logoUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={assetSrc(logoUrl, 96)} alt="" />
                : restaurantName.slice(0, 1).toUpperCase()}
            </span>
            <span className="sv-top-name">
              {restaurantName}
              <span className="sv-top-sub" style={{ display: 'block' }}>{waiterName} · turno de hoy</span>
            </span>
          </div>}

          {planoVisible ? <div className="sv-hs" style={{ flex: 1, minWidth: 0, padding: 2 }}>
            {abiertas.map((m, i) => (
              <button
                key={m.n}
                type="button"
                className="sv-tab"
                data-st={m.estado}
                data-on={sel.kind === 'mesa' && sel.n === m.n ? '1' : '0'}
                onClick={() => elegir(m.n)}
              >
                {conTeclado && i < 9 && <span className="sv-tab-key">{mod === '⌘' ? `⌥${i + 1}` : `Alt ${i + 1}`}</span>}
                <span style={{ fontWeight: 600 }}>Mesa {m.n}</span>
                {m.total > 0 && <span className="sv-tab-total">{redondear(m.total)}</span>}
                {m.atencion ? <span className="sv-tab-dot" style={{ background: 'var(--c-danger-solid)' }} /> : <span className="sv-tab-dot" />}
              </button>
            ))}
            {abiertas.length === 0 && (
              <span style={{ fontSize: 13, color: 'var(--u-text-3)', alignSelf: 'center' }}>
                Ninguna mesa abierta todavía
              </span>
            )}
          </div> : <span style={{ flex: 1 }} />}

          <Ghost onClick={() => setPaleta(true)} icon={planoVisible ? 'search' : 'more'}>
            {planoVisible ? 'Buscar platillo, mesa o acción' : 'Acciones'}
            {conTeclado && <Key>{atajo(mod, 'K')}</Key>}
          </Ghost>
          {!servicio?.active && <Ghost onClick={cambiarAprendiz} on={aprendiz} title="Muestra indicaciones en pantalla. Los pedidos siguen siendo reales.">Mostrar ayuda</Ghost>}
          {servicio && !servicio.active && (
            <Ghost
              onClick={servicio.toggle}
              icon={servicio.active ? 'x' : 'monitor'}
              soloIcono
              title="Entrar en modo servicio"
            />
          )}
        </div>
      )}

      <div className="sv-body" data-plano={planoVisible ? '1' : undefined}>
        {/* ══ RIEL / SALÓN ══ */}
        {(!movil || pantalla === 'sala') && (
          <div className={movil ? 'sv-pane' : planoVisible ? 'sv-rail sv-rail-plano' : 'sv-rail'}>
            {/* UNA fila de mandos y UNA de filtros. El teléfono traía título,
                contador, tres botones, filtros, zonas y un pie fijo: media
                pantalla antes de la primera mesa. El título ya lo dice la
                barra del panel; aprendiz y modo servicio viven en la búsqueda. */}
            <div className="sv-rail-head" data-movil={movil ? '1' : undefined}>
              <div className="sv-sala-bar">
                {volverASalon && (
                  <button type="button" className="sv-ghost" data-icon={movil ? '1' : undefined} aria-label="Volver al tablero de Mesas"
                    onClick={() => router.push(panelHref(panelBaseFrom(window.location.pathname), '/admin/mesas'))}>
                    <Icon name="chevronLeft" size={17} />
                    {!movil && <span>Mesas</span>}
                  </button>
                )}
                {eligeVista ? (
                  <div className="sv-seg" role="group" aria-label="Cómo ver el salón">
                    {(['mesas', 'plano'] as const).map((v) => (
                      <button key={v} type="button" className="sv-seg-b" data-on={vistaSalon === v ? '1' : '0'}
                        aria-pressed={vistaSalon === v} onClick={() => elegirVista(v)}>
                        {!movil && <Icon name={v === 'mesas' ? 'grid' : 'layout'} size={16} />}
                        {v === 'mesas' ? 'Mesas' : 'Plano'}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="sv-sala-id" data-solo={eligeVista ? undefined : '1'}>
                  <h1 className={eligeVista ? 'sr-only' : 'sv-rail-title'}>Salón</h1>
                  {(!movil || !eligeVista) && <div className="sv-rail-sub">{resumenDelSalon(mesas)}</div>}
                </div>
                {movil && <Ghost onClick={() => setPaleta(true)} icon="search" soloIcono title="Buscar platillo, mesa o acción" />}
                {pickupEnabled && (
                  <button type="button" className="sv-ghost sv-llevar-b" aria-label="Para llevar" onClick={() => setHoja({ k: 'llevar' })}>
                    <Icon name="bag" size={17} />
                    {/* Con «← Mesas» delante, en el teléfono no cabe la frase
                        entera (se salía 27 px a 375 de ancho). */}
                    <span>{movil && volverASalon ? 'Llevar' : 'Para llevar'}</span>
                  </button>
                )}
              </div>
              {enCola > 0 && (
                <div className="sv-chip" data-st="borrador" style={{ alignSelf: 'flex-start' }}>
                  {enCola} {enCola === 1 ? 'pedido espera' : 'pedidos esperan'} señal
                </div>
              )}

              <div className="sv-hs sv-hs-fade">
                {FILTROS.map((f) => (
                  <Pill key={f} on={filtro === f} onClick={() => setFiltro(f)}>
                    {f === 'Mías' ? 'Mis mesas' : f}
                    {f === 'Mías' && misMesas > 0 && (
                      <span className="t-mono" style={{ marginLeft: 6, opacity: 0.7 }}>{misMesas}</span>
                    )}
                  </Pill>
                ))}
              </div>

              {!planoVisible && (
                <Ghost onClick={() => setVistaCarta(false)} icon="layout">Volver al salón</Ghost>
              )}

              <LeyendaSalon mesas={mesas} />

              {aprendiz && (
                <div className="sv-hint">
                  Toca una mesa para abrir su pedido. El color te dice qué le falta:
                  azul = por atender, azafrán = esperando comida, blanca = comiendo, negra = pidió la cuenta.
                  {/* SALON-01: la ayuda no aísla nada. El nombre anterior, «Modo
                      aprendiz», hacía creer que los pedidos eran de práctica. */}
                  <strong style={{ display: 'block', marginTop: 6 }}>
                    Estás en el restaurante real: lo que envíes llega a cocina y lo que cobres entra a caja.
                  </strong>
                  <button type="button" onClick={() => window.location.assign(panelHref(panelBaseFrom(window.location.pathname), '/admin/mesero/practica'))}
                    style={{ all: 'unset', cursor: 'pointer', color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                    Para practicar sin afectar nada, abre el turno de práctica
                  </button>
                </div>
              )}
            </div>

            {(
              <div className={`sv-vs ${movil ? '' : 'sv-rail-list'}`} style={movil ? { padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 } : undefined}>
                {/* Los «para llevar» en marcha, arriba del salón. Sin esto el
                    mostrador era una puerta de un solo sentido: se mandaba el
                    pedido y desaparecía sin forma de servirlo ni cobrarlo. */}
                {/* Pedidos de mostrador sin enviar (2026-11-30). Arriba de todo:
                    son clientes esperando en el mostrador. Solo si hay alguno. */}
                {sinEnviar.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <Kicker rule>Sin enviar · {sinEnviar.length}</Kicker>
                    {sinEnviar.map((g) => {
                      const unidades = g.lineas.reduce((n, l) => n + l.quantity, 0);
                      const total = g.lineas.reduce((t, l) => t + unidadDeCarrito(l) * l.quantity, 0);
                      const minutos = now ? Math.max(0, Math.round((now - g.desde) / 60_000)) : 0;
                      const elegido = sel.kind === 'llevar' && sel.id === g.id;
                      return (
                        <button key={g.id} type="button" className="sv-mesa" data-st="borrador"
                          data-on={elegido ? '1' : '0'} aria-current={elegido ? 'true' : undefined}
                          onClick={() => retomarLlevar(g.id)}>
                          <span className="sv-mesa-n"><Icon name="bag" size={17} /></span>
                          <span className="sv-mesa-id">
                            <span className="sv-mesa-title">{g.nombre || 'Mostrador'}</span>
                            <span className="sv-mesa-sub">
                              {elegido ? 'Apuntando ahora' : `${unidades} ${unidades === 1 ? 'platillo' : 'platillos'}${g.desde ? ` · ${minutos < 1 ? 'recién' : `hace ${minutos} min`}` : ''}`}
                              {g.programadoPara ? ` · pasa ${horaCorta(g.programadoPara)}` : ''}
                            </span>
                          </span>
                          <span className="sv-mesa-right">
                            <span className="sv-mesa-total">{redondear(total)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {llevarActivos.length > 0 && filtro !== 'Libres' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <Kicker rule>Para llevar · {llevarActivos.length}</Kicker>
                    {llevarActivos.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        className="sv-mesa"
                        data-st={o.status === 'SERVED' ? 'listo' : 'cocina'}
                        data-on={sel.kind === 'pedido' && sel.id === o.id ? '1' : '0'}
                        onClick={() => {
                          setSel({ kind: 'pedido', id: o.id });
                          if (movil) setPantalla('ticket');
                        }}
                      >
                        <span className="sv-mesa-n"><Icon name="bag" size={17} /></span>
                        <span className="sv-mesa-id">
                          <span className="sv-mesa-title">{o.customer_name}</span>
                          <span className="sv-mesa-sub">{shortOrderNumber(o.order_number)}</span>
                        </span>
                        <span className="sv-mesa-right">
                          <span className="sv-mesa-total">{redondear(Number(o.total ?? 0))}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {eligeVista && vistaSalon === 'plano' && floorPlan && mesasVisibles.length > 0 ? (
                  <>
                    {nivelesPlano.length > 1 && (
                      <div className="sv-hs sv-zonas" aria-label="Zonas del salón">
                        {nivelesPlano.map((l) => (
                          <Pill key={l.id} on={nivelActivo === l.id} onClick={() => setNivel(l.id)}>
                            {l.name} · {ocupacionNiveles.get(l.id)?.con ?? 0}/{ocupacionNiveles.get(l.id)?.total ?? 0}
                          </Pill>
                        ))}
                      </div>
                    )}
                    <SalonPlano mesas={mesasVisibles} sel={sel.kind === 'mesa' ? sel.n : null}
                      onPick={elegir} money={redondear} floorPlan={floorPlan} nivel={nivelActivo} />
                  </>
                ) : movil || planoVisible ? (
                  <SalonFichas mesas={mesasVisibles} sel={sel.kind === 'mesa' ? sel.n : null} onPick={elegir} money={redondear} />
                ) : (
                  <SalonRiel mesas={mesasVisibles} sel={sel.kind === 'mesa' ? sel.n : null} onPick={elegir} money={redondear} estrecho={estrecho} />
                )}
                {mesasVisibles.length === 0 && (
                  <div className="sv-vacio">{filtro === 'Mías' ? 'Todavía no atiendes ninguna mesa. Abre una desde «Todas» o «Libres».' : `No hay mesas en «${filtro}».`}</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ══ CARTA ══ */}
        {((!movil && !planoVisible) || (movil && pantalla === 'comanda')) && (
          <div className="sv-carta">
            {movil && (
              <div className="sv-m-head">
                <button type="button" className="sv-m-back" onClick={() => {
                  /* Con algo apuntado, atrás es la comanda; sin nada, el salón:
                     nadie quiere pasar por una comanda vacía para salir. */
                  if (sel.kind === 'mesa' && lineas.length > 0) setPantalla('ticket');
                  else { setVistaCarta(false); setPantalla('sala'); }
                }} aria-label={sel.kind === 'mesa' && lineas.length > 0 ? 'Volver a la comanda' : 'Volver al salón'}>
                  <Icon name="chevronLeft" size={20} />
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="sv-m-title">{tituloSel}</div>
                  <div className="sv-m-sub">{subSel}</div>
                </div>
                {sel.kind === 'llevar' && carrito.length > 0 && pickupEnabled && (
                  <button type="button" className="sv-ghost" onClick={() => setHoja({ k: 'llevar' })}>
                    Guardar y atender a otro
                  </button>
                )}
                {sel.kind === 'mesa' && !enLimpieza && (
                  <button type="button" className="sv-m-back" onClick={() => setHoja({ k: 'mesa' })} aria-label="Opciones de la mesa">
                    <Icon name="more" size={20} />
                  </button>
                )}
              </div>
            )}
            {movil && sel.kind === 'mesa' && abiertas.length > 1 && (
              <nav className="sv-hs sv-m-mesas" aria-label="Cambiar de mesa">
                {abiertas.filter((m) => m.estado !== 'limpieza').map((m) => (
                  <Pill key={m.n} on={m.n === sel.n} onClick={() => elegir(m.n)}>
                    Mesa {m.n}{m.sinEnviar > 0 ? ` · ${m.sinEnviar} por enviar` : ''}
                  </Pill>
                ))}
              </nav>
            )}
            {puedeTomarPedidos ? <Carta {...cartaProps} /> : (
              <div role="note" style={{ padding: 24, display: 'grid', gap: 6, alignContent: 'start' }}>
                <strong style={{ fontSize: 16, fontWeight: 600 }}>Tu puesto cobra, no toma pedidos</strong>
                <span style={{ fontSize: 14, color: 'var(--u-text-3)', lineHeight: 1.45 }}>
                  Elige una mesa para cobrarla. Para tomar pedidos, pide al dueño el permiso «Tomar pedidos y atender mesas».
                </span>
              </div>
            )}
            {/* Sin nada apuntado ni servido no hay nada que resumir: el pie
                «0 por enviar · Q0.00» le quitaba una fila de platos a la carta. */}
            {movil && (leyendo || lineas.length > 0) && (
              <div className="sv-m-foot">
                {/* Con algo por enviar, el pie es UN botón que abre el resumen
                    (EH-01): «Ver comanda» y «Enviar a cocina» juntos dejaban el
                    envío a 12 px de los platos que se están tocando. La
                    comanda sigue a un toque con la flecha de arriba. */}
                {resumen.nNuevas > 0 ? (
                  <button type="button" className="sv-cta sv-m-cta" onClick={() => setHoja({ k: 'revisar' })}>
                    {`Revisar pedido · ${resumen.nNuevas} · ${money(resumen.totalNuevo)}`}
                  </button>
                ) : <>
                <button type="button" className="sv-m-resumen" onClick={() => setPantalla('ticket')}>
                  {/* Mientras se lee la mesa no se afirma nada: al abrirla
                      el pie decía «Pedido vacío · Q0.00» de una mesa con cinco
                      platos, y en una red lenta eso se lee como cierto. */}
                  <span className="sv-m-resumen-label">
                    <span>Ver comanda</span>
                    {/* Aquí ya no hay nada por enviar: «0 por enviar · Q0.00»
                        sería un resumen en cero. Se dice lo que sí queda. */}
                    <small>{leyendo ? 'Leyendo la mesa…' : resumen.nCocina > 0
                      ? `${resumen.nCocina} por servir`
                      : `${resumen.platos} ${resumen.platos === 1 ? 'platillo' : 'platillos'} en la cuenta`}</small>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="sv-m-resumen-total">{leyendo ? '—' : money(porCobrarReal)}</span>
                    <span className="sv-foot-note">saldo</span>
                  </span>
                </button>
                {resumenCobro && <div className="sv-foot-note">{resumenCobro}</div>}
                {puedeCobrar && (
                  <button type="button" className="sv-cta sv-m-cta" data-tone="ok" onClick={() => setHoja({ k: 'cobrar' })}>
                    {etiquetaCobro}
                  </button>
                )}
                </>}
              </div>
            )}
          </div>
        )}

        {/* ══ COMANDA ══ */}
        {(!movil || pantalla === 'ticket') && (
          <div className={movil ? 'sv-pane' : 'sv-ticket'}>
            {sel.kind === 'none' ? (
              <div className="sv-empty">
                <div className="sv-empty-ico"><Icon name="list" size={24} /></div>
                <div className="sv-empty-title">Elige una mesa para empezar</div>
                <div className="sv-empty-text">
                  La comanda de esa mesa aparece aquí y ya no te mueves de esta pantalla.
                </div>
                {conTeclado && (
                  <div style={{ fontSize: 12, color: 'var(--u-text-3)', fontFamily: 'var(--ui-font-mono)' }}>
                    {atajo(mod, 'K')} para buscarla por número
                  </div>
                )}
              </div>
            ) : (
              <>
                {movil ? (
                  <div className="sv-m-head">
                    <button type="button" className="sv-m-back" onClick={() => {
                      setVistaCarta(false); setPantalla('sala');
                    }} aria-label="Volver al salón">
                      <Icon name="chevronLeft" size={20} />
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="sv-m-title">Pedido · {tituloSel}</div>
                      <div className="sv-m-sub">{subSel}</div>
                    </div>
                    {/* Las mismas opciones que en la carta: mover, juntar,
                        imprimir la cuenta. Es justo aquí, con la cuenta
                        delante, donde se piden. */}
                    {sel.kind === 'mesa' && !enLimpieza && (
                      <button type="button" className="sv-m-back" onClick={() => setHoja({ k: 'mesa' })} aria-label="Opciones de la mesa">
                        <Icon name="more" size={20} />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="sv-ticket-head" style={{ flexWrap: 'wrap' }}>
                    {/* `flex-wrap` y título con base de 160 px: con «Guardar y
                        atender a otro» al lado, el nombre se partía en tres
                        renglones; ahora, si no caben, el botón baja. */}
                    <div style={{ flex: '1 1 160px', minWidth: 0 }}>
                      <div className="sv-ticket-title">{tituloSel}</div>
                      <div className="sv-ticket-sub">{subSel}</div>
                    </div>
                    {sel.kind === 'llevar' && carrito.length > 0 && pickupEnabled && (
                      <button type="button" className="sv-ghost" onClick={() => setHoja({ k: 'llevar' })}>
                        Guardar y atender a otro
                      </button>
                    )}

                    {mesaSel && <ChipEstado estado={mesaSel.estado} />}
                    {sel.kind === 'mesa' && !enLimpieza && (
                      <button type="button" className="sv-edit" onClick={() => setHoja({ k: 'mesa' })} aria-label="Opciones de la mesa">
                        <Icon name="more" size={18} />
                      </button>
                    )}
                  </div>
                )}

                <section className="sv-vs" aria-label="Comanda de la mesa">
                  {sel.kind === 'mesa' && seatings[sel.n]?.source === 'reservation' && (
                    <div className="sv-reserva">Ocupada con reserva{seatings[sel.n]?.note ? ` · ${seatings[sel.n].note}` : ''}</div>
                  )}
                  {mesaSel?.reserva && (
                    <div className="sv-reserva">
                      Reservada desde las {mesaSel.reserva.hora} del {mesaSel.reserva.fecha.slice(5).split('-').reverse().join('/')}
                      {' · '}{mesaSel.reserva.nombre} · {mesaSel.reserva.personas} personas
                    </div>
                  )}
                  {leyendo
                    ? <div className="sv-vacio">Leyendo la mesa…</div>
                    : <Comanda {...comandaProps} />}
                </section>

                <div className="sv-foot">{pie}</div>
              </>
            )}
          </div>
        )}
      </div>
      </div>

      {/* ══ HOJAS ══ */}
      {hoja?.k === 'mods' && (
        <HojaOpciones
          product={hoja.product}
          currency={currency}
          initialLine={hoja.line}
          initialQty={hoja.qty}
          onAgotar={puedeAgotar ? (hasta) => { void agotar(hoja.product, true, hasta); } : undefined}
          onAdd={(linea) => { empujar(linea); setHoja(null); }}
          onSave={(lineId, linea) => {
            const k = cartKey(sel);
            const antes = hoja.line ? lineDetail(hoja.line) : '';
            const despues = lineDetail({ ...linea, lineId });
            setCarts((prev) => ({
              ...prev,
              [k]: (prev[k] ?? []).map((l) => (l.lineId === lineId ? { ...linea, lineId } : l)),
            }));
            setHoja(hoja.volver ? { k: hoja.volver } : null);
            setAviso({ text: antes !== despues
              ? `${linea.name} · ${antes || 'sin opciones ni nota'} → ${despues || 'sin opciones ni nota'}`
              : 'Opciones actualizadas' });
          }}
          onClose={() => setHoja(hoja.volver ? { k: hoja.volver } : null)}
        />
      )}

      {hoja?.k === 'revisar' && sel.kind !== 'none' && (
        <HojaRevisar
          destino={sel.kind === 'mesa' ? tituloSel : `Para llevar${nombreLlevar.trim() ? ` · ${nombreLlevar.trim()}` : ''}`}
          accion={programadoSel ? `Programar para las ${horaCorta(programadoSel)}` : undefined}
          lineas={resumen.nuevas}
          unidades={resumen.nNuevas}
          total={resumen.totalNuevo}
          alergia={sel.kind === 'mesa' ? mesaSel?.alergia ?? null : null}
          money={money}
          conTeclado={conTeclado}
          atajo={atajo(mod, '⏎')}
          onStep={paso}
          onEditar={comandaProps.onEditar}
          onEnviar={() => { setHoja(null); enviar(); }}
          onClose={cerrarHoja}
        />
      )}

      {hoja?.k === 'libre' && (
        <HojaLibre
          nombreInicial={hoja.nombre}
          money={money}
          onAgregar={(d) => {
            empujar({
              lineId: newLineId(LIBRE_ID),
              productId: LIBRE_ID,
              name: d.name,
              price: d.price,
              quantity: d.quantity,
              options: [],
              note: d.note,
              open: true,
            });
            setHoja(null);
            setQ('');
          }}
          onClose={() => setHoja(null)}
        />
      )}

      {hoja?.k === 'cobrar' && (sel.kind === 'pedido' || cuentaMesa) && (
        <HojaCobro
          titulo={tituloSel}
          resumen={resumen}
          desglose={desglose}
          porCobrar={porCobrarReal}
          yaCobrado={cobrado}
          saldosPlatos={sel.kind === 'mesa' ? saldosPlatos : null}
          money={money}
          redondear={redondear}
          contexto={contextoCobro}
          busy={cobrando || (sel.kind === 'pedido' && trabajando) || !puedeCobrar}
          onClose={() => setHoja(null)}
          onCobrarTodo={sel.kind === 'pedido' ? cobrarLlevar : cobrarTodo}
          onCobrarParte={cobrarParte}
          onAbonar={abonarMesa}
          onGuardarPartes={repartirMesa}
          mantieneMesa={sel.kind === 'mesa'}
          restaurantId={restaurantId}
        />
      )}

      {hoja?.k === 'mesa' && mesaSel && !enLimpieza && (
        <HojaMesa
          mesa={mesaSel}
          libres={mesas.filter((m) => m.estado === 'libre' && m.n !== mesaSel.n)}
          ocupadas={mesas.filter((m) => m.estado !== 'libre' && m.estado !== 'limpieza' && m.n !== mesaSel.n)}
          money={money}
          busy={trabajando || envioPendiente}
          onClose={() => setHoja(null)}
          onNombre={nombrarMesa}
          onAlergia={anotarAlergia}
          onMover={(n) => mover(n, false)}
          onJuntar={(n) => mover(n, true)}
          onLiberar={puedeGestionarCuenta && porCobrarReal > 0 && !sinEntrega && contextoCobro
            ? () => cambiarEstadoMesa('sin_cobro') : null}
          onArticuloLibre={() => setHoja({ k: 'libre', nombre: '' })}
          onImprimirCuenta={porCobrarReal > 0 ? imprimirCuenta : null}
          onSentar={sentar}
        />
      )}

      {hoja?.k === 'llevar' && (
        <HojaLlevar onClose={() => setHoja(null)} onCrear={abrirLlevar} />
      )}

      {hoja?.k === 'voz' && (
        <HojaVoz
          productos={products.filter((p) => p.is_active)}
          money={money}
          onClose={() => setHoja(null)}
          onAgregar={(dictadas) => {
            for (const d of dictadas) {
              empujar({
                lineId: newLineId(d.producto.id),
                productId: d.producto.id,
                name: d.producto.name,
                price: d.producto.price,
                quantity: d.qty,
                options: [],
                ...(d.nota ? { note: d.nota } : {}),
              }, false);
            }
            setHoja(null);
            const n = dictadas.reduce((s, d) => s + d.qty, 0);
            setAviso({ text: n === 1 ? '1 platillo agregado por voz' : `${n} platillos agregados por voz` });
          }}
        />
      )}

      {hoja?.k === 'atajos' && <HojaAtajos onClose={() => setHoja(null)} />}
      {hoja?.k === 'turno' && (
        <HojaTurno restaurantId={restaurantId} rol={rolServicio} productos={products} populares={masPedidos}
          preferencias={preferencias} puedePublicar={rolServicio === 'dueno'} puestos={puestos ?? []}
          onClose={() => setHoja(null)}
          onAplicar={(siguiente) => {
            let guardado = true;
            try { localStorage.setItem(clavePuestos, JSON.stringify(siguiente)); } catch { guardado = false; }
            setTurnoLocal({ clave: clavePuestos, puestos: siguiente });
            setHoja(null);
            setAviso({ text: guardado ? 'Favoritos fijados en este dispositivo.' : 'Favoritos fijados hasta que cierres la pantalla.' });
          }} />
      )}

      {hoja?.k === 'linea' && (
        <HojaLinea
          linea={hoja.linea}
          money={money}
          onClose={() => setHoja(null)}
          onServir={() => { servir(hoja.linea); setHoja(null); }}
          onDeshacerServir={() => deshacerServir(hoja.linea)}
          destinos={sel.kind === 'mesa' ? mesas.filter((m) => m.n !== sel.n) : []}
          sillas={mesaSel?.sillas ?? null}
          busy={trabajando}
          onMover={sel.kind === 'mesa' && hoja.linea.orderId ? (destino, cantidad) => moverPlato(hoja.linea, destino, cantidad) : undefined}
          onAsiento={sel.kind === 'mesa' && hoja.linea.orderId ? (asiento) => cambiarAsiento(hoja.linea, asiento) : undefined}
          onAnular={() => {
            const l = hoja.linea;
            const o = ordersVivos.find((x) => x.id === l.orderId);
            if (!o || !l.orderId) { setAviso({ text: 'Ese platillo ya no se puede anular.', bad: true }); return; }
            setHoja({
              k: 'anular',
              orderId: l.orderId,
              orderStatus: o.status as OrderStatus,
              item: { id: l.id, name: l.nombre, remainingQty: l.cantidad },
            });
          }}
        />
      )}

      {hoja?.k === 'anular' && (
        <VoidOrderDialog
          orderId={hoja.orderId}
          orderStatus={hoja.orderStatus}
          item={hoja.item}
          onClose={() => setHoja(null)}
          onDone={() => {
            setHoja(null);
            if (sel.kind === 'mesa') void cargarMesa(sel.n);
          }}
        />
      )}

      {paleta && (
        <Paleta
          productos={planoVisible ? products : []}
          alias={preferencias.alias}
          mesas={mesas}
          acciones={accionesPaleta}
          destino={sel.kind === 'none' ? null : tituloSel}
          money={money}
          onAgregar={agregarProducto}
          onMesa={elegir}
          onClose={() => setPaleta(false)}
        />
      )}

      {aviso && <Toast aviso={aviso} onClose={() => setAviso(null)} arriba={movil} />}
      {dialogoConfirmar}
    </div>
  );
}
