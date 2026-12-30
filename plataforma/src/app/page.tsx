import type { Metadata } from 'next';
import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { BranchSelector, MenuShell, DemoOperativa, CartaNoCargo } from '@/components/islas-de-la-raiz';
import { getLocalEnPausa, getRestaurantBySlugCached } from '@/lib/db/restaurants';
import { getGroupBranches } from '@/lib/db/org-public';
import { getEstadosVigentesCached } from '@/lib/db/estados';
import { getEncargosCartaCached } from '@/lib/db/encargos';
import { getMenuDataCached, getMasPedidosSemanaCached, withStockLeft, LecturaMenuFallida, type MenuData } from '@/lib/db/menu';
import { buildThemeVars, formatPriceCarta } from '@/lib/theme/resolve';
import { getArchivoVitrinaCached, getVendidosDesdeCached, withStockTotal } from '@/lib/db/vitrina';
import { isVitrina, tiempoEstimado } from '@/lib/theme/defaults';
import { estadoEdicion } from '@/lib/vitrina/edicion';
import { resolveTheme } from '@/lib/theme/resolve';
import { applyTemplateToConfig, findTemplate } from '@/lib/theme/templates';
import { isOpenNow, minutosParaCerrar, nextOpenLabel, type HourExceptions, type WeeklyHours } from '@/lib/hours';
import { conPunto, fraseDeRegreso, pausaVigente } from '@/lib/pausa-pedidos';
import { isModuleActive } from '@/lib/modules';
import { DEMO_SLUG, rootDomainForUrls, isAdminSubdomain, isGroupSubdomain, subdomainUrl, marketingUrl } from '@/lib/tenant';
import { casoDemo, invitacionDemo, planDeLaDemo, platosDeDemo } from '@/lib/demo-operativa';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { DemoBar } from '@/components/pidelo/demo-bar';
import { MESA_DEMO } from '@/lib/pidelo';
import { currencyCodeFor, jsonLdScript, restaurantJsonLd } from '@/lib/seo/restaurant-jsonld';
import { DEMO_CATEGORIES, DEMO_PRODUCTS, DEMO_THEME } from '@/lib/demo-menu';
import { getPublicLoyaltyCached, type PublicReward } from '@/lib/db/loyalty';
import { PREMIOS_EJEMPLO } from '@/lib/ejemplos-rincon502';
import { puntosEnCartaEncendido, type ReglaPuntos } from '@/lib/puntos-platillo';
import { isGoogleAuthEnabled } from '@/lib/auth-config';
import { regaloEnCartaEncendido, type RegaloCarta } from '@/lib/regalo-carta';
import { resolverPlatillo, valorPlatillo } from '@/lib/menu/enlace-platillo';
import { leerCartel } from '@/lib/db/carteles';
import { esCodigo, estadoOferta, horaDe } from '@/lib/cartel';
import { hayPedidoEntreAmigos, tarjetaDeGrupo } from '@/lib/db/pedido-grupo';
import { conArticulo } from '@/lib/pedido-grupo';
import { platilloEstrella } from '@/lib/menu/estrella';
import { enlaceDeAlta, leerIntencion, type IntencionAlta } from '@/lib/alta';
import { PLANS, hasPlanFeature, orderTypesForPlan, planPriceLabel, tieneMostrador } from '@/lib/plans';
import { hasActiveCoupons } from '@/lib/db/cupones';
import { getDeliveryZones } from '@/lib/db/zones';
import { getAgentHubInfo } from '@/lib/print-agent';
import { anticipoDe, hayHorasProgramables } from '@/lib/programados';
import type { ProgramadosCheckout } from '@/components/checkout/cuando-pedido';
import type { PuntosAlPagar } from '@/components/checkout/puntos-al-pagar';
import type { CheckoutMenuData, RestaurantInfoData } from '@/lib/checkout-data';
import { metadataPortada } from '@/lib/seo/portada-metadata';

