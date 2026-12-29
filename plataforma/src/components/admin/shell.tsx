'use client';

/* Shell del panel admin — sidebar + topbar en escritorio; en móvil el nav
   se convierte en una barra inferior fija tipo app. Envuelve /admin/*.
   El nav se agrupa en secciones (escritorio) y se filtra por permisos. */

import { Suspense, useCallback, useEffect, useRef, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useLinkStatus } from 'next/link';
import { useHojaEnHistorial } from '@/components/menu/use-hoja-en-historial';
import Link from '@/components/admin/link-intencion';
import AssetImage from '@/components/asset-image';
import { usePathname } from 'next/navigation';
import { panelBaseFrom, internalPanelPath, panelHref } from '@/lib/panel-links';
import { Icon } from '@/components/icons';
import { ServiceModeContext } from '@/components/admin/service-mode';
import { Badge } from '@/components/ui/badge';
import LogoutButton from '@/components/admin/logout-button';
import { bloquearAhora } from '@/components/admin/bloqueo/bloqueo-de-pantalla';
import AdminNotifications from '@/components/admin/notifications';
import WaiterCallsAlert from '@/components/admin/waiter-calls-alert';
import NewOrdersAlert from '@/components/admin/new-orders-alert';
import LiberadorProgramados from '@/components/admin/liberador-programados';
import OfflineSupport from '@/components/offline-support';
import AdminThemeToggle from '@/components/admin/theme-toggle';
import WelcomeTour from '@/components/admin/welcome-tour';
import GuidedTourHost from '@/components/admin/guided-tour';
import HelpButton from '@/components/admin/help-button';
import AdminInstallPrompt from '@/components/admin/install-prompt';
import LoginWelcomeToast from '@/components/admin/login-welcome-toast';
import { ToastProvider, Toaster } from '@/components/ui/toast';
import { isMeseroOnly } from '@/lib/permissions';
import { buildNav, findGroup, barraMovil, destinoActivo, destinoDeGrupo, type DestinoBarra, type NavGroup } from '@/lib/admin-nav';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import PestanasDePedidos, { BotonTomarPedido } from '@/components/admin/pedidos/barra-superior';
import SectionTabs from '@/components/admin/section-tabs';
import CommandSearch from '@/components/admin/command-search';
import AdminMoreMenu from '@/components/admin/admin-more-menu';
import { PLAN_COLOR_VAR } from '@/lib/plans';
import { AvisoAparatoListo, HojaAparato, InicioDelAparato } from '@/components/admin/aparato/este-aparato';
import { USOS, type UsoAparato } from '@/lib/aparato';
import {
  COOKIE_ANCHO, COOKIE_BARRA, PREFERENCIAS_POR_DEFECTO, cookieKiosk, guardarPreferencia, leerPreferencia,
  type PantallaKiosk, type PreferenciasAparato,
} from '@/lib/preferencias-aparato';



/**
 * Puntito que aparece en el enlace del menú mientras esa pantalla se está
 * cargando.
 *
 * El esqueleto (loading.tsx) ya rellena el área de contenido, pero eso está
 * al otro lado de la pantalla: quien acaba de tocar "Finanzas" mira el
 * ítem que tocó, no el panel. Este indicador confirma en el sitio exacto
 * del dedo que sí se registró el toque, que es lo que evita el doble clic
 * de quien no está seguro de si funcionó.
 *
 * Ocupa siempre el mismo espacio y solo cambia la opacidad, para que no
 * desplace el texto del menú al aparecer.
 */
function NavPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className="admin-navlink-pending"
      data-pending={pending ? '1' : '0'}
    />
  );
}

interface Props {
  restaurantName: string;
  restaurantId?: string | null;
  ordersEnabled?: boolean;
  analiticaEnabled?: boolean;
  inventarioEnabled?: boolean;
  ingredientesEnabled?: boolean;
  personalEnabled?: boolean;
  finanzasEnabled?: boolean;
  /** Módulos activables en 2 niveles (activos = entitlement + on del restaurante). */
  felActive?: boolean;
  proveedoresActive?: boolean;
  loyaltyActive?: boolean;
  reservacionesActive?: boolean;
  listaEsperaActive?: boolean;
  encuestasActive?: boolean;
  cuponesActive?: boolean;
  /** Módulo "Llamar al mesero" activo → muestra la alerta de llamadas pendientes. */
  llamadaMeseroActive?: boolean;
  logoUrl?: string | null;
  /**
   * Color de fondo del MENÚ del restaurante (`ThemeConfig.colorBg`). El logo
   * se diseñó para verse sobre ese fondo: pintarlo aquí evita que un logo
   * claro (típico de menús oscuros) se "desaparezca" con el panel en modo
   * claro, y viceversa. Sin valor → fondo sutil neutro de siempre.
   */
  logoBg?: string | null;
  zone?: string;
  /** Rol y permisos del usuario (para filtrar el nav). */
  role?: string | null;
  permissions?: string[] | null;
  /** Nombre del usuario (profiles.full_name) — solo para el toast de bienvenida. */
  userName?: string | null;
  /** El dueño/super admin puede ver la sección Personal. */
  canManageStaff?: boolean;
  /** Esta cuenta administra más de un restaurante (migración 113). */
  hasMultipleRestaurants?: boolean;
  /** La lista de primeros pasos está en Hoy: el tour no se abre solo encima. */
  tourEnEspera?: boolean;
  /** Plan actual del restaurante — para mostrar badge en la barra lateral. */
  planActual?: string | null;
  /** "Comer en local" activo — da acceso a Mesas aunque el plan no incluya
   * el panel de mesero completo (ver layout.tsx y mesas/page.tsx). */
  dineInEnabled?: boolean;
  /** Hay pantalla en la cocina: sin ella no hay pestaña Cocina. */
  cocinaConPantalla?: boolean;
  /** «A domicilio» activo y conexión de WhatsApp lista: ver lib/admin-nav.ts (N-02). */
  deliveryEnabled?: boolean;
  whatsappReady?: boolean;
  /** Modo vista previa (Super Admin): nav sin navegar, sin cerrar sesión. */
  preview?: boolean;
  /** Sesión iniciada por PIN — cambia "Salir" por "Cambiar de usuario". */
  isOperatorSession?: boolean;
  /** Este aparato se bloquea solo: el menú ofrece «Bloquear ahora». */
  bloqueoActivo?: boolean;
  /** Para qué es este aparato (ficha 2.6, migración 184). */
  aparato?: { uso: UsoAparato | null; nombre: string | null };
  /** Lo que este aparato recuerda (cookies): para pintar ya en su forma. */
  preferencias?: PreferenciasAparato;
  /** La franja del equipo de Leogin (components/admin/franja-soporte.tsx). */
  franja?: React.ReactNode;
  children: React.ReactNode;
}

const PLAN_COLORS: Record<string, string> = PLAN_COLOR_VAR;
const PLAN_NAMES: Record<string, string> = {
  BASICO: 'Gratis', EN_LINEA: 'Emprendedor', ESTANDAR: 'Estándar', PREMIUM: 'Premium', PRO: 'Pro',
};


