/* Tomar pedidos — el módulo de servicio.
   ------------------------------------------------------------------
   Desde el rediseño del 17 de septiembre de 2026 esta pantalla es UN
   módulo que cubre el turno entero: ver el salón, abrir una mesa, armar
   la comanda, mandarla a cocina, marcar lo servido y cobrar. Ver
   `components/admin/servicio/servicio-panel.tsx` y el handoff
   «Servicio».

   Lo que esta página hace sigue siendo lo de siempre: resolver el
   restaurante, su configuración y sus mesas, y pasárselo todo ya
   resuelto. El panel anterior (`components/admin/waiter-panel.tsx`)
   sigue en el árbol, sin usar, mientras el rediseño está a prueba. */

import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import { anchoDelModulo } from '@/lib/preferencias-aparato';
import { headers } from 'next/headers';
import { getStaffUser } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { resolveOwnRestaurantId, resolveEffectiveRole } from '@/lib/db/membership';
import { resolveGroupBranchId } from '@/lib/db/admin';
import { can } from '@/lib/permissions';
import { getActiveTableNumbers, getPendingTableCalls, getWaiterActiveOrders } from '@/lib/db/orders';
import { getOpenTableSessions } from '@/lib/db/table-sessions';
import { getProximasReservasDeMesa } from '@/lib/db/reservaciones';
import { getWaiterCatalogCached } from '@/lib/db/menu';
import { withEffectiveAvailability } from '@/lib/product-availability';
import { getMasPedidosCached, getPreferenciasServicio } from '@/lib/db/servicio';
import { rolDeServicio } from '@/lib/servicio/turno';
import { getAgentHubInfo } from '@/lib/print-agent';
import { ConteosDePedidos } from '@/components/admin/pedidos/barra';
import { contarMesasQueEsperan, contarPedidosEnCurso } from '@/lib/db/conteos-pedidos';
import ServicioPanel from '@/components/admin/servicio/servicio-panel';
import { tipAppliesToType } from '@/lib/theme/resolve';
import type { ThemeConfig } from '@/lib/theme/defaults';

/* Fuera del componente: la regla de pureza no deja leer el reloj al pintar. */
const horaDelServidor = () => Date.now();

export const metadata = { title: 'Tomar pedidos – Panel admin' };

