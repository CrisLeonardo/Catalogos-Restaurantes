import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';

export type PinDeDesbloqueo = ({ tabla: 'staff_pins'; columna: 'profile_id' } | { tabla: 'pins_de_bloqueo'; columna: 'user_id' }) & {
  pin_hash: string;
  pin_salt: string;
  failed_attempts: number;
  locked_until: string | null;
};

const CAMPOS = 'pin_hash, pin_salt, failed_attempts, locked_until';

/** El PIN que quita el bloqueo: el de entrar si es del equipo; si no, el propio (migración 232). */
export async function pinDeDesbloqueo(db: SupabaseClient, userId: string): Promise<PinDeDesbloqueo | null> {
  const equipo = await db.from('staff_pins').select(CAMPOS).eq('profile_id', userId).maybeSingle();
  if (equipo.data) return { tabla: 'staff_pins', columna: 'profile_id', ...(equipo.data as Omit<PinDeDesbloqueo, 'tabla' | 'columna'>) };
  const propio = await db.from('pins_de_bloqueo').select(CAMPOS).eq('user_id', userId).maybeSingle();
  if (propio.data) return { tabla: 'pins_de_bloqueo', columna: 'user_id', ...(propio.data as Omit<PinDeDesbloqueo, 'tabla' | 'columna'>) };
  return null;
}
