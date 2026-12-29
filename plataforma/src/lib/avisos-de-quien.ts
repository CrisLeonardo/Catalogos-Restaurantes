import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Deja de mandar avisos a los aparatos de alguien que ya no entra: los pedidos
 * llevan el nombre del cliente. Sin `restaurantId`, de todos sus locales.
 * Borrar la cuenta ya los quita solos (migración 230, en cascada). Sin esa
 * migración el borrado devuelve error y no hay nada que hacer.
 */
export async function olvidarAvisos(db: SupabaseClient, userId: string, restaurantId?: string): Promise<void> {
  const borrar = db.from('push_subscriptions').delete().eq('user_id', userId);
  await (restaurantId ? borrar.eq('restaurant_id', restaurantId) : borrar);
}
