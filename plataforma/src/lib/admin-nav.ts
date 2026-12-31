import { PLANS, planPermiteTomarPedido, type PlanCode } from '@/lib/plans';
import { can, isMeseroOnly } from '@/lib/permissions';

/* ============================================================
   EL MENÚ DEL PANEL — modelo único (rediseño 2026-08-21, Fase 3)
   ------------------------------------------------------------
   Antes el menú se armaba dentro de shell.tsx: 35 destinos en tres
   grupos plegables ("Operación", "Negocio", "Cuenta"), con la barra
   lateral haciendo scroll y candados de venta mezclados con el
   trabajo del día.

   Ahora son SEIS destinos, agrupados por la pregunta que se está
   haciendo el dueño y no por el módulo que creó cada pantalla. Lo
   que antes era una entrada del menú ahora es una PESTAÑA dentro
   de su grupo.

   Clave: NINGUNA ruta se mueve. `/admin/cocina` sigue siendo
   `/admin/cocina`. La agrupación es un asunto de navegación, no de
   rutas, así que los marcadores del navegador, los enlaces de la
   app de escritorio, los tours guiados y los permisos siguen
   valiendo exactamente igual. Este archivo solo decide qué se
   enseña, dónde y en qué orden.

   Los candados: un ítem que el plan no incluye YA NO aparece en la
   barra lateral. Aparece como pestaña bloqueada dentro de su grupo,
   que es donde el dueño está buscando esa función y donde la frase
   "esto es lo que hace" tiene sentido. El menú es para trabajar.
   ============================================================ */

export interface NavItem {
  href: string;
  /** Nombre corto: es una pestaña dentro de un grupo, no un título. */
  label: string;
  /** Llave de permiso (ver ADMIN_SECTIONS en lib/permissions). */
  key: string;
  /** El plan no la incluye: se muestra con candado y lleva a la suscripción. */
  locked?: boolean;
  /** Se hace, no se visita: va como botón («Tomar pedido») y no como pestaña. */
  accion?: boolean;
}

export interface NavGroup {
  key: string;
  label: string;
  icon: string;
  /** A dónde va al tocar el grupo en la barra lateral. */
  href: string;
  /** Pestañas del grupo. Vacío = el grupo es un destino en sí (Hoy). */
  items: NavItem[];
  /**
   * El grupo tiene demasiadas pantallas para una fila de pestañas y usa
   * una portada con listas (Ajustes). Sus hijos muestran "volver" en vez
   * de la fila de pestañas.
   */
  index?: boolean;
}

export interface NavContext {
  role?: string | null;
  permissions?: string[] | null;
  /** Módulos activos del restaurante. */
  ordersEnabled: boolean;
  analiticaEnabled: boolean;
  inventarioEnabled: boolean;
  ingredientesEnabled: boolean;
  personalEnabled: boolean;
  finanzasEnabled: boolean;
  felActive: boolean;
  proveedoresActive: boolean;
  loyaltyActive: boolean;
  reservacionesActive: boolean;
  listaEsperaActive: boolean;
  encuestasActive: boolean;
  cuponesActive: boolean;
  dineInEnabled: boolean;
  /** «A domicilio» activo: da sitio a Repartidores. */
  deliveryEnabled?: boolean;
  /** La conexión con WhatsApp está activa en Leogin (hay clave del servidor). */
  whatsappReady?: boolean;
  planActual?: string | null;
  /** El dueño (o super admin) puede ver Personal. */
  showStaff: boolean;
  /** Vista previa del super admin: se enseña todo, sin navegar. */
  preview: boolean;
  /** Hay pantalla en la cocina (Ajustes › Pedidos y cobro). Ausente = sí. */
  cocinaConPantalla?: boolean;
}

/**
 * Un ítem que depende de un módulo (`enabled`) y además es exclusivo de un
 * plan superior (`inPlan`).
 *
 * · El plan NO la incluye  → se muestra bloqueada (candado, lleva a la
 *   suscripción). Hay algo que vender y la pantalla explica qué.
 * · El plan sí la incluye pero el módulo aún no está activo → se oculta.
 *   Ahí no hay nada que vender: está pendiente de activación por Leogin y
 *   un candado solo confundiría.
 */
