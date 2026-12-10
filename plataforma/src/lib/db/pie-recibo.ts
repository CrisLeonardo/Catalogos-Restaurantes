/* ============================================================
   PIE DEL RECIBO: ¿SALE Y CON QUÉ DATOS? (Atrae clientes, fase 3)
   ------------------------------------------------------------
   Lee lo que decide el pie del recibo de caja y se lo pasa a la regla
   pura `pieDeRecibo` (lib/atrae-clientes). Hay pie solo si:
     · Lealtad está encendida y el dueño no lo apagó en Impresión;
     · el restaurante recibe pedidos en línea (si no, no hay dónde pedir);
     · hay un premio que canjear (sin premio la promesa sería vacía);
     · el pedido no está anulado.
   Nunca lanza: si algo falla, el recibo sale como siempre, sin pie.
   ============================================================ */

import { createServiceClient } from '@/lib/supabase/service';
import { isModuleActive, type ModuleSettings, type ModulesMap } from '@/lib/modules';
import { premioMasFacil, puntosDelPedido } from '@/lib/db/loyalty';
import { direccionLegible, pidenEnLinea } from '@/lib/qr-material';
import { stableMenuSlugUrl, subdomainUrl } from '@/lib/tenant';
import { pieDeRecibo, pieReciboEncendido, type PieRecibo } from '@/lib/atrae-clientes';
import type { OrderWithItems } from '@/lib/db/orders';

export async function leerPieDeRecibo(
  restaurantId: string,
  order: OrderWithItems,
  orderTypes: readonly string[],
): Promise<PieRecibo | null> {
  try {
    if (order.status === 'CANCEL') return null;
    const db = createServiceClient();
    const { data: rest } = await db
      .from('restaurants')
      .select('slug, modules, module_settings')
      .eq('id', restaurantId)
      .maybeSingle();
    if (!rest) return null;
    const modules = (rest.modules ?? {}) as Record<string, boolean>;
    if (!isModuleActive(rest.modules as ModulesMap, rest.module_settings as ModuleSettings, 'loyalty')) return null;
    if (!pieReciboEncendido(rest.module_settings)) return null;
    if (!pidenEnLinea({ pedidos: modules.orders === true, orderTypes })) return null;

    const premio = await premioMasFacil(restaurantId);
    if (!premio) return null;

    // Sin la cifra el pie se queda en la invitación: mejor eso que no invitar.
    const calculo = await puntosDelPedido(restaurantId, order.id).catch(() => null);
    const cuenta = await cuentaDelCliente(db, restaurantId, order);

    const slug = rest.slug as string;
    return pieDeRecibo({
      puntos: calculo ? calculo.puntos : null,
      cuenta,
      delPersonal: !!(order as OrderWithItems & { waiter_id?: string | null }).waiter_id,
      premio,
      enlace: stableMenuSlugUrl(slug),
      direccion: direccionLegible(subdomainUrl(slug)),
    });
  } catch {
    return null;
  }
}

/**
 * Saldo del cliente si suma puntos: solo con cuenta de Google enlazada, la
 * misma regla que `awardLoyaltyForOrder`. `yaSumado` evita contar dos veces
 * los puntos de un pedido que ya se acreditó (recibo reimpreso).
 */
async function cuentaDelCliente(
  db: ReturnType<typeof createServiceClient>,
  restaurantId: string,
  order: OrderWithItems,
): Promise<{ saldo: number; yaSumado: boolean } | null> {
  if (!order.customer_id) return null;
  const { data: cliente } = await db.from('customers').select('auth_user_id').eq('id', order.customer_id).maybeSingle();
  if (!cliente?.auth_user_id) return null;
  const [{ data: acct }, { count }] = await Promise.all([
    db.from('loyalty_accounts').select('points_balance').eq('restaurant_id', restaurantId).eq('customer_id', order.customer_id).maybeSingle(),
    db.from('loyalty_transactions').select('id', { count: 'exact', head: true }).eq('order_id', order.id).eq('tipo', 'EARN'),
  ]);
  return { saldo: Number(acct?.points_balance) || 0, yaSumado: (count ?? 0) > 0 };
}
