/* Pedidos › Mesas — tu salón, y quién te espera.
   Usa las mismas reglas que Tomar pedido (lib/table-state.ts y
   lib/servicio/estado.ts): una mesa dice lo mismo en las dos. */

import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import { anchoEstimadoDelModulo } from '@/lib/preferencias-aparato';
import SalonBoard from '@/components/admin/salon-board';
import PlanLockedScreen from '@/components/admin/plan-locked-screen';
import { PLAN_MINIMO_CON_MESAS } from '@/lib/planes-comparativa';
import { getActiveTableNumbers, getPendingTableCalls, getTableTurnsToday } from '@/lib/db/orders';
import { ConteosDePedidos } from '@/components/admin/pedidos/barra';
import { contarPedidosEnCurso } from '@/lib/db/conteos-pedidos';
import { getProximasReservasDeMesa } from '@/lib/db/reservaciones';
import { getOpenTableSessions, getWaiterRoster } from '@/lib/db/table-sessions';
import { panelLink } from '@/lib/panel-links-server';
import { getSalonData } from './salon-data';

/* Fuera del componente: la regla de pureza no deja leer el reloj al pintar. */
const horaDelServidor = () => Date.now();

export const metadata = { title: 'Mesas – Panel admin' };

export default async function MesasPage({ searchParams }: { searchParams: Promise<{ acomodar?: string }> }) {
  const [{ restaurantId, config, hasWaiterPanel, hasDineIn, isSuperAdmin, timezone, cupoMesas, puede }, { acomodar }] = await Promise.all([
    getSalonData(), searchParams,
  ]);

  if (!isSuperAdmin && !hasWaiterPanel && !hasDineIn) {
    return (
      <PlanLockedScreen
        feature="Gestión de mesas"
        description="Mira qué mesas están libres, ocupadas o por cobrar."
        plan={PLAN_MINIMO_CON_MESAS}
        icon="grid"
      />
    );
  }

  if (!restaurantId || !config) {
    return (
      <p style={{ fontSize: 14, color: 'var(--u-text-3)' }}>
        No se pudo cargar la configuración del restaurante.
      </p>
    );
  }

  const [occupancy, calls, turnsToday, seatings, waiters, reservas, aparato, waiterHref, conteos] = await Promise.all([
    getActiveTableNumbers(restaurantId),
    getPendingTableCalls(restaurantId),
    getTableTurnsToday(restaurantId, timezone),
    getOpenTableSessions(restaurantId),
    getWaiterRoster(restaurantId),
    getProximasReservasDeMesa(restaurantId, timezone, true),
    preferenciasDelAparato(),
    puede.abrirServicio ? panelLink('/admin/mesero') : null,
    contarPedidosEnCurso(restaurantId),
  ]);

  return (
    <>
    <ConteosDePedidos {...conteos} />
    <SalonBoard
      restaurantId={restaurantId}
      tableCount={config.dineInTableCount}
      cupoMesas={cupoMesas}
      occupancy={occupancy}
      calls={calls}
      seatings={seatings}
      reservas={reservas}
      waiters={waiters}
      turnsToday={turnsToday}
      vistaGuardada={aparato.salonVista}
      anchoInicial={aparato.ancho}
      anchoContenido={anchoEstimadoDelModulo(aparato.ancho, aparato.barraPlegada)}
      ahoraInicial={horaDelServidor()}
      floorPlan={config.floorPlan ?? null}
      acomodar={acomodar === '1'}
      puedeAcomodar={puede.acomodar}
      umbrales={{
        readyMin: config.salonReadyMin,
        unpaidMin: config.salonUnpaidMin,
        unacceptedMin: config.salonUnacceptedMin,
      }}
      tardeMin={config.kdsRedMin}
      currency={{
        symbol: config.currencySymbol,
        position: config.currencyPosition,
        locale: config.locale,
      }}
      waiterHref={waiterHref}
      conPedir={puede.pedir}
      conCobrar={puede.cobrar}
      verCuenta={puede.verCuenta}
      settingsHref="/admin/ajustes/salon"
    />
    </>
  );
}