function lockable(ctx: NavContext, enabled: boolean, inPlan: boolean, item: NavItem): NavItem[] {
  if (ctx.preview || enabled) return [item];
  if (!inPlan) return [{ ...item, locked: true }];
  return [];
}

/** Construye los seis grupos ya filtrados por módulos, plan y permisos. */
export function buildNav(ctx: NavContext): NavGroup[] {
  const on = (flag: boolean) => ctx.preview || flag;
  const plan = PLANS[(ctx.planActual ?? 'BASICO') as PlanCode] ?? PLANS.BASICO;

  const hasWaiterPanel = plan.hasWaiterPanel;
  // Mesas se habilita también si el restaurante ya tiene "comer en local"
  // activo (ESTANDAR puede elegirlo entre sus dos modos), no solo por plan.
  const mesasAccessible = hasWaiterPanel || ctx.dineInEnabled;
  // Quien vende solo en línea (pide pedidos, sin «comer en local» y sin un
  // plan con mesero: el Estándar de recoger + domicilio) no tiene salón. Ahí
  // Mesas, Tomar pedidos y Salón con candado no venden nada: le dicen que
  // Leogin es para otros (docs/planes/PLAN_PORTADA_Y_VENDE_EN_LINEA_2026-10-27.md).
  // Se ocultan. El Básico sin pedidos y quien sí tiene local los siguen viendo.
  const soloEnLinea = ctx.ordersEnabled && !ctx.dineInEnabled && !hasWaiterPanel;
  const salon = (enabled: boolean, inPlan: boolean, item: NavItem): NavItem[] =>
    soloEnLinea && !ctx.preview ? [] : lockable(ctx, enabled, inPlan, item);

  /* MESAS SE MIRA, TOMAR PEDIDO SE HACE (2026-12-22). «Mesas» abre el salón
     con quién te necesita; «Tomar pedido» es un botón: el «+» de la barra del
     teléfono y el de la barra de arriba en la PC. Quien puede tomar pedidos
     pero no ver el salón (un puesto a la medida) conserva la pestaña «Mesas»
     hacia Tomar pedido, que también lo dibuja. Sin Tomar pedido en el plan se
     queda a la vista con candado: eso sí se vende. */
  const rol = ctx.role ?? 'RESTAURANT_OWNER';
  const puedeServicio = ctx.preview || can(rol, ctx.permissions ?? null, 'servicio');
  // El mesero puro vive en Tomar pedido: el panel lo devuelve ahí.
  const veSalon = ctx.preview || (!isMeseroOnly(ctx.role, ctx.permissions) && can(rol, ctx.permissions ?? null, 'mesas'));
  const puedeTomar = planPermiteTomarPedido(ctx.planActual, rol);
  const pestanaSalon: NavItem[] = puedeTomar && puedeServicio && mesasAccessible
    ? salon(true, true, { href: '/admin/mesas', label: 'Mesas', key: 'mesas' }).flatMap((it) => (veSalon
      ? [it, { href: '/admin/mesero', label: 'Tomar pedido', key: 'servicio', accion: true }]
      : [{ href: '/admin/mesero', label: 'Mesas', key: 'servicio' }]))
    : [
        ...salon(mesasAccessible, mesasAccessible, { href: '/admin/mesas', label: 'Mesas', key: 'mesas' }),
        ...salon(puedeTomar, puedeTomar, { href: '/admin/mesero', label: 'Tomar pedido', key: 'servicio', accion: puedeTomar }),
      ];
  // Sin pantalla en la cocina, la pestaña Cocina no tiene a quién servir.
  const conCocina = ctx.preview || (plan.hasKitchen && ctx.cocinaConPantalla !== false);

  const groups: NavGroup[] = [
    {
      key: 'hoy',
      label: 'Hoy',
      icon: 'clock',
      href: '/admin',
      items: [],
    },
    {
      key: 'pedidos',
      label: 'Pedidos',
      icon: 'list',
      href: '/admin/pedidos',
      items: on(ctx.ordersEnabled)
        ? [
            /* «Ahora» y no «En vivo»: lo que está pasando, con los mismos
               nombres de etapa que Cocina (Nuevos · En cocina · Listos). */
            { href: '/admin/pedidos', label: 'Ahora', key: 'pedidos' },
            ...pestanaSalon,
            ...(conCocina ? [{ href: '/admin/cocina', label: 'Cocina', key: 'cocina' }] : []),
          ]
        : [],
    },
    {
      key: 'menu',
      label: 'Menú',
      icon: 'menuAbierto',
      href: '/admin/menu',
      items: [
        { href: '/admin/menu', label: 'Platillos', key: 'catalogo' },
        { href: '/admin/categorias', label: 'Categorías', key: 'categorias' },
        { href: '/admin/encargos', label: 'Encargos', key: 'catalogo' },
        ...(on(ctx.ingredientesEnabled) ? [{ href: '/admin/ingredientes', label: 'Ingredientes', key: 'ingredientes' }] : []),
        ...lockable(ctx, ctx.inventarioEnabled, plan.hasProductInventory, { href: '/admin/inventario', label: 'Inventario', key: 'inventario' }),
        /* Compras (lista de compras, 2026-12-07) vive con los insumos y toma
           el lugar de Proveedores: los proveedores y las órdenes pasan a su
           «⋯». Sin Ingredientes encendido, Proveedores sigue como estaba. */
        ...(on(ctx.ingredientesEnabled)
          ? [{ href: '/admin/compras', label: 'Compras', key: 'proveedores' }]
          : on(ctx.proveedoresActive) ? [{ href: '/admin/proveedores', label: 'Proveedores', key: 'proveedores' }] : []),
      ],
    },
    {
      key: 'clientes',
      label: 'Clientes',
      icon: 'users',
      href: '/admin/clientes',
      items: [
        ...(on(ctx.ordersEnabled) ? [{ href: '/admin/clientes', label: 'Clientes', key: 'clientes' }] : []),
        /* Atrae clientes vivía en Ajustes (2026-12-07), enterrado entre la
           copia de datos y la suscripción. Es lo que trae gente al local:
           su sitio es Clientes (2026-12-08, pedido del dueño). Conserva la
           llave 'qr' para no tocar permisos. */
        { href: '/admin/qr', label: 'Atrae clientes', key: 'qr' },
        ...(on(ctx.loyaltyActive) ? [{ href: '/admin/lealtad', label: 'Lealtad', key: 'loyalty' }] : []),
        ...(on(ctx.cuponesActive) ? [{ href: '/admin/cupones', label: 'Cupones', key: 'cupones' }] : []),
        ...(on(ctx.encuestasActive) ? [{ href: '/admin/encuestas', label: 'Encuestas', key: 'encuestas' }] : []),
        ...(on(ctx.reservacionesActive) ? [{ href: '/admin/reservaciones', label: 'Reservaciones', key: 'lista_espera' }] : []),
        ...(on(ctx.listaEsperaActive) ? [{ href: '/admin/lista-espera', label: 'Lista de espera', key: 'lista_espera' }] : []),
      ],
    },
    {
      key: 'negocio',
      label: 'Negocio',
      icon: 'chart',
      href: '/admin/metricas',
      items: [
        { href: '/admin/metricas', label: 'Resumen', key: 'metricas' },
        ...lockable(ctx, ctx.analiticaEnabled, plan.hasAnalytics, { href: '/admin/analitica', label: 'Analítica', key: 'analitica' }),
        ...lockable(ctx, ctx.finanzasEnabled, plan.hasFinance, { href: '/admin/finanzas', label: 'Finanzas', key: 'finanzas' }),
        /* Caja es pestaña propia desde el rediseño de 2026-09-01. El arqueo
           vivía al final del scroll de Finanzas, y cerrar caja no es un
           apéndice de un reporte: es la última tarea de todas las noches, la
           hace el cajero y no el dueño, y tiene su propio ritmo. Comparte la
           llave propia desde la 1.7: la ve quien tiene alguna tarea de Caja,
           sin que eso le enseñe las utilidades de Finanzas. */
        ...lockable(ctx, ctx.finanzasEnabled, plan.hasFinance, { href: '/admin/caja', label: 'Caja', key: 'caja' }),
        ...(on(ctx.felActive) ? [{ href: '/admin/facturacion', label: 'Facturación', key: 'fel' }] : []),
        // Apps de delivery (Canales, Fase 5A): deshabilitado, sigue en pruebas.
        /* "Copia de datos" ESTABA aquí y también en la portada de Ajustes, y
           esa duplicación se notaba: quien tocaba la fila de Ajustes aterrizaba
           en una pantalla titulada "Negocio", con la fila de pestañas de
           Negocio y sin el "volver a Ajustes" — había perdido su sitio sin
           haber ido a ninguna parte. Vive en Ajustes, que es donde encaja: las
           pestañas de Negocio son todas pantallas de NÚMEROS, y descargar tus
           datos no es un reporte, es algo de tu cuenta. */
      ],
    },
    {
      key: 'ajustes',
      label: 'Ajustes',
      icon: 'settings',
      href: '/admin/ajustes',
      index: true,
      items: [
        { href: '/admin/perfil', label: 'Perfil del negocio', key: 'perfil' },
        { href: '/admin/ajustes/restaurante', label: 'Horarios', key: 'ajustes' },
        /* Cómo está armado el salón: cuántas mesas, sus QR, el plano por
           niveles y la propina. Salió de Pedidos › Mesas en el rediseño de
           2026-08-26, donde ahora vive solo lo que ESTÁ PASANDO. Conserva la
           llave 'mesas' a propósito: quien podía configurar el salón sigue
           pudiendo, sin tocar el modelo de permisos. */
        ...salon(mesasAccessible, mesasAccessible, { href: '/admin/ajustes/salon', label: 'Salón', key: 'mesas' }),
        ...(on(ctx.ordersEnabled)
          ? [
              { href: '/admin/ajustes/entrega', label: 'Zona de entrega', key: 'ajustes' },
              { href: '/admin/ajustes/pedidos', label: 'Pedidos y cobro', key: 'ajustes' },
            ]
          : []),
        /* Repartidores y WhatsApp eran pantallas huérfanas: en ningún menú,
           sin «volver» y con la barra diciendo «Panel» (auditoría
           2026-10-02, N-02). Repartidores, si se entrega a domicilio;
           WhatsApp, solo cuando la conexión ya está activa en Leogin —
           antes no hay nada que configurar y la fila sería un callejón. */
        ...(on(!!ctx.ordersEnabled && !!ctx.deliveryEnabled)
          ? [{ href: '/admin/repartidores', label: 'Repartidores', key: 'repartidores' }]
          : []),
        ...(on(!!ctx.ordersEnabled && !!ctx.whatsappReady)
          ? [{ href: '/admin/whatsapp', label: 'WhatsApp', key: 'whatsapp' }]
          : []),
        { href: '/admin/personalizacion', label: 'Personalizar el sitio', key: 'personalizar' },
        ...(on(ctx.ordersEnabled) && plan.hasPrinting ? [{ href: '/admin/mi-pc', label: 'La PC del local', key: 'impresion' }] : []),
        ...(ctx.showStaff
          ? lockable(ctx, ctx.personalEnabled, plan.hasTeam, { href: '/admin/personal', label: 'Personal y permisos', key: 'personal' })
          : []),
        { href: '/admin/suscripcion', label: 'Mi suscripción', key: 'suscripcion' },
        ...(ctx.showStaff ? [{ href: '/admin/modulos', label: 'Funciones', key: 'modulos' }] : []),
        { href: '/admin/respaldo', label: 'Exportar tus datos', key: 'respaldo' },
        { href: '/admin/ayuda', label: 'Ayuda y tutoriales', key: 'ayuda' },
      ],
    },
  ];

  /* 'hoy' es la portada: la ve cualquiera que pueda entrar al panel. El
     "mesero puro" NO puede —el layout del panel lo devuelve a Tomar pedidos—,
     así que para él «Hoy» era un botón que rebotaba al mismo sitio que
     «Pedidos» (auditoría de navegación 2026-10-14). */
  const veHoy = !isMeseroOnly(ctx.role, ctx.permissions);

  // 'personal' es una capacidad desde la 1.7 (la da el puesto Encargado); un
  // encargado sólo reparte lo que él tiene y nunca «personal» (staff.ts).
  const allowed = (key: string) =>
    key === 'hoy' ? veHoy : can(ctx.role ?? 'RESTAURANT_OWNER', ctx.permissions ?? null, key);

  return groups
    .map((g) => ({ ...g, items: g.items.filter((it) => allowed(it.key)) }))
    // Un grupo sin pestañas visibles no se enseña. 'hoy' es la excepción: no
    // tiene pestañas por diseño, y depende solo de quién mira.
    .filter((g) => (g.key === 'hoy' ? allowed('hoy') : g.items.length > 0))
    // El grupo lleva a su primera pestaña disponible: si el plan de alguien no
    // incluye "En vivo", tocar "Pedidos" tiene que llevarlo a algo que sí ve.
    .map((g) => (g.items.length > 0 && !g.index ? { ...g, href: g.items[0].href } : g));
}

