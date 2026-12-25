'use server';

/* Seguridad de tu cuenta de control: otro teléfono, sesiones y cuentas.
   Todo pide el código otra vez: quien encuentre esto abierto no debe poder
   cerrarte la puerta a ti. */

import { revalidatePath } from 'next/cache';
import { estaEnControl } from '@/lib/auth/cookie-de-acceso';
import { CLAVE_PUERTA } from '@/lib/auth/puerta-del-super';
import { superAdminConfirmado } from '@/lib/auth/super-admin-guard';
import { esCodigoValido } from '@/lib/auth/segundo-factor-policy';
import { rateLimit } from '@/lib/rate-limit';
import { guardarAjustes } from '@/lib/super/guardar-ajustes';
import { logSuper } from '@/lib/super-admin-log';
import { createClient, getStaffSessionRaw } from '@/lib/supabase/server';

type Fallo = { error: string; reauth?: true };
type Respuesta = Fallo | { ok: true; msg: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const alDia = () => revalidatePath('/super/ajustes', 'layout');

const telefonosDe = async () => ((await getStaffSessionRaw()).res.data.user?.factors ?? []).filter((f) => f.factor_type === 'totp');

/** Prepara otra app autenticadora y devuelve su QR. */
export async function empezarOtroTelefono(): Promise<Fallo | { factorId: string; qr: string; secreto: string }> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  if (!(await rateLimit(`mfa-inscribir:${sesion.actorId}`, 10, 10 * 60_000))) return { error: 'Demasiados intentos. Espera unos minutos.' };

  const supabase = await createClient();
  // Uno que quedó a medias estorba al siguiente.
  for (const f of await telefonosDe()) if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp', issuer: 'Leogin', friendlyName: `Leogin ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
  });
  if (error || !data) {
    console.error('[seguridad] otro teléfono:', error?.message);
    return { error: 'No se pudo preparar el código. Inténtalo de nuevo.' };
  }
  await logSuper(sesion, { action: 'seguridad.telefono-empezar' });
  return { factorId: data.id, qr: data.totp.qr_code, secreto: data.totp.secret };
}

export async function confirmarOtroTelefono(_previo: null, f: FormData): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const codigo = String(f.get('codigo') ?? '').replace(/\s+/g, ''), factorId = String(f.get('factorId') ?? '');
  if (!esCodigoValido(codigo)) return { error: 'Escribe las 6 cifras que muestra el teléfono nuevo.' };
  if (!(await telefonosDe()).some((t) => t.id === factorId && t.status !== 'verified')) return { error: 'Ese código ya no sirve. Cierra y empieza de nuevo.' };
  if (!(await rateLimit(`mfa-codigo:${sesion.actorId}`, 5, 5 * 60_000))) return { error: 'Demasiados intentos. Espera unos minutos.' };

  const { error } = await (await createClient()).auth.mfa.challengeAndVerify({ factorId, code: codigo });
  if (error) return { error: 'Código incorrecto o vencido. Escribe el que se ve ahora en el teléfono nuevo.' };
  await logSuper(sesion, { action: 'seguridad.telefono' });
  alDia();
  return { ok: true, msg: 'Teléfono agregado. Ya puedes entrar con cualquiera de los dos' };
}

/** Nunca el último: sin ninguno no podrías volver a entrar. */
export async function quitarTelefono(factorId: string): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const buenos = (await telefonosDe()).filter((t) => t.status === 'verified');
  if (!buenos.some((t) => t.id === factorId)) return { error: 'Ese teléfono ya no está.' };
  if (buenos.length < 2) return { error: 'Es el único que tienes. Agrega otro antes de quitarlo.' };

  const { error } = await (await createClient()).auth.mfa.unenroll({ factorId });
  if (error) return { error: 'No se pudo quitar. Inténtalo de nuevo.' };
  await logSuper(sesion, { action: 'seguridad.quitar-telefono' });
  alDia();
  return { ok: true, msg: 'Teléfono quitado' };
}

/** Cierra las sesiones que se nombran. La de este aparato se cierra con «Salir». */
export async function cerrarSesiones(ids: string[]): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const { sesionId } = await getStaffSessionRaw();
  const otras = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && UUID.test(id) && id !== sesionId) : [];
  if (!sesionId || !otras.length) return { error: 'No hay otra sesión que cerrar.' };

  const { data, error } = await sesion.db.rpc('leogin_super_cerrar_sesiones', { p_usuario: sesion.actorId, p_sesiones: otras });
  if (error) return { error: 'No se pudieron cerrar. Inténtalo de nuevo.' };
  const n = Number(data ?? 0);
  await logSuper(sesion, { action: 'seguridad.sesiones', meta: { cerradas: n } });
  alDia();
  return { ok: true, msg: n === 1 ? 'Sesión cerrada' : `${n} sesiones cerradas` };
}

/** Cierra (o vuelve a abrir) el control en el dominio público. */
export async function soloDesdeControl(solo: boolean): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  // Desde aquí mismo: haber entrado por Leogin Control es la prueba de que abre.
  if (!(await estaEnControl())) return { error: 'Esto se cambia desde Leogin Control.' };
  const r = await guardarAjustes(sesion, { action: 'seguridad.puerta', targetLabel: 'Por dónde se entra' }, { [CLAVE_PUERTA]: solo ? '1' : '' });
  if ('error' in r) return r;
  if (!solo) return { ok: true, msg: 'Ya se puede entrar también desde el dominio público' };

  // Las del dominio público ya no abren nada; que tampoco queden vivas.
  const [{ sesionId }, abiertas] = await Promise.all([
    getStaffSessionRaw(), sesion.db.rpc('leogin_super_sesiones', { p_usuario: sesion.actorId }),
  ]);
  const otras = ((abiertas.data ?? []) as { id: string }[]).map((x) => x.id).filter((id) => id !== sesionId);
  if (otras.length) {
    const { error } = await sesion.db.rpc('leogin_super_cerrar_sesiones', { p_usuario: sesion.actorId, p_sesiones: otras });
    if (error) return { ok: true, msg: 'Puerta cerrada. Falta cerrar tus otras sesiones: hazlo en la lista' };
  }
  alDia();
  return { ok: true, msg: 'Ahora solo se entra desde Leogin Control' };
}

/** La cuenta no se borra: deja de ver el control de Leogin y se cierran sus sesiones. */
export async function quitarControl(cuenta: string): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  if (!UUID.test(String(cuenta))) return { error: 'Esa cuenta no es válida.' };
  if (cuenta === sesion.actorId) return { error: 'No puedes quitarte el control a ti mismo.' };

  const { data, error } = await sesion.db.rpc('leogin_super_quitar_control', { p_actor: sesion.actorId, p_objetivo: cuenta });
  if (error) return { error: error.code === 'P0002' ? 'Esa cuenta ya no tenía control.' : 'No se pudo quitar. Inténtalo de nuevo.' };
  await logSuper(sesion, { action: 'seguridad.quitar-control', targetUserId: cuenta, targetLabel: (data as string | null) ?? null });
  alDia();
  revalidatePath('/super/cuentas', 'layout');
  return { ok: true, msg: 'Ya no tiene control' };
}