/* ── Metadata dinámica por restaurante ─────────────────────── */
/** `?platillo=` (CV-30): el código o el nombre legible (`doble-bacon`, F4-8);
    cualquier otra cosa se ignora. */
function platoDe(params: Record<string, string | string[] | undefined>): string | null {
  return valorPlatillo(params.platillo);
}

/** El cartel del enlace, una sola lectura para la vista previa y la carta. */
const cartelDe = cache((restaurantId: string, codigo: string) => leerCartel(restaurantId, codigo).catch(() => null));
const ahoraMs = () => Date.now();

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const slug = (await headers()).get('x-tenant-slug');

  if (!slug) return metadataPortada();

  if (slug === DEMO_SLUG) {
    /* La demo es un restaurante de mentira: en un buscador competiría con la
       portada y confundiría a quien busca «Rincón 502». Se sigue pudiendo
       enlazar y compartir; solo no se indexa (auditoría 2026-11-23, WEB-07). */
    return {
      title: 'Rincón 502 · Demo de Leogin',
      description: 'Así se ve un restaurante con Leogin: el menú de Rincón 502, nuestro restaurante de ejemplo.',
      robots: { index: false, follow: true },
    };
  }

  const data = await getRestaurantBySlugCached(slug);
  if (!data) {
    // ¿Es el link público de un grupo? (grupo-slug.dominio → selector)
    const group = await getGroupBranches(slug);
    if (group) {
      return {
        title: `${group.name} — Pide en línea`,
        description: `Elige tu sucursal de ${group.name} y pide en línea.`,
        robots: { index: false, follow: false },
      };
    }
    return { title: (await getLocalEnPausa(slug).catch(() => null))?.nombre ?? 'Restaurante no encontrado' };
  }

  const name = data.restaurant.name;
  const description = data.restaurant.tagline ?? `Menú en línea de ${name}`;
  /* Con el primer dominio raíz, no con la variable cruda: trae varios
     separados por coma y la vista previa salía con `og:url`
     «https://slug.distleogin.com,leogin.online» (auditoría 2026-11-23,
     WEB-06). */
  const menuUrl = subdomainUrl(slug);
  // pwaIconUrl tiene prioridad para favicon; si no hay, usa el logo de portada.
  const favicon = data.resolved.config.pwaIconUrl ?? data.resolved.config.logoUrl;
  const logo = data.resolved.config.logoUrl;
  const ogTarjeta = `${subdomainUrl(slug)}/api/og/${encodeURIComponent(slug)}`;

  /* El enlace de un platillo (CV-30) se presenta como ESE platillo: su
     nombre, su precio y su foto en la vista previa de WhatsApp o Facebook. */
  const busqueda = await searchParams;

  /* El enlace de un pedido entre amigos (223): en el chat dice de quién es y
     hasta qué hora se puede agregar. */
  const grupo = busqueda.g ? await tarjetaDeGrupo(data.restaurant.id, busqueda.g).catch(() => null) : null;
  if (grupo) {
    const titulo = `Pedido de ${grupo.anfitrion} en ${name}`;
    const desc = `Agrega lo tuyo antes de ${conArticulo(grupo.cierraAt, data.restaurant.timezone || 'America/Guatemala')}`;
    const img = `${ogTarjeta}?g=${busqueda.g}`;
    return {
      title: titulo,
      description: desc,
      icons: favicon ? { icon: favicon, apple: favicon } : undefined,
      openGraph: {
        title: titulo, description: desc, url: `${menuUrl}/?g=${busqueda.g}`,
        siteName: name, locale: 'es_GT', type: 'website',
        images: [{ url: img, width: 1200, height: 630, type: 'image/jpeg', alt: titulo }],
      },
      twitter: { card: 'summary_large_image', title: titulo, description: desc, images: [img] },
      robots: { index: false, follow: false },
    };
  }

  const platoId = platoDe(busqueda);
  if (platoId) {
    const menu = await getMenuDataCached(data.restaurant.id).catch(() => null);
    const plato = resolverPlatillo(platoId, menu?.products ?? []);
    if (plato) {
      /* Con el enlace de un cartel que lleva oferta, la vista previa dice ese
         precio y hasta qué hora, no el normal (migración 221). */
      const codigo = esCodigo(busqueda.c) ? busqueda.c : null;
      const oferta = codigo ? (await cartelDe(data.restaurant.id, codigo))?.oferta : null;
      const vale = oferta && oferta.productId === plato.id && estadoOferta(oferta, ahoraMs()) !== 'terminada' ? oferta : null;
      const zona = data.restaurant.timezone || 'America/Guatemala';
      const precio = formatPriceCarta(vale ? vale.precio : Number(plato.price), data.resolved.config);
      const titulo = vale
        ? `${plato.name} a ${precio}, hoy de ${horaDe(vale.desde, zona)} a ${horaDe(vale.hasta, zona)} — ${name}`
        : `${plato.name} · ${precio} — ${name}`;
      const desc = plato.description || `Pídelo en línea en ${name}.`;
      const img = `${ogTarjeta}?platillo=${platoId}${vale ? `&c=${codigo}` : ''}`;
      return {
        title: titulo,
        description: desc,
        icons: favicon ? { icon: favicon, apple: favicon } : undefined,
        openGraph: {
          title: titulo, description: desc, url: `${menuUrl}/?platillo=${platoId}`,
          siteName: name, locale: 'es_GT', type: 'website',
          images: [{ url: img, width: 1200, height: 630, type: 'image/jpeg', alt: plato.name }],
        },
        twitter: { card: 'summary_large_image', title: titulo, description: desc, images: [img] },
        robots: { index: false, follow: false },
      };
    }
  }

  /* La tarjeta grande con la foto del platillo estrella vende más que el
     logo cuadrado (F4-9): con estrella va la tarjeta aunque haya logo. */
  const conEstrella = !!(await platilloEstrella(data.restaurant.id).catch(() => null));
  const usarTarjeta = !logo || conEstrella;
  return {
    title: `${name} — Menú`,
    description,
    alternates: { canonical: menuUrl },
    icons: favicon ? { icon: favicon, apple: favicon } : undefined,
    openGraph: {
      title: `${name} — Menú`,
      description,
      url: menuUrl,
      siteName: name,
      // es_GT como la portada de Leogin; antes decía es_MX (CAT-11).
      locale: 'es_GT',
      type: 'website',
      // Sin logo, una tarjeta con el nombre y la paleta (CV-04): un enlace
      // sin imagen en WhatsApp se ve como texto pelado.
      images: usarTarjeta ? [{ url: ogTarjeta, width: 1200, height: 630, type: 'image/jpeg', alt: name }] : [{ url: logo! }],
    },
    twitter: usarTarjeta
      ? { card: 'summary_large_image', title: `${name} — Menú`, description, images: [ogTarjeta] }
      : { card: 'summary', title: `${name} — Menú`, description },
    // Una carta de muestra no compite en buscadores con el restaurante de verdad (226).
    robots: { index: data.restaurant.es_muestra !== true, follow: false },
  };
}

