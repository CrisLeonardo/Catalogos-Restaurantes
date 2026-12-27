import 'server-only';
import { escribirCookieDeAcceso, leerCookieDeAcceso } from '@/lib/auth/cookie-de-acceso';
import { mintToken, readToken } from '@/lib/auth/signed-token';
import { personaDelCodigo } from '@/lib/personal-acceso';
import { createServiceClient } from '@/lib/supabase/service';

/* ============================================================
   EL TELÉFONO DE CADA QUIEN
   ------------------------------------------------------------
   En un aparato que no es del local se recuerda quién entró con su PIN. No es
   un permiso: no abre sesión ni autoriza el aparato. Sirve para que
     · quien abre el acceso con su turno abierto pase directo;
     · un teléfono donde entran varios pida el PIN cada 30 min, no cada 12 h;
     · los demás teléfonos tengan pocos intentos de PIN al día.
   ============================================================ */

const COOKIE = 'leogin_yo';
const SCOPE = 'mi-telefono';
const DURA_MS = 180 * 24 * 60 * 60_000;

export type PersonaDelTelefono = { id: string; full_name: string | null };

/** `compartido`: ya entró más de una persona del local en este teléfono. */
export type Telefono = { restaurantId: string; profileId: string; compartido: boolean };

/** Escribe cookies: solo desde una acción o una ruta. */
export async function recordarPersona(restaurantId: string, profileId: string): Promise<void> {
  const antes = await leerPersona();
  const compartido = antes?.restaurantId === restaurantId && (antes.compartido || antes.profileId !== profileId);
  const dato = `${restaurantId}~${profileId}${compartido ? '~varios' : ''}`;
  await escribirCookieDeAcceso(COOKIE, mintToken(SCOPE, dato, DURA_MS), Math.round(DURA_MS / 1000));
}

export async function leerPersona(): Promise<Telefono | null> {
  const [restaurantId, profileId, marca] = (readToken(SCOPE, await leerCookieDeAcceso(COOKIE)) ?? '').split('~');
  return restaurantId && profileId ? { restaurantId, profileId, compartido: marca === 'varios' } : null;
}

/** ¿Es el teléfono de esta persona, y solo suyo? Entonces pasa directo a su turno. */
export async function esSuTelefono(restaurantId: string, profileId: string): Promise<boolean> {
  const t = await leerPersona();
  return !!t && !t.compartido && t.restaurantId === restaurantId && t.profileId === profileId;
}

/**
 * A quién señala el enlace que le mandó el dueño. Solo gente con PIN vigente
 * en este local: quien ya no trabaja aquí no sale.
 */
export async function personaDelEnlace(restaurantId: string, codigo: string): Promise<PersonaDelTelefono | null> {
  const { data } = await createServiceClient()
    .from('staff_pins').select('profile_id, profiles(full_name)').eq('restaurant_id', restaurantId);
  const gente = (data ?? []).map((r) => ({
    id: r.profile_id as string,
    full_name: (r.profiles as unknown as { full_name: string | null } | null)?.full_name ?? null,
  }));
  return personaDelCodigo(gente, codigo);
}