/**
 * Ruta activa. `/admin` (Hoy) es la raíz del panel: con la regla de prefijo
 * quedaría activa en TODAS las pantallas, así que exige coincidencia exacta.
 */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(href + '/');
}

/** El grupo al que pertenece la pantalla actual, o null si es ajena al menú. */
export function findGroup(groups: NavGroup[], pathname: string): NavGroup | null {
  // Se busca por la coincidencia MÁS LARGA: '/admin/ajustes/restaurante' tiene
  // que ganarle a '/admin/ajustes', y '/admin' solo gana en exacto.
  let best: { group: NavGroup; len: number } | null = null;
  for (const g of groups) {
    const candidates = g.items.length > 0 ? g.items.map((i) => i.href) : [g.href];
    if (g.index) candidates.push(g.href);
    // Proveedores se abre desde el «⋯» de Compras: sigue siendo de su grupo.
    if (candidates.includes('/admin/compras')) candidates.push('/admin/proveedores');
    // Mesas y Tomar pedido son del mismo grupo aunque a este puesto solo le
    // salga una de las dos en el menú.
    if (candidates.includes('/admin/mesero')) candidates.push('/admin/mesas');
    for (const href of candidates) {
      if (isActivePath(pathname, href) && (!best || href.length > best.len)) {
        best = { group: g, len: href.length };
      }
    }
  }
  return best?.group ?? null;
}

