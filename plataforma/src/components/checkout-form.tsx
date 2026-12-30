'use client';

import React, { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';
import { Field, PrimaryButton } from '@/components/menu/ui';
import { leerCarritoGuardado, useCart } from '@/lib/cart-context';
import { useThemeConfig, useThemeContent, useText } from '@/lib/theme/context';
import { formatPrice, shadowCss, tipAppliesToType } from '@/lib/theme/resolve';
import { costoPorDistancia } from '@/lib/envio-por-distancia';
import { validarReglasDomicilio, mensajeProblemaDomicilio } from '@/lib/reglas-domicilio';
import { avisoDePrecios } from '@/lib/precios-carrito';
import { createOrder, type CreateOrderResult } from '@/lib/actions/orders';
import { useAvisoCanje } from '@/components/menu/use-aviso-canje';
import { getMyCheckoutProfile } from '@/lib/actions/loyalty';
import { addLocalOrder, getLocalProfile, saveLocalProfile, getServiceMode, saveServiceMode } from '@/lib/customer-local';
import type { OrderType as ConfigOrderType } from '@/lib/theme/defaults';
import { conEspera, esElMismoCarrito, getQueuedOrders, pedidoParaRetomar, removeQueuedOrder, saveQueuedOrder, type MotivoNoGuardado } from '@/lib/order-queue';
import { leerBorrador, guardarBorrador, borrarBorrador } from '@/lib/checkout-borrador';
import { tryHubOrder, warmUpHub } from '@/lib/hub-fallback';
import { problemaDeTelefono } from '@/lib/schemas';
import { getScannedTable, setScannedTable, clearScannedTable, watchScannedTable } from '@/lib/table-session';
import { mesaExiste } from '@/lib/mesa-valida';
import MesaPedido from '@/components/checkout/mesa-pedido';
import { isKioskMode, saltaASeguimientoAlConfirmar } from '@/lib/kiosk';
import { guardarUltimoPedido, pedidoRecienteIgual } from '@/lib/menu/lo-de-siempre';
import { contarPaso } from '@/lib/menu/embudo';
import { useStableLinkPrefix } from '@/lib/tenant-client';
import {
  NO_ZONE, haversineKm, buildWhatsAppUrl, buildWhatsAppDudasUrl, billetesRapidos, noSeEnvio,
  type OrderType, type PendingSnapshot, type CheckoutDone,
} from '@/components/checkout/checkout-model';
import OrderSummary, { type AppliedCoupon } from '@/components/checkout/order-summary';
import { validateCoupon } from '@/lib/actions/cupones';
import CheckoutSuccess from '@/components/checkout/checkout-success';
import { PayOption, FormSection, CheckoutQueued } from '@/components/checkout/form-parts';
import EmptyCart from '@/components/checkout/empty-cart';
import type { Sugerencia } from '@/components/menu/pairings';
import { leerPasePrueba, olvidarPasePrueba } from '@/lib/pedido-prueba-cliente';
import { leerOrigen, olvidarOrigen } from '@/lib/origen-cliente';
import { CuandoPedido, type ProgramadosCheckout } from '@/components/checkout/cuando-pedido';
import { cuandoLargo } from '@/lib/programados';
import PuntosAlPagarLinea, { type PuntosAlPagar } from '@/components/checkout/puntos-al-pagar';
import { useGrupo } from '@/lib/grupo-context';
import { leerMonto } from '@/lib/money';
import { ListaGrupo } from '@/components/menu/grupo/piezas';
import { sumaDe } from '@/lib/pedido-grupo';

const DeliveryMap = dynamic(() => import('./delivery-map'), {
  ssr: false,
  loading: () => (
    <div style={{
      height: 280, borderRadius: 'var(--radius-lg)',
      background: 'var(--surface-1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'var(--u-text-4)', fontSize: 'var(--m-fs-sm)',
    }}>
      Cargando mapa…
    </div>
  ),
});

interface Props {
  restaurantId: string;
  restaurantName: string;
  /** Para reconocer el QR de una mesa de este local. */
  slug?: string | null;
  whatsappNumber: string | null;
  /** Zonas de cobertura con su tarifa (migración 103/104). La tarifa se
   *  muestra aquí, pero el cobro real lo recalcula el servidor contra la BD. */
  deliveryZones?: { nombre: string; tarifa: number }[];
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  deliveryRadiusKm?: number | null;
  hasCoupons?: boolean;
  mostrador?: boolean;
  encuestasActive?: boolean;
  /** Enlace de reseñas de Google del restaurante (208). */
  googleReviewUrl?: string | null;
  /** URL LAN del hub local del restaurante (Fase 2 offline), si tiene uno
      vinculado. Se intenta ANTES de encolar el pedido en el dispositivo. */
  hubUrl?: string | null;
  /** Token que ese hub exige en POST /orders (migración 063). */
  hubToken?: string | null;
  /** «Lo más pedido» para el carrito vacío (CAT-09). */
  sugeridos?: Sugerencia[];
  /** Pedidos programados (209): solo si el local los acepta. */
  programados?: ProgramadosCheckout | null;
  /** «Este pedido te da X puntos» encima del botón (null = no sale). */
  puntosAlPagar?: PuntosAlPagar | null;
  /** Cuando vive dentro de la hoja nativa del menú (sin salto a /checkout). */
  enHoja?: boolean;
  /** Modalidades permitidas por el plan + reparto confirmado. */
  allowedOrderTypes?: ConfigOrderType[];
  /** Modalidad preelegida desde la Cápsula de Servicio del menú. */
  initialMode?: OrderType | null;
  /** Avisa el cambio de modalidad, para que al volver a la carta se conserve. */
  onModalidad?: (tipo: OrderType) => void;
  /** Callback al confirmar el pedido (p. ej. abrir la Comanda Viva en Pedidos). */
  onPedidoConfirmado?: (done: CheckoutDone) => void;
  /** Cierra la hoja y vuelve a la carta. */
  onVolverMenu?: () => void;
}

type Step = 'form' | 'success' | 'queued';

/* Las piezas grandes viven en components/checkout/ (REN-04): el resumen
   memorizado, la confirmación con su encuesta y la pantalla sin conexión.
   Aquí quedan el formulario y el envío del pedido. */

export default function CheckoutForm({
  restaurantId,
  restaurantName,
  slug = null,
  whatsappNumber,
  deliveryZones = [],
  restaurantLat,
  restaurantLng,
  deliveryRadiusKm,
  hasCoupons = false,
  mostrador = false,
  encuestasActive = false,
  googleReviewUrl = null,
  hubUrl = null,
  hubToken = null,
  sugeridos = [],
  programados = null,
  puntosAlPagar = null,
  enHoja = false,
  allowedOrderTypes,
  initialMode = null,
  onModalidad,
  onPedidoConfirmado,
  onVolverMenu,
}: Props) {
  const config  = useThemeConfig();
  const router  = useRouter();
  const content = useThemeContent();
  const checkoutTitleT = useText('heading', 'checkoutTitle');
  const avisoCanje = useAvisoCanje(restaurantId);
  const carrito = useCart();
  const { clearCart, pointsToRedeem, actualizarPrecios } = carrito;
  /* Pedido entre amigos (223): quien lo abrió paga lo de todos. Aquí solo
     cambia de dónde salen los platillos y cómo se envía; la entrega, el pago
     y las reglas son los de cualquier pedido. */
  const grupo = useGrupo();
  const enGrupo = grupo.esAnfitrion;
  const items = enGrupo ? grupo.todo : carrito.items;
  const total = enGrupo ? sumaDe(grupo.todo) : carrito.total;
  /* Si el servidor dice que cambió un precio (OP-02): el carrito toma los
     vigentes y el aviso nombra qué cambió, en la moneda de la carta. Las
     líneas de `items` del pedido son las del carrito sin recompensas, en el
     mismo orden. */
  function aplicarPreciosNuevos(result: CreateOrderResult): string | null {
    // Encendieron la propina con la carta abierta: se trae para verla en el total.
    if (result.faltabaPropina) router.refresh();
    if (!result.preciosActualizados || !result.preciosCambiados) return null;
    const lineas = items.filter((i) => !i.rewardId);
    actualizarPrecios(lineas.map((l, i) => ({ lineId: l.lineId, price: result.preciosActualizados![i] ?? l.price })));
    return avisoDePrecios(result.preciosCambiados, (n) => formatPrice(n, config));
  }
  // Prefijo del link estable de mesa (null hasta montar — ver useStableLinkPrefix).
  const stablePrefix = useStableLinkPrefix();
  const tp = (path: string) => (stablePrefix ? `${stablePrefix}${path}` : path);

  // En mostrador se puede pedir para comer en local sin escanear una mesa.
  const [hasScannedTable, setHasScannedTable] = useState(false);

  // MODO KIOSKO (autoservicio, dispositivo compartido del mostrador): el
  // pedido es siempre "para recoger", sin autocompletar ni guardar el perfil
  // del cliente anterior, sin lealtad (la sesión sería de otra persona) y con
  // regreso automático al menú tras confirmar. Ver src/lib/kiosk.ts.
  const [kiosk, setKiosk] = useState(false);
  useEffect(() => {
    if (isKioskMode()) setKiosk(true);
    contarPaso(restaurantId, 'checkout'); // embudo de la carta (CV-37)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectiveOrderTypes = allowedOrderTypes ?? config.orderTypes;
  const typeOptions = kiosk
    ? [{ id: 'PICKUP' as const, label: content.checkout.pickup, icon: 'bag' }]
    : ([
        effectiveOrderTypes.includes('dine_in') && !enGrupo && (mostrador || hasScannedTable) && { id: 'DINE_IN' as const, label: content.checkout.dineIn, icon: 'utensils' },
        effectiveOrderTypes.includes('delivery') && { id: 'DELIVERY'  as const, label: content.checkout.delivery, icon: 'truck' },
        effectiveOrderTypes.includes('pickup')   && { id: 'PICKUP'    as const, label: content.checkout.pickup, icon: 'bag' },
      ].filter(Boolean) as { id: OrderType; label: string; icon: string }[]);

  const activeBg   = config.checkoutActiveColor === 'accent' ? 'var(--brand-accent)' : 'var(--u-text)';
  const activeText = config.checkoutActiveColor === 'accent' ? 'var(--brand-on-accent)' : 'var(--brand-bg)';

  // Legibilidad: sombra por defecto del checkout (item #2) + glass en pago (item #3).
  const labelShadow = shadowCss(config.checkoutTextShadow);
  const payGlass    = config.checkoutPayGlass !== false;

  const [step, setStep] = useState<Step>('form');
  /* Si la cola del aparato NO pudo guardar el pedido (memoria llena,
     modo privado), la pantalla «sin conexión» no puede decir «se guardó»:
     el pedido solo vive en esta pantalla (auditoría 0.11). */
  const [noGuardado, setNoGuardado] = useState<MotivoNoGuardado | null>(null);
  // Lo que enseña la confirmación; se fija al confirmarse (ver CheckoutDone).
  const [done, setDone] = useState<CheckoutDone | null>(null);
  const [error, setError] = useState('');
  /* El pedido no salió: que se vea. En el teléfono el aviso quedaba debajo de
     la pantalla y parecía que «Confirmar» no había hecho nada. */
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [error]);
  const [repetido, setRepetido] = useState<{ minutos: number; token: string | null } | null>(null);
  const repetirAunAsi = useRef(false);
  const [tried, setTried] = useState(false);
  const [isPending, start] = useTransition();

  // Cola offline (Fase 1): clientId estable + el payload/snapshot
  // congelados del intento actual, para reintentar sin duplicar el pedido
  // ni releer estado en vivo del formulario.
  const clientIdRef = useRef<string | null>(null);
  /** Cuándo se confirmó: guardado mucho rato, ya no se manda solo. */
  const confirmadoEnRef = useRef<string | null>(null);
  const pendingPayloadRef = useRef<unknown>(null);
  const pendingSnapshotRef = useRef<PendingSnapshot | null>(null);
  const retryingRef = useRef(false);
  /** Al volver con un pedido en espera: reintentarlo en cuanto se vea. */
  const retomarRef = useRef(false);
  /** El formulario trae los datos del pedido retomado: el perfil guardado
      (que llega después, por red) no los pisa. */
  const formularioRetomadoRef = useRef(false);

  const [name, setName]       = useState('');
  const [phone, setPhone]     = useState('');
  /* Con mostrador, «Comer aquí» se ofrece sin mesa, pero no llega elegido:
     quien pide desde su casa no debe encontrarlo marcado. Si escanea el QR
     de su mesa, el efecto de abajo lo elige. Si eligió modalidad en la
     Cápsula de Servicio del menú, se respeta aquí. */
  const tipoInicial = (initialMode && typeOptions.some((o) => o.id === initialMode) ? typeOptions.find((o) => o.id === initialMode) : undefined)
    ?? (mostrador ? typeOptions.find((o) => o.id !== 'DINE_IN') : undefined)
    ?? typeOptions[0];
  const [type, setType]       = useState<OrderType>(tipoInicial?.id ?? 'DINE_IN');
  const [address, setAddress] = useState('');
  const [zone, setZone]       = useState('');
  const [notes, setNotes]     = useState('');
  const [welcomeBack, setWelcomeBack] = useState(false);
  /** Express Checkout: en clientes recurrentes, Contacto y Entrega arrancan
      resumidos a 2 líneas y se abren solo al tocar «Editar / Cambiar». */
  const [editContacto, setEditContacto] = useState(false);
  const [editEntrega, setEditEntrega] = useState(false);
  const [notaAbierta, setNotaAbierta] = useState(false);

  // Al montar en /checkout directo: recuperar la modalidad elegida en el menú
  // (salvo kiosko o si ya hay mesa QR escaneada).
  useEffect(() => {
    if (kiosk || initialMode) return;
    const saved = getServiceMode(restaurantId);
    if (saved && saved !== 'DINE_IN' && typeOptions.some((o) => o.id === saved)) {
      setType(saved);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId, kiosk]);

  // Kiosko: fuerza "para recoger" en cuanto se detecta el modo (typeOptions
  // ya solo ofrece PICKUP, esto sincroniza el estado si arrancó en otro tipo).
  useEffect(() => {
    if (kiosk) setType('PICKUP');
  }, [kiosk]);

  // Kiosko: tras confirmar, la pantalla vuelve sola al menú para el siguiente
  // cliente (recarga completa = estado limpio garantizado). El margen da
  // tiempo a leer el número de pedido y dejar una calificación.
  useEffect(() => {
    if (!kiosk || step !== 'success') return;
    const t = setTimeout(() => { window.location.href = tp('/'); }, 45_000);
    return () => clearTimeout(t);
  }, [kiosk, step]);

  // Método de pago
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD'>('CASH');
  const [cashAmount, setCashAmount] = useState('');

  // Propina obligatoria — el admin decide en qué tipos de pedido se cobra
  // (tipOrderTypes) y el porcentaje; el comensal no puede quitarla. Monto
  // calculado en el servidor.

  // DINE_IN: mesa y preferencia de servicio
  const [tableNumber, setTableNumber]         = useState<number | null>(null);
  const [coursePreference, setCoursePreference] = useState('');
  /* CHECKOUT EN MESA (auditoría «La carta que vende», CV-17). Con el QR de
     la mesa, el comensal veía «A domicilio» y «Para llevar», su nombre y
     teléfono, cuatro preferencias de servicio y la nota antes del botón,
     para pedir un solo plato. En mesa basta el pedido, la mesa y «Enviar»;
     lo demás sigue a un toque en «Agregar nombre, nota o preferencia». */
  const [detallesMesa, setDetallesMesa] = useState(false);
  const [cambiarTipo, setCambiarTipo] = useState(false);
  /* Comer en el local pide la mesa (dueño, 2026-12-24): escrita o del QR.
     Solo la del QR esconde el tipo de pedido: quien la escribe acaba de
     elegirlo y la pantalla no debe cambiarle bajo el dedo. */
  const [mesaPorQr, setMesaPorQr] = useState(false);
  const mesaPorQrRef = useRef(false);
  function ponerMesa(numero: number | null, deQr: boolean) {
    mesaPorQrRef.current = deQr;
    setMesaPorQr(deQr);
    setTableNumber(numero);
  }
  const enMesa = type === 'DINE_IN' && !kiosk && config.dineInTableCount > 0;
  const mesaValida = mesaExiste(tableNumber, config.dineInTableCount);
  const porQr = enMesa && mesaPorQr && mesaValida;
  /* Sentado en una mesa también se pide para llevar (dueño, 2026-12-28): esas
     dos opciones van siempre a la vista. «A domicilio» sigue a un toque, para
     quien ya no está en el local. */
  const domicilioAparte = hasScannedTable && !cambiarTipo && type !== 'DELIVERY'
    && typeOptions.some((o) => o.id === 'DINE_IN') && typeOptions.some((o) => o.id === 'DELIVERY');
  const opcionesALaVista = domicilioAparte ? typeOptions.filter((o) => o.id !== 'DELIVERY') : typeOptions;
  function elegirTipo(tipo: OrderType) {
    setType(tipo);
    if (kiosk) return;
    saveServiceMode(restaurantId, tipo);
    onModalidad?.(tipo);
  }
  const verDetalles = !enMesa || detallesMesa;
  const pideContacto = type !== 'DINE_IN' || (mostrador && !enMesa);

  // Geo: coordenadas del pin del cliente en el mapa
  const [deliveryLat, setDeliveryLat] = useState<number | undefined>(undefined);
  const [deliveryLng, setDeliveryLng] = useState<number | undefined>(undefined);
  // El mapa solo lee su posición inicial UNA vez al montar Leaflet — hay que
  // esperar a que termine de revisarse el perfil guardado (local o de cuenta)
  // antes de montarlo, o el pin guardado nunca se restauraría.
  const [profileChecked, setProfileChecked] = useState(false);

  // Cupón aplicado (lo que se escribe en la casilla vive en OrderSummary).
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  /* Lo que hay en el formulario ahora mismo, para saber al llegar la respuesta
     del servidor si el comensal ya escribió algo. */
  const enPantalla = JSON.stringify([name, phone, address, zone, deliveryLat, deliveryLng, editContacto, editEntrega]);
  const enPantallaRef = useRef(enPantalla);
  useEffect(() => { enPantallaRef.current = enPantalla; }, [enPantalla]);

  useEffect(() => {
    // Kiosko: JAMÁS autocompletar — serían los datos del cliente anterior.
    if (isKioskMode()) { setProfileChecked(true); return; }
    let cancelled = false;
    const zonaVigente = (z?: string | null) => (z && deliveryZones.some((d) => d.nombre === z) ? z : '');
    /* Lo que estaba escribiendo antes de recargar gana sobre el perfil
       guardado (auditoría 28-nov, CHK-02). */
    const b = formularioRetomadoRef.current ? null : leerBorrador(restaurantId);
    /** Llena el formulario y devuelve cómo queda, para reconocerlo después. */
    const poner = (p: { name: string; phone: string; address?: string | null; zone?: string | null; lat?: number | null; lng?: number | null } | null): string => {
      // El pin es de la dirección guardada: con otra escrita a medias, no va.
      const mismaCasa = !b?.address || b.address === p?.address;
      const pin = mismaCasa && p?.lat != null && p?.lng != null ? { lat: p.lat, lng: p.lng } : null;
      const nombre = b?.name || p?.name || '';
      const telefono = b?.phone || p?.phone || '';
      const direccion = b?.address || p?.address || '';
      const zona = zonaVigente(b?.zone) || zonaVigente(p?.zone);
      setName(nombre); setPhone(telefono); setAddress(direccion); setZone(zona);
      setDeliveryLat(pin?.lat); setDeliveryLng(pin?.lng);
      if (p) setWelcomeBack(true);
      return JSON.stringify([nombre, telefono, direccion, zona, pin?.lat, pin?.lng, false, false]);
    };

    /* Los datos de este aparato entran al momento. Los de la cuenta de Google
       (que siguen al comensal a cualquier dispositivo) tienen prioridad, pero
       tardan una ida y vuelta: si mientras tanto escribió algo, manda lo que
       escribió. Antes se lo borraban, y el pedido salía con el nombre y la
       dirección de la vez pasada (prueba de fuego 2026-12-29). */
    let puesto = enPantallaRef.current;
    if (!formularioRetomadoRef.current) {
      puesto = poner(getLocalProfile(restaurantId));
      if (b?.notes) setNotes(b.notes);
    }
    (async () => {
      const remote = await getMyCheckoutProfile(restaurantId).catch(() => null);
      if (cancelled) return;
      if (remote && !formularioRetomadoRef.current && enPantallaRef.current === puesto) poner(remote);
      setProfileChecked(true);
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  // Sin perfil guardado, al menos el nombre con el que abrió el grupo.
  const anfitrion = enGrupo ? grupo.vista?.anfitrion ?? '' : '';
  useEffect(() => {
    if (profileChecked && anfitrion) setName((n) => n || anfitrion);
  }, [profileChecked, anfitrion]);

  /* El borrador se guarda mientras se escribe (y no antes de leer el que
     había, o lo pisaría vacío). */
  useEffect(() => {
    if (!profileChecked || isKioskMode()) return;
    const t = setTimeout(() => guardarBorrador(restaurantId, { name, phone, address, notes, zone }), 400);
    return () => clearTimeout(t);
  }, [profileChecked, restaurantId, name, phone, address, notes, zone]);

  // Precalienta el hub HTTPS (DNS + permiso de red local) mientras hay señal,
  // para que el fallback funcione si el internet se cae a mitad del pedido.
  // Solo a quien está en el local: el navegador pregunta por el permiso, y a
  // quien pide desde su casa no se le pide nada que no le sirve.
  useEffect(() => {
    if (hasScannedTable || isKioskMode()) warmUpHub(hubUrl);
  }, [hubUrl, hasScannedTable]);

  useEffect(() => {
    if (!config.orderTypes.includes('dine_in')) return;
    if (isKioskMode()) return; // kiosko: siempre "para recoger", sin mesa
    // No se borra la mesa al leerla: el botón "Llamar al mesero" también la usa.
    // Se mantiene mientras el comensal está sentado (la sobrescribe el próximo escaneo).
    const n = getScannedTable(restaurantId);
    if (n != null && n <= config.dineInTableCount) {
      setHasScannedTable(true);
      // Si en la carta ya eligió otra cosa (para llevar), se respeta.
      if (!initialMode || initialMode === 'DINE_IN') setType('DINE_IN');
      ponerMesa(n, true);
    }
    // Y se re-valida el TTL mientras la página sigue viva (PWA dormida que
    // vuelve horas después): al vencer, "Comer en local" desaparece y el tipo
    // activo salta al primer canal disponible.
    return watchScannedTable(restaurantId, (t) => {
      const valid = t != null && t <= config.dineInTableCount;
      setHasScannedTable(valid);
      if (valid) {
        ponerMesa(t, true);
      } else {
        // La mesa escrita a mano no es de esta sesión: no se borra al volver.
        if (mesaPorQrRef.current) ponerMesa(null, false);
        setType((prev) => {
          if (prev !== 'DINE_IN' || mostrador) return prev;
          return config.orderTypes.includes('delivery') ? 'DELIVERY' : 'PICKUP';
        });
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  const zonesActive = deliveryZones.length > 0;
  const outOfZone   = type === 'DELIVERY' && zonesActive && zone === NO_ZONE;

  /* El mapa sale siempre que el restaurante tenga su ubicación: sirve para
     poner el pin en la puerta aunque entregue a cualquier distancia. El
     límite (radio) solo decide si se exige el pin y si se puede llegar. */
  const mapaActivo = type === 'DELIVERY'
    && restaurantLat !== undefined && restaurantLat !== null
    && restaurantLng !== undefined && restaurantLng !== null;
  const geoActive = mapaActivo && deliveryRadiusKm !== undefined && deliveryRadiusKm !== null;
  const pinPuesto = deliveryLat !== undefined && deliveryLng !== undefined;

  const geoDistanceKm = mapaActivo && deliveryLat !== undefined && deliveryLng !== undefined
    ? haversineKm(restaurantLat!, restaurantLng!, deliveryLat, deliveryLng)
    : null;
  const geoOutOfRange = geoActive && (
    deliveryLat === undefined || deliveryLng === undefined || (geoDistanceKm !== null && geoDistanceKm > deliveryRadiusKm!)
  );

  // Limpiar cashAmount si cambia el tipo o método de pago
  useEffect(() => {
    setCashAmount('');
  }, [type, paymentMethod]);

  /* «¿Cuándo lo quieres?» (209): para recoger y a domicilio, si el local
     acepta programados. Con el local cerrado, «Programar» viene elegido. */
  const conProgramados = !!programados && type !== 'DINE_IN';
  const [programar, setProgramar] = useState(!!programados?.soloProgramar);
  const [programadoPara, setProgramadoPara] = useState<string | null>(null);
  const horaProgramada = conProgramados && programar ? programadoPara : null;

  const errs = {
    cuando: conProgramados && programar && !programadoPara ? 'Elige la hora en que lo quieres' : '',
    name:  pideContacto && !name.trim() ? content.checkout.errName : '',
    phone: !pideContacto
      ? (phone.trim() ? problemaDeTelefono(phone) ?? '' : '')
      : (!phone.trim() ? content.checkout.errPhone : problemaDeTelefono(phone) ?? ''),
    address: type === 'DELIVERY' && !geoActive && !(mapaActivo && pinPuesto) && !address.trim() ? content.checkout.errAddress : '',
    zone:    type === 'DELIVERY' && zonesActive && !zone ? 'Elige tu zona' : '',
    geo:     geoActive && (deliveryLat === undefined || deliveryLng === undefined)
              ? 'Coloca tu ubicación en el mapa' : '',
    table:   !enMesa || mesaValida ? ''
              : tableNumber === null ? 'Dinos en qué mesa estás' : `No hay mesa ${tableNumber} en este local`,
  };

  // Envío: manda la tarifa de la zona elegida; sin zonas configuradas (o antes
  // de elegir una), la tarifa plana del tema. Tiene que coincidir con lo que
  // calcula computeOrderPricing en el servidor — si no, el comensal vería un
  // total y se le cobraría otro.
  const selectedZone = deliveryZones.find((z) => z.nombre === zone) ?? null;
  // Por distancia con tramos (ENTREGA-01): la misma regla que el servidor.
  const feeTramo = type === 'DELIVERY' && !selectedZone ? costoPorDistancia(config.deliveryFeeTiers, geoDistanceKm) : null;
  const deliveryFee  = type === 'DELIVERY'
    ? (selectedZone ? selectedZone.tarifa : feeTramo ?? config.deliveryFee)
    : 0;
  const discount     = appliedCoupon ? Math.min(appliedCoupon.discount, total) : 0;

  // Propina obligatoria — según los tipos de pedido que el restaurante habilitó (tipOrderTypes).
  const showTip      = tipAppliesToType(config, type);
  const tipAmount    = showTip ? Math.round(total * (Number(config.tipPercent) || 0)) / 100 : 0;

  const finalTotal   = Math.max(0, total + deliveryFee - discount + tipAmount);

  // cashAmount: opcional para efectivo a domicilio; si se llena, debe cubrir el total final
  const cashAmountTrim = cashAmount.trim();
  const cashAmountNum = leerMonto(cashAmountTrim);
  const cashAmountValidoNum = Number.isFinite(cashAmountNum) && cashAmountNum > 0;
  const pagoEnEfectivo = type === 'DELIVERY' && paymentMethod === 'CASH';
  const cashAmountErr = pagoEnEfectivo && cashAmountTrim
    ? !Number.isFinite(cashAmountNum) || cashAmountNum < finalTotal ? `El monto mínimo es ${formatPrice(finalTotal, config)}` : ''
    : '';
  const cashAmountValid = !cashAmountErr;

  const subtotalPagado = items.filter((i) => !i.rewardId).reduce((s, i) => s + i.price * i.quantity, 0);
  const tieneCanjes = items.some((i) => Boolean(i.rewardId));
  const problemaDomicilio = validarReglasDomicilio({
    orderType: type,
    subtotalPagado,
    tieneCanjes,
    minimoDomicilio: config.deliveryMinOrder,
  });
  const mensajeDomicilio = problemaDomicilio
    ? mensajeProblemaDomicilio(problemaDomicilio, (n) => formatPrice(n, config))
    : null;

  const valid = !errs.cuando && !errs.name && !errs.phone && !errs.address && !errs.zone && !errs.geo && !errs.table
    && !outOfZone && !geoOutOfRange && cashAmountValid && !avisoCanje && !problemaDomicilio;

  /* Si cambia lo que lleva, el cupón se vuelve a comprobar con el subtotal
     nuevo: se queda si sigue valiendo y, si no, la caja del cupón dice por
     qué. El envío no entra: el descuento sale solo del subtotal, y antes
     elegir la zona lo borraba sin decir nada (auditoría 2026-12-29). */
  const cuponPuesto = appliedCoupon?.code ?? null;
  const [avisoCupon, setAvisoCupon] = useState<string | null>(null);
  const cambiarCupon = useCallback((c: AppliedCoupon | null) => { setAppliedCoupon(c); setAvisoCupon(null); }, []);
  const totalDelCupon = useRef(total);
  useEffect(() => {
    if (totalDelCupon.current === total) return;
    totalDelCupon.current = total;
    if (!cuponPuesto) return;
    let vigente = true;
    validateCoupon(restaurantId, cuponPuesto, total)
      .then((r) => {
        if (!vigente) return;
        setAppliedCoupon(r.ok ? { discount: r.discount, code: r.code } : null);
        setAvisoCupon(r.ok ? null : `Quitamos el cupón ${cuponPuesto}: ${r.error}`);
      })
      // Sin señal se queda: el servidor lo vuelve a comprobar al confirmar.
      .catch(() => {});
    return () => { vigente = false; };
  }, [total, cuponPuesto, restaurantId]);

  /** Aplica el resultado exitoso de createOrder (primer intento o reintento
      desde la cola) usando el snapshot congelado del pedido, no el estado
      en vivo del formulario. */
  function finishSuccess(result: CreateOrderResult) {
    const snap = pendingSnapshotRef.current;
    if (!snap) return;
    const clientIdForRef = clientIdRef.current;

    // Kiosko: no dejar rastro del cliente en el aparato compartido (ni perfil
    // para autocompletar, ni su pedido en el historial local del dispositivo).
    if (!isKioskMode()) {
      saveLocalProfile(restaurantId, {
        name, phone,
        ...(address.trim() ? { address } : {}),
        ...(zone && zone !== NO_ZONE ? { zone } : {}),
        ...(deliveryLat !== undefined && deliveryLng !== undefined ? { lat: deliveryLat, lng: deliveryLng } : {}),
      });
      const shownItems = snap.itemsSnapshot.slice(0, 3).map((i) => `${i.qty}× ${i.name}`).join(' · ');
      const extraItems = snap.itemsSnapshot.length > 3 ? ` +${snap.itemsSnapshot.length - 3}` : '';
      const itemsSummary = shownItems ? `${shownItems}${extraItems}` : undefined;
      if (result.publicToken) {
        addLocalOrder(restaurantId, {
          token: result.publicToken,
          orderNumber: result.orderNumber ?? '',
          createdAt: new Date().toISOString(),
          total: snap.totalSnapshot,
          itemsSummary,
          orderType: snap.orderTypeSnapshot,
        });
      } else if (clientIdForRef) {
        addLocalOrder(restaurantId, {
          token: '',
          clientId: clientIdForRef,
          orderNumber: result.orderNumber ?? '',
          createdAt: new Date().toISOString(),
          total: snap.totalSnapshot,
          itemsSummary,
          orderType: snap.orderTypeSnapshot,
        });
      }
    }

    // Kiosko: el aparato del mostrador no tiene WhatsApp del cliente; el
    // pedido ya entró por el sistema y la pantalla vuelve sola al menú.
    /* Auditoría 28-nov (P0-02): el pedido cuenta en cuanto el servidor lo
       recibe. WhatsApp ya no se abre solo; el pedido escrito solo se ofrece
       si el restaurante lo pide (`pedidoPorWhatsapp`). */
    const programadoEnviado = (pendingPayloadRef.current as { programadoPara?: string } | null)?.programadoPara ?? null;
    const waUrl = isKioskMode() || !config.pedidoPorWhatsapp ? null : buildWhatsAppUrl({
      whatsappNumber, config, content,
      orderNumber: result.orderNumber ?? '',
      snap,
      form: { name, phone, address, zone, notes, tableNumber, coursePreference, deliveryLat, deliveryLng },
      programado: programadoEnviado && programados ? { iso: programadoEnviado, timezone: programados.timezone } : null,
    });
    const waDudas = isKioskMode() ? null : buildWhatsAppDudasUrl(whatsappNumber, result.orderNumber ?? '');
    const doneObj: CheckoutDone = {
      orderNumber: result.orderNumber ?? '',
      trackToken: result.publicToken ?? '',
      orderId: result.orderId ?? '',
      orderType: snap.orderTypeSnapshot,
      payment: snap.paymentSnapshot,
      tableNumber,
      coursePreference,
      waUrl,
      waDudas,
      programadoPara: programadoEnviado,
    };
    setDone(doneObj);

    if (clientIdRef.current) removeQueuedOrder(restaurantId, clientIdRef.current);
    borrarBorrador(restaurantId);
    clientIdRef.current = null;
    pendingPayloadRef.current = null;
    pendingSnapshotRef.current = null;
    // Un pase de prueba sirve para un solo pedido.
    olvidarPasePrueba(restaurantId);
    // El origen cuenta un pedido: el siguiente ya llega por su cuenta.
    olvidarOrigen(restaurantId);

    // El pedido ya salió: cierra la sesión de mesa del comensal para que no
    // siga "detectándose" en ella si vuelve a abrir el mismo enlace después.
    if (snap.orderTypeSnapshot === 'DINE_IN') clearScannedTable(restaurantId);

    // «Lo de siempre» (CV-33): la próxima vez, este pedido a un toque. Nunca
    // en el kiosko: el aparato es de todos.
    // En un pedido entre amigos, «lo de siempre» es lo suyo y no lo de todos.
    if (!isKioskMode()) guardarUltimoPedido(restaurantId, carrito.items, result.publicToken ?? undefined);
    contarPaso(restaurantId, 'pedido');
    clearCart();
    if (enGrupo) grupo.terminar();
    setStep('success');
    // En el kiosko la confirmación se queda a la vista: «Pedidos» saldría
    // vacío y el cliente no vería su número (ni correría el regreso al menú).
    // Igual si el restaurante pide el pedido por WhatsApp: al saltar, el
    // botón que Ajustes promete no llegaba a verse.
    if (enHoja && saltaASeguimientoAlConfirmar() && !doneObj.waUrl) onPedidoConfirmado?.(doneObj);
  }

  /** Antes de encolar en el dispositivo, intenta el hub local del restaurante
      (Fase 2 offline) — si el comensal está en su WiFi, esto resuelve el
      pedido al instante (con impresión inmediata) en vez de esperar a que
      vuelva la señal. Si el hub también falla (o no hay uno configurado),
      cae a la cola local de siempre. */
  async function queueCurrentOrder() {
    const clientId = clientIdRef.current;
    const payload = pendingPayloadRef.current;
    if (!clientId || !payload) return;

    if (hubUrl) {
      const hubResult = await tryHubOrder(hubUrl, hubToken, payload);
      if (hubResult) { finishSuccess(hubResult); return; }
    }

    const guardado = saveQueuedOrder(restaurantId, {
      clientId,
      payload,
      queuedAt: confirmadoEnRef.current ?? new Date().toISOString(),
      total: pendingSnapshotRef.current?.totalSnapshot,
      snapshot: pendingSnapshotRef.current ?? undefined,
    });
    setNoGuardado(guardado.ok ? null : guardado.motivo);
    setStep('queued');
  }

  /** «Intentar guardar otra vez»: por si la persona liberó espacio o el
      bloqueo era pasajero. Mismo clientId: reemplaza, no duplica. */
  function guardarOtraVez() {
    const clientId = clientIdRef.current;
    const payload = pendingPayloadRef.current;
    if (!clientId || !payload) return;
    const guardado = saveQueuedOrder(restaurantId, {
      clientId,
      payload,
      queuedAt: confirmadoEnRef.current ?? new Date().toISOString(),
      total: pendingSnapshotRef.current?.totalSnapshot,
      snapshot: pendingSnapshotRef.current ?? undefined,
    });
    setNoGuardado(guardado.ok ? null : guardado.motivo);
  }

  /** Reintenta el pedido en cola. Idempotente: mismo clientId siempre,
      así que reintentar nunca lo duplica (ver migración 061). */
  function retryQueued() {
    if (retryingRef.current) return;
    const payload = pendingPayloadRef.current;
    if (!payload) return;
    retryingRef.current = true;
    start(async () => {
      try {
        const result = await createOrder(conEspera(payload, confirmadoEnRef.current));
        if (result.error) {
          // El servidor lo rechaza en definitiva (ej. producto agotado
          // mientras esperaba la señal) — no tiene sentido seguir
          // reintentando lo mismo.
          if (clientIdRef.current) removeQueuedOrder(restaurantId, clientIdRef.current);
          clientIdRef.current = null;
          pendingPayloadRef.current = null;
          pendingSnapshotRef.current = null;
          setStep('form');
          // Que diga que NO salió: quien vuelve no sabía si había entrado.
          setError(aplicarPreciosNuevos(result) ?? noSeEnvio(result.error));
          return;
        }
        finishSuccess(result);
      } catch {
        /* sigue sin conexión: se reintentará con el próximo evento/temporizador */
      } finally {
        retryingRef.current = false;
      }
    });
  }

  // Reintento automático mientras el pedido esté en cola: al volver la señal
  // (evento 'online') y, de respaldo, cada 15s (el evento 'online' no
  // siempre dispara, notablemente en iOS Safari).
  useEffect(() => {
    if (step !== 'queued') return;
    if (retomarRef.current) {
      retomarRef.current = false;
      retryQueued();
    }
    const onOnline = () => retryQueued();
    window.addEventListener('online', onOnline);
    const timer = setInterval(() => retryQueued(), 15_000);
    return () => {
      window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Al montar: si quedó algo en la cola de una visita anterior (la pestaña
  // se cerró a mitad de un corte de conexión), el más reciente se RETOMA en
  // pantalla: «Aún no se envía» mientras se reintenta, la confirmación de
  // siempre si entra, o el carrito con la causa si el local lo rechaza (en
  // pausa, por ejemplo). Antes se reintentaba a escondidas: un rechazo lo
  // borraba sin decir nada y un éxito dejaba el carrito lleno, listo para
  // pedir dos veces (LZ-02). En el kiosko no: el aparato es de todos y el
  // pedido sería de otra persona. Los demás (y los de antes, sin resumen)
  // siguen en segundo plano; si se confirman, quedan en «Mis pedidos».
  // Excepción en el kiosko (H113): si el carrito guardado es el mismo de ese
  // pedido, es de quien sigue frente a la pantalla y se retoma igual; si no,
  // reenviarlo a escondidas y dejar el carrito lleno permitía confirmarlo
  // otra vez con otra clave (dos pedidos por una sola sopa).
  useEffect(() => {
    const cola = getQueuedOrders(restaurantId);
    const candidato = pedidoParaRetomar(cola);
    const carritoGuardado = leerCarritoGuardado(restaurantId);
    const retomar = !isKioskMode() ? candidato
      : candidato && esElMismoCarrito(candidato.payload, carritoGuardado) ? candidato : null;
    if (retomar) {
      const p = retomar.payload as {
        paymentMethod?: 'CASH' | 'CARD';
        cashAmount?: number;
        customer?: {
          name?: string; phone?: string; type?: OrderType; address?: string; notes?: string; zone?: string;
          tableNumber?: number; coursePreference?: string; deliveryLat?: number; deliveryLng?: number;
        };
      };
      const c = p.customer ?? {};
      clientIdRef.current = retomar.clientId;
      confirmadoEnRef.current = retomar.queuedAt;
      pendingPayloadRef.current = retomar.payload;
      pendingSnapshotRef.current = retomar.snapshot as PendingSnapshot;
      // El formulario vuelve como lo dejó: si el local lo rechaza, corrige y
      // reenvía sin escribir todo otra vez; si entra, el perfil y el mensaje
      // de WhatsApp salen con sus datos.
      if (c.name) setName(c.name);
      if (c.phone) setPhone(c.phone);
      if (c.type && typeOptions.some((o) => o.id === c.type)) setType(c.type);
      setAddress(c.address ?? '');
      if (c.notes) setNotes(c.notes);
      setZone(c.zone ?? '');
      if (typeof c.tableNumber === 'number') setTableNumber(c.tableNumber);
      if (c.coursePreference) setCoursePreference(c.coursePreference);
      // Con su propio pin o sin ninguno: nunca con el de la dirección guardada.
      const conPin = typeof c.deliveryLat === 'number' && typeof c.deliveryLng === 'number';
      setDeliveryLat(conPin ? c.deliveryLat : undefined);
      setDeliveryLng(conPin ? c.deliveryLng : undefined);
      if (p.paymentMethod) setPaymentMethod(p.paymentMethod);
      if (p.cashAmount) setCashAmount(String(p.cashAmount));
      formularioRetomadoRef.current = true;
      retomarRef.current = true;
      setStep('queued');
    }
    (async () => {
      for (const q of cola) {
        if (q.clientId === retomar?.clientId) continue;
        try {
          const result = await createOrder(conEspera(q.payload, q.queuedAt));
          if (result.success) {
            removeQueuedOrder(restaurantId, q.clientId);
            // Si lo que queda en el carrito es justo ese pedido, ya entró:
            // se vacía para que nadie lo confirme dos veces (H113).
            if (esElMismoCarrito(q.payload, leerCarritoGuardado(restaurantId))) clearCart();
            if (result.publicToken) {
              addLocalOrder(restaurantId, {
                token: result.publicToken,
                orderNumber: result.orderNumber ?? '',
                createdAt: q.queuedAt,
                total: q.total ?? 0,
              });
            }
          } else if (result.error) {
            removeQueuedOrder(restaurantId, q.clientId); // rechazo definitivo del servidor
          }
        } catch {
          /* sigue sin conexión: se reintentará en la próxima visita */
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Anti doble-submit: si ya se está enviando, ignora clics repetidos
    // (evita pedidos duplicados aunque el botón quede visible).
    if (isPending) return;
    setError('');
    setRepetido(null);
    if (!valid) {
      setTried(true);
      // Un dato mal puesto dentro de lo plegado no puede quedar escondido.
      if (errs.phone || errs.name) setDetallesMesa(true);
      /* En el teléfono los errores quedaban arriba, fuera de la pantalla, y
         parecía que el botón no hacía nada (auditoría 28-nov, CHK-01). */
      const form = e.currentTarget as HTMLFormElement;
      requestAnimationFrame(() => {
        const campo = form.querySelector<HTMLElement>('[aria-invalid="true"], [data-campo-error]');
        if (!campo) return;
        campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (campo.matches('input, select, textarea, button')) campo.focus({ preventScroll: true });
      });
      return;
    }

    /* El mismo carrito que se pidió hace menos de 3 minutos (EH-12): se
       pregunta una vez. «Pedirlo otra vez» vuelve a enviar sin preguntar. */
    if (!isKioskMode() && !enGrupo && !repetirAunAsi.current) {
      const igual = pedidoRecienteIgual(restaurantId, items);
      if (igual) {
        setRepetido(igual);
        const form = e.currentTarget as HTMLFormElement;
        requestAnimationFrame(() => form.querySelector('[data-pedido-repetido]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
        return;
      }
    }
    repetirAunAsi.current = false;

    const itemsSnapshot = items.map((i) => ({
      name: i.rewardId ? `🎁 ${i.name}` : i.name,
      opts: [i.options?.map((o) => o.variantName ? `${o.choiceName} (${o.variantName})` : o.choiceName).join(', ') ?? '', i.note ? `nota: ${i.note}` : ''].filter(Boolean).join(' · '),
      qty: i.quantity,
      sub: i.price * i.quantity,
    }));
    const feeSnapshot   = deliveryFee;
    const tipSnapshot   = tipAmount;
    const totalSnapshot = finalTotal;

    if (!clientIdRef.current) clientIdRef.current = crypto.randomUUID();
    confirmadoEnRef.current = new Date().toISOString();
    const pasePrueba = leerPasePrueba(restaurantId);
    const origen = leerOrigen(restaurantId);

    const payload = {
      restaurantId,
      items: items.filter((i) => !i.rewardId).map((i) => ({
        productId: i.productId,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        options: i.options?.map((o) => ({ groupId: o.groupId, choiceId: o.choiceId, ...(o.variantId ? { variantId: o.variantId } : {}) })),
        ...(i.note ? { note: i.note.slice(0, 140) } : {}),
      })),
      rewardLines: items.filter((i) => i.rewardId).map((i) => ({ rewardId: i.rewardId! })),
      customer: {
        name, phone, type,
        ...(type === 'DELIVERY' ? { address, notes } : { notes }),
        ...(type === 'DINE_IN' && tableNumber  ? { tableNumber }      : {}),
        ...(enMesa && coursePreference ? { coursePreference } : {}),
        ...(type === 'DELIVERY' && zonesActive ? { zone } : {}),
        ...(type === 'DELIVERY' && deliveryLat !== undefined && deliveryLng !== undefined
          ? { deliveryLat, deliveryLng }
          : {}),
      },
      deliveryFee: feeSnapshot,
      ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
      paymentMethod: type === 'DINE_IN' ? 'CASH' : paymentMethod,
      ...(pagoEnEfectivo && cashAmountValidoNum ? { cashAmount: cashAmountNum } : {}),
      tipAccepted: showTip,
      clientId: clientIdRef.current,
      ...(pasePrueba ? { prueba: pasePrueba } : {}),
      ...(origen ? { origen: origen.origen, ...(origen.cartel ? { cartel: origen.cartel } : {}) } : {}),
      ...(horaProgramada ? { programadoPara: horaProgramada } : {}),
    };
    pendingPayloadRef.current = payload;
    pendingSnapshotRef.current = {
      itemsSnapshot, feeSnapshot, tipSnapshot, totalSnapshot,
      discountSnapshot: discount,
      paymentSnapshot: type === 'DINE_IN' ? 'CASH' : paymentMethod,
      cashAmountSnapshot: pagoEnEfectivo && cashAmountValidoNum ? cashAmountNum : 0,
      orderTypeSnapshot: type,
    };

    /* Pedido entre amigos: los platillos salen de la base, con el candado
       puesto para que nadie agregue algo que no va. No pasa por la cola sin
       señal: sin red se dice y se vuelve a tocar (no se repite, el servidor
       reconoce el grupo). */
    if (enGrupo) {
      const { restaurantId: _r, items: _i, clientId: _c, ...resto } = payload;
      void _r; void _i; void _c;
      start(async () => {
        const result = await grupo.enviar(resto);
        if (result.error) {
          clientIdRef.current = null;
          if (result.faltabaPropina) router.refresh();
          setError(result.preciosCambiados ? avisoDePrecios(result.preciosCambiados, (n) => formatPrice(n, config)) : result.error);
          return;
        }
        finishSuccess(result);
      });
      return;
    }

    // WRITE-AHEAD: el pedido queda en la cola del dispositivo ANTES de
    // intentar cualquier red (finishSuccess lo quita al confirmarse). Bug
    // real reproducido en pruebas (2026-07-10, panel de mesero — misma
    // ventana aquí): si la página muere durante el intento (pestaña
    // cerrada, WebView reiniciado, celular bloqueado), el pedido solo
    // existía en memoria y se perdía sin rastro. Con la cola primero, el
    // peor caso es un pedido que el reintento de la próxima visita envía
    // solo — nunca uno perdido; el clientId idempotente (migración 061)
    // garantiza que jamás se duplica.
    // Si este primer guardado falla no se detiene nada: con señal el
    // pedido sale igual. Sin señal, queueCurrentOrder lo intenta de nuevo
    // y la pantalla dice la verdad sobre el resultado.
    const guardado = saveQueuedOrder(restaurantId, {
      clientId: clientIdRef.current,
      payload,
      queuedAt: confirmadoEnRef.current ?? new Date().toISOString(),
      total: totalSnapshot,
      snapshot: pendingSnapshotRef.current,
    });
    setNoGuardado(guardado.ok ? null : guardado.motivo);

    start(async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        // "Sin internet" no implica "sin LAN" — justo el caso que resuelve
        // el hub local, por eso se intenta igual antes de encolar.
        await queueCurrentOrder();
        return;
      }
      let result: CreateOrderResult;
      try {
        result = await createOrder(payload);
      } catch {
        // Falló a nivel de red (no es un error de negocio): puede que el
        // servidor ya lo haya recibido — se encola y se reintenta con el
        // MISMO clientId, que es idempotente (migración 061).
        await queueCurrentOrder();
        return;
      }
      if (result.error) {
        // Rechazo definitivo del servidor: fuera de la cola (si se quedara,
        // el reintento de la próxima visita reenviaría un pedido ya
        // rechazado).
        if (clientIdRef.current) removeQueuedOrder(restaurantId, clientIdRef.current);
        setError(aplicarPreciosNuevos(result) ?? result.error);
        return;
      }
      finishSuccess(result);
    });
  }

  /* ── Carrito vacío ── */
  if (items.length === 0 && step !== 'success' && step !== 'queued') {
    if (enGrupo) return <ListaGrupo />;
    return <EmptyCart sugeridos={sugeridos} menuHref={tp('/')} />;
  }

  /* ── Pedido en cola (sin conexión) ── */
  if (step === 'queued') {
    return <CheckoutQueued error={error} pending={isPending} onRetry={retryQueued} noGuardado={noGuardado} onGuardar={guardarOtraVez} />;
  }

  /* ── Confirmación ── */
  if (step === 'success' && done) {
    return (
      <CheckoutSuccess
        done={done}
        kiosk={kiosk}
        encuestasActive={encuestasActive}
        googleReviewUrl={googleReviewUrl}
        restaurantId={restaurantId}
        customerName={name}
        tp={tp}
        enHoja={enHoja}
        onVerPedido={onPedidoConfirmado ? () => onPedidoConfirmado(done) : undefined}
        onVolverMenu={onVolverMenu}
      />
    );
  }

  // Express Checkout: filas resumidas cuando los datos del cliente recurrente
  // ya están completos y válidos (en 1 toque se abren para editar).
  const contactoListo = !kiosk && welcomeBack && pideContacto && !editContacto
    && name.trim().length > 0 && phone.trim().length > 0 && !errs.phone && !errs.name;
  const entregaLista = !kiosk && welcomeBack && type === 'DELIVERY' && !editEntrega
    && !outOfZone && !geoOutOfRange && !errs.address && !errs.zone && !errs.geo
    && (address.trim().length > 0 || pinPuesto);

  /* ── Formulario ── */
  const Wrapper = enHoja ? 'div' : 'main';
  return (
    <Wrapper
      className={enHoja ? 'themed-type' : 'anim-fade-up themed-type'}
      style={enHoja ? { display: 'flex', flexDirection: 'column', gap: 14 } : { width: '100%', maxWidth: 440, margin: '0 auto', padding: '24px 16px 80px' }}
    >
      {!enHoja && (
        <div style={{ marginBottom: 20 }}>
          <Link href={tp('/')} className="press t-mute" style={{ fontSize: 'var(--m-fs-sm)', minHeight: 'var(--m-tap)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon name="chevronLeft" size={16} /> {restaurantName}
          </Link>
          <h1 className="t-display" style={{ ...checkoutTitleT.vars, fontSize: 28 * checkoutTitleT.size }}>{content.checkout.title}</h1>
        </div>
      )}

      {enGrupo && <ListaGrupo />}
      <OrderSummary
        soloTotales={enGrupo}
        restaurantId={restaurantId}
        items={items}
        total={total}
        pointsToRedeem={pointsToRedeem}
        deliveryFee={deliveryFee}
        discount={discount}
        tipAmount={tipAmount}
        finalTotal={finalTotal}
        hasCoupons={hasCoupons}
        appliedCoupon={appliedCoupon}
        onCouponChange={cambiarCupon}
        avisoCupon={avisoCupon}
        colapsable={enHoja}
      />

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Tipo de pedido */}
        {opcionesALaVista.length > 1 && (
          <div>
            <label className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', textShadow: labelShadow }}>{content.checkout.typeLabel}</label>
            <div className="glass-quiet" style={{ display: 'flex', padding: 4, borderRadius: 'var(--m-r-md)', marginTop: 'var(--m-sp-2)' }}>
              {opcionesALaVista.map((o) => {
                const on = type === o.id;
                return (
                  <button key={o.id} type="button" onClick={() => elegirTipo(o.id)} className="press" aria-pressed={on}
                    style={{ flex: 1, padding: '0 6px', minHeight: 'var(--m-tap)', borderRadius: 'var(--m-r-sm)', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: on ? activeBg : 'transparent', color: on ? activeText : 'var(--u-text-2)', fontWeight: 600, fontSize: 'var(--m-fs-sm)', transition: 'background-color 150ms, color 150ms', whiteSpace: 'nowrap' }}>
                    <Icon name={o.icon} size={15} />{o.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {enMesa && (
          <MesaPedido
            local={{ restaurantId, slug }}
            totalMesas={config.dineInTableCount}
            numero={tableNumber}
            porQr={porQr}
            etiqueta={content.checkout.mesa}
            detectada={content.checkout.mesaDetected}
            // Un número que no existe se dice al escribirlo, no al enviar.
            error={tried || tableNumber !== null ? errs.table : ''}
            puedeCambiar={mostrador}
            onEscribir={(n) => ponerMesa(n, false)}
            onCambiar={() => { clearScannedTable(restaurantId); setHasScannedTable(false); ponerMesa(null, false); }}
            onEscaneada={(n) => { setScannedTable(restaurantId, n); setHasScannedTable(true); ponerMesa(n, true); }}
            activeBg={activeBg}
            activeText={activeText}
          />
        )}

        {/* Aviso de reglas de domicilio (canje solo con puntos o mínimo de pedido) */}
        {problemaDomicilio && mensajeDomicilio && (
          <div
            role="status"
            data-campo-error
            style={{
              padding: '13px 15px',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--c-warn-bg)',
              border: '1px solid var(--c-warn-line)',
              color: 'var(--u-text)',
              fontSize: 'var(--m-fs-sm)',
              lineHeight: 1.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
              <Icon
                name={problemaDomicilio.motivo === 'solo_canje' ? 'gift' : 'truck'}
                size={16}
                style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 2 }}
              />
              <span>{mensajeDomicilio}</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Link
                href={tp('/')}
                className="press"
                style={{
                  minHeight: 40,
                  padding: '0 14px',
                  borderRadius: 'var(--m-r-pill)',
                  background: 'var(--u-text)',
                  color: 'var(--brand-bg)',
                  fontWeight: 600,
                  fontSize: 'var(--m-fs-sm)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Icon name="plus" size={14} /> Agregar platillos
              </Link>
              {typeOptions.some((o) => o.id === 'PICKUP') && (
                <button
                  type="button"
                  onClick={() => setType('PICKUP')}
                  className="press"
                  style={{
                    minHeight: 40,
                    padding: '0 14px',
                    borderRadius: 'var(--m-r-pill)',
                    border: '1px solid var(--u-hair-2)',
                    background: 'var(--surface-1)',
                    color: 'var(--u-text)',
                    fontWeight: 600,
                    fontSize: 'var(--m-fs-sm)',
                    cursor: 'pointer',
                  }}
                >
                  Cambiar a {content.checkout.pickup}
                </button>
              )}
              {problemaDomicilio.motivo === 'solo_canje' && typeOptions.some((o) => o.id === 'DINE_IN') && (
                <button
                  type="button"
                  onClick={() => setType('DINE_IN')}
                  className="press"
                  style={{
                    minHeight: 40,
                    padding: '0 14px',
                    borderRadius: 'var(--m-r-pill)',
                    border: '1px solid var(--u-hair-2)',
                    background: 'var(--surface-1)',
                    color: 'var(--u-text)',
                    fontWeight: 600,
                    fontSize: 'var(--m-fs-sm)',
                    cursor: 'pointer',
                  }}
                >
                  Cambiar a {content.checkout.dineIn}
                </button>
              )}
            </div>
          </div>
        )}

        {conProgramados && programados && (
          <CuandoPedido
            cfg={programados}
            tipo={type === 'DELIVERY' ? 'DELIVERY' : 'PICKUP'}
            programar={programar}
            onProgramar={setProgramar}
            valor={programadoPara}
            onCambio={setProgramadoPara}
            activeBg={activeBg}
            activeText={activeText}
            error={tried && errs.cuando}
          />
        )}

        <FormSection glass={config.checkoutFormGlass}>

        {verDetalles && welcomeBack && !contactoListo && (
          <div className="glass-quiet" style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 14px', borderRadius: 'var(--radius-lg)', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)' }}>
            <Icon name="checkCircle" size={15} style={{ flexShrink: 0, color: 'var(--u-text-3)' }} />
            ¡Hola de nuevo, {name.split(' ')[0]}! Completamos tus datos por ti.
          </div>
        )}

        {/* Contacto: fila compacta Express si el comensal ya tiene sus datos listos */}
        {verDetalles && (contactoListo ? (
          <div
            className="m-surface"
            style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
              borderRadius: 'var(--m-r-lg)',
            }}
          >
            <span style={{ width: 36, height: 36, borderRadius: 'var(--m-r-sm)', background: 'var(--surface-3)', display: 'grid', placeItems: 'center', color: 'var(--u-text-2)', flexShrink: 0 }}>
              <Icon name="user" size={16} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
              <div className="t-mono" style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>{phone}</div>
            </div>
            <button
              type="button"
              className="press"
              onClick={() => setEditContacto(true)}
              style={{
                minHeight: 36, padding: '0 12px', borderRadius: 'var(--m-r-sm)', border: '1px solid var(--u-hair)',
                background: 'var(--surface-2)', color: 'var(--brand-accent-ink, var(--u-text))',
                fontSize: 'var(--m-fs-xs)', fontWeight: 700, cursor: 'pointer', flexShrink: 0,
              }}
            >
              Editar
            </button>
          </div>
        ) : (<>
        <Field
          label={!pideContacto ? `${content.checkout.name} (opcional)` : content.checkout.name}
          icon="user" value={name} onChange={setName}
          placeholder={content.checkout.namePh}
          autoComplete="name"
          error={tried && errs.name}
        />
        <Field
          label={!pideContacto ? `${content.checkout.phone} (opcional)` : content.checkout.phone}
          icon="phone" type="tel" inputMode="tel" value={phone} onChange={setPhone}
          placeholder={content.checkout.phonePh}
          autoComplete="tel"
          hint={!pideContacto ? undefined : 'Lo usamos solo para avisarte sobre este pedido.'}
          error={(tried || phone.trim().length > 0) && errs.phone}
        />
        {phone.trim().length > 0 && !errs.phone && (
          <p style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--c-ok)', marginTop: -12 }}>
            Número válido ✓
          </p>
        )}
        </>))}

        {/* ── DINE_IN: preferencia de servicio ── */}
        {enMesa && !detallesMesa && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
            <button type="button" onClick={() => setDetallesMesa(true)} className="press"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 'var(--m-tap)', padding: 0, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--brand-accent-ink, var(--u-text))', fontWeight: 600, fontSize: 'var(--m-fs-sm)' }}>
              <Icon name="plus" size={16} /> Agregar nombre, nota o preferencia
            </button>
            {porQr && domicilioAparte && (
              <button type="button" onClick={() => { setCambiarTipo(true); elegirTipo('DELIVERY'); }} className="press t-mute"
                style={{ minHeight: 'var(--m-tap)', padding: 0, background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-3)', textDecoration: 'underline' }}>
                ¿No estás en el local? Pedir a domicilio
              </button>
            )}
          </div>
        )}

        {enMesa && verDetalles && config.dineInCourseOptions.length > 0 && (
          <div>
            <label className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', textShadow: labelShadow }}>{content.checkout.courseLabel} <span style={{ color: 'var(--u-text-4)', fontWeight: 400 }}>(opcional)</span></label>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 7 }}>
              {['', ...config.dineInCourseOptions].map((opt) => {
                const on = coursePreference === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setCoursePreference(opt)}
                    className="press"
                    style={{
                      padding: '8px 13px', borderRadius: 'var(--m-r-pill)', cursor: 'pointer',
                      fontWeight: 600, fontSize: 'var(--m-fs-sm)',
                      border: `1px solid ${on ? 'transparent' : 'var(--u-hair-2)'}`,
                      background: on ? activeBg : 'var(--surface-1)',
                      color: on ? activeText : 'var(--u-text-2)',
                      transition: 'all 150ms',
                    }}
                  >
                    {opt === '' ? content.checkout.courseNone : opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── DELIVERY: fila Express resumida cuando ya tiene dirección/pin listo ── */}
        {entregaLista ? (
          <div
            className="m-surface"
            style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
              borderRadius: 'var(--m-r-lg)',
            }}
          >
            <span style={{ width: 36, height: 36, borderRadius: 'var(--m-r-sm)', background: 'color-mix(in srgb, var(--brand-accent) 16%, transparent)', display: 'grid', placeItems: 'center', color: 'var(--brand-accent-ink, var(--brand-accent))', flexShrink: 0 }}>
              <Icon name="mapPin" size={16} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {zone ? `${zone}${address.trim() ? ` · ${address.trim()}` : ''}` : (address.trim() || 'Ubicación guardada en mapa')}
              </div>
              <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--c-ok)' }}>
                {geoDistanceKm !== null ? `Dentro de cobertura · ${geoDistanceKm.toFixed(1)} km` : 'Dirección lista para entrega'}
              </div>
            </div>
            <button
              type="button"
              className="press"
              onClick={() => setEditEntrega(true)}
              style={{
                minHeight: 36, padding: '0 12px', borderRadius: 'var(--m-r-sm)', border: '1px solid var(--u-hair)',
                background: 'var(--surface-2)', color: 'var(--brand-accent-ink, var(--u-text))',
                fontSize: 'var(--m-fs-xs)', fontWeight: 700, cursor: 'pointer', flexShrink: 0,
              }}
            >
              Cambiar
            </button>
          </div>
        ) : (
        <>
        {/* ── DELIVERY: zona de cobertura ── */}
        {type === 'DELIVERY' && zonesActive && (
          <div>
            <label className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', textShadow: labelShadow }}>Zona de entrega</label>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 6 }}>
              {[...deliveryZones.map((z) => z.nombre), NO_ZONE].map((z) => {
                const isOther = z === NO_ZONE;
                const on = zone === z;
                const tarifa = deliveryZones.find((dz) => dz.nombre === z)?.tarifa ?? 0;
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZone(z)}
                    className="press"
                    style={{
                      padding: '9px 14px', borderRadius: 'var(--m-r-pill)', cursor: 'pointer',
                      fontWeight: 600, fontSize: 'var(--m-fs-sm)',
                      border: `1px solid ${on ? 'transparent' : 'var(--u-hair-2)'}`,
                      background: on ? activeBg : 'var(--surface-1)',
                      color: on ? activeText : isOther ? 'var(--u-text-4)' : 'var(--u-text-2)',
                      transition: 'all 150ms',
                    }}
                  >
                    {isOther ? 'Mi zona no aparece' : tarifa > 0 ? `${z} · ${formatPrice(tarifa, config)}` : z}
                  </button>
                );
              })}
            </div>
            {tried && errs.zone && !outOfZone && (
              <p data-campo-error role="alert" style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger, #ff6b6b)', marginTop: 6 }}>{errs.zone}</p>
            )}
            {outOfZone && (
              <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 'var(--radius-lg)', background: 'var(--c-warn-bg)', border: '1px solid var(--c-warn-line)', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', lineHeight: 1.5, display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <Icon name="mapPin" size={16} style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 1 }} />
                <span>Por ahora el delivery no llega a tu zona.
                {typeOptions.some((o) => o.id === 'PICKUP') && (
                  <>
                    {' '}Pero puedes pasar por tu pedido:
                    <button
                      type="button"
                      onClick={() => setType('PICKUP')}
                      className="press"
                      style={{ display: 'block', marginTop: 8, padding: '8px 14px', borderRadius: 'var(--m-r-pill)', border: 'none', cursor: 'pointer', background: 'var(--u-text)', color: 'var(--brand-bg)', fontWeight: 600, fontSize: 'var(--m-fs-sm)' }}
                    >
                      Cambiar a {content.checkout.pickup}
                    </button>
                  </>
                )}
                </span>
              </div>
            )}
          </div>
        )}

        {/* ── DELIVERY: mapa interactivo ── */}
        {type === 'DELIVERY' && !outOfZone && mapaActivo && (
          <div>
            <label className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', textShadow: labelShadow }}>
              Tu ubicación de entrega
            </label>
            <p style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-4)', margin: '4px 0 8px', lineHeight: 1.5 }}>
              {geoActive
                ? 'Arrastra el pin azul hasta tu puerta exacta. Si cae fuera del área naranja, el restaurante no puede llegar ahí.'
                : 'Arrastra el pin azul hasta tu puerta exacta para que el repartidor llegue directo.'}
            </p>
            {profileChecked ? (
              <DeliveryMap
                initialLat={deliveryLat}
                initialLng={deliveryLng}
                restaurantLat={restaurantLat}
                restaurantLng={restaurantLng}
                radiusKm={deliveryRadiusKm}
                onLocationChange={(lat, lng) => {
                  setDeliveryLat(lat);
                  setDeliveryLng(lng);
                }}
              />
            ) : (
              <div style={{
                height: 280, borderRadius: 'var(--radius-lg)', background: 'var(--surface-1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--u-text-4)', fontSize: 'var(--m-fs-sm)',
              }}>
                Cargando mapa…
              </div>
            )}
            {geoActive && geoDistanceKm === null && !(tried && errs.geo) && (
              <p role="status" style={{ marginTop: 8, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-3)' }}>
                Falta confirmar tu ubicación: mueve el pin o toca el mapa en tu puerta.
              </p>
            )}
            {geoDistanceKm !== null && (
              <div style={{
                marginTop: 8, display: 'flex', alignItems: 'center', gap: 7,
                fontSize: 'var(--m-fs-sm)',
                color: geoOutOfRange ? 'var(--c-danger, #f87171)' : 'var(--c-ok, #4ade80)',
              }}>
                <Icon
                  name={geoOutOfRange ? 'x' : 'check'}
                  size={14}
                  strokeWidth={2.5}
                />
                {geoOutOfRange
                  ? `Fuera del rango — estás a ${geoDistanceKm.toFixed(1)} km (máx. ${deliveryRadiusKm} km)`
                  : feeTramo !== null
                    ? `Envío a ${geoDistanceKm.toFixed(1)} km · ${formatPrice(feeTramo, config)}`
                    : geoActive
                      ? `Dentro del rango — a ${geoDistanceKm.toFixed(1)} km del restaurante`
                      : `A ${geoDistanceKm.toFixed(1)} km del restaurante`
                }
              </div>
            )}
            {tried && errs.geo && (
              <p data-campo-error role="alert" style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger, #ff6b6b)', marginTop: 6 }}>{errs.geo}</p>
            )}
          </div>
        )}

        {/* ── DELIVERY: campo de dirección en texto ── */}
        {type === 'DELIVERY' && !outOfZone && (
          <Field
            label={(geoActive || (mapaActivo && pinPuesto)) ? 'Referencias o indicaciones (opcional)' : content.checkout.address}
            icon="mapPin"
            value={address}
            onChange={setAddress}
            autoComplete={(geoActive || (mapaActivo && pinPuesto)) ? undefined : 'street-address'}
            hint={(geoActive || (mapaActivo && pinPuesto)) ? 'Algo que ayude al repartidor a encontrarte.' : undefined}
            placeholder={(geoActive || (mapaActivo && pinPuesto)) ? 'Ej. Portón azul, frente al parque…' : content.checkout.addressPh}
            error={tried && errs.address}
          />
        )}
        </>
        )}

        {verDetalles && (notaAbierta || notes.trim() ? (
          <Field label={content.checkout.notes} value={notes} onChange={setNotes} placeholder={content.checkout.notesPh} />
        ) : (
          <button
            type="button"
            className="press"
            onClick={() => setNotaAbierta(true)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
              minHeight: 36, padding: 0, background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--u-text-2)', fontSize: 'var(--m-fs-sm)', fontWeight: 600, fontFamily: 'inherit',
            }}
          >
            <Icon name="plus" size={15} /> Agregar nota del pedido (opcional)
          </button>
        ))}

        </FormSection>

        {/* Pago — solo DELIVERY y PICKUP; en DINE_IN el mesero lo maneja */}
        {type !== 'DINE_IN' && (
          <div>
            <label className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', textShadow: labelShadow }}>{content.checkout.payLabel}</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              {/* Efectivo */}
              <PayOption
                icon="banknote"
                label={type === 'DELIVERY' ? content.checkout.payCash : content.checkout.payCashPickup}
                sublabel={type === 'DELIVERY' ? content.checkout.payCashSub : content.checkout.payCashPickupSub}
                selected={paymentMethod === 'CASH'}
                onClick={() => setPaymentMethod('CASH')}
                activeBg={activeBg}
                activeText={activeText}
                glass={payGlass}
                textShadow={labelShadow}
              />
              {/* Tarjeta — solo si el restaurante lo habilita */}
              {config.acceptsCard && (
                <PayOption
                  icon="creditCard"
                  label={content.checkout.payCard}
                  sublabel={type === 'DELIVERY' ? content.checkout.payCardSub : content.checkout.payCardPickupSub}
                  selected={paymentMethod === 'CARD'}
                  onClick={() => setPaymentMethod('CARD')}
                  activeBg={activeBg}
                  activeText={activeText}
                  glass={payGlass}
                  textShadow={labelShadow}
                />
              )}
            </div>

            {/* Efectivo con cambio — solo DELIVERY + CASH (opcional) */}
            {pagoEnEfectivo && (
              <div style={{ marginTop: 12 }}>
                <label htmlFor="pago-efectivo" className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)', textShadow: labelShadow }}>
                  {content.checkout.cashAmountLabel}{' '}
                  <span style={{ color: 'var(--u-text-4)', fontWeight: 400 }}>(opcional)</span>
                </label>
                <p style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-4)', margin: '3px 0 8px', lineHeight: 1.5 }}>
                  {content.checkout.cashAmountSub}
                </p>
                {/* Auditoría 28-nov (CHK-03): quien paga exacto no tiene por
                    qué escribir el monto; los billetes de siempre, a un toque. */}
                <div role="group" aria-label="Monto rápido" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  {billetesRapidos(finalTotal).map((v) => {
                    const on = cashAmountNum === v && cashAmountTrim !== '';
                    return (
                      <button key={v} type="button" className="press" aria-pressed={on}
                        onClick={() => setCashAmount(on ? '' : String(v))}
                        style={{
                          minHeight: 40, padding: '0 14px', borderRadius: 'var(--m-r-pill)', cursor: 'pointer',
                          border: `1.5px solid ${on ? activeBg : 'var(--u-hair-2)'}`,
                          background: on ? 'var(--surface-2)' : 'var(--surface-1)', color: 'var(--u-text)',
                          fontSize: 'var(--m-fs-sm)', fontWeight: 700,
                        }}>
                        {v === Math.round(finalTotal * 100) / 100 ? 'Exacto' : formatPrice(v, config)}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="pago-efectivo"
                  type="number"
                  inputMode="decimal"
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  min={finalTotal}
                  step="any"
                  aria-invalid={cashAmountErr ? true : undefined}
                  placeholder={`Otro monto (mínimo ${formatPrice(finalTotal, config)})`}
                  style={{
                    width: '100%',
                    background: 'var(--surface-2)',
                    border: `1px solid ${cashAmountErr ? 'var(--c-danger, #ff6b6b)' : 'var(--u-hair)'}`,
                    borderRadius: 'var(--radius-lg)',
                    padding: '12px 14px',
                    minHeight: 'var(--m-tap)',
                    color: 'var(--u-text)',
                    fontSize: 'max(16px, var(--m-fs-md))',
                    fontWeight: 600,
                    outline: 'none',
                  }}
                />
                {cashAmountErr && (
                  <p style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger, #ff6b6b)', marginTop: 6 }}>{cashAmountErr}</p>
                )}
                {cashAmountTrim !== '' && Number.isFinite(cashAmountNum) && cashAmountNum >= finalTotal && (
                  <p style={{ fontSize: 'var(--m-fs-sm)', color: 'var(--c-ok)', marginTop: 7, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Icon name="check" size={13} strokeWidth={3} />
                    Cambio que recibirás: <strong>{formatPrice(cashAmountNum - finalTotal, config)}</strong>
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {error && (
          <p ref={errorRef} role="alert" style={{ fontSize: 'var(--m-fs-sm)', color: 'var(--c-danger, #ff6b6b)', background: 'color-mix(in srgb, var(--c-danger, #ff6b6b) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--c-danger, #ff6b6b) 20%, transparent)', borderRadius: 'var(--radius-lg)', padding: '10px 14px' }}>{error}</p>
        )}

        {repetido && (
          <div data-pedido-repetido role="alert" style={{
            display: 'grid', gap: 12, padding: '14px 16px', borderRadius: 'var(--radius-lg)',
            background: 'var(--surface-2)', border: '1px solid var(--u-hair-2)', color: 'var(--u-text)',
            fontSize: 'var(--m-fs-sm)', lineHeight: 1.45,
          }}>
            <span>
              <strong>Ya pediste esto hace {repetido.minutos} {repetido.minutos === 1 ? 'minuto' : 'minutos'}</strong>
              {' '}({items.slice(0, 3).map((i) => `${i.quantity}× ${i.name}`).join(', ')}{items.length > 3 ? '…' : ''}).
              {' '}Puedes seguirlo en tu pedido.
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link href={tp(repetido.token ? `/pedido/${repetido.token}` : '/mis-pedidos')} className="press"
                style={{ flex: 1, minHeight: 'var(--m-tap)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--u-hair-2)', background: 'transparent', color: 'var(--u-text)', fontWeight: 600, textDecoration: 'none' }}>
                Ver mi pedido
              </Link>
              <button type="button" className="press" onClick={(e) => {
                repetirAunAsi.current = true;
                setRepetido(null);
                e.currentTarget.form?.requestSubmit();
              }} style={{ flex: 1, minHeight: 'var(--m-tap)', padding: '0 14px', borderRadius: 'var(--radius-md)', border: 'none', background: 'var(--brand-accent)', color: 'var(--brand-on-accent)', fontFamily: 'inherit', fontWeight: 700, cursor: 'pointer' }}>
                Pedirlo otra vez
              </button>
            </div>
          </div>
        )}

        {avisoCanje && (
          <p role="status" style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--c-danger, #ff6b6b)', lineHeight: 1.45 }}>
            {avisoCanje}
          </p>
        )}

        {mensajeDomicilio && !avisoCanje && (
          <p role="status" style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--c-warn)', lineHeight: 1.45 }}>
            {mensajeDomicilio}
          </p>
        )}

        {puntosAlPagar && !kiosk && (
          <PuntosAlPagarLinea restaurantId={restaurantId} datos={puntosAlPagar} items={items} />
        )}

        <PrimaryButton size="lg" full iconRight="arrowRight" disabled={isPending || !!avisoCanje || !!problemaDomicilio} style={{ opacity: isPending || avisoCanje || problemaDomicilio ? 0.6 : 1, marginTop: 4 }}>
          {isPending ? 'Enviando…'
            : horaProgramada && programados ? `Programar para ${cuandoLargo(horaProgramada, new Date(), programados.timezone)}`
            : enMesa && !mesaValida ? 'Escribe tu mesa para enviar'
            : `${enMesa ? 'Enviar a mi mesa' : enGrupo ? 'Enviar pedido' : content.checkout.confirm}${enHoja ? ` · ${formatPrice(finalTotal, config)}` : ''}`}
        </PrimaryButton>
      </form>
    </Wrapper>
  );
}
