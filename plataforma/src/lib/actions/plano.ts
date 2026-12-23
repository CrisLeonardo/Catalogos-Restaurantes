'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { canActOnGroupBranch } from '@/lib/db/admin';
import { canActOnRestaurant } from '@/lib/db/membership';
import { puedeEnSeccion, SIN_SECCION } from '@/lib/auth/seccion';
import { mesasHabilitadas, PLANS, validPlanCode } from '@/lib/plans';
import { MAX_NUMERO_MESA } from '@/lib/mesa-valida';
import { limpiarPlano, mesasTrasAcomodar } from '@/lib/plano-guardar';
import { DEFAULT_CONFIG, type FloorPlan } from '@/lib/theme/defaults';

/**
 * Guarda cómo está acomodado el salón (Mesas › Acomodar).
 *
 * Solo toca el plano y, si se colocó una mesa que no existía, la cantidad de
 * mesas. Nunca la baja: quitar una mesa del plano no la borra ni inutiliza
 * su QR; eso se decide en Ajustes › Salón.
 */
export async function guardarPlano(
  restaurantId: string,
  entrada: FloorPlan,
): Promise<{ error?: string; plano?: FloorPlan; mesas?: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autorizado.' };

  const { data: profile } = await supabase
    .from('profiles').select('restaurant_id, role').eq('id', user.id).single();
  if (!profile) return { error: 'No autorizado.' };

  const superAdmin = profile.role === 'SUPER_ADMIN';
  const permitido = superAdmin
    || (await canActOnRestaurant(profile.restaurant_id, restaurantId))
    || (await canActOnGroupBranch(restaurantId));
  if (!permitido) return { error: 'No autorizado.' };
  if (!superAdmin && !(await puedeEnSeccion(restaurantId, 'ajustes', 'mesas'))) return { error: SIN_SECCION };

  const plano = limpiarPlano(entrada);
  if (!plano) return { error: 'No se pudo leer el plano. Vuelve a abrir Acomodar e inténtalo otra vez.' };

  const db = createServiceClient();
  const [{ data: rest }, { data: fila, error: errorTema }] = await Promise.all([
    db.from('restaurants').select('plan_actual').eq('id', restaurantId).single(),
    db.from('restaurant_themes').select('config').eq('restaurant_id', restaurantId).maybeSingle(),
  ]);
  if (!rest || errorTema) return { error: 'No se pudo comprobar tu salón. Inténtalo de nuevo.' };

  const config = (fila?.config as Record<string, unknown>) ?? {};
  const codigo = validPlanCode(rest.plan_actual);
  const { mesas: cupo, name } = PLANS[codigo];
  const guardadas = Number(config.dineInTableCount ?? DEFAULT_CONFIG.dineInTableCount);
  const visibles = mesasHabilitadas(codigo, guardadas);
  const mesas = mesasTrasAcomodar(visibles, plano);
  if (cupo !== 'unlimited' && mesas > cupo) {
    return { error: cupo ? `Tu plan ${name} incluye hasta ${cupo} mesas.` : 'Para configurar mesas, elige un plan de pago.' };
  }
  if (mesas > MAX_NUMERO_MESA) return { error: `El número de mesa llega hasta ${MAX_NUMERO_MESA}.` };

  /* Las mesas de un plan anterior que hoy no caben siguen guardadas en su
     sitio: si el restaurante vuelve a ese plan, las encuentra puestas. */
  const deAntes = cupo !== 'unlimited' && guardadas > cupo
    ? ((config.floorPlan as FloorPlan | undefined)?.tables ?? [])
      .filter((t) => t.n > cupo && plano.levels.some((l) => l.id === t.level))
    : [];

  const { error } = await db.from('restaurant_themes').upsert({
    restaurant_id: restaurantId,
    config: {
      ...config,
      floorPlan: { ...plano, tables: [...plano.tables, ...deAntes] },
      dineInTableCount: mesas === visibles ? guardadas : mesas,
    },
  }, { onConflict: 'restaurant_id' });
  if (error) return { error: 'No se pudo guardar el plano. Inténtalo de nuevo.' };

  for (const ruta of ['/admin/mesas', '/admin/mesero', '/admin/ajustes/salon', '/admin/ajustes', '/']) revalidatePath(ruta);
  updateTag(`restaurant:${restaurantId}`);
  return { plano, mesas };
}
