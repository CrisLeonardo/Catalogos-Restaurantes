import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { getActiveTableNumbers, getPendingTableCalls } from '@/lib/db/orders';
import { getOpenTableSessions } from '@/lib/db/table-sessions';
import { enEspera } from '@/lib/programados';
import { mesasDeServicio } from '@/lib/servicio/estado';
import { teNecesitan } from '@/lib/servicio/te-necesitan';
import { tableState } from '@/lib/table-state';
import type { ThemeConfig } from '@/lib/theme/defaults';

/* Los números de las pestañas Ahora · Mesas · Cocina, en las pantallas que
   no cargan esa lista. Si una lectura falla, la pestaña sale sin número: no
   detiene la pantalla. */

/** Pedidos en curso y en cocina: los mismos que enseña el tablero de Ahora. */
export async function contarPedidosEnCurso(restaurantId: string): Promise<{ ahora?: number; cocina?: number }> {
  const { data, error } = await createServiceClient()
    .from('orders')
    .select('status, programado_para, preparar_desde')
    .eq('restaurant_id', restaurantId)
    .in('status', ['NEW', 'PREP', 'READY', 'TRANSIT'])
    .limit(500);
  if (error || !data) return {};
  const ahora = new Date();
  const vivos = data.filter((o) => !enEspera(o, ahora));
  return { ahora: vivos.length, cocina: vivos.filter((o) => o.status === 'PREP').length };
}

/** Mesas que esperan a alguien: la misma cuenta que «Te necesitan». */
export async function contarMesasQueEsperan(restaurantId: string, config: ThemeConfig): Promise<number | undefined> {
  if (!config.orderTypes.includes('dine_in')) return undefined;
  try {
    const [occupancy, calls, seatings] = await Promise.all([
      getActiveTableNumbers(restaurantId), getPendingTableCalls(restaurantId), getOpenTableSessions(restaurantId),
    ]);
    const now = Date.now();
    const umbrales = { readyMin: config.salonReadyMin, unpaidMin: config.salonUnpaidMin, unacceptedMin: config.salonUnacceptedMin };
    const mesas = mesasDeServicio({
      tableCount: config.dineInTableCount, occupancy, calls, seatings, sinEnviar: {}, totalSinEnviar: {}, floorPlan: null, now,
    });
    const pendientes = teNecesitan(
      mesas.map((mesa) => ({ mesa, estado: tableState(occupancy[mesa.n], calls[mesa.n], now, umbrales, seatings[mesa.n]) })),
      { now, money: String },
    );
    return new Set(pendientes.map((p) => p.n)).size;
  } catch {
    return undefined;
  }
}

