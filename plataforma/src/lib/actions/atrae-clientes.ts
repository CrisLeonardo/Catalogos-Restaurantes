'use server';

import { revalidatePath } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
import { actorEn, tiene } from '@/lib/auth/capacidades';
import { diaDeNegocio } from '@/lib/caja/dia';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';

/**
 * «Por hoy, listo» (Atrae clientes, fase 5): alguien compartió o descargó
 * una pieza, o tocó «Hoy no» en la tarjeta de Hoy. Guarda el día de
 * negocio en `module_settings.atrae.listoEl` y la tarjeta no vuelve hasta
 * mañana, en ningún aparato. Lo puede marcar quien puede abrir Atrae
 * clientes. Nunca molesta: si falla, a lo sumo la tarjeta sigue ahí.
 */
export async function marcarAtraeListo(restaurantId: string): Promise<{ ok: true } | { error: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return { error: 'No autorizado.' };
  const actor = await actorEn(restaurantId);
  if (!actor || !tiene(actor, 'qr')) return { error: 'No autorizado.' };

  const db = createServiceClient();
  const { data: rest, error: errLeer } = await db
    .from('restaurants')
    .select('module_settings, timezone')
    .eq('id', restaurantId)
    .single();
  if (errLeer || !rest) return { error: 'No se pudo guardar.' };

  const hoy = diaDeNegocio(new Date(), rest.timezone || 'America/Guatemala', await corteDelRestaurante(restaurantId));
  const actual = (rest.module_settings ?? {}) as Record<string, Record<string, unknown> | undefined>;
  if (actual.atrae?.listoEl === hoy) return { ok: true };
  const siguiente = { ...actual, atrae: { ...(actual.atrae ?? {}), listoEl: hoy } };
  const { error } = await db.from('restaurants').update({ module_settings: siguiente }).eq('id', restaurantId);
  if (error) return { error: 'No se pudo guardar.' };
  revalidatePath('/admin');
  return { ok: true };
}
