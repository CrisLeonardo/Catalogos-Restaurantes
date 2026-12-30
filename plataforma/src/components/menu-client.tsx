'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icons-carta';
import Catalog from '@/components/menu/catalog';
import ProductSheet from '@/components/menu/product-sheet';
import { CartBar, CartPanel } from '@/components/menu/cart';
import { DEMO_SLUG } from '@/lib/tenant';
import ActiveOrderChip from '@/components/active-order-chip';
import WaiterCallButton from '@/components/menu/waiter-call-button';
import ServiceBar from '@/components/menu/service-bar';
import { useAvisoCanje } from '@/components/menu/use-aviso-canje';
import BottomNav, { type NavTab } from '@/components/menu/bottom-nav';
import { AvisoPedidoEnEspera, usePedidoEnEspera } from '@/components/menu/pedido-en-espera';
import { VitrinaBag, VitrinaTopBar } from '@/components/menu/vitrina-bar';
import { useHojaEnHistorial, leerHojaGuardada, olvidarHojaGuardada } from '@/components/menu/use-hoja-en-historial';
import { useCart, carritoGuardadoTieneAlgo } from '@/lib/cart-context';
import { useGrupo } from '@/lib/grupo-context';
import { sumaDe } from '@/lib/pedido-grupo';
import { AvisoGrupo, TiraGrupo } from '@/components/menu/grupo/piezas';
import { getScannedTable, watchScannedTable, escaneadaEn } from '@/lib/table-session';
import { getServiceMode, saveServiceMode, type SavedServiceMode } from '@/lib/customer-local';
import { mesaExiste } from '@/lib/mesa-valida';
import { isKioskMode } from '@/lib/kiosk';
import { hasAnyHours, isOpenNow, type WeeklyHours } from '@/lib/hours';
import { useThemeConfig, useThemeContent } from '@/lib/theme/context';
import { formatPrice } from '@/lib/theme/resolve';
import { volarAlCarrito } from '@/lib/volar-al-carrito';
import { isVitrina, type OrderType as ConfigOrderType } from '@/lib/theme/defaults';
import { sugerirAcompanantes } from '@/lib/menu-pairings';
import { puntosDePlatillo, type ReglaPuntos } from '@/lib/puntos-platillo';
import type { Sugerencia } from '@/components/menu/pairings';
import type { CartItem, Category, Product } from '@/types';
import type { MenuReward } from '@/components/menu/rewards-section';
import MasPedidos from '@/components/menu/mas-pedidos';
import PedidoLateral from '@/components/menu/pedido-lateral';
import Estados from '@/components/menu/estados';
import RegaloEnCarta from '@/components/menu/regalo-carta';
import type { RegaloCarta } from '@/lib/regalo-carta';
import type { EstadoDelDia } from '@/lib/db/estados';
import EncargosGaleria, { EncargosModoSelector } from '@/components/menu/encargos-carta';
import type { DatosEncargosCarta } from '@/lib/encargos/fechas';
import type { CheckoutMenuData, RestaurantInfoData } from '@/lib/checkout-data';
import { elegirMasPedidos } from '@/lib/menu/mas-pedidos';
import { leerUltimoPedido, rearmarPedido, type PedidoRearmado } from '@/lib/menu/lo-de-siempre';
import { avisoDeRepetir, repetirPedido, type LineaAnterior } from '@/lib/menu/pedir-de-nuevo';
import { pedidosAnterioresDemo } from '@/lib/demo-pedidos';
import { CLAVE_PEDIDO_DEMO, avanzarDemo, barraDemo, empezarDemo, leerEnCursoDemo, llevarDemoA, type EnCursoDemo } from '@/lib/demo-en-curso';
import type { EtapaDemo } from '@/lib/pidelo';
import { abrirEmbudo, contarPaso } from '@/lib/menu/embudo';
import { claveEnlace, resolverPlatillo } from '@/lib/menu/enlace-platillo';
import type { MasPedido } from '@/lib/db/menu';

/* Pantallas que solo se descargan cuando el comensal las abre (Pedidos,
   Puntos, Cuenta, Info del local y PedidoDemo). */
const AccountSheet = dynamic(() => import('@/components/menu/account-sheet'));
const PanelInvitado = dynamic(() => import('@/components/menu/grupo/panel-invitado'));
const LateralGrupo = dynamic(() => import('@/components/menu/grupo/lateral-grupo'));
const MyOrders = dynamic(() => import('@/components/my-orders'));
const RewardsSection = dynamic(() => import('@/components/menu/rewards-section'));
const InfoLocalSheet = dynamic(() => import('@/components/menu/info-local-sheet'));
const PedidoDemo = dynamic(() => import('@/components/pidelo/pedido-demo').then((m) => m.PedidoDemo));

type CatItem = Pick<Category, 'id' | 'name' | 'icon' | 'name_en'> & { availability?: WeeklyHours | null };
type ProdItem = Pick<Product, 'id' | 'category_id' | 'name' | 'name_en' | 'description' | 'description_en' | 'price' | 'image_url' | 'icon' | 'tags' | 'dietary_tags' | 'options' | 'loyalty_points'> & {
  is_available?: boolean | null;
  unavailable_at?: string | null;
  vuelve_at?: string | null;
};

interface Props {
  categories: CatItem[];
  products: ProdItem[];
  ordersEnabled?: boolean;
  restaurantId?: string;
  timezone?: string;
  llamadaMeseroEnabled?: boolean;
  initialPlato?: string | null;
  masPedidos?: MasPedido[];
  estados?: EstadoDelDia[];
  encargos?: DatosEncargosCarta | null;
  encargosOrdersEnabled?: boolean;
  initialVistaEncargos?: boolean;
  initialTrabajoId?: string | null;
  initialMesa?: number;
  mesaInvalida?: number | null;
  loyaltyOn?: boolean;
  rewardsCatalog?: MenuReward[] | null;
  googleAuthEnabled?: boolean;
  whatsappNumber?: string | null;
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  deliveryRadiusKm?: number | null;
  googleReviewUrl?: string | null;
  regaloCarta?: RegaloCarta | null;
  checkoutData?: CheckoutMenuData | null;
  restaurantInfo?: RestaurantInfoData | null;
  puntosCarta?: ReglaPuntos | null;
  infoOpen?: boolean;
  onOpenInfo?: () => void;
  onCloseInfo?: () => void;
  /** Avisa qué pestaña está abierta: fuera de «Menú», MenuShell esconde la
      portada, los avisos de la carta y el pie de la Vitrina. */
  onTabChange?: (tab: NavTab) => void;
}

