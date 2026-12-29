import 'server-only';

import { createClient, getStaffUser } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isSessionStale, leerActividad } from '@/lib/auth/session-activity';
import { puertaCerrada } from '@/lib/auth/puerta-del-super';
import { identidadReciente } from '@/lib/auth/reauth';
import { reauthRequerida, type ReauthRequerida } from '@/lib/auth/reauth-policy';

/* ============================================================
   EL CANDADO DEL SUPER ADMIN
   ------------------------------------------------------------
   Vivía dentro de `lib/actions/super-admin.ts`, privado, y estaba bien
   ahí mientras fuera el único archivo que lo necesitaba. Con las
   acciones de cuentas pasan a ser dos, y copiarlo es cómo se llega a
   que una de las dos copias se quede sin la comprobación el día que
   alguien la toque. Mismo motivo que `migracion-ausente.ts`.

   Lo que devuelve NO es un booleano: es el cliente de servicio, que
   salta RLS. Así no existe la forma de olvidarse de comprobar y aun así
   tener con qué escribir — para escribir hay que haber pasado por aquí.
   ============================================================ */

/** Quién está actuando, además de con qué. */
export type SuperAdminSession = {
  db: ReturnType<typeof createServiceClient>;
  actorId: string;
  /** Su correo, para congelarlo en la bitácora. */
  actorEmail: string | null;
};

/**
 * La sesión de Super Admin —cliente de servicio Y quién es— o `null`.
 *
 * Se lee el rol con el cliente de la SESIÓN, no con el de servicio: la
 * pregunta es quién es esta persona, y esa respuesta tiene que salir de
 * su propia sesión.
 *
 * Devuelve también el actor porque la bitácora (migración 132) lo necesita
 * en cada escritura, y sacarlo de aquí evita un segundo `getUser()` por
 * acción — y, sobre todo, evita que alguien registre como actor a quien no
 * pasó por este candado.
 *
 * La sesión que lleva media hora quieta tampoco pasa. Antes eso solo lo
 * miraba el layout al pintar: una pantalla abierta desde ayer ya no se
 * podía recargar, pero sus botones seguían funcionando.
 */
export async function currentSuperAdmin(): Promise<SuperAdminSession | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await getStaffUser();
  if (!user) return null;
  if (isSessionStale(await leerActividad(), user.id, 'SUPER_ADMIN')) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'SUPER_ADMIN' || (await puertaCerrada())) return null;
  return { db: createServiceClient(), actorId: user.id, actorEmail: user.email ?? null };
}

/** Lo que se le contesta a quien no pasa el candado. */
export const NO_AUTORIZADO = { error: 'Tu sesión venció o no tienes permiso. Vuelve a entrar.' };

/**
 * El candado de lo DELICADO: dinero que se deshace, accesos, llaves, borrar.
 *
 * Además de ser super admin, hay que haber demostrado quién es hace menos de
 * 10 minutos (el código de la app, o acabar de entrar). La pantalla abre el
 * diálogo antes de enviar; esto es lo que lo hace cumplir.
 */
export async function superAdminConfirmado(): Promise<
  { sesion: SuperAdminSession } | { fallo: { error: string } | ReauthRequerida }
> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return { fallo: NO_AUTORIZADO };
  if (!(await identidadReciente())) return { fallo: reauthRequerida() };
  return { sesion };
}

/**
 * El cliente de servicio si quien llama es SUPER_ADMIN, o `null`.
 * La forma corta, SOLO para leer: lo que cambia algo usa `currentSuperAdmin()`
 * y deja su nota (lo vigila `lib/super/acciones-con-nota.test.ts`).
 */
export async function verifySuperAdmin() {
  return (await currentSuperAdmin())?.db ?? null;
}
