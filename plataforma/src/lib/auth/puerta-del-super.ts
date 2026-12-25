import 'server-only';

import { cache } from 'react';
import { estaEnControl } from '@/lib/auth/cookie-de-acceso';
import { createServiceClient } from '@/lib/supabase/service';

/* ============================================================
   POR QUÉ PUERTA SE ENTRA AL SUPER ADMIN
   ------------------------------------------------------------
   Leogin Control (`control.<raíz>`) es solo para él. El dominio público
   también lo deja entrar hasta que se cierre esa puerta, en Ajustes ›
   Seguridad; y eso solo se puede hacer desde Leogin Control, que es la
   prueba de que funciona.

   Si algún día `control.` no abriera, poner SUPER_EN_DOMINIO_PUBLICO=1 en
   el servidor vuelve a abrir la del dominio público.
   ============================================================ */

export const CLAVE_PUERTA = 'super_solo_en_control';

export const soloSeEntraPorControl = cache(async (): Promise<boolean> => {
  if (process.env.SUPER_EN_DOMINIO_PUBLICO === '1') return false;
  const { data } = await createServiceClient().from('platform_settings').select('value').eq('key', CLAVE_PUERTA).maybeSingle();
  return data?.value === '1';
});

/** ¿Está cerrada para el super admin la dirección por la que vino esta petición? */
export async function puertaCerrada(): Promise<boolean> {
  return !(await estaEnControl()) && (await soloSeEntraPorControl());
}

/**
 * Tras una contraseña o un Google correctos: ¿es esta la puerta de esta
 * cuenta? `ajena` = no es super admin y esto es Leogin Control; `por-control`
 * = es super admin y la del dominio público está cerrada.
 */
export async function puertaDe(usuario: string): Promise<'bien' | 'ajena' | 'por-control'> {
  const enControl = await estaEnControl();
  const { data } = await createServiceClient().from('profiles').select('role').eq('id', usuario).maybeSingle();
  const esSuper = data?.role === 'SUPER_ADMIN';
  if (enControl) return esSuper ? 'bien' : 'ajena';
  return esSuper && (await soloSeEntraPorControl()) ? 'por-control' : 'bien';
}
