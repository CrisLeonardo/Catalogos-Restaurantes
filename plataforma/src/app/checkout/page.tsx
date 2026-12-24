import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { CartProvider } from '@/lib/cart-context';
import { ThemeProvider } from '@/lib/theme/context';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { hasAnyHours, isOpenNow, nextOpenLabel, type HourExceptions, type WeeklyHours } from '@/lib/hours';
import { anticipoDe, hayHorasProgramables } from '@/lib/programados';
import { tiempoEstimado } from '@/lib/theme/defaults';
import type { ProgramadosCheckout } from '@/components/checkout/cuando-pedido';
import { getMenuDataCached, getTopSellingProductIdsCached, type MenuData } from '@/lib/db/menu';
import { masPedidos } from '@/lib/menu-pairings';
import { hasActiveCoupons } from '@/lib/db/cupones';
import { pausaVigente } from '@/lib/pausa-pedidos';
import { getDeliveryZones } from '@/lib/db/zones';
import { isModuleActive } from '@/lib/modules';
import { getAgentHubInfo } from '@/lib/print-agent';
import CheckoutForm from '@/components/checkout-form';
import CheckoutBlocked from '@/components/checkout-blocked';
import { orderTypesForPlan, tieneMostrador } from '@/lib/plans';
import { getPublicLoyaltyCached } from '@/lib/db/loyalty';
import { isGoogleAuthEnabled } from '@/lib/auth-config';
import { regaloEnCartaEncendido } from '@/lib/regalo-carta';
import type { PuntosAlPagar } from '@/components/checkout/puntos-al-pagar';

export const metadata: Metadata = { title: 'Hacer pedido' };