function acompanantesPara(base: string[], products: ProdItem[], categories: CatItem[], timezone: string): Sugerencia[] {
  const now = new Date();
  const catById = new Map(categories.map((c) => [c.id, c]));
  return sugerirAcompanantes({
    productos: products,
    categorias: categories,
    base,
    categoriaAbierta: (id) => {
      const c = catById.get(id);
      return !c || !hasAnyHours(c.availability) || isOpenNow(c.availability, timezone, now);
    },
    now: now.getTime(),
  });
}

function hasOptions(p: ProdItem): boolean {
  return Array.isArray(p.options) && p.options.some((g) => g.choices?.length > 0);
}

function defaultServiceMode(allowed: ConfigOrderType[], hasTable: boolean): SavedServiceMode {
  if (hasTable && allowed.includes('dine_in')) return 'DINE_IN';
  if (allowed.includes('delivery')) return 'DELIVERY';
  if (allowed.includes('pickup')) return 'PICKUP';
  return 'DINE_IN';
}

function modeAllowed(m: SavedServiceMode, allowed: ConfigOrderType[], hasTable: boolean, mostrador: boolean): boolean {
  if (m === 'DELIVERY') return allowed.includes('delivery');
  if (m === 'PICKUP') return allowed.includes('pickup');
  return allowed.includes('dine_in') && (hasTable || mostrador);
}