export default async function MeseroPage() {
  const { data: { user } } = await getStaffUser();
  if (!user) return null;

  const db = createServiceClient();
  const headersList = await headers();
  const slug = headersList.get('x-tenant-slug') ?? null;

  const { data: profile } = await db
    .from('profiles')
    .select('id, role, restaurant_id, full_name, permissions')
    .eq('id', user.id)
    .single();

  // El restaurante del subdominio si es suyo por membresía: el dueño que se
  // registró desde el modelo de membresías (migración 113) no tiene
  // `restaurant_id` en el perfil, y sin esto la pantalla salía en blanco.
  // SUPER_ADMIN no tiene restaurant_id propio: lo resolvemos del slug de tenant.
  let restaurantId = await resolveGroupBranchId() ?? await resolveOwnRestaurantId(profile?.restaurant_id as string | null);
  if (!restaurantId && profile?.role === 'SUPER_ADMIN' && slug) {
    const tenantData = await getRestaurantBySlug(slug);
    if (tenantData) restaurantId = tenantData.restaurant.id;
  }
  if (!restaurantId) return null;

  /* La configuración del restaurante NO puede depender de haber entrado
     por el subdominio.
     ------------------------------------------------------------------
     Esto resolvía el tema solo cuando llegaba `x-tenant-slug`, que el
     proxy únicamente pone cuando el host resuelve un tenant. Entrando por
     el dominio raíz (o desde la app de escritorio) la cabecera no existe
     y la pantalla caía a los valores de fábrica: SIN PLANO DEL SALÓN, 20
     mesas fijas, moneda «Q» y propina apagada. Comprobado: el plano que
     el dueño dibujó salía en Pedidos › Mesas y no salía aquí, y un
     restaurante de 40 mesas enseñaba 20. */
  const { data: r } = await db
    .from('restaurants')
    .select('name, slug, timezone')
    .eq('id', restaurantId)
    .single();

  let restaurantName = (r?.name as string | null) ?? 'Restaurante';
  let resolvedConfig: ThemeConfig | null = null;

  const configSlug = slug ?? (r?.slug as string | null) ?? null;
  if (configSlug) {
    const tenantData = await getRestaurantBySlug(configSlug);
    if (tenantData) {
      restaurantName = tenantData.restaurant.name;
      resolvedConfig = tenantData.resolved.config;
    }
  }

  /* El CATÁLOGO va cacheado y la ocupación no (M-23).
     ------------------------------------------------------------------
     El salón se refresca con cada plato que cocina acepta; los productos
     cambian una vez al día. `getWaiterCatalogCached` y
     `getMasPedidosCached` usan la etiqueta `menu:<id>` que ya invalidan
     las acciones de carta e inventario, así que un cambio de menú se
     sigue viendo al instante. */
  const [catalogo, masPedidos, activeOrders, occupancy, calls, seatings, hubInfo, reservas, preferencias, enCurso, mesasEsperan] = await Promise.all([
    getWaiterCatalogCached(restaurantId),
    getMasPedidosCached(restaurantId),
    getWaiterActiveOrders(restaurantId, user.id),
    getActiveTableNumbers(restaurantId),
    // Quién llamó al mesero y para qué: es la insignia de «alguien
    // levantó la mano» que va encima del estado de la mesa.
    getPendingTableCalls(restaurantId),
    /* Las mesas que alguien sentó y todavía no han pedido (migración 128).
       Sin esto el mesero vería libre una mesa que la hostess acaba de
       sentar, que es la mitad del hallazgo M-02: dos meseros yendo a la
       misma mesa sin saberlo. El handoff del rediseño tampoco lo traía. */
    getOpenTableSessions(restaurantId),
    getAgentHubInfo(restaurantId),
    getProximasReservasDeMesa(restaurantId, r?.timezone || 'America/Guatemala'),
    getPreferenciasServicio(restaurantId),
    // Los números de las pestañas Ahora · Mesas · Cocina.
    contarPedidosEnCurso(restaurantId),
    resolvedConfig ? contarMesasQueEsperan(restaurantId, resolvedConfig) : undefined,
  ]);

  /* Quien administra la carta puede marcar un plato agotado desde aquí
     (el «86» de Toast). La acción lo vuelve a comprobar en el servidor. */
  const efectivo = await resolveEffectiveRole(
    { role: (profile?.role as string) ?? '', permissions: (profile?.permissions as string[] | null) ?? null },
    restaurantId,
  );
  const puedeAgotar = profile?.role === 'SUPER_ADMIN' || can(efectivo.role, efectivo.permissions, 'catalogo');

  const aparato = await preferenciasDelAparato();

  return (
    <>
    <ConteosDePedidos {...enCurso} mesas={mesasEsperan} />
    <ServicioPanel
      anchoInicial={anchoDelModulo(aparato.ancho, aparato.anchoServicio, aparato.barraPlegada)}
      vistaGuardada={aparato.servicioVista}
      punteroFinoInicial={aparato.punteroFino}
      teclaModInicial={aparato.teclaMod}
      ahoraInicial={horaDelServidor()}
      waiterId={user.id}
      waiterName={(profile?.full_name as string | null) ?? 'Mesero'}
      restaurantId={restaurantId}
      restaurantName={restaurantName}
      logoUrl={resolvedConfig?.logoUrl ?? null}
      categories={catalogo.categories}
      /* Con la disponibilidad que ve el comensal: antes el mesero tenía
         «Agotado» un platillo que el menú ya había devuelto a su hora
         (auditoría 2026-10-02, CAT-01). */
      products={withEffectiveAvailability(catalogo.products)}
      masPedidos={masPedidos}
      preferencias={preferencias}
      rolServicio={rolDeServicio(profile?.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : efectivo.role)}
      initialOrders={activeOrders}
      occupancy={occupancy}
      calls={calls}
      seatings={seatings}
      reservas={reservas}
      tableCount={resolvedConfig?.dineInTableCount ?? 20}
      floorPlan={resolvedConfig?.floorPlan ?? null}
      tipEnabled={resolvedConfig ? tipAppliesToType(resolvedConfig, 'DINE_IN') : false}
      tipEnabledPickup={resolvedConfig ? tipAppliesToType(resolvedConfig, 'PICKUP') : false}
      // "Para llevar" solo si el restaurante acepta ese tipo de pedido
      // (misma configuración que el menú público).
      pickupEnabled={resolvedConfig ? resolvedConfig.orderTypes.includes('pickup') : true}
      currency={{
        symbol: resolvedConfig?.currencySymbol ?? 'Q',
        position: resolvedConfig?.currencyPosition ?? 'prefix',
        locale: resolvedConfig?.locale ?? 'es-GT',
      }}
      hubUrl={hubInfo.hubUrl}
      hubToken={hubInfo.hubToken}
      puedeAgotar={puedeAgotar}
      puedeGestionarCuenta={profile?.role === 'SUPER_ADMIN' || can(efectivo.role, efectivo.permissions, 'caja.corregir')}
      puedeTomarPedidos={profile?.role === 'SUPER_ADMIN' || can(efectivo.role, efectivo.permissions, 'mesero')}
      puedeCobrarCuentas={profile?.role === 'SUPER_ADMIN' || can(efectivo.role, efectivo.permissions, 'caja.cobrar')}
      pasoLimpieza={resolvedConfig?.pasoLimpieza !== false}
    />
    </>
  );
}
