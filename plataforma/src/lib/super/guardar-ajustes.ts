import 'server-only';

import { revalidatePath, updateTag } from 'next/cache';
import type { SuperAdminSession } from '@/lib/auth/super-admin-guard';
import { PRICING_SETTINGS_TAG } from '@/lib/db/billing';
import { logSuper, type AccionSuper } from '@/lib/super-admin-log';

/**
 * Guarda valores de `platform_settings` y anota solo lo que cambió, con el
 * valor de antes. Solo desde una acción: invalida la copia que lee la web.
 */
export async function guardarAjustes(
  sesion: SuperAdminSession, nota: { action: AccionSuper; targetLabel: string }, valores: Record<string, string>,
): Promise<{ error: string } | { cambios: number }> {
  const { db } = sesion;
  const { data, error: errorAntes } = await db.from('platform_settings').select('key, value').in('key', Object.keys(valores));
  // Sin saber qué había no se puede anotar qué cambió.
  if (errorAntes) return { error: 'No se pudo leer lo que está guardado. Inténtalo de nuevo.' };
  const antes = new Map((data ?? []).map((f) => [f.key as string, f.value as string]));
  const cambios = Object.entries(valores).filter(([k, v]) => (antes.get(k) ?? '') !== v);
  if (!cambios.length) return { cambios: 0 };

  const { error } = await db.from('platform_settings').upsert(cambios.map(([key, value]) => ({ key, value })), { onConflict: 'key' });
  if (error) return { error: 'No se pudo guardar. Inténtalo de nuevo.' };
  await logSuper(sesion, { ...nota, meta: { cambios: cambios.map(([que, despues]) => ({ que, antes: antes.get(que) ?? null, despues })) } });
  updateTag(PRICING_SETTINGS_TAG);
  revalidatePath('/super/ajustes', 'layout');
  return { cambios: cambios.length };
}