/* ── La barra de destinos del teléfono (ficha 2.11, D05) ─────────────
   Una sola regla: SI EL TRABAJO DE ALGUIEN CABE EN LA BARRA, LA BARRA ES SU
   TRABAJO; si no, van sus cuatro secciones más usadas y «Más».

   · Modo «trabajo» (caja, recepción, cocina, permisos a la medida): la
     barra nombra sus pantallas una por una —«Caja», «Mesas», «Espera»— en
     vez de las secciones del dueño. Antes la cajera llegaba a Caja tocando
     «Negocio» y recepción tenía su trabajo partido entre «Pedidos» y
     «Clientes».
   · Modo «secciones» (dueño, encargado): Hoy, Pedidos, el botón de tomar
     pedido y Menú; Clientes, Negocio y Ajustes van a «Más». Antes eran siete
     casillas de 47 px con letras de 10 px.

   «Más» vive DENTRO de la barra y se marca cuando la pantalla abierta está
   en él. Es lo que faltó el 2026-09-07, cuando Clientes y Negocio se
   mudaron al «⋯» de arriba y se revirtió: desaparecían sin rastro y la
   barra no marcaba nada estando en ellas.

   En la PC la barra lateral tiene sitio: el dueño conserva sus seis
   secciones y cada puesto ve la misma lista que en su teléfono, con lo de
   «Más» abajo, bajo «También». Maqueta aprobada:
   docs/diseno/MAQUETA_NAVEGACION_POR_ROL_2026-11-17.html. */