export default function MenuClient({
  categories, products, ordersEnabled = false, restaurantId, timezone = 'America/Guatemala',
  llamadaMeseroEnabled = false, initialPlato = null, masPedidos = [], estados = [],
  encargos = null, encargosOrdersEnabled = false, initialVistaEncargos = false, initialTrabajoId = null,
  initialMesa, mesaInvalida = null, loyaltyOn = false, rewardsCatalog = null,
  googleAuthEnabled = false, whatsappNumber = null,
  restaurantLat = null, restaurantLng = null, deliveryRadiusKm = null, googleReviewUrl = null,
  regaloCarta = null, checkoutData = null, restaurantInfo = null, puntosCarta = null,
  infoOpen = false, onOpenInfo, onCloseInfo, onTabChange,
}: Props) {
  const { items, addItem, qtyOfProduct, total: cartTotal } = useCart();
  /* Pedido entre amigos (migración 223): mientras dura, el carrito es lo de
     esta persona en ese pedido. */
  const grupo = useGrupo();
  const [selected, setSelected] = useState<ProdItem | null>(null);
  const [avisoAbierto, setAvisoAbierto] = useState<{ id: string; texto: string } | null>(null);
  const [editando, setEditando] = useState<CartItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  /** Lo que «Pedir de nuevo» no pudo agregar; se dice dentro del carrito. */
  const [avisoRepetir, setAvisoRepetir] = useState<string | null>(null);
  const [cartStep, setCartStep] = useState<'bolsa' | 'pago' | 'grupo'>('bolsa');
  const [cartSubTab, setCartSubTab] = useState<'mio' | 'mesa'>('mio');
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [pedidosOpen, setPedidosOpen] = useState(false);
  const [orderRefreshKey, setOrderRefreshKey] = useState(0);

  const esMuestra = restaurantId === 'preview-muestra';
  const esDemo = restaurantId === DEMO_SLUG;
  const demo = esDemo || esMuestra;

  const [pedidoReal, setHasActiveOrder] = useState(false);
  const [hasUnlockedReward, setHasUnlockedReward] = useState(esDemo && loyaltyOn);
  /* El pedido de prueba que envió el visitante. Sin él no hay nada en curso. */
  const [enCurso, setEnCurso] = useState<EnCursoDemo | null>(null);
  const hasActiveOrder = esDemo ? enCurso !== null && enCurso.paso < 3 : pedidoReal;
  useEffect(() => {
    if (!esDemo) return;
    try {
      setEnCurso(leerEnCursoDemo(window.sessionStorage.getItem(CLAVE_PEDIDO_DEMO), Date.now()));
    } catch {}
  }, [esDemo]);
  const guardarEnCurso = useCallback((cambio: (actual: EnCursoDemo | null) => EnCursoDemo | null) => {
    setEnCurso((actual) => {
      const nuevo = cambio(actual);
      try { if (nuevo) window.sessionStorage.setItem(CLAVE_PEDIDO_DEMO, JSON.stringify(nuevo)); } catch {}
      return nuevo;
    });
  }, []);
  const demoEtapa = useCallback((e: EtapaDemo) => {
    guardarEnCurso((d) => d && llevarDemoA(d, e, Date.now()));
  }, [guardarEnCurso]);
  const advanceDemoStep = () => {
    guardarEnCurso((d) => d && avanzarDemo(d, Date.now()));
  };
  const [demoOpen, setDemoOpen] = useState(false);
  const [tableScanned, setTableScanned] = useState(false);
  const [mesaActual, setMesaActual] = useState<number | null>(null);
  const [kiosk, setKiosk] = useState(false);
  const [authError, setAuthError] = useState(false);

  const avisoCanje = useAvisoCanje(
    accountOpen || demo ? undefined : restaurantId,
    cartOpen ? 'carrito' : rewardsOpen ? 'puntos' : 'carta',
  );

  const config = useThemeConfig();
  const content = useThemeContent();

  const allowedOrderTypes: ConfigOrderType[] = useMemo(() => {
    if (checkoutData?.allowedOrderTypes?.length) return checkoutData.allowedOrderTypes;
    if (config.orderTypes?.length) return config.orderTypes;
    return ['delivery', 'pickup'];
  }, [checkoutData?.allowedOrderTypes, config.orderTypes]);

  const mostrador = !!checkoutData?.mostrador;

  const [serviceMode, setServiceMode] = useState<SavedServiceMode>(() =>
    defaultServiceMode(allowedOrderTypes, Boolean(initialMesa && initialMesa > 0)),
  );

  // La preferencia guardada vive en el teléfono: hasta leerla, la cápsula
  // no enseña un modo que puede cambiar un instante después.
  const [modoListo, setModoListo] = useState(false);
  // Categoría abierta en el catálogo (Kiosco, píldoras): sobrevive al cambio de pestaña.
  const [categoriaCarta, setCategoriaCarta] = useState<string | null>(null);

  // Hidrata la preferencia guardada del modo de servicio al montar
  useEffect(() => {
    setModoListo(true);
    if (!restaurantId) return;
    if (tableScanned && allowedOrderTypes.includes('dine_in')) {
      setServiceMode('DINE_IN');
      return;
    }
    const saved = getServiceMode(restaurantId);
    if (saved && modeAllowed(saved, allowedOrderTypes, tableScanned, mostrador)) {
      setServiceMode(saved);
    } else {
      setServiceMode(defaultServiceMode(allowedOrderTypes, tableScanned));
    }
  }, [restaurantId, tableScanned, allowedOrderTypes, mostrador]);

  function handleChangeServiceMode(m: SavedServiceMode) {
    setServiceMode(m);
    if (restaurantId) saveServiceMode(restaurantId, m);
  }

  const mostrarEncargos = Boolean(
    !tableScanned && encargos?.activo && (encargos.trabajos.length > 0 || encargosOrdersEnabled),
  );
  const soloEncargo = Boolean(mostrarEncargos && (encargos?.soloEncargo || products.length === 0));
  const [vistaCarta, setVistaCarta] = useState<'hoy' | 'encargo'>(() =>
    Boolean(encargos?.activo && (encargos?.soloEncargo || products.length === 0)) || initialVistaEncargos ? 'encargo' : 'hoy',
  );

  useEffect(() => { setKiosk(isKioskMode()); }, []);

  useEffect(() => {
    if (!restaurantId) return;
    const trustInitialMesa = initialMesa != null && initialMesa > 0 && escaneadaEn() !== null;
    const leida = getScannedTable(restaurantId);
    const guardada = mesaExiste(leida, config.dineInTableCount) ? leida : null;
    setTableScanned(trustInitialMesa || guardada !== null);
    setMesaActual(trustInitialMesa ? initialMesa! : guardada);
    return watchScannedTable(restaurantId, (t) => {
      const valida = mesaExiste(t, config.dineInTableCount) ? t : null;
      setTableScanned(valida !== null);
      setMesaActual(valida);
    });
  }, [initialMesa, restaurantId, config.dineInTableCount]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('openTab');
    const hadAuthError = params.get('auth_error') === '1' || params.get('puente_error') === '1';
    if (tab === 'cuenta') setAccountOpen(true);
    else if (tab === 'fidelidad') setRewardsOpen(true);
    else if (tab === 'pedidos') setPedidosOpen(true);
    if (hadAuthError) setAuthError(true);
    if (!tab && !hadAuthError) return;
    params.delete('openTab');
    params.delete('auth_error');
    params.delete('puente_error');
    const qs = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
  }, []);

  useEffect(() => {
    if (!authError) return;
    const t = setTimeout(() => setAuthError(false), 6000);
    return () => clearTimeout(t);
  }, [authError]);

  const count = items.reduce((s, i) => s + i.quantity, 0);

  // Puntos estimados a ganar con la bolsa actual (para la píldora flotante)
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const puntosBolsa = useMemo(() => {
    if (!puntosCarta || count === 0) return 0;
    let sum = 0;
    for (const item of items) {
      if (item.rewardId) continue;
      const prod = productMap.get(item.productId);
      sum += puntosDePlatillo(item.price, prod?.loyalty_points, puntosCarta) * item.quantity;
    }
    return sum;
  }, [puntosCarta, count, items, productMap]);

  const pairingsOn = ordersEnabled && config.suggestPairings !== false;
  const vitrina = isVitrina(config);

  useEffect(() => {
    if (!restaurantId || demo) return;
    abrirEmbudo(restaurantId, initialPlato ? 'platillo' : initialMesa && initialMesa > 0 ? 'mesa' : 'general');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (selected && restaurantId && !demo) contarPaso(restaurantId, 'ficha'); }, [selected, restaurantId, demo]);
  useEffect(() => { if (count > 0 && restaurantId && !demo) contarPaso(restaurantId, 'agregar'); }, [count, restaurantId, demo]);

  const [deSiempre, setDeSiempre] = useState<PedidoRearmado | null>(null);
  useEffect(() => {
    if (!restaurantId || isKioskMode()) return;
    const guardadas = leerUltimoPedido(restaurantId);
    if (guardadas) setDeSiempre(rearmarPedido(guardadas, products));
  }, [restaurantId, products]);

  const destacadosVentas = useMemo(() => elegirMasPedidos(masPedidos, products), [masPedidos, products]);

  /* La barra nativa de 4 pestañas vive en restaurantes reales Y en demo.localhost:3000
     (solo se omite en la tarjeta embebida `preview-muestra` y en kiosko). */
  const barraVisible = ordersEnabled && !esMuestra && !vitrina && !selected && !cartOpen && !kiosk;
  const vitrinaConBarra = vitrina && !esMuestra && !kiosk && (ordersEnabled || (loyaltyOn && !!restaurantId));
  const barraVitrinaVisible = vitrinaConBarra && !selected && !cartOpen;

  const enCarrito = useMemo(() => items.map((i) => i.productId), [items]);
  const sheetPairings = useMemo(
    () => (pairingsOn && selected ? acompanantesPara([selected.id, ...enCarrito], products, categories, timezone) : []),
    [pairingsOn, selected, enCarrito, products, categories, timezone],
  );
  const cartPairings = useMemo(
    () => (pairingsOn && cartOpen ? acompanantesPara(enCarrito, products, categories, timezone) : []),
    [pairingsOn, cartOpen, enCarrito, products, categories, timezone],
  );
  const catIcon = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) m.set(c.id, c.icon?.trim() ? c.icon : 'utensils');
    return m;
  }, [categories]);

  function onAdd(product: ProdItem, sourceEl: HTMLElement) {
    if (grupo.impedimento) { openBag('bolsa', 'mio'); return; }
    // A quien invitaron se le pregunta su nombre en la ficha, una sola vez.
    if (hasOptions(product) || (grupo.esInvitado && !grupo.persona)) { setCartOpen(false); setSelected(product); return; }
    addItem({ productId: product.id, name: product.name, price: product.price, image_url: product.image_url });
    if (config.animations) volarAlCarrito(sourceEl, product.image_url);
  }

  /** Rearma un pedido del historial con la carta de hoy. Devuelve el aviso
      cuando no se pudo agregar nada: lo enseña la propia pantalla de Pedidos. */
  function handleReorder(anteriores: LineaAnterior[]): string | null {
    const repetido = repetirPedido(anteriores, products);
    const aviso = avisoDeRepetir(repetido);
    if (repetido.lineas.length === 0) return aviso;
    for (const l of repetido.lineas) addItem(l.item, l.quantity);
    openBag('bolsa', 'mio');
    setAvisoRepetir(aviso);
    return null;
  }

  const demoAnteriores = useMemo(() => (esDemo ? pedidosAnterioresDemo(products) : undefined), [esDemo, products]);

  const activeTab: NavTab = pedidosOpen ? 'pedidos' : accountOpen ? 'cuenta' : rewardsOpen ? 'fidelidad' : 'menu';
  useEffect(() => { onTabChange?.(activeTab); }, [activeTab, onTabChange]);

  /* Cambiar de pestaña es cambiar de pantalla: siempre arriba. Con la portada
     escondida fuera de «Menú», quedarse a media altura dejaba la pestaña nueva
     empezando cortada. */
  function resetScrollIfDeep() {
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }

  function openRewards()  { setAccountOpen(false); setPedidosOpen(false); setRewardsOpen(true); resetScrollIfDeep(); }
  function openAccount()  { setRewardsOpen(false); setPedidosOpen(false); setAccountOpen(true); resetScrollIfDeep(); }
  function openPedidos()  { setRewardsOpen(false); setAccountOpen(false); setPedidosOpen(true); resetScrollIfDeep(); }
  function closeOverlays() { setRewardsOpen(false); setAccountOpen(false); setPedidosOpen(false); resetScrollIfDeep(); }

  function openBag(step: 'bolsa' | 'pago' | 'grupo' = 'bolsa', subTab: 'mio' | 'mesa' = 'mio') {
    setAvisoRepetir(null);
    setCartStep(step);
    setCartSubTab(subTab);
    setCartOpen(true);
  }

  const hoja = pedidosOpen ? 'pedidos'
    : accountOpen ? 'cuenta'
    : rewardsOpen ? 'puntos'
    : cartOpen ? 'carrito'
    : selected ? `platillo:${selected.id}`
    : null;

  useHojaEnHistorial({
    hoja,
    cerrarTodo: () => {
      closeOverlays(); setCartOpen(false); setSelected(null);
    },
    cerrarArriba: () => {
      if (cartOpen) setCartOpen(false);
      else if (selected) setSelected(null);
      else if (pedidosOpen || accountOpen || rewardsOpen) closeOverlays();
    },
  });

  useEffect(() => {
    if (initialPlato) {
      const params = new URLSearchParams(window.location.search);
      params.delete('platillo');
      const qs = params.toString();
      window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? `?${qs}` : ''));
      const anunciado = resolverPlatillo(initialPlato, products);
      if (anunciado) { setSelected(anunciado); return; }
    }
    const guardada = leerHojaGuardada();
    if (!guardada) return;
    const enKiosko = isKioskMode();
    const producto = guardada.startsWith('platillo:')
      ? products.find((p) => p.id === guardada.slice('platillo:'.length))
      : undefined;
    if (guardada === 'carrito' && ordersEnabled && restaurantId && carritoGuardadoTieneAlgo(restaurantId)) setCartOpen(true);
    else if (guardada === 'pedidos' && ordersEnabled && restaurantId && !enKiosko) setPedidosOpen(true);
    else if (guardada === 'cuenta' && restaurantId && !enKiosko) setAccountOpen(true);
    else if (guardada === 'puntos' && loyaltyOn && restaurantId && !enKiosko) setRewardsOpen(true);
    else if (producto) setSelected(producto);
    else olvidarHojaGuardada();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [huecoMesa, setHuecoMesa] = useState<HTMLElement | null>(null);
  useEffect(() => { setHuecoMesa(document.getElementById('m-cabecera-mesa')); }, []);

  // Pie de navegación del riel izquierdo en PC (se reutiliza en todas las pestañas)
  const pieRielPc = barraVisible ? (
    <>
      {ordersEnabled && (
        <button type="button" className="m-pc-rail-item" aria-current={activeTab === 'pedidos' ? 'page' : undefined} onClick={openPedidos}>
          <Icon name="receipt" size={16} />
          <span>Pedidos</span>
          {hasActiveOrder && <span className="m-rail-dot" data-tone="ok" aria-hidden />}
        </button>
      )}
      {loyaltyOn && (
        <button type="button" className="m-pc-rail-item" aria-current={activeTab === 'fidelidad' ? 'page' : undefined} onClick={openRewards}>
          <Icon name="star" size={16} />
          <span>Puntos</span>
          {hasUnlockedReward && <span className="m-rail-dot" data-tone="accent" aria-hidden />}
        </button>
      )}
      <button type="button" className="m-pc-rail-item" aria-current={activeTab === 'cuenta' ? 'page' : undefined} onClick={openAccount}>
        <Icon name="user" size={16} />
        <span>Cuenta</span>
      </button>
      {onOpenInfo && (
        <button type="button" className="m-pc-rail-item" onClick={onOpenInfo}>
          <Icon name="clock" size={16} />
          <span>Horarios y mapa</span>
        </button>
      )}
    </>
  ) : null;

  // Un pedido confirmado sin señal que el restaurante todavía no tiene.
  const enEspera = usePedidoEnEspera({
    restaurantId,
    activo: ordersEnabled && !demo && !kiosk && !cartOpen && !grupo.vista,
    onEnviado: () => { setHasActiveOrder(true); setOrderRefreshKey((k) => k + 1); },
  });
  const avisoEnEspera = (columna = false) => enEspera && (
    <AvisoPedidoEnEspera espera={enEspera} columna={columna} onVer={() => openBag('pago', 'mio')} onSeguir={openPedidos} />
  );

  const canCheckoutInSheet = !demo && !!checkoutData && !checkoutData.blockedReason;
  const restauranteNombre = checkoutData?.restaurantName ?? config.brandName;
  /* En la mesa ya existe el pedido compartido por QR: aquí es para pedir a
     domicilio o para recoger. */
  const ofrecerGrupo = canCheckoutInSheet && grupo.disponible && !grupo.vista && !kiosk && !tableScanned
    && allowedOrderTypes.some((t) => t !== 'dine_in');
  const barra = grupo.esAnfitrion
    ? { count: grupo.todo.reduce((n, i) => n + i.quantity, 0), total: sumaDe(grupo.todo) }
    : { count, total: cartTotal };

  return (
    <>
      {/* Etiqueta de mesa en la cabecera directa */}
      {ordersEnabled && !esMuestra && !kiosk && !mesaInvalida && tableScanned && mesaActual && huecoMesa && createPortal(
        <button
          type="button"
          className="press m-mesa-cabecera"
          disabled={!config.pedidoDeMesa}
          aria-label={config.pedidoDeMesa ? `Mesa ${mesaActual}: ver el pedido de la mesa` : `Estás en la mesa ${mesaActual}; tu pedido llega a esta mesa`}
          onClick={config.pedidoDeMesa ? () => openBag('bolsa', 'mesa') : undefined}
        >
          <Icon name="utensils" size={15} /> Mesa {mesaActual}
        </button>,
        huecoMesa,
      )}

      {/* Aviso de mesa inválida o mesa sin hueco de cabecera */}
      {ordersEnabled && !esMuestra && !kiosk && (mesaInvalida || (tableScanned && mesaActual && !huecoMesa)) && (
        <div role={mesaInvalida ? 'alert' : 'status'} style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, margin: '8px 0 12px', padding: '10px 14px',
          borderRadius: 'var(--m-r-lg)', fontSize: 'var(--m-fs-sm)', lineHeight: 1.45, color: 'var(--u-text)',
          background: mesaInvalida ? 'var(--c-warn-bg)' : 'color-mix(in srgb, var(--u-text) 6%, var(--brand-bg))',
          border: `1px solid ${mesaInvalida ? 'var(--c-warn-line)' : 'var(--u-hair-2)'}`,
        }}>
          <Icon name={mesaInvalida ? 'alertCircle' : 'utensils'} size={18} style={{ flexShrink: 0, marginTop: 1, color: mesaInvalida ? 'var(--c-warn)' : 'var(--u-text-2)' }} />
          {mesaInvalida
            ? <span><strong>La mesa {mesaInvalida} no existe en {config.brandName || 'este local'}.</strong> Escanea el QR de tu mesa o pide ayuda al personal.</span>
            : <span style={{ flex: 1 }}><strong>Mesa {mesaActual}</strong> · tu pedido llega a esta mesa</span>}
          {!mesaInvalida && config.pedidoDeMesa && (
            <button type="button" className="press" onClick={() => openBag('bolsa', 'mesa')}
              style={{ flexShrink: 0, minHeight: 32, padding: '0 10px', borderRadius: 999, border: '1px solid var(--u-hair-2)', background: 'var(--surface-2)', color: 'var(--u-text)', fontWeight: 700, fontSize: 'var(--m-fs-xs)', cursor: 'pointer' }}>
              Pedido de la mesa
            </button>
          )}
        </div>
      )}

      {/* Riel persistente en PC cuando la pestaña activa NO es Menú
          (cuando es Menú, Catalog pinta el riel con categorías + pieRielPc). */}
      {activeTab !== 'menu' && barraVisible && (
        <nav className="m-pc-rail m-surface" aria-label="Navegación principal">
          <button type="button" className="m-pc-rail-item" onClick={closeOverlays}>
            <Icon name="home" size={16} />
            <span>Menú</span>
          </button>
          <div className="m-pc-pie" style={{ display: 'flex' }}>{pieRielPc}</div>
        </nav>
      )}

      {/* ── PESTAÑA 1: MENÚ ── */}
      {activeTab === 'menu' && (
        <>
          {grupo.vista && <TiraGrupo onAbrir={() => openBag('bolsa', 'mio')} />}
          {/* Cápsula de servicio («¿Cómo vas a pedir?» + Mesero si hay QR de mesa).
              En un pedido entre amigos lo decide quien paga. */}
          {ordersEnabled && !esMuestra && !vitrina && !kiosk && !grupo.esInvitado && (
            <ServiceBar
              mode={serviceMode}
              pendiente={!modoListo}
              allowedTypes={allowedOrderTypes}
              tableNumber={tableScanned ? mesaActual : null}
              mostrador={mostrador}
              deliveryZonesCount={checkoutData?.deliveryZones?.length ?? 0}
              onChangeMode={handleChangeServiceMode}
              onOpenTableCart={config.pedidoDeMesa && tableScanned ? () => openBag('bolsa', 'mesa') : undefined}
              waiterSlot={llamadaMeseroEnabled && restaurantId && tableScanned ? <WaiterCallButton restaurantId={restaurantId} enCabecera /> : null}
            />
          )}

          {/* Pedido en curso (Live Activity) — abre directo la Comanda Viva */}
          {ordersEnabled && restaurantId && !demo && !kiosk && !vitrina && (
            <ActiveOrderChip
              restaurantId={restaurantId}
              enLinea
              onOpenPedidos={openPedidos}
              onActiveChange={setHasActiveOrder}
              refreshKey={orderRefreshKey}
            />
          )}

          {/* Live Activity interactiva en demo.localhost:3000 (sincronizada con Comanda Viva) */}
          {ordersEnabled && enCurso && !kiosk && !vitrina && (() => {
            const st = barraDemo(enCurso);
            return (
              <button
                type="button"
                onClick={openPedidos}
                className="press"
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, width: '100%',
                  margin: '4px 0 12px', padding: '12px 14px', borderRadius: 16,
                  background: 'var(--u-text)', color: 'var(--brand-bg)',
                  border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                  boxShadow: '0 8px 20px -10px rgb(0 0 0 / 0.4)',
                }}
              >
                <span
                  style={{
                    width: 9, height: 9, borderRadius: '50%', flexShrink: 0,
                    background: st.hecho ? 'var(--brand-accent)' : 'var(--c-ok-solid, #22c55e)',
                    boxShadow: st.hecho ? undefined : '0 0 0 4px color-mix(in srgb, var(--c-ok-solid, #22c55e) 28%, transparent)',
                  }}
                  aria-hidden
                />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 700 }}>
                    <span>{st.titulo}</span>
                    <span style={{ fontSize: 12, opacity: 0.78, fontWeight: 600 }}>{st.detalle}</span>
                  </span>
                  <span style={{ display: 'block', height: 4, borderRadius: 99, background: 'color-mix(in srgb, var(--brand-bg) 20%, transparent)', marginTop: 6, overflow: 'hidden' }} aria-hidden>
                    <span style={{ display: 'block', height: '100%', width: `${st.avance}%`, background: 'var(--brand-accent)', borderRadius: 99, transition: 'width 320ms var(--ease-out)' }} />
                  </span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 700, opacity: 0.9, flexShrink: 0 }}>
                  {st.hecho ? 'Ver' : 'Seguir'} <Icon name="chevronRight" size={14} />
                </span>
              </button>
            );
          })()}

          {/* Estados del día */}
          {!vitrina && restaurantId && (
            <Estados
              restaurantId={restaurantId}
              estados={estados}
              nombre={config.brandName}
              onPedir={(id) => {
                const p = products.find((x) => x.id === id);
                if (!p) return false;
                setCartOpen(false); setAvisoAbierto(null); setSelected(p);
                return true;
              }}
            />
          )}

          {/* Bienvenida de puntos (solo si aplica) */}
          {regaloCarta && googleAuthEnabled && loyaltyOn && ordersEnabled && restaurantId && !demo && !kiosk && !vitrina && !grupo.esInvitado && (
            <RegaloEnCarta restaurantId={restaurantId} regalo={regaloCarta} onPuntos={openRewards} />
          )}

          {mostrarEncargos && !soloEncargo && (
            <EncargosModoSelector vista={vistaCarta} onChange={setVistaCarta} />
          )}

          {mostrarEncargos && (soloEncargo || vistaCarta === 'encargo') && encargos && restaurantId ? (
            <EncargosGaleria
              restaurantId={restaurantId}
              datos={encargos}
              ordersEnabled={encargosOrdersEnabled && !demo}
              deliveryEnabled={config.orderTypes?.includes('delivery') ?? false}
              timezone={timezone}
              whatsappNumber={whatsappNumber}
              initialTrabajoId={initialTrabajoId}
            />
          ) : (
            <>
              {/* Carril unificado «Para pedir rápido» (Lo de la última vez + Lo más pedido) */}
              {!vitrina && (
                <MasPedidos
                  items={destacadosVentas}
                  deSiempre={ordersEnabled && !esMuestra && !kiosk && count === 0 ? deSiempre : null}
                  onRepetir={deSiempre ? () => {
                    for (const l of deSiempre.lineas) addItem(l.item, l.quantity);
                    openBag('bolsa', 'mio');
                  } : undefined}
                  onOpen={(p) => { setCartOpen(false); setAvisoAbierto(null); setSelected(p); }}
                />
              )}

              <Catalog
                categories={categories}
                products={products}
                ordersEnabled={ordersEnabled}
                timezone={timezone}
                qtyOf={qtyOfProduct}
                onAdd={onAdd}
                onOpen={(p, aviso) => { setCartOpen(false); setAvisoAbierto(aviso ? { id: p.id, texto: aviso } : null); setSelected(p); }}
                pieRiel={pieRielPc}
                categoriaInicial={categoriaCarta}
                onCategoriaChange={setCategoriaCarta}
              />
            </>
          )}

          {ordersEnabled && <div style={{ height: count > 0 ? 112 : 28 }} />}
        </>
      )}

      {/* ── PESTAÑA 2: PEDIDOS (COMANDA VIVA) ── */}
      {activeTab === 'pedidos' && restaurantId && (
        <MyOrders
          restaurantId={restaurantId}
          embed
          onBack={closeOverlays}
          onReorder={handleReorder}
          demoAnteriores={demoAnteriores}
          whatsappNumber={whatsappNumber}
          encuestasActive={checkoutData?.encuestasActive}
          googleReviewUrl={googleReviewUrl}
          demoMode={esDemo}
          demoEnCurso={enCurso}
          onDemoAdvance={advanceDemoStep}
          refreshKey={orderRefreshKey}
        />
      )}

      {/* ── PESTAÑA 3: PUNTOS (TARJETA DEL CLUB) ── */}
      {activeTab === 'fidelidad' && loyaltyOn && restaurantId && (
        <RewardsSection
          restaurantId={restaurantId}
          rewards={rewardsCatalog ?? []}
          googleAuthEnabled={googleAuthEnabled}
          // El pedido entre amigos lo paga otra persona: aquí no se canjea.
          ordersEnabled={ordersEnabled && !grupo.esInvitado}
          embed
          onClose={closeOverlays}
          onOpenBag={() => openBag('bolsa', 'mio')}
          onUnlockedChange={setHasUnlockedReward}
          demoMode={esDemo}
        />
      )}

      {/* ── PESTAÑA 4: CUENTA (PERFIL LIMPIO) ── */}
      {activeTab === 'cuenta' && restaurantId && (
        <AccountSheet
          restaurantId={restaurantId}
          loyaltyOn={loyaltyOn}
          googleAuthEnabled={googleAuthEnabled}
          whatsappNumber={whatsappNumber}
          restaurantLat={restaurantLat}
          restaurantLng={restaurantLng}
          deliveryRadiusKm={deliveryRadiusKm}
          googleReviewUrl={googleReviewUrl}
          embed
          onClose={closeOverlays}
          onOpenInfo={onOpenInfo}
          demoMode={esDemo}
        />
      )}

      {/* ── HOJAS OPERATIVAS (Platillo, Bolsa + Checkout Express, Info del local) ── */}
      {selected && (
        <ProductSheet
          key={editando ? `${selected.id}:${editando.lineId}` : selected.id}
          product={selected}
          icon={selected.icon || catIcon.get(selected.category_id ?? '') || 'utensils'}
          ordersEnabled={ordersEnabled}
          aviso={avisoAbierto?.id === selected.id ? avisoAbierto.texto : null}
          enlace={claveEnlace(selected, products)}
          categoria={(() => {
            const c = categories.find((x) => x.id === selected.category_id);
            return c && categories.length > 1 ? { id: c.id, nombre: c.name } : null;
          })()}
          acompanantes={editando ? [] : sheetPairings}
          linea={editando ?? undefined}
          // En PC lo suyo ya está a la derecha: abrir la hoja lo repetiría.
          onAgregado={grupo.esInvitado ? () => {
            if (!document.querySelector('.m-pedido-lateral')?.getClientRects().length) openBag('bolsa', 'mio');
          } : undefined}
          onClose={() => {
            setSelected(null);
            if (editando) { setEditando(null); setCartOpen(true); }
          }}
        />
      )}

      {!cartOpen && <AvisoGrupo flota />}

      {ordersEnabled && cartOpen && grupo.esInvitado && restaurantId && (
        <PanelInvitado restaurantId={restaurantId} restaurante={restauranteNombre} onClose={() => setCartOpen(false)} />
      )}

      {ordersEnabled && cartOpen && !grupo.esInvitado && (
        <CartPanel
          ofrecerGrupo={ofrecerGrupo}
          avisoCanje={avisoCanje}
          avisoRepetir={avisoRepetir}
          sugerencias={cartPairings}
          initialStep={cartStep}
          initialSubTab={cartSubTab}
          restaurantId={restaurantId}
          restaurantLat={restaurantLat}
          restaurantLng={restaurantLng}
          deliveryRadiusKm={deliveryRadiusKm}
          googleReviewUrl={googleReviewUrl}
          checkoutData={esDemo ? null : checkoutData}
          serviceMode={serviceMode}
          onServiceMode={setServiceMode}
          puntosCarta={puntosCarta}
          onClose={() => { setCartOpen(false); setAvisoRepetir(null); }}
          onEditar={(item) => {
            const producto = products.find((p) => p.id === item.productId);
            if (!producto) return;
            setCartOpen(false);
            setEditando(item);
            setSelected(producto);
          }}
          onPedirDemo={demo ? () => { setCartOpen(false); setDemoOpen(true); } : undefined}
          onOrderConfirmed={() => {
            setCartOpen(false);
            // Lo que pidió para llevar ya salió: lo siguiente vuelve a ser de su mesa.
            if (tableScanned && allowedOrderTypes.includes('dine_in')) setServiceMode('DINE_IN');
            setHasActiveOrder(true);
            setOrderRefreshKey((k) => k + 1);
            openPedidos();
          }}
          mesaCompartida={!demo && !kiosk && restaurantId && tableScanned && mesaActual && config.pedidoDeMesa ? { restaurantId, mesa: mesaActual } : null}
        />
      )}

      {infoOpen && restaurantInfo && onCloseInfo && (
        <InfoLocalSheet info={restaurantInfo} onClose={onCloseInfo} />
      )}

      {demo && (
        <PedidoDemo
          open={demoOpen}
          onClose={() => setDemoOpen(false)}
          /* La carta de muestra del alta no enseña el selector: si el negocio
             atiende en mesa, el pedido es de mesa. */
          tipo={esMuestra && allowedOrderTypes.includes('dine_in') ? 'DINE_IN' : serviceMode}
          mesa={mesaActual}
          onEnviado={esDemo ? (p) => guardarEnCurso(() => empezarDemo(p, puntosBolsa)) : undefined}
          onEtapa={esDemo ? demoEtapa : undefined}
        />
      )}

      {/* ── VITRINA / KIOSKO / MUESTRA ── */}
      {vitrina && (
        <VitrinaTopBar
          ordersEnabled={ordersEnabled}
          loyaltyOn={loyaltyOn && !!restaurantId}
          kiosk={kiosk}
          conBarra={vitrinaConBarra}
          onCart={() => openBag('bolsa', 'mio')}
          onPedidos={openPedidos}
          onPuntos={openRewards}
          onCuenta={openAccount}
        />
      )}
      {ordersEnabled && (vitrina
        ? !selected && !cartOpen && !accountOpen && (enEspera
          ? (
            <div className="m-vbag-wrap m-vbag-pila" data-con-barra={vitrinaConBarra ? '1' : undefined}>
              {avisoEnEspera()}
              {!enEspera.ocupaLaBolsa && <VitrinaBag suelta onOpen={() => openBag('bolsa', 'mio')} />}
            </div>
          )
          : <VitrinaBag onOpen={() => openBag('bolsa', 'mio')} conBarra={vitrinaConBarra} />)
        : !selected && !cartOpen && (esMuestra || kiosk) && <CartBar onOpen={() => openBag('bolsa', 'mio')} navigationVisible={false} />)}

      {/* En la Vitrina el pedido en curso flota sobre la carta. Se monta siempre
          (así enciende el punto de «Pedidos» en la barra) pero solo se ve en
          «Menú»: en Pedidos repetía lo que ya está en pantalla. */}
      {ordersEnabled && restaurantId && !demo && !kiosk && vitrina && (
        <div style={{ display: activeTab === 'menu' && !selected && !cartOpen ? 'contents' : 'none' }}>
          <ActiveOrderChip
            restaurantId={restaurantId}
            onOpenPedidos={openPedidos}
            onActiveChange={setHasActiveOrder}
            refreshKey={orderRefreshKey}
          />
        </div>
      )}

      {/* Mesero flotante solo cuando no existe ServiceBar (carta sin pedidos o Vitrina sin barra) */}
      {llamadaMeseroEnabled && restaurantId && tableScanned && !selected && !cartOpen && !kiosk && !barraVisible && !barraVitrinaVisible && (
        <WaiterCallButton restaurantId={restaurantId} />
      )}

      {/* ── PANEL LATERAL PERSISTENTE EN PC (3 columnas en todas las pestañas) ── */}
      {barraVisible && grupo.vista && restaurantId && (
        <LateralGrupo restaurantId={restaurantId} restaurante={restauranteNombre} onContinuar={() => openBag('pago', 'mio')} />
      )}
      {barraVisible && !grupo.vista && (
        <PedidoLateral
          aviso={avisoEnEspera(true)}
          soloAviso={!!enEspera?.ocupaLaBolsa}
          onAbrirGrupo={ofrecerGrupo ? () => openBag('grupo', 'mio') : undefined}
          avisoCanje={avisoCanje}
          onVer={() => openBag('bolsa', 'mio')}
          onCheckout={
            esDemo
              ? () => setDemoOpen(true)
              : canCheckoutInSheet
                ? () => openBag('pago', 'mio')
                : undefined
          }
        />
      )}

      {/* ── BARRA INFERIOR DE 4 PESTAÑAS ESTABLES + BOLSA FLOTANTE ── */}
      {barraVitrinaVisible && (
        <BottomNav
          pedido={null}
          mesero={llamadaMeseroEnabled && restaurantId && tableScanned
            ? <WaiterCallButton restaurantId={restaurantId} enBarra />
            : null}
          active={activeTab}
          ordersEnabled={ordersEnabled}
          loyaltyOn={loyaltyOn}
          hasActiveOrder={hasActiveOrder}
          hasUnlockedReward={hasUnlockedReward}
          onSelectMenu={closeOverlays}
          onSelectPedidos={openPedidos}
          onSelectFidelidad={openRewards}
          onSelectCuenta={openAccount}
        />
      )}

      {barraVisible && (
        <div className="m-barra-telefono">
          <BottomNav
            aviso={avisoEnEspera()}
            pedido={barra.count > 0 && !enEspera?.ocupaLaBolsa ? {
              count: barra.count,
              importe: formatPrice(barra.total, config),
              label: grupo.esInvitado ? 'Lo tuyo' : content.cart.barCta,
              ariaLabel: `${grupo.esInvitado ? 'Lo tuyo' : content.cart.barCta} · ${barra.count} ${barra.count === 1 ? content.cart.itemsOne : content.cart.itemsMany} · ${formatPrice(barra.total, config)}`,
              puntosGanar: puntosBolsa > 0 && !grupo.vista ? puntosBolsa : undefined,
              onOpen: () => openBag('bolsa', 'mio'),
            } : null}
            active={activeTab}
            ordersEnabled={ordersEnabled}
            loyaltyOn={loyaltyOn}
            hasActiveOrder={hasActiveOrder}
            hasUnlockedReward={hasUnlockedReward}
            onSelectMenu={closeOverlays}
            onSelectPedidos={openPedidos}
            onSelectFidelidad={openRewards}
            onSelectCuenta={openAccount}
          />
        </div>
      )}

      {/* Distintivo modo kiosko */}
      {kiosk && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed', top: 'calc(8px + env(safe-area-inset-top, 0px))', left: '50%',
            transform: 'translateX(-50%)', zIndex: 60, pointerEvents: 'none',
            padding: '4px 12px', borderRadius: 'var(--m-r-pill)', fontSize: 'var(--m-fs-xs)', fontWeight: 700,
            letterSpacing: '0.08em', textTransform: 'uppercase',
            background: 'color-mix(in srgb, var(--u-text) 10%, transparent)',
            color: 'var(--u-text-3)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          Autoservicio
        </div>
      )}

      {/* Aviso de error OAuth */}
      {authError && (
        <div
          role="alert"
          style={{
            position: 'fixed', zIndex: 90,
            top: 'calc(12px + env(safe-area-inset-top, 0px))', left: 16, right: 16,
            display: 'flex', justifyContent: 'center',
          }}
        >
          <Glass style={{ width: '100%', maxWidth: 420, borderRadius: 'var(--m-r-md)', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="alertCircle" size={18} style={{ color: 'var(--c-danger, #f87171)', flexShrink: 0 }} />
            <span style={{ fontSize: 'var(--m-fs-sm)', flex: 1, lineHeight: 1.4 }}>
              No pudimos completar el inicio de sesión con Google. Intenta de nuevo.
            </span>
            <button
              type="button"
              onClick={() => setAuthError(false)}
              aria-label="Cerrar aviso"
              className="press"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--u-text-3)', flexShrink: 0, display: 'grid', placeItems: 'center' }}
            >
              <Icon name="x" size={16} />
            </button>
          </Glass>
        </div>
      )}
    </>
  );
}
