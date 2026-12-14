/* Pedidos › Mesas — QUÉ ESTÁ PASANDO en el salón.
   El tablero usa la misma regla que el mesero (lib/table-state.ts):
   si una mesa sale en acento aquí, sale en acento en su teléfono. */

import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import SalonBoard from '@/components/admin/salon-board';
import PlanLockedScreen from '@/components/admin/plan-locked-screen';
import { getActiveTableNumbers, getPendingTableCalls, getTableTurnsToday } from '@/lib/db/orders';
import { getOpenTableSessions, getWaiterRoster } from '@/lib/db/table-sessions';
import { getSalonData } from './salon-data';

/* Fuera del componente: la regla de pureza no deja leer el reloj al pintar. */
const horaDelServidor = () => Date.now();

export const metadata = { title: 'Mesas – Panel admin' };

export default async function MesasPage() {
  const { restaurantId, config, hasWaiterPanel, hasDineIn, isSuperAdmin, timezone } = await getSalonData();

  if (!isSuperAdmin && !hasWaiterPanel && !hasDineIn) {
    return (
      <PlanLockedScreen
        feature="Gestión de mesas"
        description="El mapa de mesas y el control de estado (libre, ocupada, por cobrar) son parte del panel de mesero, exclusivo del plan Premium."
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

  const [occupancy, calls, turnsToday, seatings, waiters, aparato] = await Promise.all([
    getActiveTableNumbers(restaurantId),
    getPendingTableCalls(restaurantId),
    getTableTurnsToday(restaurantId, timezone),
    getOpenTableSessions(restaurantId),
    getWaiterRoster(restaurantId),
    preferenciasDelAparato(),
  ]);

  return (
    <SalonBoard
      tableCount={config.dineInTableCount}
      occupancy={occupancy}
      calls={calls}
      seatings={seatings}
      waiters={waiters}
      restaurantId={restaurantId}
      turnsToday={turnsToday}
      vistaGuardada={aparato.salonVista}
      metricaGuardada={aparato.salonMetrica}
      anchoInicial={aparato.ancho}
      ahoraInicial={horaDelServidor()}
      floorPlan={config.floorPlan ?? null}
      umbrales={{
        readyMin: config.salonReadyMin,
        unpaidMin: config.salonUnpaidMin,
        unacceptedMin: config.salonUnacceptedMin,
      }}
      currency={{
        symbol: config.currencySymbol,
        position: config.currencyPosition,
        locale: config.locale,
      }}
      waiterHref={hasWaiterPanel || isSuperAdmin ? '/admin/mesero' : null}
      settingsHref="/admin/ajustes/salon"
    />
  );
}