/** «Tomar pedidos»: es pestaña de Pedidos y, en el teléfono, el botón central. */
export const RUTA_TOMAR_PEDIDO = '/admin/mesero';

/** Casillas de la barra, contando el botón y «Más». */
const CASILLAS = 5;
/** Destinos principales, contando el botón (D05: máximo cuatro + «Más»). */
const PRINCIPALES = 4;

/** Nombre corto e icono de una pantalla cuando ocupa una casilla propia. */
const PANTALLA: Record<string, { label: string; icon: string }> = {
  '/admin/pedidos': { label: 'Pedidos', icon: 'receipt' },
  '/admin/cocina': { label: 'Cocina', icon: 'cocina' },
  '/admin/mesas': { label: 'Mesas', icon: 'mesa' },
  '/admin/reservaciones': { label: 'Reservas', icon: 'calendar' },
  '/admin/lista-espera': { label: 'Espera', icon: 'users' },
  '/admin/caja': { label: 'Caja', icon: 'caja' },
  '/admin/menu': { label: 'Platillos', icon: 'menuAbierto' },
  '/admin/encargos': { label: 'Encargos', icon: 'calendar' },
  '/admin/ajustes/salon': { label: 'Salón', icon: 'layout' },
  /* Un ícono por pantalla (auditoría 28-nov, UI-02 y UI-03): las que no
     estaban aquí tomaban el del grupo, y «Más» mostraba ocho engranes y
     la barra de Básico la misma bolsa en Platillos y Categorías. */
  '/admin/categorias': { label: 'Categorías', icon: 'tag' },
  '/admin/ingredientes': { label: 'Ingredientes', icon: 'vegetales' },
  '/admin/inventario': { label: 'Inventario', icon: 'box' },
  '/admin/proveedores': { label: 'Proveedores', icon: 'truck' },
  '/admin/compras': { label: 'Compras', icon: 'list' },
  '/admin/clientes': { label: 'Clientes', icon: 'users' },
  '/admin/lealtad': { label: 'Lealtad', icon: 'star' },
  '/admin/cupones': { label: 'Cupones', icon: 'percent' },
  '/admin/encuestas': { label: 'Encuestas', icon: 'smile' },
  '/admin/metricas': { label: 'Métricas', icon: 'chart' },
  '/admin/analitica': { label: 'Analítica', icon: 'chart' },
  '/admin/finanzas': { label: 'Finanzas', icon: 'wallet' },
  '/admin/facturacion': { label: 'Facturación', icon: 'nota' },
  '/admin/perfil': { label: 'Perfil', icon: 'user' },
  '/admin/ajustes/restaurante': { label: 'Horarios', icon: 'clock' },
  '/admin/ajustes/entrega': { label: 'Entrega', icon: 'mapPin' },
  '/admin/ajustes/pedidos': { label: 'Pedidos y cobro', icon: 'creditCard' },
  '/admin/repartidores': { label: 'Repartidores', icon: 'truck' },
  '/admin/whatsapp': { label: 'WhatsApp', icon: 'whatsapp' },
  '/admin/personalizacion': { label: 'Personalizar', icon: 'sparkle' },
  '/admin/qr': { label: 'Atrae clientes', icon: 'grid' },
  '/admin/mi-pc': { label: 'La PC del local', icon: 'monitor' },
  '/admin/personal': { label: 'Personal', icon: 'key' },
  '/admin/suscripcion': { label: 'Suscripción', icon: 'creditCard' },
  '/admin/modulos': { label: 'Funciones', icon: 'plug' },
  '/admin/respaldo': { label: 'Exportar', icon: 'download' },
  '/admin/ayuda': { label: 'Ayuda', icon: 'helpCircle' },
};