export default function AdminShell({
  restaurantName, restaurantId, ordersEnabled = false,
  analiticaEnabled = false, inventarioEnabled = false, ingredientesEnabled = false,
  personalEnabled = false, finanzasEnabled = false,
  felActive = false, proveedoresActive = false, loyaltyActive = false,
  reservacionesActive = false, listaEsperaActive = false, encuestasActive = false, cuponesActive = false,
  llamadaMeseroActive = false,
  logoUrl, logoBg, zone, role, permissions, userName, canManageStaff, hasMultipleRestaurants = false,
  tourEnEspera = false, planActual, dineInEnabled = false, cocinaConPantalla = true, deliveryEnabled = false, whatsappReady = false, preview = false,
  isOperatorSession = false, bloqueoActivo = false, aparato, preferencias = PREFERENCIAS_POR_DEFECTO, franja, children,
}: Props) {
  const realPathname = usePathname();

  /* Ya no hace falta centrar el ítem activo al navegar: la barra inferior
     dejó de scrollear en horizontal (los seis destinos se reparten el ancho,
     ver globals.css). Una barra de pestañas que se desplaza esconde destinos
     y ninguna app la tiene así. */

  /* Prefijo del origen único: '/panel/<slug>' si el navegador ya está ahí,
     cadena vacía en el subdominio de hoy. Ver lib/panel-links.ts. */
  const panelBase = panelBaseFrom(realPathname);
  /** Enlace a pintar para una ruta interna del panel. */
  const enlace = useCallback((ruta: string) => panelHref(panelBase, ruta), [panelBase]);

  /* `pathname` es siempre la ruta INTERNA (`/admin/...`), venga el navegador
     por el subdominio o por `/panel/<slug>`. Así toda la lógica de abajo
     —pestaña activa, títulos, modo servicio— sigue comparando contra las
     mismas rutas de siempre y no se entera del cambio de origen. */
  const pathname = preview ? '/admin/menu' : internalPanelPath(realPathname);

  /* "Modo servicio" (Cocina y Mesero, rediseño 2026-08-22): quita el
     armazón del panel y deja la pantalla entera para el trabajo. Vive aquí
     y no en KitchenDisplay/WaiterPanel porque lo único que cambia es si
     ESTE componente pinta o no su sidebar/topbar alrededor de `children`.

     SE RECUERDA POR PANTALLA Y POR APARATO. Antes era estado suelto que se
     reiniciaba en cada cambio de ruta y se perdía al recargar: la tablet
     que se queda toda la noche sobre el mostrador volvía al chrome del
     panel cada vez que el mesero iba a Cocina y regresaba, o cada vez que
     el navegador se reiniciaba. Encenderlo una vez y que se quede es la
     mitad de lo que lo hace útil. */
  /** La preferencia es de esta pantalla: Cocina y Mesero se usan en
      aparatos distintos y no tienen por qué ir a la par. */
  const pantallaKiosk: PantallaKiosk | null = pathname.startsWith('/admin/cocina')
    ? 'cocina'
    : pathname.startsWith('/admin/mesero')
      ? 'mesero'
      /* Caja también (ficha 2.6): el aparato de caja abre a pantalla completa. */
      : pathname.startsWith('/admin/caja')
        ? 'caja'
        : null;
  const kioskKey = pantallaKiosk ? USOS[pantallaKiosk].kioskKey : null;
  /* Se pinta YA en su forma: el servidor leyó la cookie. Antes arrancaba
     apagado y lo encendía después de pintar, así que la tablet de Cocina
     dibujaba el panel entero y luego lo quitaba en cada carga (auditoría
     12-dic, P0-5). */
  const [kiosk, setKiosk] = useState(() => (pantallaKiosk ? preferencias.kiosk[pantallaKiosk] : false));

  /* Al entrar en una pantalla con modo servicio se aplica lo que este
     aparato tuviera guardado; al salir a cualquier otra sección se apaga
     —nadie quiere que "pantalla completa" persiga al resto del panel—,
     pero la preferencia se queda para la próxima vez. La cookie manda; el
     localStorage de antes solo se lee una vez para pasarlo a la cookie. */
  useEffect(() => {
    if (!pantallaKiosk || !kioskKey) { setKiosk(false); return; }
    let guardado = leerPreferencia(cookieKiosk(pantallaKiosk));
    if (guardado == null) {
      try { guardado = localStorage.getItem(kioskKey); } catch { /* sin almacenamiento */ }
      if (guardado != null) guardarPreferencia(cookieKiosk(pantallaKiosk), guardado === '1' ? '1' : '0');
    }
    setKiosk(guardado === '1');
  }, [pantallaKiosk, kioskKey]);

  /* El ancho de la ventana, para que la próxima carga ya sepa si es
     teléfono, tablet o PC (Ahora pliega las tarjetas, Mesas usa hoja). */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const guardar = () => guardarPreferencia(COOKIE_ANCHO, window.innerWidth);
    guardar();
    const alCambiar = () => { clearTimeout(t); t = setTimeout(guardar, 300); };
    window.addEventListener('resize', alCambiar);
    return () => { clearTimeout(t); window.removeEventListener('resize', alCambiar); };
  }, []);

  // El navegador puede salir de pantalla completa por su cuenta (Esc, gesto
  // del sistema): sin este listener el panel se quedaba "atascado" sin
  // sidebar aunque el navegador ya hubiera vuelto a modo ventana.
  useEffect(() => {
    const onFsChange = () => {
      if (document.fullscreenElement) return;
      setKiosk(false);
      /* Salirse por Esc o por gesto del sistema ES apagarlo: si solo se
         apagara la pantalla y no la preferencia, volvería solo la próxima
         vez y parecería que no obedece. */
      if (kioskKey && pantallaKiosk) {
        try { localStorage.setItem(kioskKey, '0'); } catch { /* sin almacenamiento */ }
        guardarPreferencia(cookieKiosk(pantallaKiosk), '0');
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [kioskKey, pantallaKiosk]);

  /* Esc sale del modo servicio, que es lo que anuncia su propia barra.
     Cuando el navegador SÍ concedió pantalla completa esto ya pasaba solo
     (Esc la cierra y salta `fullscreenchange`), pero en tablet no se pide
     —Android contesta con un aviso del sistema que parece un error nuestro—
     y ahí la tecla no hacía nada.

     Dos guardas, y las dos hacen falta: si alguien de dentro ya atendió el
     Esc (el buscador lo usa para vaciarse, los diálogos para cerrarse) no se
     toca, y escribiendo en un campo tampoco. Sin esto, borrar la búsqueda
     con Esc te echaba de la pantalla en hora pico. */
  useEffect(() => {
    if (!kiosk) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]')) return;
      toggleKiosk();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kiosk]);

  /* En un teléfono/tablet NO se pide la Fullscreen API. Android responde a
     ella con su propio aviso del sistema ("Deslice hacia abajo desde la parte
     superior…"): una caja gris encima de la app, con texto cortado, que el
     mesero lee como un error de Leogin y que la web no puede estilizar ni
     ocultar. El modo inmersivo de esta app no lo necesita: .admin-kiosk ya es
     `fixed; inset: 0` y tapa todo el chrome del panel. En escritorio sí se
     pide, que es donde esconder la barra del navegador vale algo (la tablet
     de Cocina con teclado y ratón incluida) y donde el aviso no existe. */
  function toggleKiosk() {
    const isTouch = typeof window !== 'undefined'
      && window.matchMedia?.('(pointer: coarse)').matches;
    const encender = !kiosk;

    if (encender) {
      if (!isTouch) document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setKiosk(encender);

    /* Se recuerda en el aparato, no en la cuenta: el modo servicio es una
       propiedad de ESTA tablet sobre el mostrador, no del mesero que la
       esté usando esta noche. */
    if (kioskKey && pantallaKiosk) {
      try { localStorage.setItem(kioskKey, encender ? '1' : '0'); } catch { /* sin almacenamiento */ }
      guardarPreferencia(cookieKiosk(pantallaKiosk), encender ? '1' : '0');
    }
  }

  // En preview (sin rol) se muestra todo como lo ve el dueño.
  const effRole = role ?? 'RESTAURANT_OWNER';
  const showStaff = canManageStaff ?? effRole !== 'RESTAURANT_STAFF';
  const roleLabel = effRole === 'SUPER_ADMIN' ? 'Super Admin'
    : isMeseroOnly(effRole, permissions ?? null) ? 'Mesero'
    : effRole === 'RESTAURANT_STAFF' ? 'Personal'
    : 'Administrador';

  // Los seis destinos, ya filtrados por módulos, plan y permisos.
  // La lógica vive en lib/admin-nav.ts porque de ella cuelgan dos cosas: la
  // barra lateral y las pestañas de cada sección.
  const groups = buildNav({
    role, permissions,
    ordersEnabled, analiticaEnabled, inventarioEnabled, ingredientesEnabled,
    personalEnabled, finanzasEnabled, felActive, proveedoresActive, loyaltyActive,
    reservacionesActive, listaEsperaActive, encuestasActive, cuponesActive,
    dineInEnabled, deliveryEnabled, whatsappReady, planActual, showStaff, preview,
    cocinaConPantalla,
  });
  const activeGroup = findGroup(groups, pathname);

  /* ESTE APARATO (ficha 2.6). Las rutas que ESTA persona tiene en su menú
     (plan, módulos y permisos ya aplicados): el inicio directo nunca lleva
     a otra. Lo cambia quien maneja el personal; el servidor lo vuelve a
     comprobar al guardar. */
  const rutasPermitidas = useMemo(
    () => new Set(groups.flatMap((g) => [g.href, ...g.items.filter((i) => !i.locked).map((i) => i.href)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(groups.map((g) => [g.href, g.items.map((i) => [i.href, !!i.locked])]))],
  );
  const [hojaAparato, setHojaAparato] = useState(false);
  const puedeCambiarAparato = !preview && !!restaurantId && showStaff;
  const usoAparato = aparato?.uso ?? null;

  /* ── EL BOTÓN DE TOMAR PEDIDO ───────────────────────────────────
     Lo primero que hace cualquiera con este sistema es apuntar un
     pedido, y hasta ahora eso estaban tres toques: Pedidos, la pestaña
     "Tomar pedidos", la mesa. La barra decía a dónde ir y nunca qué
     hacer.

     Lleva a `/admin/mesero` a secas, sin hoja de opciones por delante:
     esa pantalla ARRANCA en la vista del salón, que ya es exactamente
     la pregunta —qué mesa, o "Para llevar · sin mesa"— dibujada con el
     plano real del local. Una hoja intermedia habría sido una copia
     peor de algo que ya existe.

     Solo aparece si el restaurante puede tomar pedidos desde el panel.
     En Básico y Estándar no existe esa pantalla, y ahí un candado en el
     sitio más visible del teléfono sería un anuncio, no una herramienta.

     No se pinta en escritorio (ver globals.css): allí el nav es la
     barra lateral y "Tomar pedidos" ya es una pestaña con su nombre
     entero.

     Desde la ficha 2.11 (2026-11-17) la barra tiene cinco casillas como
     mucho y depende del rol: ver `barraMovil` en lib/admin-nav.ts. «Más»
     vive en la propia barra y se marca estando en lo que trae dentro, que
     es lo que faltó el 2026-09-07 al mudar Clientes y Negocio al «⋯». */

  /* Ficha 2.11: la barra por rol. Si el trabajo de la persona cabe en la
     barra, la barra nombra sus pantallas; si no, cuatro secciones y «Más».
     Ver `barraMovil` en lib/admin-nav.ts. */
  const barra = barraMovil(groups, preview);
  const conBoton = barra.conBoton;
  const activoBarra = destinoActivo(barra, pathname);
  const enMas = barra.mas.some((d) => d.key === activoBarra);
  const [hojaMas, setHojaMas] = useState(false);
  /* «Atrás» de Android cierra la hoja «Más» en vez de salir del panel. */
  useHojaEnHistorial({ hoja: hojaMas ? 'mas' : null, cerrarTodo: () => setHojaMas(false), cerrarArriba: () => setHojaMas(false) });

  /* Una barra con un solo sitio no es navegación. Le pasaba al mesero puro:
     «Pedidos» y el botón llevaban los dos a Tomar pedidos (y antes «Hoy»
     también, rebotado por el layout). Su panel es UNA pantalla, así que en
     el teléfono la barra se va y le devuelve esos 56 px al salón; lo que
     queda de cuenta (cambiar de usuario, sonido, ayuda) sigue en la barra
     de arriba. Ver `[data-sin-barra]` en admin.css. */
  const sinBarra = barra.sinBarra;

  /* Barra lateral plegable (dueño, 2026-12-14; maqueta
     docs/diseno/MAQUETA_NEUTRO_AVISO_BARRA_2026-12-14.html). Por encima de
     820 px se pliega a 72 px y deja los iconos; el nombre sale en una
     etiqueta al pasar el puntero o el foco. Cada aparato lo recuerda en una
     cookie que el servidor lee: la barra se pinta ya en su forma. */
  const [plegada, setPlegada] = useState(preferencias.barraPlegada);
  const alternarBarra = useCallback(() => {
    setPlegada((antes) => {
      guardarPreferencia(COOKIE_BARRA, antes ? '0' : '1');
      return !antes;
    });
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'b') return;
      if (window.innerWidth <= 820) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      alternarBarra();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [alternarBarra]);
  const [etiquetaBarra, setEtiquetaBarra] = useState<{ texto: string; top: number; left: number } | null>(null);
  const barraRef = useRef<HTMLElement>(null);
  useEffect(() => { if (!plegada) setEtiquetaBarra(null); }, [plegada]);
  /** Con la barra plegada, el nombre de lo que está bajo el puntero o el foco. */
  const mostrarEtiqueta = (destino: EventTarget | null) => {
    if (!plegada || window.innerWidth <= 820) return;
    const el = (destino as HTMLElement | null)?.closest?.<HTMLElement>('[data-etiqueta], .admin-navlink, .admin-switch-restaurant');
    if (!el || !barraRef.current?.contains(el)) { setEtiquetaBarra(null); return; }
    const texto = el.dataset.etiqueta
      ?? el.querySelector('.nav-label')?.textContent
      ?? el.querySelector('span')?.textContent
      ?? '';
    if (!texto.trim()) { setEtiquetaBarra(null); return; }
    const r = el.getBoundingClientRect();
    setEtiquetaBarra({ texto: texto.trim(), top: r.top + r.height / 2, left: r.right + 10 });
  };

  /* "Aquí estás", no "aquí no estoy". El botón se APARTABA en
     `/admin/mesero` y `/admin/caja` —`visibility: hidden`— y lo que se veía
     era un hueco de 86 px en mitad de la barra, sin nada que dijera que la
     pantalla abierta era justamente esa. Ahora se queda y se marca como
     cualquier otro destino.

     Lo único que sigue apartándose es el CÍRCULO, y solo cuando la pantalla
     tiene de verdad una barra pegada abajo (el carrito del mesero, el paso
     siguiente de la mesa, la de guardar): sus 28 px de voladizo caen justo
     encima de "Revisar pedido". Se aparta el círculo, no la ranura: la
     etiqueta se queda con su icono en línea, como los demás destinos, así
     que ni se abre un hueco ni se recoloca nada. Ver globals.css. */
  const enTomarPedido = pathname.startsWith('/admin/mesero');

  const TITLES: Record<string, string> = {
    // Antes que '/admin/mesero': gana el primer prefijo que coincide.
    '/admin/mesero/practica': 'Turno de práctica',
    '/admin/mesero': 'Mesas',
    '/admin/mesas': 'Mesas · Comer en local',
    '/admin/pedidos': 'Pedidos ahora',
    // Sin pestañas encima (un puesto con su barra propia) el título dice la
    // pantalla: caían en el «Panel» de reserva.
    '/admin/caja': 'Caja',
    '/admin/cocina': 'Cocina',
    '/admin/categorias': 'Categorías',
    '/admin/inventario': 'Inventario',
    '/admin/ingredientes': 'Ingredientes',
    '/admin/clientes': 'Clientes',
    '/admin/canales': 'Apps de delivery',
    '/admin/metricas': 'Métricas',
    '/admin/analitica': 'Analítica',
    '/admin/finanzas': 'Finanzas',
    '/admin/personalizacion': 'Personalizar sitio',
    // «Personal y permisos» no cabía en el teléfono («Personal y permi…»).
    '/admin/personal': 'Personal',
    '/admin/suscripcion': 'Mi suscripción',
    // «Platillo», como dicen la pestaña («Platillos») y el resto del panel.
    '/admin/menu/productos/new': 'Nuevo platillo',
    '/admin/menu/importar': 'Importar carta',
    '/admin/menu/productos': 'Platillo',
    '/admin/menu': 'Platillos',
    // El mismo nombre que en Ajustes (AJU-04): eran «Perfil» aquí y
    // «Perfil del negocio» en la lista.
    '/admin/perfil': 'Perfil del negocio',
    '/admin/ajustes/restaurante': 'Horarios',
    '/admin/ajustes/entrega': 'Zona de entrega',
    '/admin/ajustes/pedidos': 'Pedidos y cobro',
    /* Estas cuatro caían en el «Panel» de reserva o en el «Ajustes» del
       grupo: la barra no decía en qué pantalla se estaba (auditoría
       2026-10-02, T-10). Van antes de '/admin/ajustes' porque gana el
       primer prefijo que coincide. */
    '/admin/ajustes/salon/codigos': 'Códigos QR',
    '/admin/ajustes/salon': 'Salón',
    '/admin/repartidores': 'Repartidores',
    '/admin/whatsapp': 'WhatsApp',
    '/admin/facturacion': 'Facturación',
    '/admin/ajustes': 'Ajustes',
    '/admin/mi-pc': 'La PC del local',
    '/admin/qr': 'Atrae clientes',
    '/admin/ayuda': 'Centro de ayuda',
    '/admin/reservaciones': 'Reservaciones',
    '/admin/lista-espera': 'Lista de espera',
    '/admin/encuestas': 'Encuestas',
    '/admin/cupones': 'Cupones',
    '/admin/lealtad': 'Lealtad',
    '/admin/modulos': 'Funciones',
    '/admin/respaldo': 'Exportar datos',
  };
  const HELP_SECTIONS: Record<string, string> = {
    '/admin/menu':             'catalogo',
    '/admin/categorias':       'categorias',
    '/admin/pedidos':          'panel-pedidos',
    '/admin/inventario':       'inventario',
    '/admin/analitica':        'analitica',
    '/admin/finanzas':         'finanzas',
    '/admin/clientes':         'clientes',
    '/admin/personal':         'personal',
    '/admin/cocina':           'cocina',
    '/admin/mesero':           'meseros',
    '/admin/personalizacion':  'personalizar',
    '/admin/qr':               'qr',
    '/admin/perfil':           'perfil',
    '/admin/metricas':         'metricas',
    '/admin/lealtad':          'loyalty',
    '/admin/facturacion':      'fel',
    '/admin/proveedores':      'proveedores',
    '/admin/compras':          'proveedores',
    '/admin/encuestas':        'encuestas',
    '/admin/reservaciones':    'reservaciones',
    '/admin/cupones':          'cupones',
    '/admin/ingredientes':     'recetas',
  };
  const helpSection = Object.entries(HELP_SECTIONS).find(([p]) => pathname.startsWith(p))?.[1] ?? null;

  // Secciones con portada (Ajustes): sus pantallas hijas no llevan fila de
  // pestañas —serían nueve— sino un "volver" explícito, como cualquier vista
  // de detalle de una lista de ajustes.
  const backToIndex = !!activeGroup?.index && pathname !== activeGroup.href;
  /* La barra de sección solo existe si tiene algo que enseñar. En "Hoy" (que
     no tiene pestañas por diseño) y en la portada de Ajustes se pintaba igual:
     17 px de barra vacía con su línea debajo, que en un teléfono es una banda
     entera de armazón que no dice nada. */
  /* En modo «trabajo» la barra ya nombra cada pantalla de la persona: una
     fila de pestañas encima repetiría los mismos destinos. */
  /* Ahora · Mesas · Cocina llevan las pestañas en las TRES pantallas. Antes
     Tomar pedido y Cocina no las tenían: al entrar no había forma de volver
     (auditoría 12-dic, P0-10). En pantalla completa el armazón no se pinta,
     y Cocina lleva su propio «← Pedidos». */
  const showTabs = barra.modo === 'secciones' && !!activeGroup && !backToIndex && !activeGroup.index && activeGroup.items.filter((it) => !it.accion).length >= 2;
  /* Las de Pedidos van en la barra de arriba, no en una segunda franja
     (docs/diseno/pedidos-restaurante-vivo, 22-dic-2026). */
  const enPedidos = showTabs && activeGroup.key === 'pedidos';
  const showSubbar = backToIndex || (showTabs && !enPedidos);

  /* Estando en una pestaña, el título de arriba dice el GRUPO ("Menú") y la
     pestaña activa dice la pantalla ("Platillos"): antes ambos decían lo
     mismo, dos veces, a diez píxeles de distancia. En una pantalla más honda
     —editar un platillo, por ejemplo— no hay pestaña que la nombre, así que
     ahí el título vuelve a ser el de la pantalla.
     Lo mismo cuando la fila de pestañas NO se pinta (un grupo con una sola
     pestaña visible): el mesero leía «Pedidos» encima de Tomar pedidos y
     ninguna pestaña decía en qué pantalla estaba. */
  const onTab = showTabs && activeGroup.items.some((it) => pathname === it.href);
  const title = pathname === '/admin'
    ? 'Hoy'
    : onTab
    ? activeGroup.label
    : Object.entries(TITLES).find(([p]) => pathname.startsWith(p))?.[1] ?? 'Panel';

  const isLive    = pathname.startsWith('/admin/pedidos');
  const isKitchen = pathname.startsWith('/admin/cocina');
  const isWaiter  = pathname.startsWith('/admin/mesero');
  /* Las dos pantallas que dibujan el salón entero. Ahí la llamada de una
     mesa ya sale EN la mesa, con su botón «Atender»: la tarjeta flotante
     repetía el hecho y encima tapaba la comanda. */
  const isSalon   = isWaiter || pathname.startsWith('/admin/mesas');
  // Las pantallas táctiles con modo "pantalla completa" (ver toggleKiosk).
  const isCaja    = pathname.startsWith('/admin/caja');
  const kioskEligible = isKitchen || isWaiter || isCaja;
  /* El cable con la pantalla de dentro: el boton "Modo servicio" del
     panel de mesero enciende ESTE estado. Se memoriza para no re-montar
     todo el arbol de contenido en cada render del armazon. */
  const servicio = useMemo(
    () => ({ active: kiosk && kioskEligible, toggle: toggleKiosk, conPestanas: showTabs && !(kiosk && kioskEligible) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kiosk, kioskEligible, showTabs],
  );
  /* Los dos avisos que no se pueden perder, montados en las DOS ramas.
     Antes solo existían con el chrome del panel puesto: en pantalla completa
     —justo el modo en que la tablet se queda sola sobre el mostrador— el
     mesero dejaba de oír el chime de "llaman de la mesa 6" y no le entraba el
     aviso de pedido nuevo. Se notó al darle al modo servicio un botón propio
     dentro de Tomar pedidos: hacerlo fácil de alcanzar convertía un rincón
     olvidado en el sitio donde más falta hacen. */
  /* Y montados en UN solo sitio de la pantalla. Antes las llamadas de mesa
     salían abajo a la izquierda y los pedidos nuevos abajo a la derecha, de
     dos componentes distintos: en el teléfono los dos juntos cubrían unos
     300 px por encima de la comanda, y decían lo que las fichas de arriba
     ya estaban diciendo.

     `showCards` es lo que los calla donde el hecho ya está en pantalla. No
     se desmontan: cada uno es la ÚNICA fuente de su sonido, así que
     esconderlos quitándolos del árbol dejaría al mesero sin chime — que es
     justo lo contrario de lo que se busca. */
  const avisosFlotantes = (
    <div className="adm-float-alert" data-side="right">
      {!preview && restaurantId && ordersEnabled && (
        /* Alerta de pedido nuevo, visible en TODO el panel (no solo en
           /admin/pedidos) y persistente hasta que alguien la atienda. Es
           además la ÚNICA fuente del sonido de pedido: orders-panel y
           notifications.tsx ya no suenan por su cuenta, así que no pueden
           encimarse dos chimes por el mismo pedido. Solo se mutea en cocina,
           que tiene su propio aviso (kitchen-display.tsx). */
        <NewOrdersAlert restaurantId={restaurantId} muteChime={isKitchen} showCards={!isLive && !isKitchen} resumida={isSalon} />
      )}
      {/* Pasa a cocina los pedidos programados que ya llegaron a su hora (209). */}
      {!preview && restaurantId && <LiberadorProgramados />}
      {!preview && restaurantId && llamadaMeseroActive && (
        /* OJO: a diferencia de AdminNotifications, ninguna pantalla
           (orders-panel, kitchen-display) reproduce sonido de llamada al
           mesero por su cuenta — WaiterCallsAlert es la ÚNICA fuente del chime
           (ver su comentario de cabecera). Silenciarlo también en isLive
           dejaba la alerta muda justamente en /admin/pedidos, la pantalla
           donde el staff pasa más tiempo. Solo se mutea en modo cocina (por
           diseño: ver notifications.tsx). */
        <WaiterCallsAlert restaurantId={restaurantId} muteChime={isKitchen} showCards={!isSalon} resumida={isLive || isKitchen} />
      )}
    </div>
  );

  const initial = restaurantName.trim().charAt(0).toUpperCase() || '·';

  if (kiosk && kioskEligible) {
    return (
      <ToastProvider>
        <div className="admin-kiosk" style={{ position: 'fixed', inset: 0, background: 'var(--brand-bg)', zIndex: 0 }}>
          {/* La barra del modo servicio (lienzo `diseno-pedidos-mesas/PC.dc.html`).
              Antes aquí no había nada y el contenido arrancaba pegado al canto de
              la pantalla, con una «X» flotante como única salida — montada encima
              de los botones de la barra del panel. Cuatro cosas y ninguna más: de
              quién es la pantalla, en qué modo está, qué hora es y cómo se sale. */}
          {franja}
          <div className="wp-servicebar">
            <span style={{
              display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 'var(--radius-sm)', flexShrink: 0,
              background: 'color-mix(in srgb, var(--u-text) 8%, transparent)', color: 'var(--u-text-2)',
            }}>
              <Icon name="monitor" size={14} />
            </span>
            <span className="wp-servicebar-name">{restaurantName}</span>
            <span className="wp-servicebar-mode">Modo servicio</span>
            <span style={{ flex: 1 }} />
            <ServiceClock />
            <button
              type="button"
              onClick={toggleKiosk}
              title="Salir del modo servicio"
              className="press"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0,
                height: 32, padding: '0 11px', borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                border: '1px solid var(--adm-border-2)', background: 'none',
                color: 'var(--u-text-2)', fontSize: 13, fontWeight: 500,
              }}
            >
              <Icon name="x" size={14} />
              <span>Salir</span>
              <kbd className="wp-key">Esc</kbd>
            </button>
          </div>
          <div className="admin-kiosk-body">
            <Suspense fallback={null}><AvisoAparatoListo uso={usoAparato} /></Suspense>
            <ServiceModeContext.Provider value={servicio}>{children}</ServiceModeContext.Provider>
          </div>
          {!preview && !franja && <LoginWelcomeToast restaurantName={restaurantName} userName={userName} roleLabel={roleLabel} />}
          {avisosFlotantes}
        </div>
        <Toaster />
      </ToastProvider>
    );
  }

  /** Un destino de la barra lateral. Seis en total, sin candados: lo que el
   *  plan no incluye se enseña dentro de su sección, no aquí. */
  function renderGroup(g: NavGroup) {
    const active = activeGroup?.key === g.key;
    /* Un solo sitio marcado en la barra del TELÉFONO. En `/admin/mesero` el
       grupo activo es "Pedidos" (ahí vive esa pantalla), pero allí quien
       marca es el botón central: dejar los dos en acento decía "estás en dos
       sitios". Lo cede solo por CSS y solo donde el botón existe (≤820 px):
       antes se quitaba aquí, en el marcado, y en la barra lateral —donde no
       hay botón— Tomar pedidos se quedaba sin ningún destino marcado. */
    const cede = active && conBoton && enTomarPedido && g.key === 'pedidos';
    // Una sección de una sola pantalla se llama como ella («Caja», no «Negocio»).
    const d = destinoDeGrupo(g, conBoton);
    // En el teléfono, lo que está en «Más» no se pinta en la barra.
    const clase = barra.mas.some((m) => m.key === g.key) ? ' nav-en-mas' : '';
    if (preview) {
      return (
        <div key={g.key} className={`admin-navlink${clase}`} data-active={active ? '1' : '0'} data-tour-step={g.key} style={{ cursor: 'default' }}>
          <Icon name={d.icon} size={18} />
          <span className="nav-label">{d.label}</span>
        </div>
      );
    }
    return (
      <Link key={g.key} href={enlace(g.href)} className={`admin-navlink press${clase}`} data-active={active ? '1' : '0'} data-cede={cede ? '1' : undefined} aria-current={active && !cede ? 'page' : undefined} data-tour-step={g.key}>
        <Icon name={d.icon} size={18} />
        <span className="nav-label">{d.label}</span>
        <NavPending />
      </Link>
    );
  }

  /** Un destino del modo «trabajo»: una pantalla con su nombre. */
  function renderDestino(d: DestinoBarra, clase = '') {
    const active = activoBarra === d.key;
    return (
      <Link key={d.key} href={enlace(d.href)} className={`admin-navlink press${clase}`} data-active={active ? '1' : '0'} aria-current={active ? 'page' : undefined} data-tour-step={d.tour}>
        <Icon name={d.icon} size={18} />
        <span className="nav-label">{d.label}</span>
        <NavPending />
      </Link>
    );
  }

  /** «Más»: una casilla de la barra del teléfono, marcada si la pantalla
   *  abierta vive dentro. En la PC no existe: la barra lateral tiene sitio. */
  function renderMas() {
    if (barra.mas.length === 0 || preview) return null;
    return (
      <button
        key="mas"
        type="button"
        className="admin-navlink admin-navmas press"
        data-active={enMas ? '1' : '0'}
        aria-haspopup="dialog"
        aria-expanded={hojaMas}
        data-tour-step="mas"
        data-tour-alt={barra.mas.map((m) => m.tour).filter(Boolean).join(' ')}
        onClick={() => setHojaMas(true)}
      >
        <Icon name="more" size={18} />
        <span className="nav-label">Más</span>
      </button>
    );
  }

  /** Los destinos de la barra, con el botón en el centro real. */
  function renderBarra() {
    if (barra.modo === 'secciones') {
      let vistos = 0;
      const nodos: React.ReactNode[] = [];
      for (const g of groups) {
        const enLaBarra = !barra.mas.some((m) => m.key === g.key);
        if (enLaBarra && vistos === barra.botonEn) nodos.push(renderTomarPedido());
        nodos.push(renderGroup(g));
        if (enLaBarra) vistos += 1;
      }
      if (barra.botonEn === vistos) nodos.push(renderTomarPedido());
      nodos.push(renderMas());
      return nodos;
    }
    /* Modo «trabajo». En la PC el botón no se pinta (es del teléfono), así
       que Tomar pedido va como un destino más, en el mismo sitio. */
    const tomar = conBoton ? [
      renderTomarPedido(),
      <Link key="tomar-pc" href={enlace('/admin/mesero')} className="admin-navlink press nav-solo-pc" data-active={enTomarPedido ? '1' : '0'} aria-current={enTomarPedido ? 'page' : undefined}>
        <Icon name="plus" size={18} />
        <span className="nav-label">Tomar pedido</span>
      </Link>,
    ] : [];
    const nodos: React.ReactNode[] = [];
    barra.principales.forEach((d, i) => {
      if (i === barra.botonEn) nodos.push(...tomar);
      nodos.push(renderDestino(d));
    });
    if (barra.botonEn === barra.principales.length) nodos.push(...tomar);
    nodos.push(renderMas());
    if (barra.mas.length > 0) {
      nodos.push(<span key="tambien" className="admin-nav-tambien nav-solo-pc" aria-hidden>También</span>);
      for (const d of barra.mas) nodos.push(renderDestino(d, ' nav-solo-pc'));
    }
    return nodos;
  }

  /** El botón central. Su ranura vive DENTRO de la barra, en el centro
   *  real de las casillas (`botonEn` de `barraMovil`): con el dueño,
   *  Hoy · Pedidos · [botón] · Menú · Más. */
  function renderTomarPedido() {
    return (
      <Link
        key="tomar-pedido"
        href={enlace('/admin/mesero')}
        className="admin-fab press"
        data-active={enTomarPedido ? '1' : '0'}
        aria-current={enTomarPedido ? 'page' : undefined}
        aria-label="Tomar un pedido"
        title="Tomar un pedido"
      >
        <span className="admin-fab-dot" aria-hidden>
          <Icon name="plus" size={26} strokeWidth={2.4} />
        </span>
        {/* El mismo icono, del tamaño de los demás destinos. Solo se ve
            cuando el círculo se aparta por una barra pegada abajo: sin él
            la ranura se quedaba con la etiqueta suelta y media casilla
            vacía. Ver `.admin-fab-flat` en globals.css. */}
        <span className="admin-fab-flat" aria-hidden>
          <Icon name="plus" size={18} />
        </span>
        {/* "Tomar pedido", no "Pedido": el destino de al lado se llama
            "Pedidos" y a 10 px, uno al lado del otro, la única diferencia
            era una ese. El verbo dice además que esto se toca para HACER
            algo, no para ir a alguna parte. */}
        <span className="nav-label">Tomar pedido</span>
      </Link>
    );
  }

  return (
    <ToastProvider>
    <div className="admin-shell" data-sin-barra={sinBarra ? '1' : undefined} data-barra={plegada ? 'plegada' : undefined}>
      <OfflineSupport />
      <aside
        className="admin-sidebar"
        ref={barraRef}
        onPointerOver={(e) => { if (e.pointerType === 'mouse') mostrarEtiqueta(e.target); }}
        onPointerLeave={() => setEtiquetaBarra(null)}
        onFocus={(e) => mostrarEtiqueta(e.target)}
        onBlur={() => setEtiquetaBarra(null)}
      >
        {(() => {
          const brandInner = (
            <>
              <div style={{ width: 42, height: 42, borderRadius: 'calc(12px * var(--admin-panel-radius, 1))', background: logoUrl && logoBg ? logoBg : 'var(--adm-card, color-mix(in srgb, var(--u-text) 6%, transparent))', display: 'grid', placeItems: 'center', border: '1px solid var(--u-hair)', boxShadow: 'var(--adm-shadow-xs, none)', overflow: 'hidden', flexShrink: 0 }}>
                {logoUrl ? (
                  <AssetImage src={logoUrl} alt={restaurantName} width={42} height={42} loading="eager" style={{ objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color: 'var(--u-text)' }}>{initial}</span>
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 14, color: 'var(--u-text)', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{restaurantName}</div>
                <div className="t-kicker" style={{ fontSize: 11, marginTop: 3 }}>Panel{zone ? ` · ${zone}` : ''}</div>
              </div>
            </>
          );
          // display/align/gap viven en `.admin-brand` (globals.css): en móvil la
          // barra lateral se apaga entera y un display en línea lo impediría.
          const brandStyle = {} as const;
          // Fuera de preview la marca es un enlace al Inicio del panel (logo → home).
          return preview ? (
            <div className="admin-brand" style={brandStyle}>{brandInner}</div>
          ) : (
            <Link href={enlace('/admin')} className="admin-brand press" style={{ ...brandStyle, textDecoration: 'none', color: 'inherit' }} title={plegada ? undefined : 'Ir al inicio'} data-etiqueta={`${restaurantName} · Ir al inicio`}>{brandInner}</Link>
          );
        })()}

        {/* Plegar o abrir la barra (solo PC y tableta; en el teléfono la
            barra es la de abajo y este botón no se pinta). */}
        {!preview && (
          <button
            type="button"
            className="admin-barra-plegar press"
            onClick={alternarBarra}
            aria-expanded={!plegada}
            aria-label={plegada ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
            title={plegada ? undefined : `Ocultar barra (${preferencias.teclaMod}+B)`}
            data-etiqueta={`Mostrar barra (${preferencias.teclaMod}+B)`}
          >
            <Icon name="sidebar" size={18} />
          </button>
        )}

        {/* Buscar: con seis destinos y treinta pantallas, escribir el nombre es
            más rápido que recordar en qué sección quedó. Se abre también con
            ⌘K / Ctrl+K desde cualquier pantalla (ver command-search.tsx). */}
        {!preview && (
          <button
            type="button"
            className="admin-search press"
            onClick={() => window.dispatchEvent(new Event('admin:search'))}
            title={plegada ? undefined : 'Buscar en el panel (Ctrl+K)'}
            data-etiqueta={`Buscar (${preferencias.teclaMod} K)`}
          >
            <Icon name="search" size={15} />
            <span className="admin-search-label">Buscar</span>
            <kbd className="admin-search-kbd">Ctrl K</kbd>
          </button>
        )}

        {/* Nav: seis destinos. En escritorio es la barra lateral; en móvil la
            misma lista se convierte en la barra inferior fija (ver globals.css).
            Ya no hay secciones plegables: con seis ítems no hay nada que plegar. */}
        <nav className="admin-nav" data-tour-step="nav">
          {renderBarra()}
        </nav>

        {/* Plan badge — link to /admin/suscripcion, hides its label on mobile bottom bar */}
        {planActual && !preview && (
          <Link
            href={enlace('/admin/suscripcion')}
            className="admin-navlink admin-navplan press"
            data-active="0"
            style={{ gap: 8, marginBottom: 4 }}
          >
            <Badge
              variant="neutral"
              className="nav-label justify-start border-none bg-transparent px-0 py-0 text-[12px] font-semibold text-[var(--u-text-2)]"
            >
              <span
                style={{
                  width: 8, height: 8, borderRadius: 'var(--radius-full)', flexShrink: 0,
                  background: PLAN_COLORS[planActual] ?? PLAN_COLORS.BASICO,
                  boxShadow: `0 0 0 3px color-mix(in srgb, ${PLAN_COLORS[planActual] ?? PLAN_COLORS.BASICO} 18%, transparent)`,
                }}
              />
              Plan {PLAN_NAMES[planActual] ?? planActual}
            </Badge>
          </Link>
        )}

        {/* Cambiar de restaurante. Solo aparece con más de uno: al que tiene
            uno solo no se le enseña un selector que nunca va a usar. */}
        {!preview && hasMultipleRestaurants && (
          <a
            href="/mi-cuenta"
            className="press glass-quiet admin-switch-restaurant"
            style={{ borderRadius: 'var(--radius-lg)', padding: '10px 12px', marginBottom: 8, textDecoration: 'none' }}
          >
            <Icon name="grid" size={15} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600, color: 'var(--u-text-2)' }}>
              Cambiar de restaurante
            </span>
            <Icon name="chevronRight" size={14} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
          </a>
        )}

        {/* Ficha 2.6: para qué es este aparato. Solo quien maneja el personal. */}
        {puedeCambiarAparato && (
          <button
            type="button"
            onClick={() => setHojaAparato(true)}
            className="press glass-quiet admin-switch-restaurant"
            style={{ borderRadius: 'var(--radius-lg)', padding: '10px 12px', marginBottom: 8, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', font: 'inherit' }}
          >
            <Icon name="monitor" size={15} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600, color: 'var(--u-text-2)' }}>
              Este aparato · {usoAparato ? USOS[usoAparato].label : 'Panel completo'}
            </span>
            <Icon name="chevronRight" size={14} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
          </button>
        )}

        {bloqueoActivo && !preview && (
          <button
            type="button"
            onClick={bloquearAhora}
            className="press glass-quiet admin-switch-restaurant"
            style={{ borderRadius: 'var(--radius-lg)', padding: '10px 12px', marginBottom: 8, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', font: 'inherit' }}
          >
            <Icon name="lock" size={15} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600, color: 'var(--u-text-2)' }}>
              Bloquear ahora
            </span>
          </button>
        )}

        <div className="glass-quiet admin-usercard" style={{ borderRadius: 'var(--radius-lg)', padding: 12 }}>
          <div className="admin-usericon" data-etiqueta={roleLabel} style={{ width: 34, height: 34, borderRadius: 'var(--radius-full)', background: 'color-mix(in srgb, var(--u-text) 10%, transparent)', display: 'grid', placeItems: 'center', color: 'var(--u-text)', flexShrink: 0 }}>
            <Icon name="user" size={17} />
          </div>
          <div className="admin-usermeta" style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--u-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {roleLabel}
            </div>
            {/* Con PIN no hay contraseña que cambiar (la lleva el dueño). */}
            {preview || isOperatorSession ? (
              <div style={{ fontSize: 11, color: 'var(--u-text-3)' }}>{preview ? 'Vista previa' : 'Sesión activa'}</div>
            ) : (
              <a href="/mi-cuenta/seguridad" style={{ fontSize: 11, color: 'var(--u-text-3)', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                Mi contraseña
              </a>
            )}
          </div>
          {!preview && <LogoutButton isOperatorSession={isOperatorSession} />}
        </div>
      </aside>
      {etiquetaBarra && createPortal(
        <span className="admin-barra-etiqueta" role="tooltip" style={{ top: etiquetaBarra.top, left: etiquetaBarra.left }}>
          {etiquetaBarra.texto}
        </span>,
        document.body,
      )}

      <div className="admin-main">
        {franja}
        <div className="admin-topbar" data-pedidos={enPedidos ? '1' : undefined}>
          <h1 className="t-display" style={{ flex: enPedidos ? '0 1 auto' : 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</h1>
          {enPedidos && <PestanasDePedidos group={activeGroup} pathname={pathname} preview={preview} />}
          {/* Ayuda, instalar y tema: en escritorio viven aquí; en el teléfono
              caben tres cosas en la barra de título y no cinco, así que se
              recogen en el menú "⋯" (ver .adm-desk-only en globals.css). */}
          <div className="adm-desk-only">
            {!preview && helpSection && <HelpButton section={helpSection} />}
            {!preview && <AdminInstallPrompt />}
          </div>
          {/* Solo escritorio: en el teléfono no hay «pantalla completa» que
              valga y el botón le robaba el sitio al título («Tomar pedid…»). */}
          {!preview && kioskEligible && (
            <span className="adm-desk-only"><button
              type="button"
              onClick={toggleKiosk}
              title="Pantalla completa"
              aria-label="Pantalla completa"
              className="glass-quiet press"
              style={{ width: 42, height: 42, borderRadius: 'calc(12px * var(--admin-panel-radius, 1))', border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center', color: 'var(--u-text)', boxShadow: 'var(--adm-shadow-xs, none)' }}
            >
              <Icon name="grid" size={18} />
            </button></span>
          )}
          {!preview && <span className="adm-desk-only"><AdminThemeToggle /></span>}
          {!preview && restaurantId && ordersEnabled ? (
            <AdminNotifications
              restaurantId={restaurantId}
              kitchenMode={isKitchen}
              conMesa={llamadaMeseroActive}
              conCocina={rutasPermitidas.has('/admin/cocina')}
            />
          ) : (
            <span className="glass-quiet adm-desk-only" style={{ width: 42, height: 42, borderRadius: 'calc(12px * var(--admin-panel-radius, 1))', display: 'grid', placeItems: 'center', color: 'var(--u-text)', boxShadow: 'var(--adm-shadow-xs, none)' }}>
              <Icon name="bell" size={19} />
            </span>
          )}
          {enPedidos && conBoton && !isWaiter && !isKitchen && <span className="adm-desk-only"><BotonTomarPedido /></span>}
          {/* Solo móvil: recoge lo que en escritorio está repartido entre la
              barra lateral (buscar, plan, cambiar de restaurante, sesión) y
              esta misma barra (ayuda, tema). */}
          {!preview && (
            <AdminMoreMenu
              restaurantName={restaurantName}
              roleLabel={roleLabel}
              planLabel={planActual ? (PLAN_NAMES[planActual] ?? planActual) : null}
              planColor={planActual ? (PLAN_COLORS[planActual] ?? PLAN_COLORS.BASICO) : undefined}
              hasMultipleRestaurants={hasMultipleRestaurants}
              helpSection={helpSection}
              isOperatorSession={isOperatorSession}
              bloqueoActivo={bloqueoActivo}
              aparato={puedeCambiarAparato ? (usoAparato ? USOS[usoAparato].label : 'Panel completo') : null}
              onAparato={() => setHojaAparato(true)}
            />
          )}
        </div>
        {activeGroup && showSubbar && (
          <div className="admin-subbar">
            {backToIndex ? (
              <Link href={enlace(activeGroup.href)} className="admin-back press">
                <Icon name="chevronLeft" size={15} />
                {activeGroup.label}
              </Link>
            ) : (
              <SectionTabs group={activeGroup} pathname={pathname} preview={preview} />
            )}
          </div>
        )}
        <div className="admin-content">
          <Suspense fallback={null}><AvisoAparatoListo uso={usoAparato} /></Suspense>
          <ServiceModeContext.Provider value={servicio}>{children}</ServiceModeContext.Provider>
        </div>
      </div>
      {avisosFlotantes}
      {!preview && <CommandSearch groups={groups} />}
      {!preview && <InicioDelAparato uso={usoAparato} pathname={pathname} rutasPermitidas={rutasPermitidas} enlace={enlace} />}
      {hojaMas && (
        <HojaOperativa label="Más" className="hoja-mas" onClose={() => setHojaMas(false)} footer={null}>
          <button
            type="button"
            className="hoja-mas-buscar press"
            onClick={() => { setHojaMas(false); window.dispatchEvent(new Event('admin:search')); }}
          >
            <Icon name="search" size={18} />
            Buscar una pantalla o una tarea
          </button>
          <ul className="hoja-mas-lista">
            {barra.mas.map((d) => (
              <li key={d.key}>
                <Link href={enlace(d.href)} className="hoja-mas-fila press" aria-current={activoBarra === d.key ? 'page' : undefined} onClick={() => setHojaMas(false)}>
                  <span className="hoja-mas-icono" aria-hidden><Icon name={d.icon} size={18} /></span>
                  <span className="hoja-mas-texto">
                    <b>{d.label}</b>
                    {d.detalle && <span>{d.detalle}</span>}
                  </span>
                  <Icon name="chevronRight" size={16} className="hoja-mas-chev" />
                </Link>
              </li>
            ))}
          </ul>
        </HojaOperativa>
      )}
      {hojaAparato && restaurantId && (
        <HojaAparato restaurantId={restaurantId} uso={usoAparato} nombre={aparato?.nombre ?? null}
          enlace={enlace} onClose={() => setHojaAparato(false)} />
      )}
      {/* El tour enseña los seis destinos de la barra. Sin barra (el mesero
          puro) no hay nada que señalar: eran cinco pasos sobre Menú y
          Ajustes, pantallas que esa persona no puede abrir. Tampoco le sale
          al equipo de Leogin (`franja`): no es su primera vez, y le tapaba
          la salida. */}
      {!sinBarra && !franja && <WelcomeTour restaurantName={restaurantName} preview={preview} enEspera={tourEnEspera}
        practicaHref={barra.conBoton ? enlace('/admin/mesero/practica') : null} />}
      {!preview && <LoginWelcomeToast restaurantName={restaurantName} userName={userName} roleLabel={roleLabel} />}
      {/* Tours guiados del centro de ayuda ("Ver en mi panel") — el host vive
          aquí para sobrevivir a las navegaciones entre páginas del panel. */}
      {!preview && <GuidedTourHost />}
    </div>
    <Toaster />
    </ToastProvider>
  );
}

/* ── El reloj del modo servicio ────────────────────────────────
   Sale en el lienzo y no es adorno: una tablet a pantalla completa tapa el
   reloj del sistema, y la hora es lo primero que mira quien apunta "mesa 6,
   12:41" en la comanda o cierra el turno.

   Empieza vacío y se llena al montar, a propósito: el HTML del servidor no
   puede saber la hora del local sin desajustarse con el del navegador en el
   primer pintado. */
function ServiceClock() {
  const [hora, setHora] = useState('');
  useEffect(() => {
    const pinta = () => setHora(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    pinta();
    // Al filo del minuto y no cada segundo: el reloj enseña hh:mm, así que
    // sesenta repintados por minuto serían cincuenta y nueve de más.
    const id = setInterval(pinta, 15000);
    return () => clearInterval(id);
  }, []);
  return <span className="wp-servicebar-clock" suppressHydrationWarning>{hora}</span>;
}
