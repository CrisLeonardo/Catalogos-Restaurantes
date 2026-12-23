import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getStaffUser } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { getPanelOrders, contarPedidosDeHoy, orderClosedAt } from '@/lib/db/orders';
import type { TimesData } from '@/components/admin/times-widget';
import { resolveTheme, type ThemeRow } from '@/lib/theme/resolve';
import { getFallosDeImpresion } from '@/lib/db/print-stations';
import OrdersPanel from '@/components/admin/orders-panel';
import { getDrivers } from '@/lib/db/drivers';
import { mesaDeFila, direccionDeMesa } from '@/lib/mesa';
import { panelLink } from '@/lib/panel-links-server';
import { anchoEstimadoDelModulo } from '@/lib/preferencias-aparato';
import { ConteosDePedidos } from '@/components/admin/pedidos/barra';
import { contarMesasQueEsperan } from '@/lib/db/conteos-pedidos';
import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import { resolveEffectiveRole } from '@/lib/db/membership';
import { can } from '@/lib/permissions';
import { PLANS, planPermiteTomarPedido, validPlanCode } from '@/lib/plans';
import type { ResumenPedidoVivo } from '@/lib/pedidos-en-vivo';

/* Sin título propio la pestaña heredaba el del menú público: «Menú en
   línea» estando en Pedidos, justo la pantalla que se deja abierta todo
   el turno en otra pestaña. */
export const metadata = { title: 'Pedidos ahora – Panel admin' };

/** Cómo se nombra un pedido en una frase: la mesa si la hay, si no el canal. */
function orderShortLabel(o: { order_type: string; address: string | null; table_number?: number | null }): string {
  if (o.order_type === 'DINE_IN') {
    const n = mesaDeFila(o);
    return n != null ? `la ${direccionDeMesa(n)}` : 'un pedido en local';
  }
  return o.order_type === 'PICKUP' ? 'un pedido para llevar' : 'un domicilio';
}