/** Cuando el lugar ya no alcanza para todos, gana lo que se usa más. */
const PRIORIDAD_DE_SECCION = ['hoy', 'pedidos', 'menu', 'negocio', 'clientes', 'ajustes'];

export interface DestinoBarra {
  /** Llave del grupo (modo secciones) o la ruta de la pantalla (modo trabajo). */
  key: string;
  label: string;
  icon: string;
  href: string;
  /** Rutas en las que este destino dice «aquí estás». */
  rutas: string[];
  /** Lo que trae dentro (filas de «Más»). */
  detalle?: string;
  /** Paso del tour guiado que lo señala (la llave del grupo). */
  tour?: string;
}

export interface BarraMovil {
  modo: 'secciones' | 'trabajo';
  /** Destinos a la vista, en orden. Sin el botón ni «Más». */
  principales: DestinoBarra[];
  /** Hay botón central de tomar pedido. */
  conBoton: boolean;
  /** Índice de `principales` delante del cual va el botón (-1 sin botón). */
  botonEn: number;
  /** Lo que va dentro de «Más» (vacío: no hay «Más»). */
  mas: DestinoBarra[];
  /** Un solo sitio no es navegación: el teléfono no pinta la barra. */
  sinBarra: boolean;
}

function frase(partes: string[]): string {
  const p = partes.map((t, i) => (i === 0 ? t : t.charAt(0).toLowerCase() + t.slice(1)));
  if (p.length <= 1) return p[0] ?? '';
  if (p.length > 4) return `${p.slice(0, 4).join(', ')} y más`;
  return `${p.slice(0, -1).join(', ')} y ${p.at(-1)}`;
}

