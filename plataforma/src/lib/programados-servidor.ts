/* ============================================================
   PEDIDOS PROGRAMADOS · paso a cocina (migración 209)
   ------------------------------------------------------------
   Un programado aceptado espera en NEW hasta `preparar_desde`. A esa
   hora pasa a PREP, imprime su comanda y avisa al cliente (si el local
   tiene WhatsApp conectado), igual que si alguien hubiera tocado
   «Aceptar» en ese momento.

   No hay un reloj en el servidor que lo haga solo: lo piden el panel
   abierto (cada minuto, `liberarProgramadosAhora`) y el agente de la PC
   del local en cada consulta. Si nadie tiene nada abierto, pasa en cuanto
   alguien abre el panel. La transición es atómica (`status = 'NEW'` en
   el UPDATE): dos pantallas a la vez no imprimen dos comandas.

   Módulo de servidor sin «use server»: no se puede llamar desde el
   navegador; la acción que lo envuelve comprueba la sesión.
   ============================================================ */

import { createServiceClient } from '@/lib/supabase/service';
import { enqueueKitchenForOrder } from '@/lib/print-agent';
import { notifyOrderStatus } from '@/lib/whatsapp/notify';

/** Última revisión por restaurante, para no consultar en cada poll del agente. */
const ultimaRevision = new Map<string, number>();

/**
 * Pasa a cocina los programados aceptados cuya hora de preparar ya llegó.
 * Devuelve cuántos pasaron. Sin la migración 209 no hace nada.
 */
export async function liberarProgramados(restaurantId: string, opciones: { cadaMs?: number } = {}): Promise<number> {
  if (opciones.cadaMs) {
    const antes = ultimaRevision.get(restaurantId) ?? 0;
    if (Date.now() - antes < opciones.cadaMs) return 0;
    ultimaRevision.set(restaurantId, Date.now());
  }
  const db = createServiceClient();
  const ahora = new Date().toISOString();
  const { data, error } = await db
    .from('orders')
    .select('id')
    .eq('restaurant_id', restaurantId)
    .eq('status', 'NEW')
    .not('programado_aceptado_at', 'is', null)
    .lte('preparar_desde', ahora)
    .limit(20);
  if (error || !data?.length) return 0;

  let pasaron = 0;
  for (const { id } of data as { id: string }[]) {
    const { data: cambio } = await db
      .from('orders')
      .update({ status: 'PREP', accepted_at: ahora })
      .eq('id', id)
      .eq('restaurant_id', restaurantId)
      .eq('status', 'NEW')
      .select('id');
    if (!cambio?.length) continue;
    pasaron++;
    await Promise.allSettled([enqueueKitchenForOrder(restaurantId, id), notifyOrderStatus(id, 'PREP')]);
  }
  return pasaron;
}

/** ¿Acepta programados este restaurante? false también sin la migración 209. */
export async function aceptaProgramados(restaurantId: string): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from('restaurants').select('acepta_programados').eq('id', restaurantId).maybeSingle();
  if (error) return false;
  return (data as { acepta_programados?: boolean } | null)?.acepta_programados === true;
}