/* ── Página principal ──────────────────────────────────────── */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [slug, params] = await Promise.all([
    headers().then((h) => h.get('x-tenant-slug')),
    searchParams,
  ]);
  const rawMesa = typeof params.mesa === 'string' ? params.mesa : undefined;
  const initialMesa = rawMesa ? (parseInt(rawMesa, 10) || undefined) : undefined;
  const initialPlato = platoDe(params);
  const initialTrabajoId = typeof params.trabajo === 'string' ? params.trabajo : null;
  const initialVistaEncargos = params.vista === 'encargos' || !!initialTrabajoId;

  // Dominio raíz → landing comercial de Leogin.
  //
  // Con una excepción que existe por un fallo real: `x-tenant-slug` lo pone
  // el proxy, así que "no hay slug" puede significar dos cosas muy distintas
  // —estamos en el dominio raíz, o esta petición NO PASÓ POR EL PROXY—. Lo
  // segundo ocurre cuando Next resuelve por dentro un redirect al mismo host
  // (los `redirect()` de una server action; ver la nota en enterRestaurant):
  // ahí llega `/` del subdominio del panel sin ninguna cabecera nuestra, y
  // esta línea le enseñaba al dueño la web de VENTAS de Leogin dentro del
  // marco de su panel. La cabecera `host` sí sobrevive a ese camino, así que
  // sirve para distinguirlos: si venimos de un host de panel, `/` es el
  // panel y no hay portada que pintar.
  if (!slug) {
    const host = (await headers()).get('host');
    if (isAdminSubdomain(host)) redirect('/admin');
    if (isGroupSubdomain(host)) redirect('/mi-cuenta');
    /* Respaldo: el proxy reescribe `/` del dominio raíz a /portada (la portada
       nueva, con su CSS aparte). Si alguna petición interna llega aquí sin
       pasar por el proxy, se redirige a /portada en vez de mostrar la web antigua. */
    redirect('/portada');
  }

  // Subdominio `demo` → menú de ejemplo.
  if (slug === DEMO_SLUG) {
    /* UNA sola demo (2026-11-19, pedido del dueño): había dos Rincón 502 —
       el restaurante de ejemplo en producción, con fotos reales, y esta
       copia fija con dibujos— y confundían. Si existe el restaurante
       `DEMO_RESTAURANT_SLUG` (por omisión «rincon502»), la demo enseña SU
       carta, su tema y sus fotos. Sigue siendo demo: `restaurantId="demo"`,
       así que el pedido termina en «Pídelo tú mismo» y no toca la base. Sin
       ese restaurante (o con su lectura caída), la copia fija de siempre. */
    const real = await getRestaurantBySlugCached(process.env.DEMO_RESTAURANT_SLUG || 'rincon502').catch(() => null);
    const menuReal = real ? await getMenuDataCached(real.restaurant.id).catch(() => null) : null;

    /* Demo por caso (maqueta MAQUETA_DEMO_POR_CASO_Y_CUPO_2026-11-25, aprobada
       el 2026-11-25): mostrador y mesas enseñan la operación —pedido, cobro,
       cocina y caja, o la mesa completa— en vez de la carta del comensal.
       `&vista=carta` vuelve a la carta y al pedido de prueba de siempre. */
    const caso = casoDemo(params.caso);
    if (caso && params.vista !== 'carta') {
      const plan = planDeLaDemo(params.plan);
      const pricing = await getEffectivePlanPricing().catch(() => null);
      const fuente = menuReal && menuReal.products.length > 0 ? menuReal.products : DEMO_PRODUCTS;
      const q = new URLSearchParams({ caso, vista: 'carta', ...(typeof params.plan === 'string' ? { plan: params.plan } : {}) });
      return (
        <DemoOperativa
          caso={caso}
          platos={platosDeDemo(fuente as { id: string; name: string; price: number; is_available?: boolean | null }[])}
          cartaHref={`/?${q.toString()}`}
          registroHref={marketingUrl(enlaceDeAlta({ plan, caso }))}
          plan={PLANS[plan].name}
          precio={pricing ? planPriceLabel(pricing, plan) : ''}
          invitacion={invitacionDemo(plan, pricing)}
        />
      );
    }
    const demoRewards = PREMIOS_EJEMPLO;
    const demoHours: WeeklyHours = {
      '1': [['11:00', '22:00']],
      '2': [['11:00', '22:00']],
      '3': [['11:00', '22:00']],
      '4': [['11:00', '22:00']],
      '5': [['11:00', '23:00']],
      '6': [['11:00', '23:00']],
      '0': [['12:00', '21:00']],
    };
    const demoInfo: RestaurantInfoData = {
      name: real?.restaurant.name ?? 'Rincón 502',
      address: real?.restaurant.address ?? '4a Avenida 12-40, El Progreso, Jutiapa',
      hours: (real?.restaurant.hours as WeeklyHours | null) ?? demoHours,
      hourExceptions: (real?.restaurant.hour_exceptions as HourExceptions | null) ?? null,
      timezone: real?.restaurant.timezone || 'America/Guatemala',
      isOpen: true,
      pausado: false,
      reopenHint: null,
      cierraEn: null,
      whatsappNumber: real?.restaurant.orders_whatsapp || real?.restaurant.whatsapp_number || '50255550502',
      restaurantLat: real?.restaurant.location_lat ?? 14.3519,
      restaurantLng: real?.restaurant.location_lng ?? -89.8531,
      googleReviewUrl: real?.restaurant.google_review_url ?? null,
    };

    if (real && menuReal && menuReal.products.length > 0) {
      const [masPedidosDemo, estadosDemo] = await Promise.all([
        getMasPedidosSemanaCached(real.restaurant.id).catch(() => []),
        getEstadosVigentesCached(real.restaurant.id).catch(() => []),
      ]);
      const leoginTpl = findTemplate('leogin');
      const demoConfig = leoginTpl
        ? applyTemplateToConfig(real.resolved.config, leoginTpl)
        : real.resolved.config;
      return (
        <>
          <BarraDemo intencion={leerIntencion(params.plan, params.caso)} />
          <MenuShell
            config={demoConfig}
            content={real.resolved.content}
            categories={menuReal.categories}
            products={withStockLeft(menuReal.products, menuReal.stockLeft, demoConfig)}
            restaurantId="demo"
            initialMesa={caso === 'mesas' ? MESA_DEMO : undefined}
            ordersEnabled
            loyaltyOn
            rewardsCatalog={demoRewards}
            puntosCarta={{ rate: 1, amount: 10 }}
            restaurantInfo={demoInfo}
            masPedidos={masPedidosDemo}
            estados={estadosDemo}
          />
        </>
      );
    }
    const demo = resolveTheme(DEMO_THEME, DEMO_SLUG);
    return (
      <>
        <BarraDemo intencion={leerIntencion(params.plan, params.caso)} />
        <MenuShell
          config={demo.config}
          content={demo.content}
          categories={DEMO_CATEGORIES}
          products={DEMO_PRODUCTS}
          restaurantId="demo"
          initialMesa={caso === 'mesas' ? MESA_DEMO : undefined}
          ordersEnabled
          loyaltyOn
          rewardsCatalog={demoRewards}
          puntosCarta={{ rate: 1, amount: 10 }}
          restaurantInfo={demoInfo}
          masPedidos={[
            { id: 'p2', unidades: 34 },
            { id: 'p1', unidades: 29 },
            { id: 'p3', unidades: 24 },
          ]}
        />
      </>
    );
  }

  // Tenant real
  const data = await getRestaurantBySlugCached(slug);
  if (!data) {
    // Fallback: ¿es el link público de un grupo? → selector de sucursal.
    const group = await getGroupBranches(slug);
    if (group && group.branches.length > 0) return <BranchSelector group={group} />;
    notFound();
  }

  // Lectura fallida ≠ carta vacía (CV-02): se dice y se ofrece reintentar.
  let menu: MenuData;
  // «Lo más pedido» (CV-31) se pide junto con la carta; si falla, la tira no se pinta.
  const masPedidosP = getMasPedidosSemanaCached(data.restaurant.id).catch(() => []);
  // Estados del día (CV-32): si falla o falta la migración 189, no se pintan.
  const estadosP = getEstadosVigentesCached(data.restaurant.id).catch(() => []);
  // Encargos y galería (migración 211): si falla o no aplica, la carta sigue igual.
  const encargosP = getEncargosCartaCached(data.restaurant.id).catch(() => null);
  const ordersEnabled = data.restaurant.modules?.orders === true;
  // El cartel de «Atrae clientes» por el que entró, con su oferta (221).
  const cartelP = esCodigo(params.c) ? cartelDe(data.restaurant.id, params.c) : Promise.resolve(null);
  const mod = data.restaurant.modules as Record<string, boolean> | null;
  const modSettings = data.restaurant.module_settings ?? null;
  const loyaltyOn = isModuleActive(mod, modSettings, 'loyalty');
  // Nada de esto depende de los platillos. Empezar ahora evita sumar la
  // espera de la carta a la de cupones, reparto, puntos y conexión local.
  const extrasP = Promise.all([
    loyaltyOn ? getPublicLoyaltyCached(data.restaurant.id).catch(() => null) : Promise.resolve(null),
    ordersEnabled ? hasActiveCoupons(data.restaurant.id).catch(() => false) : Promise.resolve(false),
    ordersEnabled ? getDeliveryZones(data.restaurant.id).catch(() => []) : Promise.resolve([]),
    ordersEnabled ? getAgentHubInfo(data.restaurant.id).catch(() => ({ hubUrl: null, hubToken: null })) : Promise.resolve({ hubUrl: null, hubToken: null }),
  ]);
  try {
    menu = await getMenuDataCached(data.restaurant.id);
  } catch (e) {
    if (!(e instanceof LecturaMenuFallida)) throw e;
    return <CartaNoCargo nombre={data.restaurant.name} vars={buildThemeVars(data.resolved.config)} />;
  }
  const tz = data.restaurant.timezone || 'America/Guatemala';
  const isOpen = isOpenNow(data.restaurant.hours, tz, new Date(), data.restaurant.hour_exceptions);
  const cierraEn = isOpen ? minutosParaCerrar(data.restaurant.hours, tz, new Date(), data.restaurant.hour_exceptions) : null;
  const reopenHint = !isOpen ? nextOpenLabel(data.restaurant.hours, tz, new Date(), data.restaurant.hour_exceptions) : null;
  /* La pausa se ve desde que se abre la carta (auditoría 26-nov, hallazgo 4):
     antes solo la decía el checkout, con el carrito ya lleno. */
  const r = data.restaurant as { orders_paused?: boolean | null; orders_paused_until?: string | null; pause_message?: string | null };
  const pausa = ordersEnabled && pausaVigente({ orders_paused: r.orders_paused, orders_paused_until: r.orders_paused_until ?? null })
    ? {
        mensaje: conPunto(r.pause_message?.trim() || 'Los pedidos están pausados por el momento.'),
        regreso: fraseDeRegreso(r.orders_paused_until ?? null, tz),
        hasta: r.orders_paused_until ?? null,
      }
    : null;

  const [loyaltyPublic, hasCoupons, deliveryZones, hubInfo] = await extrasP;

  let rewardsCatalog: PublicReward[] | null = null;
  let puntosCarta: ReglaPuntos | null = null;
  let regaloCarta: RegaloCarta | null = null;
  let puntosAlPagar: PuntosAlPagar | null = null;
  if (loyaltyOn && loyaltyPublic) {
    const { settings, rewards, primerPedidoDoble } = loyaltyPublic;
    if (settings.rewards_enabled) rewardsCatalog = rewards;
    if (settings.configurada && puntosEnCartaEncendido(modSettings)) {
      puntosCarta = { rate: Number(settings.earn_rate) || 0, amount: Number(settings.earn_amount) || 10 };
    }
    if (settings.configurada && ordersEnabled && isGoogleAuthEnabled() && regaloEnCartaEncendido(modSettings)) {
      regaloCarta = { bono: Math.max(0, Number(settings.signup_bonus) || 0), doble: primerPedidoDoble };
      const propios: Record<string, number> = {};
      for (const p of menu.products) {
        const n = Number((p as { loyalty_points?: number | null }).loyalty_points);
        if (Number.isFinite(n) && n > 0) propios[p.id] = n;
      }
      puntosAlPagar = {
        regla: { rate: Number(settings.earn_rate) || 0, amount: Number(settings.earn_amount) || 10 },
        regalo: { bono: Math.max(0, Number(settings.signup_bonus) || 0), doble: primerPedidoDoble },
        propios,
      };
    }
  }

  // WhatsApp de contacto para la hoja del local y checkout.
  const whatsappNumber = data.restaurant.orders_whatsapp || data.restaurant.whatsapp_number || null;

  const planActual = (data.restaurant.plan_actual as string | null) ?? null;
  const sinReparto = data.restaurant.reparto_confirmado_en === null;
  const allowedOrderTypes = planActual === 'BASICO'
    ? (['pickup'] as const)
    : orderTypesForPlan(planActual, data.resolved.config.orderTypes).filter((t) => !(sinReparto && t === 'delivery'));
  const horario = (data.restaurant.hours ?? null) as WeeklyHours | null;
  const excepciones = (data.restaurant.hour_exceptions ?? null) as HourExceptions | null;
  const ahora = new Date();
  const programadosRaw: ProgramadosCheckout | null = data.restaurant.acepta_programados === true
    ? {
        hours: horario,
        exceptions: excepciones,
        timezone: tz,
        anticipo: { PICKUP: anticipoDe(data.resolved.config.etaRecogerMin), DELIVERY: anticipoDe(data.resolved.config.etaDomicilioMin) },
        soloProgramar: !isOpen,
        abre: !isOpen ? reopenHint : null,
        pronto: { PICKUP: tiempoEstimado(data.resolved.config, 'PICKUP'), DELIVERY: tiempoEstimado(data.resolved.config, 'DELIVERY') },
      }
    : null;
  const puedeProgramar = !!programadosRaw && hayHorasProgramables({
    hours: horario, exceptions: excepciones, timezone: tz, ahora, anticipoMin: programadosRaw.anticipo.PICKUP,
  });

  const checkoutData: CheckoutMenuData | null = ordersEnabled
    ? {
        restaurantName: data.restaurant.name,
        slug,
        whatsappNumber: data.restaurant.orders_whatsapp_enabled === false ? null : whatsappNumber,
        deliveryZones: deliveryZones.map((z) => ({ nombre: z.nombre, tarifa: z.tarifa })),
        hasCoupons,
        mostrador: tieneMostrador(planActual),
        encuestasActive: isModuleActive(mod, modSettings, 'encuestas'),
        hubUrl: hubInfo.hubUrl,
        hubToken: hubInfo.hubToken,
        programados: puedeProgramar ? programadosRaw : null,
        puntosAlPagar,
        allowedOrderTypes: [...allowedOrderTypes],
        pedidoEntreAmigos: data.resolved.config.pedidoEntreAmigos !== false && await hayPedidoEntreAmigos(),
        blockedReason: pausa ? 'paused' : (!isOpen && !puedeProgramar ? 'closed' : null),
      }
    : null;

  const restaurantInfo: RestaurantInfoData = {
    name: data.restaurant.name,
    address: data.restaurant.address ?? null,
    hours: horario,
    hourExceptions: excepciones,
    timezone: tz,
    isOpen,
    pausado: !!pausa,
    reopenHint,
    cierraEn,
    whatsappNumber,
    restaurantLat: data.restaurant.location_lat ?? null,
    restaurantLng: data.restaurant.location_lng ?? null,
    googleReviewUrl: data.restaurant.google_review_url ?? null,
  };

  /* Ficha para Google: restaurante, horario y carta con precios
     (schema.org, auditoría 2026-10-02, CAT-11). Con lo ya cargado. */
  const jsonLd = restaurantJsonLd({
    name: data.restaurant.name,
    description: data.restaurant.tagline,
    url: subdomainUrl(slug),
    logo: data.resolved.config.logoUrl,
    address: data.restaurant.address,
    telephone: whatsappNumber,
    hours: data.restaurant.hours,
    currency: currencyCodeFor(data.resolved.config.currencySymbol, data.resolved.config.locale),
    categories: menu.categories,
    products: menu.products,
  });

  /* Vitrina en lanzamiento: el archivo de ediciones y, con la edición
     abierta y «Quedan pocas» encendido, cuántas había al abrir (para «Quedan
     9 de 30»). Solo de los productos que el aviso ya enseña. */
  const cfg = data.resolved.config;
  const lanzamiento = isVitrina(cfg) && cfg.launchMode;
  const edicion = estadoEdicion(cfg, new Date().getTime());
  let productos = withStockLeft(menu.products, menu.stockLeft, cfg);
  if (lanzamiento && cfg.showStockLeft && edicion.estado === 'abierta' && edicion.abre !== null) {
    productos = withStockTotal(productos, await getVendidosDesdeCached(data.restaurant.id, new Date(edicion.abre).toISOString()));
  }
  const cartel = await cartelP;
  const cartelDeEntrada = cartel ? { oferta: cartel.oferta, estado: cartel.oferta ? estadoOferta(cartel.oferta, ahoraMs()) : null } : null;
  const archivo = lanzamiento ? await getArchivoVitrinaCached(data.restaurant.id) : [];

  return (
    <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
    <MenuShell
      config={data.resolved.config}
      content={data.resolved.content}
      categories={menu.categories}
      products={productos}
      restaurantId={data.restaurant.id}
      ordersEnabled={ordersEnabled}
      isOpen={isOpen}
      pausa={pausa}
      reopenHint={reopenHint}
      cierraEn={cierraEn}
      timezone={tz}
      initialMesa={initialMesa}
      initialPlato={initialPlato}
      cartel={cartelDeEntrada}
      masPedidos={await masPedidosP}
      estados={await estadosP}
      encargos={await encargosP}
      encargosOrdersEnabled={hasPlanFeature(data.restaurant.plan_actual, mod, 'orders')}
      initialVistaEncargos={initialVistaEncargos}
      initialTrabajoId={initialTrabajoId}
      llamadaMeseroEnabled={isModuleActive(mod, modSettings, 'llamada_mesero')}
      loyaltyOn={loyaltyOn}
      rewardsCatalog={rewardsCatalog}
      puntosCarta={puntosCarta}
      regaloCarta={regaloCarta}
      googleAuthEnabled={isGoogleAuthEnabled()}
      whatsappNumber={whatsappNumber}
      restaurantLat={data.restaurant.location_lat}
      restaurantLng={data.restaurant.location_lng}
      deliveryRadiusKm={data.restaurant.delivery_radius_km}
      aceptaProgramados={data.restaurant.acepta_programados === true}
      googleReviewUrl={data.restaurant.google_review_url ?? null}
      menuLanguages={data.restaurant.menu_languages ?? []}
      archivo={archivo}
      checkoutData={checkoutData}
      restaurantInfo={restaurantInfo}
    />
    </>
  );
}

/* Barra superior solo en la demo.
 *
 * Con `?caso=` (las tarjetas «¿Cómo es tu negocio?» de la portada) dice qué
 * se va a probar y lleva al alta con ese plan y ese caso: antes «Crea el
 * tuyo» volvía siempre a la portada y el visitante tenía que elegir otra
 * vez lo que ya había elegido (WEB-UX-01). Sin caso, como siempre. */
function BarraDemo({ intencion }: { intencion: IntencionAlta | null }) {
  // El enlace debe llevar al DOMINIO RAÍZ, no a "/" del subdominio demo (que
  // volvería a cargar la misma demo).
  const root = rootDomainForUrls();
  const isLocal = root.includes('localhost') || root.startsWith('127.');
  const rootUrl = `${isLocal ? 'http' : 'https'}://${root}`;
  const destino = intencion ? `${rootUrl}${enlaceDeAlta(intencion)}` : rootUrl;

  return (
    <DemoBar
      texto={intencion ? 'Demo · pide y mira la cocina' : 'Demo de Leogin · así se vería tu restaurante'}
      destino={destino}
      cta={intencion ? `Empezar con ${PLANS[intencion.plan].name} →` : 'Crea el tuyo →'}
    />
  );
}
