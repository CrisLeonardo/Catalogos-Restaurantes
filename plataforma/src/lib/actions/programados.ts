'use server';

/* Pedidos programados desde el panel (migración 209). Maqueta aprobada el
   2026-11-30: docs/diseno/MAQUETA_PEDIDOS_GUARDADOS_Y_PROGRAMADOS_2026-11-30.html */

import { revalidatePath } from 'next/cache';
import { getAdminContext } from '@/lib/db/admin';
import { can } from '@/lib/permissions';
import { createServiceClient } from '@/lib/supabase/service';
import { liberarProgramados } from '@/lib/programados-servidor';
import { faltaLaColumna } from '@/lib/db/migracion-ausente';
import { logActivity } from '@/lib/activity';

/**
 * El panel abierto lo pide cada minuto: pasa a cocina los programados cuya
 * hora de preparar ya llegó. Cualquiera del local puede pedirlo; la
 * transición es la misma que «Aceptar» y no dobla comandas.
 */
export async function liberarProgramadosAhora(): Promise<{ pasaron: number }> {
  const ctx = await getAdminContext();
  const restaurantId = ctx?.restaurant?.id;
  if (!restaurantId) return { pasaron: 0 };
  const pasaron = await liberarProgramados(restaurantId, { cadaMs: 20_000 });
  if (pasaron > 0) revalidatePath('/admin/pedidos');
  return { pasaron };
}

/**
 * «Aceptar» un programado antes de su hora: queda aceptado y en espera; a su
 * hora pasa solo a cocina. Si su hora ya llegó, pasa de una vez.
 */
export async function aceptarProgramado(orderId: string): Promise<{ ok?: boolean; error?: string }> {
  const ctx = await getAdminContext();
  const restaurantId = ctx?.restaurant?.id;
  if (!ctx || !restaurantId) return { error: 'No autorizado.' };
  if (!can(ctx.profile.role, ctx.profile.permissions, 'pedidos')) return { error: 'No tienes permiso para aceptar pedidos.' };

  const { data, error } = await createServiceClient()
    .from('orders')
    .update({ programado_aceptado_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'NEW')
    .not('programado_para', 'is', null)
    .is('programado_aceptado_at', null)
    .select('id');
  if (error) return { error: 'No se pudo aceptar. Inténtalo de nuevo.' };
  if (!data?.length) return { error: 'Este pedido ya se aceptó o ya no está esperando.' };

  logActivity({ restaurantId, actorId: ctx.userId, action: 'order_status', entity: 'PROGRAMADO_ACEPTADO', meta: { orderId } });
  await liberarProgramados(restaurantId);
  revalidatePath('/admin/pedidos');
  return { ok: true };
}

/** El interruptor de Ajustes › Pedidos en línea. Apagado de entrada. */
export async function setAceptaProgramados(activo: boolean): Promise<{ ok?: boolean; error?: string }> {
  const ctx = await getAdminContext();
  const restaurantId = ctx?.restaurant?.id;
  if (!ctx || !restaurantId) return { error: 'No autorizado.' };
  if (!can(ctx.profile.role, ctx.profile.permissions, 'ajustes')) return { error: 'No tienes permiso para cambiar los ajustes.' };

  const { error } = await createServiceClient()
    .from('restaurants')
    .update({ acepta_programados: activo === true })
    .eq('id', restaurantId);
  if (faltaLaColumna(error)) return { error: 'Falta aplicar la migración 209 en la base de datos.' };
  if (error) return { error: 'No se pudo guardar. Inténtalo de nuevo.' };

  logActivity({ restaurantId, actorId: ctx.userId, action: 'ajuste', entity: 'Pedidos programados', meta: { acepta_programados: activo === true } });
  revalidatePath('/admin/ajustes');
  return { ok: true };
}