function pantalla(item: NavItem, g: NavGroup): DestinoBarra {
  const p = PANTALLA[item.href] ?? { label: item.label, icon: g.icon };
  return { key: item.href, label: p.label, icon: p.icon, href: item.href, rutas: [item.href], tour: g.key };
}

/**
 * Un grupo como destino. Si enseña UNA sola pantalla se llama como ella
 * («Caja» y no «Negocio», «Cocina» y no «Pedidos»): una casilla dice lo
 * que abre.
 */
export function destinoDeGrupo(g: NavGroup, conBoton = false): DestinoBarra {
  const propias = g.items.filter((it) => !(conBoton && it.href === RUTA_TOMAR_PEDIDO));
  const rutas = g.items.length === 0 ? [g.href] : [...propias.map((it) => it.href), ...(g.index ? [g.href] : [])];
  if (g.items.length === 1 && !g.items[0].locked) {
    return { ...pantalla(g.items[0], g), key: g.key, href: g.href, rutas };
  }
  const resto = propias.filter((it) => !it.locked && it.label !== g.label).map((it) => it.label);
  return { key: g.key, label: g.label, icon: g.icon, href: g.href, rutas, detalle: frase(resto) || undefined, tour: g.key };
}

export function barraMovil(groups: NavGroup[], preview = false): BarraMovil {
  const conBoton = !preview && groups
    .some((g) => g.items.some((it) => it.href === RUTA_TOMAR_PEDIDO && !it.locked));
  const boton = conBoton ? 1 : 0;

  /* Las pantallas de trabajo: todo lo que no es configuración (Ajustes) ni
     la portada (Hoy), sin candados y sin la de tomar pedido (es el botón). */
  const trabajo = groups
    .filter((g) => g.key !== 'hoy' && !g.index)
    .flatMap((g) => g.items
      .filter((it) => !it.locked && it.href !== RUTA_TOMAR_PEDIDO)
      .map((it) => pantalla(it, g)));
  /* Quien no toma pedidos (recepción) mira Pedidos solo por los avisos: su
     trabajo es el salón, así que Pedidos va al final. */
  if (!conBoton) trabajo.sort((a, b) => Number(a.href === '/admin/pedidos') - Number(b.href === '/admin/pedidos'));

  let modo: BarraMovil['modo'];
  let principales: DestinoBarra[];
  let mas: DestinoBarra[];

  if (!preview && trabajo.length + boton <= PRINCIPALES) {
    modo = 'trabajo';
    const hoy = groups.filter((g) => g.key === 'hoy').map((g) => destinoDeGrupo(g));
    const config = groups.filter((g) => g.index)
      .flatMap((g) => g.items.filter((it) => !it.locked).map((it) => pantalla(it, g)));
    const extras = [...hoy, ...config];
    if (trabajo.length + boton + extras.length <= CASILLAS) {
      principales = [...hoy, ...trabajo, ...config];
      mas = [];
    } else {
      principales = trabajo;
      mas = extras;
    }
  } else {
    modo = 'secciones';
    const todos = groups.map((g) => ({ g, d: destinoDeGrupo(g, conBoton) }));
    if (groups.length + boton <= CASILLAS) {
      principales = todos.map((x) => x.d);
      mas = [];
    } else {
      const orden = (k: string) => {
        const i = PRIORIDAD_DE_SECCION.indexOf(k);
        return i < 0 ? PRIORIDAD_DE_SECCION.length : i;
      };
      const elegidos = new Set([...groups].sort((a, b) => orden(a.key) - orden(b.key))
        .slice(0, PRINCIPALES - boton).map((g) => g.key));
      principales = todos.filter((x) => elegidos.has(x.g.key)).map((x) => x.d);
      mas = todos.filter((x) => !elegidos.has(x.g.key)).map((x) => x.d);
    }
  }

  // El botón va en el centro real de las casillas.
  const casillas = principales.length + boton + (mas.length > 0 ? 1 : 0);
  const botonEn = conBoton ? Math.min(principales.length, Math.floor(casillas / 2)) : -1;
  const sitios = new Set([...principales, ...mas].map((d) => d.href));
  if (conBoton) sitios.add(RUTA_TOMAR_PEDIDO);
  return { modo, principales, conBoton, botonEn, mas, sinBarra: sitios.size < 2 };
}

