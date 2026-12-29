import type { SupabaseClient } from '@supabase/supabase-js';
import { faltaLaFuncion } from '@/lib/db/migracion-ausente';

/**
 * Saca a alguien de todos los aparatos donde tenga la sesión abierta. Hace
 * falta porque las sesiones ya no vencen solas (lib/auth/session-window.ts).
 * Sin la migración 231 no hay cómo: queda como estaba.
 */
export async function cerrarSesionesDe(db: SupabaseClient, userId: string): Promise<void> {
  const { error } = await db.rpc('leogin_cerrar_sesiones_de', { p_usuario: userId });
  if (error && !faltaLaFuncion(error)) console.error('No se pudieron cerrar las sesiones:', error.message);
}
