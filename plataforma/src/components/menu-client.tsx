'use client';

import { useEffect, useMemo, useState } from 'react';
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
import { useAvisoCanje } from '@/components/menu/use-aviso-canje';
import RewardsSection from '@/components/menu/rewards-section';
import BottomNav, { type NavTab } from '@/components/menu/bottom-nav';
import { VitrinaBag, VitrinaTopBar } from '@/components/menu/vitrina-bar';
import OverlayBackground from '@/components/menu/overlay-background';
import { useHojaEnHistorial, leerHojaGuardada, olvidarHojaGuardada } from '@/components/menu/use-hoja-en-historial';
import { useCart, carritoGuardadoTieneAlgo } from '@/lib/cart-context';
import { getScannedTable, watchScannedTable, isStandaloneLaunch } from '@/lib/table-session';
import { mesaExiste } from '@/lib/mesa-valida';
import { isKioskMode } from '@/lib/kiosk';
import { hasAnyHours, isOpenNow, type WeeklyHours } from '@/lib/hours';
import { useThemeConfig, useThemeContent } from '@/lib/theme/context';
import { formatPrice, formatPriceCarta } from '@/lib/theme/resolve';
import { volarAlCarrito } from '@/lib/volar-al-carrito';
import { isVitrina } from '@/lib/theme/defaults';
import { sugerirAcompanantes } from '@/lib/menu-pairings';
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
import { elegirMasPedidos } from '@/lib/menu/mas-pedidos';
import { leerUltimoPedido, rearmarPedido, type PedidoRearmado } from '@/lib/menu/lo-de-siempre';
import { abrirEmbudo, contarPaso } from '@/lib/menu/embudo';
import { claveEnlace, resolverPlatillo } from '@/lib/menu/enlace-platillo';
import type { MasPedido } from '@/lib/db/menu';

/* Pantallas que solo existen cuando el comensal las abre (Mi cuenta, Mis
   pedidos, la invitación a la lealtad): se bajan al abrirlas, no con la
   carta. Lo primero que tiene que llegar a un teléfono que acaba de
   escanear un QR es el menú, no el formulario de su cuenta. */
const AccountSheet = dynamic(() => import('@/components/menu/account-sheet'));
const MyOrders = dynamic(() => import('@/components/my-orders'));
/* «Pídelo tú mismo» solo existe en la demo, y trae su canal en vivo (el
   cliente de Supabase, ~75 KB comprimidos). Importado fijo, lo bajaba
   cada carta real; así solo lo baja `demo.` (auditoría LZ-12). */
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
  /** `?platillo=<id>`: el enlace de un platillo abre su ficha encima de la carta (CV-30). */
  initialPlato?: string | null;
  /** Ventas de la semana por platillo, para «Lo más pedido» (CV-31). */
  masPedidos?: MasPedido[];
  /** Estados del día vigentes (CV-32). */
  estados?: EstadoDelDia[];
  /** Encargos y galería de trabajos realizados (mig. 211). */
  encargos?: DatosEncargosCarta | null;
  encargosOrdersEnabled?: boolean;
  initialVistaEncargos?: boolean;
  initialTrabajoId?: string | null;
  initialMesa?: number;
  /** QR de una mesa que no existe en el local (1.12, M01): se avisa y no se guarda. */
  mesaInvalida?: number | null;
  /** Módulo de lealtad activo (independiente de si el catálogo de canje está habilitado). */
  loyaltyOn?: boolean;
  /** Catálogo de recompensas canjeables (null = canje deshabilitado). */
  rewardsCatalog?: MenuReward[] | null;
  googleAuthEnabled?: boolean;
  /** Número de WhatsApp del restaurante para el botón de contacto en "Mi cuenta". */
  whatsappNumber?: string | null;
  /** Ubicación del restaurante + radio de cobertura, para el mapa en "Mi cuenta". */
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  deliveryRadiusKm?: number | null;
  /** Enlace de reseñas de Google (208). */
  googleReviewUrl?: string | null;
  /** Tarjeta «X puntos de regalo» para quien no ha entrado (null = no sale). */
  regaloCarta?: RegaloCarta | null;
}