/**
 * El destino que dice «aquí estás»: la coincidencia más larga entre todos.
 * Devuelve su `key`, o null si la pantalla no es de ninguno.
 */
export function destinoActivo(barra: BarraMovil, pathname: string): string | null {
  let mejor: { key: string; len: number } | null = null;
  for (const d of [...barra.principales, ...barra.mas]) {
    for (const r of d.rutas) {
      if (isActivePath(pathname, r) && (!mejor || r.length > mejor.len)) mejor = { key: d.key, len: r.length };
    }
  }
  return mejor?.key ?? null;
}

/* ── Qué sección exige cada pantalla (SEC-06) ──────────────────────────
   Los permisos por sección solo escondían ENLACES: quien tecleaba la
   dirección de una pantalla que no tiene (un mesero en /admin/finanzas)
   entraba igual. El layout del panel pregunta aquí qué sección exige la
   ruta y lo compara con `can()`.

   Sale del MISMO menú (`buildNav` con todo encendido), no de una copia:
   así la pantalla bloquea exactamente lo que el menú esconde, ni más ni
   menos, y una pantalla nueva en el menú queda protegida sin tocar nada. */

const TODO_ENCENDIDO: NavContext = {
  role: 'RESTAURANT_OWNER', permissions: null,
  ordersEnabled: true, analiticaEnabled: true, inventarioEnabled: true, ingredientesEnabled: true,
  personalEnabled: true, finanzasEnabled: true, felActive: true, proveedoresActive: true,
  loyaltyActive: true, reservacionesActive: true, listaEsperaActive: true, encuestasActive: true,
  cuponesActive: true, dineInEnabled: true, deliveryEnabled: true, whatsappReady: true,
  planActual: 'PREMIUM', showStaff: true, preview: true,
};

/* Pantallas reales que no tienen entrada propia en el menú (se llega desde
   otra). Sin esto quedaban sin candado: cualquiera del equipo abría
   Proveedores escribiendo la dirección (auditoría 2026-12-29). La prueba
   «toda página del panel…» obliga a decidir el caso de cada página nueva. */
const FUERA_DEL_MENU: { href: string; key: string }[] = [
  { href: '/admin/proveedores', key: 'proveedores' },
  { href: '/admin/tu-ano', key: 'metricas' },
];

let rutasConSeccion: { href: string; key: string }[] | null = null;

/**
 * La sección que exige una ruta INTERNA del panel (`/admin/...`), o null si
 * no exige ninguna (Hoy, la portada de Ajustes, Ayuda, pantallas fuera del
 * menú). Gana la coincidencia más larga: `/admin/ajustes/salon` (mesas) le
 * gana a cualquier prefijo más corto.
 */
export function seccionDeRuta(pathname: string): string | null {
  rutasConSeccion ??= [
    ...buildNav(TODO_ENCENDIDO).flatMap((g) => g.items.map((i) => ({ href: i.href, key: i.key }))),
    ...FUERA_DEL_MENU,
  ];
  let mejor: { key: string; len: number } | null = null;
  for (const r of rutasConSeccion) {
    if (isActivePath(pathname, r.href) && (!mejor || r.href.length > mejor.len)) {
      mejor = { key: r.key, len: r.href.length };
    }
  }
  return mejor?.key ?? null;
}
