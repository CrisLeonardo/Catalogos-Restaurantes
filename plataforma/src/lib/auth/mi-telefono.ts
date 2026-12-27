import 'server-only';
import { escribirCookieDeAcceso, leerCookieDeAcceso } from '@/lib/auth/cookie-de-acceso';
import { mintToken, readToken } from '@/lib/auth/signed-token';
import { personaDelCodigo } from '@/lib/personal-acceso';
import { createServiceClient } from '@/lib/supabase/service';

/* ============================================================
   EL TELÉFONO DE CADA QUIEN
   ------------------------------------------------------------
   Quien entra con su PIN desde un aparato que no es del local (su teléfono)
   no vuelve a decir quién es: la próxima vez sale «Hola, Carlos» y solo
   marca el PIN. Esto NO es un permiso: no abre sesión ni autoriza el
   aparato, solo recuerda a quién preguntarle el PIN.
   ============================================================ */

const COOKIE = 'leogin_yo';
const SCOPE = 'mi-telefono';
const DURA_MS = 180 * 24 * 60 * 60_000;

export type PersonaDelTelefono = { id: string; full_name: string | null };

/** Escribe cookies: solo desde una acción o una ruta. */
export async function recordarPersona(restaurantId: string, profileId: string): Promise<void> {
  await escribirCookieDeAcceso(COOKIE, mintToken(SCOPE, `${restaurantId}~${profileId}`, DURA_MS), Math.round(DURA_MS / 1000));
}

export async function leerPersona(): Promise<{ restaurantId: string; profileId: string } | null> {
  const [restaurantId, profileId] = (readToken(SCOPE, await leerCookieDeAcceso(COOKIE)) ?? '').split('~');
  return restaurantId && profileId ? { restaurantId, profileId } : null;
}

/**
 * De quién es este teléfono en ESTE local: el del enlace que abrió o, si no,
 * el último que entró. Solo gente con PIN vigente aquí: quien ya no trabaja
 * en el local no sale.
 */
export async function personaParaEntrar(restaurantId: string, codigo?: string | null): Promise<PersonaDelTelefono | null> {
  const recordada = codigo ? null : await leerPersona();
  if (!codigo && recordada?.restaurantId !== restaurantId) return null;
  let consulta = createServiceClient().from('staff_pins').select('profile_id, profiles(full_name)').eq('restaurant_id', restaurantId);
  if (recordada) consulta = consulta.eq('profile_id', recordada.profileId);
  const { data } = await consulta;
  const gente = (data ?? []).map((r) => ({
    id: r.profile_id as string,
    full_name: (r.profiles as unknown as { full_name: string | null } | null)?.full_name ?? null,
  }));
  return codigo ? personaDelCodigo(gente, codigo) : gente[0] ?? null;
}