export default async function PedidosPage() {
  const { data: { user } } = await getStaffUser();
  if (!user) redirect('/admin/login');

  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');

  const { profile } = ctx;
  const headersList = await headers();
  const tenantSlug  = headersList.get('x-tenant-slug');

  let restaurantId: string | null = null;
  let restaurant = ctx.restaurant;
  let themeRow = ctx.theme;

  if (profile.role === 'SUPER_ADMIN') {
    if (tenantSlug) {
      const td = await getRestaurantBySlug(tenantSlug);
      restaurantId = td?.restaurant.id ?? null;
      restaurant = td?.restaurant ?? null;
      themeRow = td?.theme ?? null;
    }
  } else {
    restaurantId = profile.restaurant_id;
  }

  if (!restaurantId) redirect(await panelLink('/admin'));

  // Zona horaria + moneda reales del restaurante (KPIs y montos honestos).
  const db = createServiceClient();
  // getAdminContext (o el tenant del pase de soporte) ya leyó ambas filas
  // EN ESTA petición. Reutilizarlas evita dos consultas en cada refresco.
  if (restaurant?.id !== restaurantId) {
    // Conservar el reintento si el contexto no pudo leer el local.
    const [{ data: r }, { data: t }] = await Promise.all([
      db.from('restaurants').select('*').eq('id', restaurantId).single(),
      db.from('restaurant_themes').select('*').eq('restaurant_id', restaurantId).single(),
    ]);
    restaurant = r;
    themeRow = t;
  }
  const timezone = (restaurant?.timezone as string) || 'America/Guatemala';
  const restaurantName = (restaurant as { name?: string } | null)?.name ?? '';
  const themeConfig = resolveTheme((themeRow as ThemeRow) ?? null).config;

  // Sin `getDayPace`: la gráfica que lo usaba se fue a Hoy (D-3).
  const [panelOrders, pedidosHoy, drivers, { data: agent }, efectivo] = await Promise.all([
    getPanelOrders(restaurantId, timezone),
    contarPedidosDeHoy(restaurantId, timezone),
    getDrivers(restaurantId),
    db.from('print_agents').select('kitchen_target, receipt_target').eq('restaurant_id', restaurantId).single(),
    resolveEffectiveRole(
      { role: (profile.role as string) ?? '', permissions: (profile.permissions as string[] | null) ?? null },
      restaurantId,
    ),
  ]);
  /* «Nuevo pedido» (tecla N) solo para quien puede abrir Tomar pedido: la
     misma regla que la pestaña Mesas del menú (lib/admin-nav.ts). */
  const planActual = (restaurant as { plan_actual?: string | null } | null)?.plan_actual;
  const funciones = PLANS[validPlanCode(planActual)];
  const puedeTomarPedido = profile.role === 'SUPER_ADMIN' || (planPermiteTomarPedido(planActual, efectivo.role) && can(efectivo.role, efectivo.permissions, 'servicio'));
  const nuevoPedidoHref = puedeTomarPedido ? await panelLink('/admin/mesero') : null;
  const agentKitchen = funciones.hasPrinting && !!agent?.kitchen_target;
  const agentReceipt = funciones.hasPrinting && !!agent?.receipt_target;

  /* ── Tiempos de hoy ──────────────────────────────────────────
     Cuánto se tardó de verdad hoy, de que entra el pedido a que se entrega.
     La cocina no sabe si va lenta hasta que alguien se queja, y ese número no
     estaba en ninguna pantalla.

     Sin consulta nueva: se calcula sobre los pedidos que YA se cargaron para
     pintar el historial del día. Los cancelados quedan fuera —el tiempo de un
     pedido que nunca se sirvió no mide a la cocina— y también los que salen
     por debajo de un minuto, que en la práctica son cierres a mano de algo
     que ya se había entregado. */
  /* Qué estaciones NO imprimieron (migración 130, M-07). Va después de
     los pedidos porque necesita sus ids, y solo sobre los VIVOS: un fallo
     de impresión de un pedido ya entregado no tiene remedio útil.
     Devuelve {} donde no hay estaciones, que es como estaba todo hasta la
     fase 3 de M-07. */
  const idsVisibles = [...panelOrders.active, ...panelOrders.closedToday].map((o) => o.id);
  const aparato = await preferenciasDelAparato();
  // La pestaña Mesas dice cuántas esperan, si esta persona la ve.
  const veMesas = profile.role === 'SUPER_ADMIN' || puedeTomarPedido || can(efectivo.role, efectivo.permissions, 'mesas');
  const [fallosDeImpresion, resumen, mesasQueEsperan] = await Promise.all([

    getFallosDeImpresion(restaurantId, panelOrders.active.map((o) => o.id), true),
    idsVisibles.length ? db.rpc('leogin_resumen_pedidos_vivos', { p_restaurante: restaurantId, p_pedidos: idsVisibles }) : { data: [] },
    veMesas ? contarMesasQueEsperan(restaurantId, themeConfig) : undefined,
  ]);
  const resumenPorPedido: Record<string, ResumenPedidoVivo> = {};
  if (Array.isArray(resumen.data)) {
    for (const { pedido, cobrado, movimientos, aviso_fallido } of resumen.data) {
      resumenPorPedido[pedido] = { cobrado: Number(cobrado), movimientos: Number(movimientos), avisoFallido: aviso_fallido };
    }
  }

  const SLOW_MINUTES = 30;
  const duraciones = panelOrders.closedToday
    .filter((o) => o.status === 'DELIVERED')
    .map((o) => (new Date(orderClosedAt(o)).getTime() - new Date(o.created_at).getTime()) / 60_000)
    .filter((m) => m >= 1 && m < 24 * 60);

  let times: TimesData | null = null;
  if (duraciones.length >= 3) {
    const slow = duraciones.filter((m) => m > SLOW_MINUTES).length;
    // El peor del día solo se nombra si de verdad se pasó: señalar "el más
    // lento fue de 12 minutos" en un día bueno es ruido con forma de alarma.
    const peorMin = Math.max(...duraciones);
    const peor = panelOrders.closedToday.find(
      (o) => o.status === 'DELIVERED'
        && Math.abs((new Date(orderClosedAt(o)).getTime() - new Date(o.created_at).getTime()) / 60_000 - peorMin) < 0.01,
    );
    times = {
      avgTotal: Math.round(duraciones.reduce((a, b) => a + b, 0) / duraciones.length),
      slow,
      sample: duraciones.length,
      worst: peorMin > SLOW_MINUTES && peor
        ? { label: orderShortLabel(peor), minutes: Math.round(peorMin) }
        : null,
    };
  }

  // Solo los activos: un repartidor dado de baja no debe poder recibir
  // entregas nuevas, aunque siga siendo el responsable de las que ya hizo.
  const activeDrivers = drivers
    .filter((d) => d.activo)
    .map((d) => ({ id: d.id, nombre: d.nombre }));

  return (
    <>
    <ConteosDePedidos mesas={mesasQueEsperan} />
    <OrdersPanel
      activeOrders={panelOrders.active}
      closedToday={panelOrders.closedToday}
      restaurantId={restaurantId}
      restaurantName={restaurantName}
      pedidosHoy={pedidosHoy}
      nuevoPedidoHref={nuevoPedidoHref}
      anchoInicial={anchoEstimadoDelModulo(aparato.ancho, aparato.barraPlegada) - (aparato.ancho > 820 ? 48 : 28)}
      timezone={timezone}
      currency={{
        symbol: themeConfig.currencySymbol,
        position: themeConfig.currencyPosition,
        locale: themeConfig.locale,
      }}
      kitchenYellowMin={themeConfig.kdsYellowMin}
      kitchenRedMin={themeConfig.kdsRedMin}
      agentKitchen={agentKitchen}
      agentReceipt={agentReceipt}
      fallosDeImpresion={fallosDeImpresion}
      resumenPorPedido={resumenPorPedido}
      leidoEn={new Date().toISOString()}
      lecturaIncompleta={panelOrders.incompleto}
      autoConfirmEnabled={themeConfig.autoConfirmEnabled}
      autoConfirmMinutes={themeConfig.autoConfirmMinutes}
      saltarListo={themeConfig.entregaQuienPrepara === true}
      cocinaConPantalla={funciones.hasKitchen && themeConfig.cocinaConPantalla !== false}
      drivers={activeDrivers}
      times={times}
    />
    </>
  );
}
