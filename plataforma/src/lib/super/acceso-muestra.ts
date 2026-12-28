import 'server-only';

import { randomBytes, randomInt } from 'node:crypto';
import type { SuperAdminSession } from '@/lib/auth/super-admin-guard';
import { findAccountIdByEmail } from '@/lib/db/accounts';
import { staffUsernameEmail } from '@/lib/staff-email';
import { claveDeMuestra, PERMISOS_DE_MUESTRA, USUARIO_DE_MUESTRA } from './muestra';

/* ============================================================
   CREAR Y QUITAR EL ACCESO DE UNA CARTA DE MUESTRA (migración 229)
   ------------------------------------------------------------
   El único candado que importa: a un local que ya es de un cliente no
   se le crea nunca. Se crea en una carta de muestra, o en la carta de un
   prospecto donde todavía no entra nadie (las de antes de marcarlas),
   que de paso queda marcada como muestra.
   ============================================================ */

type Db = SuperAdminSession['db'];
type Resultado = { clave: string; nombre: string; nuevo: boolean } | { error: string };

const NO_SE_PUDO = { error: 'No se pudo crear su acceso. Inténtalo de nuevo.' };

export async function asegurarAccesoDeMuestra(db: Db, restaurantId: string): Promise<Resultado> {
  const [local, ya] = await Promise.all([
    db.from('restaurants').select('name, es_muestra').eq('id', restaurantId).maybeSingle(),
    db.from('accesos_de_muestra').select('clave').eq('restaurant_id', restaurantId).maybeSingle(),
  ]);
  if (local.error || ya.error) return NO_SE_PUDO;
  if (!local.data) return { error: 'Ese local ya no existe.' };
  const nombre = local.data.name as string;
  if (ya.data) return { clave: ya.data.clave as string, nombre, nuevo: false };

  const eraMuestra = local.data.es_muestra === true;
  if (!eraMuestra) {
    const [prospecto, miembros, perfiles] = await Promise.all([
      db.from('prospectos').select('id').eq('muestra_id', restaurantId).neq('etapa', 'cliente').limit(1),
      db.from('restaurant_members').select('user_id').eq('restaurant_id', restaurantId).limit(1),
      db.from('profiles').select('id').eq('restaurant_id', restaurantId).limit(1),
    ]);
    // Una lectura que falla no es «no entra nadie».
    if (prospecto.error || miembros.error || perfiles.error) return NO_SE_PUDO;
    if (!prospecto.data?.length || miembros.data?.length || perfiles.data?.length) {
      return { error: `${nombre} ya es de un cliente: no se le pone acceso de muestra.` };
    }
    const { error } = await db.from('restaurants').update({ es_muestra: true }).eq('id', restaurantId);
    if (error) return NO_SE_PUDO;
  }
  const deshacer = async (userId?: string) => {
    if (userId) await db.auth.admin.deleteUser(userId);
    if (!eraMuestra) await db.from('restaurants').update({ es_muestra: false }).eq('id', restaurantId);
    return NO_SE_PUDO;
  };

  const clave = claveDeMuestra(randomInt);
  const email = staffUsernameEmail(restaurantId, USUARIO_DE_MUESTRA);
  const cuenta = { password: clave, app_metadata: { muestra: true } };
  const creada = await db.auth.admin.createUser({ ...cuenta, email, email_confirm: true, user_metadata: { full_name: 'Demostración' } });
  let userId = creada.data?.user?.id;
  if (!userId) {
    // Quedó de un intento a medias: se le pone la contraseña nueva.
    userId = (await findAccountIdByEmail(email)) ?? undefined;
    if (!userId || (await db.auth.admin.updateUserById(userId, cuenta)).error) return deshacer();
  }

  const datos = { restaurant_id: restaurantId, permissions: PERMISOS_DE_MUESTRA };
  const { error: errPerfil } = await db.from('profiles').upsert({ id: userId, role: 'RESTAURANT_STAFF', full_name: 'Demostración', ...datos });
  if (errPerfil) return deshacer(userId);
  const { error: errMiembro } = await db.from('restaurant_members')
    .upsert({ user_id: userId, role: 'STAFF', status: 'active', puesto: null, ...datos }, { onConflict: 'user_id,restaurant_id' });
  if (errMiembro) return deshacer(userId);

  const { error } = await db.from('accesos_de_muestra').insert({ restaurant_id: restaurantId, user_id: userId, clave });
  if (error?.code === '23505') {
    // Dos toques a la vez: manda el que se guardó primero.
    const { data } = await db.from('accesos_de_muestra').select('clave').eq('restaurant_id', restaurantId).maybeSingle();
    if (!data) return NO_SE_PUDO;
    await db.auth.admin.updateUserById(userId, { password: data.clave as string });
    return { clave: data.clave as string, nombre, nuevo: false };
  }
  if (error) return deshacer(userId);
  return { clave, nombre, nuevo: true };
}

/** Al volverse cliente, o al dejar de ser muestra: esa llave deja de servir. */
export async function quitarAccesoDeMuestra(db: Db, restaurantId: string): Promise<boolean> {
  const { data, error } = await db.from('accesos_de_muestra').select('user_id').eq('restaurant_id', restaurantId).maybeSingle();
  if (error) return false;
  if (!data) return true;
  return borrarCuentaDeMuestra(db, data.user_id as string);
}

/** La fila del acceso, el perfil y la membresía se van con la cuenta. */
export async function borrarCuentaDeMuestra(db: Db, userId: string): Promise<boolean> {
  if (!(await db.auth.admin.deleteUser(userId)).error) return true;
  // Si algo quedó firmado a su nombre (una anulación), no se puede borrar: se le cierra.
  const cerrada = await db.auth.admin.updateUserById(userId, { ban_duration: '876000h', password: randomBytes(24).toString('base64url') });
  if (cerrada.error) return false;
  const salidas = await Promise.all([
    db.from('restaurant_members').delete().eq('user_id', userId),
    db.from('profiles').update({ restaurant_id: null, permissions: [] }).eq('id', userId),
    db.from('accesos_de_muestra').delete().eq('user_id', userId),
  ]);
  return salidas.every((r) => !r.error);
}
