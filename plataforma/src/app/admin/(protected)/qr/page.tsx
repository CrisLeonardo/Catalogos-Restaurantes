import { headers } from 'next/headers';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { stableMenuSlugUrl, subdomainUrl } from '@/lib/tenant';
import { direccionLegible, frasesDelCartel, pidenEnLinea } from '@/lib/qr-material';
import { getLoyaltySettings, leerAjustesExtraLealtad, loyaltyActive, premioMasFacil } from '@/lib/db/loyalty';
import { getMasPedidosSemanaCached } from '@/lib/db/menu';
import { createServiceClient } from '@/lib/supabase/service';
import { pedidosPorOrigen } from '@/lib/db/origenes';
import { diaDeNegocio } from '@/lib/caja/dia';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';
import { rangoDePeriodo } from '@/lib/periodo';
import { formatPriceCarta } from '@/lib/theme/resolve';
import { puntosDelPlatillo, type DatosAtrae, type LealtadAtrae, type PlatilloAtrae } from '@/lib/atrae-clientes';
import QRDisplay from '@/components/admin/qr-display';
import { PLANS, type PlanCode } from '@/lib/plans';
import type { ThemeConfig } from '@/lib/theme/defaults';

export const metadata = { title: 'Atrae clientes – Panel admin' };

/* Atrae clientes (antes Código QR; plan 2026-12-07). El título lo pone la
   barra de arriba. Todo lo que las piezas prometen sale de lo que el
   restaurante tiene encendido: Lealtad con un premio, pedidos en línea y
   un platillo con foto. Una lectura que falla deja la pieza fuera, nunca
   inventa un dato. */
export default async function QRPage() {
  const ctx = await getAdminContext();
  const slug = (await headers()).get('x-tenant-slug') ?? ctx?.restaurant?.slug ?? null;
  const data = slug ? await getRestaurantBySlug(slug) : null;

  if (!slug || !data) {
    return (
      <p style={{ fontSize: 14, color: 'var(--u-text-3)' }}>
        No encontramos la dirección de tu carta. Escríbenos desde Ayuda y lo revisamos.
      </p>
    );
  }

  const { restaurant, resolved } = data;
  const config = resolved.config;
  // Los módulos, de la sesión (al día); los de la carta pueden venir de caché.
  const fuente = ctx?.restaurant?.id === restaurant.id ? ctx.restaurant : restaurant;
  const modules = (fuente.modules ?? {}) as Record<string, boolean>;
  const orderTypes = config.orderTypes ?? [];
  const encendido = { pedidos: modules.orders === true, orderTypes };
  const enLinea = pidenEnLinea(encendido);

  const [lealtad, platilloBase, trajo] = await Promise.all([
    leerLealtad(restaurant.id, config),
    leerPlatillo(restaurant.id, config),
    modules.orders === true ? leerLoQueTrajo(restaurant.id, restaurant.timezone) : Promise.resolve([]),
  ]);
  const platillo: PlatilloAtrae | null = platilloBase
    ? { ...platilloBase.datos, puntos: lealtad ? puntosDelPlatillo(platilloBase.precio, platilloBase.propios, lealtad.puntosPorMonto, lealtad.monto) : null }
    : null;

  const enlaceCorto = subdomainUrl(restaurant.slug);
  const atrae: DatosAtrae = {
    restaurantName: restaurant.name,
    direccion: direccionLegible(enlaceCorto),
    enlace: enlaceCorto.replace(/\/$/, ''),
    enLinea,
    llevar: orderTypes.includes('pickup'),
    domicilio: orderTypes.includes('delivery'),
    lealtad,
    platillo,
  };
  const frases = frasesDelCartel({ ...encendido, puntos: !!lealtad?.premio });

  return (
    <QRDisplay
      restaurantName={restaurant.name}
      restaurantId={restaurant.id}
      accent={config.colorAccent || '#D97757'}
      hasLogo={!!config.logoUrl}
      urlEstable={stableMenuSlugUrl(restaurant.slug)}
      enlaceCorto={enlaceCorto}
      frases={frases}
      atrae={atrae}
      trajo={trajo}
      diasTrajo={DIAS_TRAJO}
      /* ALTA-04: el enlace a los QR por mesa llevaba a una pantalla
         bloqueada en Básico, En línea y Estándar. Solo se ofrece si el
         salón está disponible (mismo candado que Ajustes › Salón). */
      conQrPorMesa={ctx?.profile.role === 'SUPER_ADMIN'
        || (PLANS[((fuente.plan_actual ?? 'BASICO') as PlanCode)]?.hasWaiterPanel ?? false)
        || orderTypes.includes('dine_in')}
    />
  );
}

const DIAS_TRAJO = 30;

/** Los pedidos que trajo cada pieza en los últimos 30 días (fase 4); vacío si falla. */
async function leerLoQueTrajo(restaurantId: string, timezone: string | null) {
  try {
    const tz = timezone || 'America/Guatemala';
    const hoy = diaDeNegocio(new Date(), tz, await corteDelRestaurante(restaurantId));
    const { from, to } = rangoDePeriodo(hoy, DIAS_TRAJO);
    return (await pedidosPorOrigen(restaurantId, from, to, tz)).map(({ origen, pedidos }) => ({ origen, pedidos }));
  } catch {
    return [];
  }
}

/** Lealtad encendida con su regla, el premio más fácil y la bienvenida; null si está apagada. */
async function leerLealtad(restaurantId: string, config: ThemeConfig): Promise<LealtadAtrae | null> {
  try {
    if (!(await loyaltyActive(restaurantId))) return null;
    const [ajustes, premio, extra] = await Promise.all([
      getLoyaltySettings(restaurantId),
      premioMasFacil(restaurantId),
      leerAjustesExtraLealtad(restaurantId),
    ]);
    const monto = Number(ajustes.earn_amount) || 10;
    return {
      puntosPorMonto: Number(ajustes.earn_rate) || 0,
      monto,
      montoTexto: formatPriceCarta(monto, config),
      premio,
      bienvenida: Math.max(0, Math.floor(Number(ajustes.signup_bonus) || 0)),
      primerDoble: extra.primerPedidoDoble,
    };
  } catch {
    return null;
  }
}

/** El más pedido de la semana con foto; si no hay, el primero de la carta con foto. */
async function leerPlatillo(restaurantId: string, config: ThemeConfig): Promise<{ datos: Omit<PlatilloAtrae, 'puntos'>; precio: number; propios: number | null } | null> {
  try {
    const [masPedidos, { data, error }] = await Promise.all([
      getMasPedidosSemanaCached(restaurantId),
      createServiceClient()
        .from('products')
        .select('id, name, price, image_url, loyalty_points')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .eq('is_available', true)
        .not('image_url', 'is', null)
        .order('sort_order')
        .limit(300),
    ]);
    if (error || !data?.length) return null;
    const conFoto = data as { id: string; name: string; price: number; image_url: string; loyalty_points: number | null }[];
    const porId = new Map(conFoto.map((p) => [p.id, p]));
    const top = masPedidos.map((m) => porId.get(m.id)).find(Boolean);
    const p = top ?? conFoto[0];
    return {
      datos: { nombre: p.name, precioTexto: formatPriceCarta(Number(p.price), config), foto: p.image_url, masPedido: !!top },
      precio: Number(p.price),
      propios: p.loyalty_points,
    };
  } catch {
    return null;
  }
}
