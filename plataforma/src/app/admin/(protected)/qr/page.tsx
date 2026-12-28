import { headers } from 'next/headers';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { stableMenuSlugUrl } from '@/lib/tenant';
import { pidenEnLinea } from '@/lib/qr-material';
import { leerDatosAtrae, leerResenasParaPublicar } from '@/lib/db/atrae';
import { resolveModuleContext } from '@/lib/modules-server';
import { can } from '@/lib/permissions';
import { pedidosPorOrigen } from '@/lib/db/origenes';
import { resultadosDeCarteles, senalesDeAtrae } from '@/lib/db/carteles';
import { ideaDeLaUrl } from '@/lib/ideas-atrae';
import { diaDeNegocio } from '@/lib/caja/dia';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';
import { rangoDePeriodo } from '@/lib/periodo';
import QRDisplay from '@/components/admin/qr-display';
import { mesasDeLaUrl } from '@/lib/impresos';
import { PLANS, type PlanCode } from '@/lib/plans';

export const metadata = { title: 'Atrae clientes – Panel admin' };

/* Atrae clientes (antes Código QR; plan 2026-12-07). El título lo pone la
   barra de arriba. Todo lo que las piezas prometen sale de lo que el
   restaurante tiene encendido: Lealtad con un premio, pedidos en línea y
   un platillo con foto. Una lectura que falla deja la pieza fuera, nunca
   inventa un dato. */
export default async function QRPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { pieza } = params;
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

  const puede = (llave: string) => !!ctx && can(ctx.profile.role, ctx.profile.permissions, llave);
  const [datos, resenas, trajo, senales, resultados] = await Promise.all([
    leerDatosAtrae(restaurant, config, enLinea),
    puede('encuestas') ? leerResenas(restaurant.id) : Promise.resolve([]),
    modules.orders === true ? leerLoQueTrajo(restaurant.id, restaurant.timezone) : Promise.resolve([]),
    senalesDeAtrae(restaurant.id, restaurant.timezone || 'America/Guatemala'),
    resultadosDeCarteles(restaurant.id, DIAS_TRAJO, puede('metricas')),
  ]);
  // La oferta cambia lo que se cobra: pide poder tocar el menú o los cupones.
  const atrae = { ...datos, resenas, cobraOferta: enLinea && (puede('catalogo') || puede('cupones')), creaCombos: puede('catalogo') };
  /* ALTA-04: sin el salón en su plan, ni se ofrece (mismo candado que
     Ajustes › Salón). */
  const comeEnLocal = orderTypes.includes('dine_in');
  const mesas = comeEnLocal ? Math.max(1, config.dineInTableCount ?? 1) : 0;
  const puedeTenerMesas = ctx?.profile.role === 'SUPER_ADMIN' || (PLANS[((fuente.plan_actual ?? 'BASICO') as PlanCode)]?.hasWaiterPanel ?? false);

  return (
    <QRDisplay
      restaurantName={restaurant.name}
      restaurantId={restaurant.id}
      accent={config.colorAccent || '#D97757'}
      hasLogo={!!config.logoUrl}
      slug={restaurant.slug}
      urlEstable={stableMenuSlugUrl(restaurant.slug)}
      atrae={atrae}
      trajo={trajo}
      diasTrajo={DIAS_TRAJO}
      piezaInicial={typeof pieza === 'string' && pieza.length <= 80 ? pieza : null}
      ideaInicial={ideaDeLaUrl(params)}
      senales={senales}
      resultados={resultados}
      mesas={mesas}
      puedeTenerMesas={puedeTenerMesas}
      pideEnMesa={modules.orders === true && comeEnLocal}
      seccionInicial={params.ver === 'codigos' ? 'codigos' : 'redes'}
      mesasIniciales={mesasDeLaUrl(params.mesas, mesas)}
    />
  );
}

const DIAS_TRAJO = 30;

/** Los comentarios de cinco estrellas; vacío si Encuestas está apagado. */
async function leerResenas(restaurantId: string) {
  try {
    const mc = await resolveModuleContext('encuestas');
    return mc.ok && mc.restaurantId === restaurantId ? await leerResenasParaPublicar(restaurantId) : [];
  } catch {
    return [];
  }
}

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
