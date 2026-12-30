import type { CreateOrderResult } from '@/lib/actions/orders';
import type { PendingSnapshot } from '@/components/checkout/checkout-model';
import { addLocalOrder } from '@/lib/customer-local';
import { borrarBorrador } from '@/lib/checkout-borrador';
import { removeQueuedOrder } from '@/lib/order-queue';
import { olvidarOrigen } from '@/lib/origen-cliente';
import { olvidarPasePrueba } from '@/lib/pedido-prueba-cliente';
import { clearScannedTable } from '@/lib/table-session';

/* Lo que queda anotado en el aparato cuando el servidor recibe un pedido.
   Lo usan el pago y el aviso de la carta que reenvía uno guardado sin señal:
   los dos tienen que dejarlo igual. */
export function anotarPedidoEnviado(
  restaurantId: string,
  { clientId, snapshot, result, enHistorial = true }: {
    clientId: string | null;
    snapshot: PendingSnapshot;
    result: CreateOrderResult;
    /** En el kiosko no: el aparato es de todos. */
    enHistorial?: boolean;
  },
): void {
  if (enHistorial && (result.publicToken || clientId)) {
    const vistos = snapshot.itemsSnapshot.slice(0, 3).map((i) => `${i.qty}× ${i.name}`).join(' · ');
    const mas = snapshot.itemsSnapshot.length > 3 ? ` +${snapshot.itemsSnapshot.length - 3}` : '';
    addLocalOrder(restaurantId, {
      token: result.publicToken ?? '',
      ...(result.publicToken ? {} : { clientId: clientId! }),
      orderNumber: result.orderNumber ?? '',
      createdAt: new Date().toISOString(),
      total: snapshot.totalSnapshot,
      itemsSummary: vistos ? `${vistos}${mas}` : undefined,
      orderType: snapshot.orderTypeSnapshot,
    });
  }
  if (clientId) removeQueuedOrder(restaurantId, clientId);
  borrarBorrador(restaurantId);
  // Un pase de prueba sirve para un solo pedido.
  olvidarPasePrueba(restaurantId);
  // El origen cuenta un pedido: el siguiente ya llega por su cuenta.
  olvidarOrigen(restaurantId);
  // El pedido ya salió: cierra la sesión de mesa del comensal para que no
  // siga "detectándose" en ella si vuelve a abrir el mismo enlace después.
  if (snapshot.orderTypeSnapshot === 'DINE_IN') clearScannedTable(restaurantId);
}