/** «Acompáñalo con…» para lo que ya se lleva (CAT-13, lib/menu-pairings.ts). */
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

export default function MenuClient({
  categories, products, ordersEnabled = false, restaurantId, timezone = 'America/Guatemala',
  llamadaMeseroEnabled = false, initialPlato = null, masPedidos = [], estados = [],
  encargos = null, encargosOrdersEnabled = false, initialVistaEncargos = false, initialTrabajoId = null,
  initialMesa, mesaInvalida = null, loyaltyOn = false, rewardsCatalog = null,
  googleAuthEnabled = false, whatsappNumber = null,
  restaurantLat = null, restaurantLng = null, deliveryRadiusKm = null, googleReviewUrl = null,
  regaloCarta = null,
}: Props) {
  const { items, addItem, qtyOfProduct, total: cartTotal } = useCart();
  const [selected, setSelected] = useState<ProdItem | null>(null);
  /** Por qué no se puede pedir el platillo abierto, si es el caso (CV-10). */
  const [avisoAbierto, setAvisoAbierto] = useState<{ id: string; texto: string } | null>(null);
  /** «Cambiar» desde el carrito (1.11, M04): la línea que se está corrigiendo. */
  const [editando, setEditando] = useState<CartItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const avisoCanje = useAvisoCanje(accountOpen ? undefined : restaurantId, cartOpen ? 'carrito' : rewardsOpen ? 'puntos' : 'carta');
  const [pedidosOpen, setPedidosOpen] = useState(false);
  const [tableScanned, setTableScanned] = useState(false);
  /** La mesa en la que está el comensal, para decírsela (1.12, M01). */
  const [mesaActual, setMesaActual] = useState<number | null>(null);
  const config = useThemeConfig();
  const content = useThemeContent();
  const mostrarEncargos = Boolean(
    !tableScanned && encargos?.activo && (encargos.trabajos.length > 0 || encargosOrdersEnabled),
  );
  const soloEncargo = Boolean(mostrarEncargos && (encargos?.soloEncargo || products.length === 0));
  const [vistaCarta, setVistaCarta] = useState<'hoy' | 'encargo'>(() =>
    Boolean(encargos?.activo && (encargos?.soloEncargo || products.length === 0)) || initialVistaEncargos ? 'encargo' : 'hoy',
  );
  const [authError, setAuthError] = useState(false);
  // MODO KIOSKO (autoservicio): dispositivo compartido del local. Se ocultan
  // cuenta/fidelidad/mis pedidos (datos personales de otros clientes) y los
  // avisos de Google; el pedido va directo al checkout de mostrador.
  const [kiosk, setKiosk] = useState(false);
  // La demo pública (Rincón 502, sin base): el carrito termina en «Pídelo tú
  // mismo» y no hay «Mis pedidos» ni pedido activo que consultar (EV-01).
  // ALTA-02: la carta de muestra (alta y vitrina de la portada) tampoco tiene
  // checkout. «Ir a pagar» cerraba el carrito y volvía a la carta sin decir
  // nada; ahora termina en el mismo pedido de prueba identificado de la demo.
  const demo = restaurantId === DEMO_SLUG || restaurantId === 'preview-muestra';
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    setKiosk(isKioskMode());
  }, []);

  useEffect(() => {
    if (!restaurantId) return;
    // Primer render: initialMesa cubre la carrera con el efecto de menu-shell
    // que aún no guardó el ?mesa= en localStorage — salvo en modo standalone
    // ("Añadir a inicio"), donde ?mesa= puede ser un valor viejo congelado en
    // el ícono y NO debe asumirse como mesa vigente (ver isStandaloneLaunch).
    const trustInitialMesa = initialMesa != null && initialMesa > 0 && !isStandaloneLaunch();
    // Una mesa guardada que no existe (QR viejo o de antes de validar) se ignora.
    const leida = getScannedTable(restaurantId);
    const guardada = mesaExiste(leida, config.dineInTableCount) ? leida : null;
    setTableScanned(trustInitialMesa || guardada !== null);
    setMesaActual(trustInitialMesa ? initialMesa! : guardada);
    // Después, la fuente de verdad es localStorage + TTL: watchScannedTable
    // re-valida al volver a primer plano y al vencer el TTL — sin esto, una
    // PWA que quedó viva en memoria seguía ofreciendo "comer en local" y
    // "llamar al mesero" días después de escanear la mesa.
    return watchScannedTable(restaurantId, (t) => {
      const valida = mesaExiste(t, config.dineInTableCount) ? t : null;
      setTableScanned(valida !== null);
      setMesaActual(valida);
    });
  }, [initialMesa, restaurantId, config.dineInTableCount]);

  // El login con Google es una redirección de página completa (/auth/callback),
  // así que cualquier sheet abierto se pierde en la vuelta. GoogleSignInButton
  // marca a dónde volver con ?openTab=; lo reabrimos aquí y limpiamos la URL.
  // `auth_error=1` llega si el intercambio del código OAuth falló (link
  // vencido, doble intento, etc.) — antes se perdía en silencio y el
  // comensal volvía al menú sin sesión y sin ningún aviso de qué pasó.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('openTab');
    // `puente_error=1`: lo mismo, pero desde el puente de la cuenta Leogin
    // (app/auth/puente/route.ts) — código vencido o ya usado.
    const hadAuthError = params.get('auth_error') === '1' || params.get('puente_error') === '1';
    if (tab === 'cuenta') setAccountOpen(true);
    else if (tab === 'fidelidad') setRewardsOpen(true);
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

  /* Antes, en la primera visita, un aviso «Gana puntos con Google» tapaba la
     carta antes de ver un plato. Se quitó (auditoría «La carta que vende»,
     CV-03): la invitación vive donde tiene sentido, en la confirmación del
     pedido («Con tu cuenta, este pedido te daba N puntos») y en «Cuenta». */

  const count = items.reduce((s, i) => s + i.quantity, 0);

  /* «Acompáñalo con…» (CAT-13). Se calcula con la carta que ya está en la
     página: ni una consulta más. En la ficha, contra el platillo abierto y
     lo que ya hay en el carrito; en el carrito, contra lo que lleva. */
  const pairingsOn = ordersEnabled && config.suggestPairings !== false;
  // Vitrina: barra arriba con la bolsa, y abajo solo la bolsa (ver vitrina-bar.tsx).
  const vitrina = isVitrina(config);
  /* La barra de abajo (navegación + pedido + mesero, CV-14). Se oculta con
     una hoja abierta y en KIOSKO (cuenta, puntos y pedidos son datos
     personales que no deben quedar a la vista en un aparato compartido). */
  /* Embudo de la carta (CV-37): por qué puerta entró y hasta dónde llegó. */
  useEffect(() => {
    if (!restaurantId || demo) return;
    abrirEmbudo(restaurantId, initialPlato ? 'platillo' : initialMesa && initialMesa > 0 ? 'mesa' : 'general');
    // Solo al abrir la carta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (selected && restaurantId && !demo) contarPaso(restaurantId, 'ficha'); }, [selected, restaurantId, demo]);
  useEffect(() => { if (count > 0 && restaurantId && !demo) contarPaso(restaurantId, 'agregar'); }, [count, restaurantId, demo]);

  /* «Lo de siempre» (CV-33): solo en el cliente (vive en el aparato). */
  const [deSiempre, setDeSiempre] = useState<PedidoRearmado | null>(null);
  useEffect(() => {
    if (!restaurantId || isKioskMode()) return;
    const guardadas = leerUltimoPedido(restaurantId);
    if (guardadas) setDeSiempre(rearmarPedido(guardadas, products));
  }, [restaurantId, products]);
  const destacadosVentas = useMemo(() => elegirMasPedidos(masPedidos, products), [masPedidos, products]);
  const barraVisible = ordersEnabled && !demo && !vitrina && !selected && !cartOpen && !kiosk;
  /* Vitrina: la misma barra de abajo que la carta común (Menú, Pedidos, Puntos,
     Cuenta); antes esas secciones estaban detrás de los «⋯» de arriba y nadie
     las encontraba. El carrito NO se mueve: «Bolsa · N» arriba y la píldora
     oscura, que solo sube para no taparse con la barra. Sin pedidos ni puntos
     no hay nada que navegar y no hay barra. */
  const vitrinaConBarra = vitrina && !demo && !kiosk && (ordersEnabled || (loyaltyOn && !!restaurantId));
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
    if (hasOptions(product)) { setCartOpen(false); setSelected(product); return; }
    addItem({ productId: product.id, name: product.name, price: product.price, image_url: product.image_url });
    // La foto vuela a la barra del carrito (ya no al ícono de arriba, que se
    // mudó a la barra inferior) y el teléfono vibra corto.
    if (config.animations) volarAlCarrito(sourceEl, product.image_url);
  }

  // Pestañas de navegación: la activa depende de qué panel está abierto.
  const activeTab: NavTab = pedidosOpen ? 'pedidos' : accountOpen ? 'cuenta' : rewardsOpen ? 'fidelidad' : 'menu';

  function openRewards()  { setAccountOpen(false); setPedidosOpen(false); setRewardsOpen(true); }
  function openAccount()  { setRewardsOpen(false); setPedidosOpen(false); setAccountOpen(true); }
  function openPedidos()  { setRewardsOpen(false); setAccountOpen(false); setPedidosOpen(true); }
  function closeOverlays() { setRewardsOpen(false); setAccountOpen(false); setPedidosOpen(false); }

  /* «Atrás» y Esc cierran la hoja en vez de sacar del menú (ver
     use-hoja-en-historial.ts). El nombre va de la capa de ARRIBA hacia
     abajo, en el mismo orden en que se pintan: las pantallas completas
     (z 70), el carrito y la ficha del platillo. */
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
      if (pedidosOpen || accountOpen || rewardsOpen) closeOverlays();
      else if (cartOpen) setCartOpen(false);
      else setSelected(null);
    },
  });

  /* Volver a la carta desde una página que salió de una hoja —el pago desde
     el carrito, el seguimiento desde Mis pedidos— o recargar con una abierta:
     la entrada del historial dice cuál era y se reabre, que es donde la
     persona espera aterrizar. Lo que ya no se puede reabrir (un platillo que
     se agotó, el aviso de Google) solo se olvida. */
  useEffect(() => {
    /* EL PLATO COMO ANUNCIO (auditoría «La carta que vende», CV-30). Quien
       toca el enlace de un platillo —un estado de WhatsApp, una historia—
       aterriza con su ficha abierta encima de la carta, a un toque de
       «Agregar». Agotado: la ficha lo dice (CV-10). Retirado: solo la carta.
       El parámetro se quita para que cerrar o recargar no la reabra. */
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
    // Solo al montar: después, la fuente de verdad es el estado de React.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* El hueco de la cabecera breve (portada.tsx). Solo existe con la
     variante «directo»; sin él, la mesa se dice en su franja de siempre. */
  const [huecoMesa, setHuecoMesa] = useState<HTMLElement | null>(null);
  useEffect(() => { setHuecoMesa(document.getElementById('m-cabecera-mesa')); }, []);

  return (
    <>
      {rewardsOpen && loyaltyOn && restaurantId && (
        <RewardsSection
          restaurantId={restaurantId}
          rewards={rewardsCatalog ?? []}
          googleAuthEnabled={googleAuthEnabled}
          ordersEnabled={ordersEnabled}
          extraBottom={vitrina && ordersEnabled && count > 0}
          onClose={() => setRewardsOpen(false)}
        />
      )}

      {/* La mesa, dicha (M01): en qué mesa está o que el QR no corresponde.
          Con la cabecera breve, la mesa válida es una etiqueta dentro de ella
          (fase 4, F4-1); la franja queda para el aviso de mesa inválida y
          para las cartas con portada completa. */}
      {ordersEnabled && !demo && !kiosk && !mesaInvalida && tableScanned && mesaActual && huecoMesa && createPortal(
        <button type="button" className="press m-mesa-cabecera"
          disabled={!config.pedidoDeMesa}
          aria-label={config.pedidoDeMesa ? `Mesa ${mesaActual}: ver el pedido de la mesa` : `Estás en la mesa ${mesaActual}; tu pedido llega a esta mesa`}
          onClick={config.pedidoDeMesa ? () => { closeOverlays(); setCartOpen(true); } : undefined}>
          <Icon name="utensils" size={15} /> Mesa {mesaActual}
        </button>,
        huecoMesa,
      )}
      {ordersEnabled && !demo && !kiosk && (mesaInvalida || (tableScanned && mesaActual && !huecoMesa)) && (
        <div role={mesaInvalida ? 'alert' : 'status'} style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, margin: '12px 0', padding: '10px 14px',
          borderRadius: 'var(--m-r-lg)', fontSize: 'var(--m-fs-sm)', lineHeight: 1.45, color: 'var(--u-text)',
          background: mesaInvalida ? 'var(--c-warn-bg)' : 'color-mix(in srgb, var(--u-text) 6%, var(--brand-bg))',
          border: `1px solid ${mesaInvalida ? 'var(--c-warn-line)' : 'var(--u-hair-2)'}`,
        }}>
          <Icon name={mesaInvalida ? 'alertCircle' : 'utensils'} size={18} style={{ flexShrink: 0, marginTop: 1, color: mesaInvalida ? 'var(--c-warn)' : 'var(--u-text-2)' }} />
          {mesaInvalida
            ? <span><strong>La mesa {mesaInvalida} no existe en {config.brandName || 'este local'}.</strong> Escanea el QR de tu mesa o pide ayuda al personal. Puedes ver el menú mientras tanto.</span>
            : <span style={{ flex: 1 }}><strong>Mesa {mesaActual}</strong> · tu pedido llega a esta mesa</span>}
          {/* Pedido de la mesa: desde aquí se vuelve a la lista compartida
              aunque el carrito propio esté vacío. */}
          {!mesaInvalida && config.pedidoDeMesa && (
            <button type="button" className="press" onClick={() => { closeOverlays(); setCartOpen(true); }}
              style={{ flexShrink: 0, minHeight: 32, padding: '0 10px', borderRadius: 999, border: '1px solid var(--u-hair-2)', background: 'var(--surface-2)', color: 'var(--u-text)', fontWeight: 700, fontSize: 'var(--m-fs-xs)', cursor: 'pointer' }}>
              Pedido de la mesa
            </button>
          )}
        </div>
      )}

      {/* El pedido en curso, como franja arriba de la carta (CV-14): antes
          flotaba encima de las tarjetas y de la barra. */}
      {ordersEnabled && restaurantId && !demo && !kiosk && !vitrina && (
        <ActiveOrderChip restaurantId={restaurantId} enLinea />
      )}

      {/* Estados del día (CV-32): arriba de todo lo demás, como en WhatsApp. */}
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

      {/* El regalo de lealtad antes de pedir (maqueta 2026-12-08 §1). */}
      {regaloCarta && googleAuthEnabled && loyaltyOn && ordersEnabled && restaurantId && !demo && !kiosk && !vitrina && (
        <RegaloEnCarta restaurantId={restaurantId} regalo={regaloCarta} onPuntos={openRewards} />
      )}

      {/* «Lo de siempre» (CV-33): un toque y vuelve el pedido de la última vez,
          con los precios de hoy. Solo con el carrito vacío: después estorba. */}
      {ordersEnabled && !demo && !kiosk && !vitrina && count === 0 && deSiempre && deSiempre.lineas.length > 0 && (
        <button
          type="button"
          className="press m-surface"
          onClick={() => {
            for (const l of deSiempre.lineas) addItem(l.item, l.quantity);
            setCartOpen(true);
          }}
          style={{
            display: 'flex', alignItems: 'center', gap: 12, width: '100%', margin: '12px 0 0', padding: '12px 14px',
            borderRadius: 'var(--m-r-lg)', cursor: 'pointer', color: 'var(--u-text)', textAlign: 'left', font: 'inherit',
          }}
        >
          <span style={{ display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 999, background: 'var(--surface-3)', flexShrink: 0 }}>
            <Icon name="rotate" size={18} />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--m-fs-md)' }}>Pedir lo de la última vez</span>
            <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {deSiempre.lineas.map((l) => `${l.quantity}× ${l.item.name}`).join(' · ')}
              {deSiempre.faltan > 0 ? ` · ${deSiempre.faltan} ya no está${deSiempre.faltan === 1 ? '' : 'n'}` : ''}
            </span>
          </span>
          <span className="ct-price" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatPriceCarta(deSiempre.total, config)}</span>
        </button>
      )}

      {mostrarEncargos && !soloEncargo && (
        <EncargosModoSelector
          vista={vistaCarta}
          onChange={setVistaCarta}
        />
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
          {!vitrina && (
            <MasPedidos
              items={destacadosVentas}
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
            pieRiel={barraVisible ? (
              /* En PC la barra del teléfono se va (fase 4, F4-4): lo que llevaba
                 pasa al pie del riel. Solo se ve donde el riel y «Tu pedido»
                 caben a la vez (globals.css, `.m-pc-pie`). */
              <>
                {ordersEnabled && (
                  <button type="button" className="m-pc-rail-item" aria-current={activeTab === 'pedidos' ? 'page' : undefined} onClick={openPedidos}>
                    <Icon name="receipt" size={16} /><span>Pedidos</span>
                  </button>
                )}
                {loyaltyOn && (
                  <button type="button" className="m-pc-rail-item" aria-current={activeTab === 'fidelidad' ? 'page' : undefined} onClick={openRewards}>
                    <Icon name="star" size={16} /><span>Mis puntos</span>
                  </button>
                )}
                <button type="button" className="m-pc-rail-item" aria-current={activeTab === 'cuenta' ? 'page' : undefined} onClick={openAccount}>
                  <Icon name="user" size={16} /><span>Cuenta</span>
                </button>
              </>
            ) : null}
          />
        </>
      )}

      {ordersEnabled && <div style={{ height: count > 0 ? 88 : 24 }} />}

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
          onClose={() => {
            setSelected(null);
            // Al cambiar una línea, se vuelve al carrito (guardando o no).
            if (editando) { setEditando(null); setCartOpen(true); }
          }}
        />
      )}

      {vitrina && (
        <VitrinaTopBar
          ordersEnabled={ordersEnabled}
          loyaltyOn={loyaltyOn && !!restaurantId}
          kiosk={kiosk}
          conBarra={vitrinaConBarra}
          onCart={() => { closeOverlays(); setCartOpen(true); }}
          onPedidos={openPedidos}
          onPuntos={openRewards}
          onCuenta={openAccount}
        />
      )}
      {ordersEnabled && (vitrina
        ? !selected && !cartOpen && !accountOpen && <VitrinaBag onOpen={() => { closeOverlays(); setCartOpen(true); }} conBarra={vitrinaConBarra} />
        // Con la barra de abajo a la vista, el pedido vive DENTRO de ella
        // (CV-14); el botón suelto queda para la demo y el kiosko.
        : !selected && !cartOpen && !accountOpen && (demo || kiosk) && <CartBar onOpen={() => { closeOverlays(); setCartOpen(true); }} navigationVisible={false} />)}
      {ordersEnabled && cartOpen && (
        <CartPanel
          avisoCanje={avisoCanje}
          sugerencias={cartPairings}
          onClose={() => setCartOpen(false)}
          onEditar={(item) => {
            const producto = products.find((p) => p.id === item.productId);
            if (!producto) return;
            setCartOpen(false);
            setEditando(item);
            setSelected(producto);
          }}
          onPedirDemo={demo ? () => { setCartOpen(false); setDemoOpen(true); } : undefined}
          mesaCompartida={!demo && !kiosk && restaurantId && tableScanned && mesaActual && config.pedidoDeMesa ? { restaurantId, mesa: mesaActual } : null}
        />
      )}
      {demo && <PedidoDemo open={demoOpen} onClose={() => setDemoOpen(false)} />}
      {/* Vitrina conserva su aviso flotante; las demás lo llevan en la carta. */}
      {ordersEnabled && restaurantId && !demo && !selected && !cartOpen && !kiosk && vitrina && (
        <ActiveOrderChip restaurantId={restaurantId} />
      )}

      {/* Sin barra de abajo (carta sin pedidos en línea), el mesero sigue
          flotando; con barra, es una sección de ella (CV-14). */}
      {llamadaMeseroEnabled && restaurantId && tableScanned && !selected && !cartOpen && !kiosk && !barraVisible && !barraVitrinaVisible && (
        <WaiterCallButton restaurantId={restaurantId} />
      )}

      {/* Barra de navegación inferior — se oculta cuando hay un sheet de producto
          o carrito abierto, y en KIOSKO (cuenta/fidelidad/pedidos son datos
          personales que no deben quedar a la vista en un aparato compartido). */}
      {/* En PC, el pedido siempre a la vista a la derecha de la carta (CV-19),
          también en Pedidos y Puntos; solo se oculta dentro de Mi cuenta. */}
      {barraVisible && !accountOpen && <PedidoLateral avisoCanje={avisoCanje} onVer={() => { closeOverlays(); setCartOpen(true); }} />}

      {/* En PC, con la barra fuera, el mesero vuelve a su botón propio. */}
      {barraVisible && llamadaMeseroEnabled && restaurantId && tableScanned && !selected && !cartOpen && (
        <div className="m-mesero-pc"><WaiterCallButton restaurantId={restaurantId} /></div>
      )}

      {barraVitrinaVisible && (
        <BottomNav
          pedido={null}
          mesero={llamadaMeseroEnabled && restaurantId && tableScanned
            ? <WaiterCallButton restaurantId={restaurantId} enBarra />
            : null}
          active={activeTab}
          ordersEnabled={ordersEnabled}
          loyaltyOn={loyaltyOn}
          onSelectMenu={closeOverlays}
          onSelectPedidos={openPedidos}
          onSelectFidelidad={openRewards}
          onSelectCuenta={openAccount}
        />
      )}

      {barraVisible && (
        <div className="m-barra-telefono">
        <BottomNav
          pedido={count > 0 && !accountOpen ? {
            count,
            importe: formatPrice(cartTotal, config),
            label: content.cart.barCta,
            ariaLabel: `${content.cart.barCta} · ${count} ${count === 1 ? content.cart.itemsOne : content.cart.itemsMany} · ${formatPrice(cartTotal, config)}`,
            onOpen: () => { closeOverlays(); setCartOpen(true); },
          } : null}
          mesero={llamadaMeseroEnabled && restaurantId && tableScanned
            ? <WaiterCallButton restaurantId={restaurantId} enBarra />
            : null}
          active={activeTab}
          ordersEnabled={ordersEnabled}
          loyaltyOn={loyaltyOn}
          onSelectMenu={closeOverlays}
          onSelectPedidos={openPedidos}
          onSelectFidelidad={openRewards}
          onSelectCuenta={openAccount}
        />
        </div>
      )}

      {/* Distintivo discreto del modo kiosko (confirma al staff que quedó activo) */}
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

      {/* Panel "Mis pedidos" */}
      {pedidosOpen && restaurantId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mis pedidos"
          style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'var(--brand-bg)', overflowY: 'auto' }}
        >
          <OverlayBackground />
          <div style={{ position: 'relative', zIndex: 1, paddingBottom: vitrina && ordersEnabled && count > 0 ? 68 : 0 }}>
            <MyOrders restaurantId={restaurantId} onBack={closeOverlays} />
          </div>
        </div>
      )}

      {/* Panel "Mi cuenta" */}
      {accountOpen && restaurantId && (
        <AccountSheet
          restaurantId={restaurantId}
          loyaltyOn={loyaltyOn}
          googleAuthEnabled={googleAuthEnabled}
          whatsappNumber={whatsappNumber}
          restaurantLat={restaurantLat}
          restaurantLng={restaurantLng}
          deliveryRadiusKm={deliveryRadiusKm}
          googleReviewUrl={googleReviewUrl}
          onClose={() => setAccountOpen(false)}
        />
      )}

      {/* Aviso: el inicio de sesión con Google no se completó */}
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