export default async function CheckoutPage() {
  const slug = (await headers()).get('x-tenant-slug');
  if (!slug) notFound();

  const data = await getRestaurantBySlug(slug);
  if (!data) notFound();

  const { restaurant, resolved } = data;
  const modules = restaurant.modules as { orders?: boolean } | null;

  if (!modules?.orders || restaurant.status !== 'active') notFound();

  // BASICO solo soporta pickup. ESTANDAR y Premium+ honran sus orderTypes
  // configurados por el dueño.
  const planActual = (restaurant.plan_actual as string | null) ?? null;
  // En línea: el plan quita «comer en local» aunque el tema lo tenga guardado.
  // Sin reparto confirmado (207) no se ofrece domicilio; sin la columna, como antes.
  const sinReparto = restaurant.reparto_confirmado_en === null;
  const safeConfig = planActual === 'BASICO'
    ? { ...resolved.config, orderTypes: ['pickup' as const] }
    : { ...resolved.config, orderTypes: orderTypesForPlan(planActual, resolved.config.orderTypes).filter((t) => !(sinReparto && t === 'delivery')) };

  // Operación: pausa manual ("cocina saturada") y horario real.
  // createOrder vuelve a validar en el servidor; esto es solo la UX.
  // Una pausa con hora de fin termina sola (migración 155, lib/pausa-pedidos).
  const paused = pausaVigente(restaurant);
  const open = isOpenNow(restaurant.hours, restaurant.timezone || 'America/Guatemala', new Date(), restaurant.hour_exceptions);
  const hasCoupons = await hasActiveCoupons(restaurant.id);
  // Zonas con su tarifa (migración 104). El checkout las muestra; el cobro
  // real lo recalcula createOrder contra esta misma tabla.
  const zones = await getDeliveryZones(restaurant.id);
  const { hubUrl, hubToken } = await getAgentHubInfo(restaurant.id);
  const mod = restaurant.modules as Record<string, boolean> | null;
  const modSettings = restaurant.module_settings ?? null;
  const encuestasActive = isModuleActive(mod, modSettings, 'encuestas');

  /* «Lo más pedido» por si el carrito llega vacío (CAT-09). El carrito vive
     en el teléfono, así que aquí no se sabe; las dos lecturas están en
     caché (la carta, un minuto; las ventas, una hora) y la lista viaja
     corta: cuatro platillos con nombre y precio. */
  // Si la carta no se pudo leer (CV-02), el checkout sigue: solo se queda
  // sin sugerencias, que son un extra.
  const [menu, topIds] = await Promise.all([
    getMenuDataCached(restaurant.id).catch(() => ({ categories: [], products: [], stockLeft: {} }) as MenuData),
    getTopSellingProductIdsCached(restaurant.id),
  ]);
  const tz = restaurant.timezone || 'America/Guatemala';
  const ahora = new Date();
  const catById = new Map(menu.categories.map((c) => [c.id, c]));
  const sugeridos = masPedidos({
    productos: menu.products,
    topIds,
    categoriaAbierta: (id) => {
      const c = catById.get(id);
      return !c || !hasAnyHours(c.availability) || isOpenNow(c.availability, tz, ahora);
    },
    now: ahora.getTime(),
  }).map((p) => ({ id: p.id, name: p.name, name_en: p.name_en, price: p.price, image_url: p.image_url }));

  /* «Este pedido te da 44 puntos» encima del botón (maqueta 2026-12-08 §2):
     con la misma regla que acredita el servidor y el regalo de bienvenida.
     Lo apaga el mismo interruptor que la tarjeta de la carta. */
  let puntosAlPagar: PuntosAlPagar | null = null;
  if (isModuleActive(mod, modSettings, 'loyalty') && isGoogleAuthEnabled() && regaloEnCartaEncendido(modSettings)) {
    const { settings, primerPedidoDoble } = await getPublicLoyaltyCached(restaurant.id);
    if (settings.configurada) {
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

  /* Pedidos programados (209): si el local los acepta, el checkout ofrece
     «¿Cuándo lo quieres?»; con el local cerrado (no en pausa) se puede
     programar en vez de ver «Cerrado», siempre que haya horas que ofrecer. */
  const horario = restaurant.hours as WeeklyHours | null;
  const excepciones = (restaurant.hour_exceptions ?? null) as HourExceptions | null;
  const programados: ProgramadosCheckout | null = restaurant.acepta_programados === true
    ? {
        hours: horario,
        exceptions: excepciones,
        timezone: tz,
        anticipo: { PICKUP: anticipoDe(resolved.config.etaRecogerMin), DELIVERY: anticipoDe(resolved.config.etaDomicilioMin) },
        soloProgramar: !open,
        abre: !open ? nextOpenLabel(horario, tz, ahora, excepciones) : null,
        pronto: { PICKUP: tiempoEstimado(resolved.config, 'PICKUP'), DELIVERY: tiempoEstimado(resolved.config, 'DELIVERY') },
      }
    : null;
  const puedeProgramar = !!programados && hayHorasProgramables({
    hours: horario, exceptions: excepciones, timezone: tz, ahora, anticipoMin: programados.anticipo.PICKUP,
  });

  if (paused || (!open && !puedeProgramar)) {
    return (
      <ThemeProvider config={resolved.config} content={resolved.content}>
        <CheckoutBlocked
          reason={paused ? 'paused' : 'closed'}
          pauseMessage={restaurant.pause_message}
          pausedUntil={paused ? restaurant.orders_paused_until ?? null : null}
          timezone={restaurant.timezone || 'America/Guatemala'}
        />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider config={safeConfig} content={resolved.content}>
      <CartProvider restaurantId={restaurant.id}>
        <CheckoutForm
          restaurantId={restaurant.id}
          restaurantName={restaurant.name}
          slug={slug}
          whatsappNumber={restaurant.orders_whatsapp_enabled === false ? null : (restaurant.orders_whatsapp || restaurant.whatsapp_number)}
          deliveryZones={zones.map((z) => ({ nombre: z.nombre, tarifa: z.tarifa }))}
          restaurantLat={restaurant.location_lat}
          restaurantLng={restaurant.location_lng}
          deliveryRadiusKm={restaurant.delivery_radius_km}
          hasCoupons={hasCoupons}
          mostrador={tieneMostrador(planActual)}
          encuestasActive={encuestasActive}
          googleReviewUrl={restaurant.google_review_url ?? null}
          hubUrl={hubUrl}
          hubToken={hubToken}
          sugeridos={sugeridos}
          programados={puedeProgramar ? programados : null}
          puntosAlPagar={puntosAlPagar}
        />
      </CartProvider>
    </ThemeProvider>
  );
}
