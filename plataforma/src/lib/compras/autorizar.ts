import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { actorEn, tiene } from '@/lib/auth/capacidades';
import { isModuleActive, type ModulesMap, type ModuleSettings } from '@/lib/modules';

/* ============================================================
   ¿PUEDE ESTA PERSONA USAR COMPRAS AQUÍ?
   ------------------------------------------------------------
   Compras vive con los insumos: el módulo que manda es «Recetas e
   ingredientes» (Premium y Pro). El permiso es la tarea que ya
   existía, «Proveedores y compras» (`proveedores`).
   ============================================================ */

export async function autorizarCompras(
  restaurantId: string,
): Promise<{ error: string } | { ok: true; userId: string }> {
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'proveedores')) {
    return { error: 'Las compras las maneja el dueño o quien tenga la tarea «Proveedores y compras».' };
  }
  const { data: rest } = await createServiceClient()
    .from('restaurants')
    .select('modules, module_settings')
    .eq('id', restaurantId)
    .single();
  if (!rest || !isModuleActive(rest.modules as ModulesMap, rest.module_settings as ModuleSettings, 'recetas')) {
    return { error: 'Compras necesita «Recetas e ingredientes» encendido.' };
  }
  return { ok: true, userId: actor.userId };
}
