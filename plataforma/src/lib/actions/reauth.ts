'use server';

/* ============================================================
   «CONFIRMA QUE ERES TÚ» — las dos acciones del diálogo (ACC-09)
   ------------------------------------------------------------
   Ver lib/auth/reauth.ts. Quien tiene app autenticadora confirma con su
   código de 6 cifras: demuestra más que la contraseña y es lo que ya usa
   para entrar. Los demás, con su contraseña, que se comprueba con un cliente
   aparte que no toca las cookies de la sesión (mismo motivo que en
   password-change.ts).
   ============================================================ */

import { headers } from 'next/headers';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { createClient, getStaffUser } from '@/lib/supabase/server';
import { identidadReciente, marcarIdentidadConfirmada } from '@/lib/auth/reauth';
import { puedeCambiarContrasena } from '@/lib/auth/password-change-rules';
import { esCodigoValido } from '@/lib/auth/segundo-factor-policy';
import { rateLimit, clientIp } from '@/lib/rate-limit';

/** Lo que la pantalla necesita saber para abrir (o no) el diálogo. */
export type EstadoIdentidad =
  | { reciente: true }
  /** `conGoogle`: la cuenta no tiene contraseña, se confirma con Google. */
  | { reciente: false; conGoogle: boolean; conCodigo: boolean };

type ConFactores = { factors?: { id: string; status: string; factor_type?: string }[] | null };

/** Las apps autenticadoras que esta cuenta ya tiene confirmadas. */
function appsDe(user: ConFactores): string[] {
  return (user.factors ?? []).filter((f) => f.factor_type === 'totp' && f.status === 'verified').map((f) => f.id);
}

export async function necesitoReautenticar(): Promise<EstadoIdentidad> {
  if (await identidadReciente()) return { reciente: true };
  const { data: { user } } = await getStaffUser();
  const puede = user ? puedeCambiarContrasena(user) : null;
  const conCodigo = !!user && appsDe(user).length > 0;
  return { reciente: false, conCodigo, conGoogle: !conCodigo && !!puede && !puede.ok && !!puede.google };
}

export type ConfirmarState = { error: string } | { ok: true } | null;

export async function confirmarIdentidad(_prev: ConfirmarState, formData: FormData): Promise<ConfirmarState> {
  const { data: { user } } = await getStaffUser();
  if (!user?.email) return { error: 'Tu sesión venció. Vuelve a entrar.' };

  const apps = appsDe(user);
  const codigo = String(formData.get('codigo') ?? '').replace(/\s+/g, '');
  const password = String(formData.get('password') ?? '');
  if (apps.length && !esCodigoValido(codigo)) return { error: 'Escribe las 6 cifras que muestra tu app.' };
  if (!apps.length && !password) return { error: 'Escribe tu contraseña.' };

  const ip = clientIp(await headers());
  if (!(await rateLimit(`reauth:${user.id}`, 6, 10 * 60_000)) ||
      !(await rateLimit(`reauth-ip:${ip}`, 20, 10 * 60_000))) {
    return { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
  }

  if (apps.length) {
    const supabase = await createClient();
    // Puede haber más de un teléfono inscrito: vale el código de cualquiera.
    for (const factorId of apps) {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: codigo });
      if (!error) {
        await marcarIdentidadConfirmada(user.id);
        return { ok: true };
      }
    }
    return { error: 'Código incorrecto o vencido. Escribe el que se ve ahora en la app.' };
  }

  const aparte = createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await aparte.auth.signInWithPassword({ email: user.email, password });
  if (error) return { error: 'Esa no es tu contraseña.' };
  await aparte.auth.signOut({ scope: 'local' });

  await marcarIdentidadConfirmada(user.id);
  return { ok: true };
}
