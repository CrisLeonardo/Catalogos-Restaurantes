'use server';

/* Sacar esta cuenta de los demás aparatos. */

import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { logActivity } from '@/lib/activity';
import { bloqueoDe } from '@/lib/auth/bloqueo';

/** Saca a esta cuenta de los demás aparatos (un teléfono perdido). Este sigue. */
export async function cerrarOtrasSesiones(endpoint: string | null): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Tu sesión se cerró. Vuelve a entrar.' };
  if ((await bloqueoDe(user.id)).bloqueada) return { error: 'Desbloquea la pantalla primero.' };
  const { error } = await supabase.auth.signOut({ scope: 'others' });
  if (error) return { error: 'No se pudo. Revisa la conexión e inténtalo de nuevo.' };

  /* Y que dejen de recibir avisos con datos de clientes (migración 230). */
  const db = createServiceClient();
  const borrar = db.from('push_subscriptions').delete().eq('user_id', user.id);
  await (endpoint ? borrar.neq('endpoint', endpoint) : borrar);

  const { data: perfil } = await db.from('profiles').select('full_name, restaurant_id').eq('id', user.id).maybeSingle();
  if (perfil?.restaurant_id) {
    await logActivity({
      restaurantId: perfil.restaurant_id as string, actorId: user.id, action: 'staff',
      entity: (perfil.full_name as string | null) ?? undefined, meta: { cerro_otros_aparatos: true },
    });
  }
  return { ok: true };
}
