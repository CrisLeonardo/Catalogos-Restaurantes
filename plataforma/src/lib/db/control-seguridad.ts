import 'server-only';

import { cache } from 'react';
import { headers } from 'next/headers';
import { currentSuperAdmin } from '@/lib/auth/super-admin-guard';
import { describeDevice } from '@/lib/auth/access-log';
import { sendPushToSuperAdmins } from '@/lib/push';
import { clientIp } from '@/lib/rate-limit';
import { logSuper } from '@/lib/super-admin-log';
import { getStaffSessionRaw } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { avisosApagados, CLAVE_AVISOS_APAGADOS, type TipoDeAviso } from '@/lib/super/avisos';

/* ============================================================
   QUIÉN PUEDE ENTRAR AL CONTROL DE LEOGIN (migración 227)
   ------------------------------------------------------------
   Los teléfonos con código, dónde está abierta la sesión y qué cuentas
   tienen control total. Cada parte dice si no se pudo leer: «nadie más
   tiene control» no se afirma sin haberlo leído.
   ============================================================ */

export type Telefono = { id: string; desde: string };
export type SesionAbierta = { id: string; aparato: string | null; ip: string | null; usadaEn: string; creadaEn: string; esta: boolean };
export type CuentaConControl = { id: string; correo: string; entroEn: string | null; telefonos: number; sesiones: number };
export type Seguridad = { telefonos: Telefono[]; sesiones: SesionAbierta[]; otras: CuentaConControl[]; fallos: string[] };

type Fila = { id: string; creada_en: string; usada_en: string; aparato: string | null; ip: string | null };
type Cuenta = { id: string; correo: string | null; entro_en: string | null; telefonos: number; sesiones: number };

export const getSeguridad = cache(async (): Promise<Seguridad> => {
  const [sesion, { res, sesionId }] = await Promise.all([currentSuperAdmin(), getStaffSessionRaw()]);
  if (!sesion) return { telefonos: [], sesiones: [], otras: [], fallos: ['tu cuenta'] };
  const [abiertas, conControl] = await Promise.all([
    sesion.db.rpc('leogin_super_sesiones', { p_usuario: sesion.actorId }),
    sesion.db.rpc('leogin_super_cuentas'),
  ]);
  const fallos: string[] = [];
  if (abiertas.error) { console.error('[seguridad] sesiones:', abiertas.error.message); fallos.push('tus sesiones'); }
  if (conControl.error) { console.error('[seguridad] con control:', conControl.error.message); fallos.push('las cuentas con control'); }
  return {
    fallos,
    telefonos: (res.data.user?.factors ?? []).filter((f) => f.factor_type === 'totp' && f.status === 'verified')
      .map((f) => ({ id: f.id, desde: f.created_at })).sort((a, b) => a.desde.localeCompare(b.desde)),
    sesiones: ((abiertas.data ?? []) as Fila[])
      .map((s) => ({ id: s.id, aparato: s.aparato, ip: s.ip, usadaEn: s.usada_en, creadaEn: s.creada_en, esta: s.id === sesionId }))
      .sort((a, b) => Number(b.esta) - Number(a.esta) || b.usadaEn.localeCompare(a.usadaEn)),
    otras: ((conControl.data ?? []) as Cuenta[]).filter((c) => c.id !== sesion.actorId)
      .map((c) => ({ id: c.id, correo: c.correo ?? 'Sin correo', entroEn: c.entro_en, telefonos: c.telefonos, sesiones: c.sesiones })),
  };
});

/** Lo que falta para que el control quede bien cerrado: el número del índice. */
export const porCerrar = (s: Seguridad) => (s.telefonos.length < 2 ? 1 : 0) + s.otras.length;

/** Los aparatos donde te llegan los avisos. Lanza si no se pudo leer. */
const aparatosDeAviso = cache(async (): Promise<string[]> => {
  const sesion = await currentSuperAdmin();
  if (!sesion) throw new Error('sin sesión');
  const { data, error } = await sesion.db.from('super_push_subscriptions').select('endpoint').eq('user_id', sesion.actorId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((f) => f.endpoint as string);
});
export const aparatosConAvisos = async () => (await aparatosDeAviso()).length;

/** `null` es «no se pudo leer», que no es lo mismo que «ninguno». */
export async function getAvisos(): Promise<{ aparatos: string[] | null; apagados: TipoDeAviso[] | null; fallos: string[] }> {
  const [aparatos, ajuste] = await Promise.all([
    aparatosDeAviso().catch(() => null),
    createServiceClient().from('platform_settings').select('value').eq('key', CLAVE_AVISOS_APAGADOS).maybeSingle(),
  ]);
  return {
    aparatos, apagados: ajuste.error ? null : [...avisosApagados(ajuste.data?.value as string | undefined)],
    fallos: [!aparatos && 'en qué aparatos te avisa', ajuste.error && 'qué avisos apagaste'].filter((x): x is string => !!x),
  };
}

/** Supabase solo ve al servidor de Leogin: desde qué aparato se usa la sesión se anota aquí. */
export async function anotarAparato(sesionId: string | null, agente: string | null, ip: string): Promise<void> {
  if (!sesionId) return;
  const { error } = await createServiceClient().from('super_aparatos')
    .upsert({ sesion: sesionId, aparato: describeDevice(agente), ip: ip === 'unknown' ? null : ip, visto_en: new Date().toISOString() });
  if (error) console.error('[seguridad] aparato:', error.message);
}

/** Alguien terminó de entrar con el código de una cuenta de control total. Nunca frena la entrada. */
export async function avisarEntrada(cuenta: { id: string; email?: string | null }, sesionId: string | null): Promise<void> {
  try {
    const h = await headers();
    const agente = h.get('user-agent');
    const aparato = describeDevice(agente);
    await Promise.all([
      anotarAparato(sesionId, agente, clientIp(h)),
      logSuper({ actorId: cuenta.id, actorEmail: cuenta.email ?? null }, { action: 'seguridad.entrar', meta: { aparato } }),
      sendPushToSuperAdmins({
        title: 'Entraron a tu cuenta de Leogin', body: `Desde ${aparato}. Si no fuiste tú, cierra esa sesión.`,
        url: '/super/ajustes/seguridad', tag: 'super-entrada',
      }, 'entrada'),
    ]);
  } catch (e) {
    console.error('[seguridad] entrada:', e instanceof Error ? e.message : e);
  }
}
