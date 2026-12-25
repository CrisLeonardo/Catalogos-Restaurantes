'use server';

import { headers } from 'next/headers';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { hostSeguro, esHostDeControl, hostDeLaPeticion } from '@/lib/super/control-host';
import { createOAuthCallbackClient } from '@/lib/supabase/server';

/**
 * «Continuar con Google» en Leogin Control. Lo empieza el servidor y no el
 * navegador: ahí ninguna cookie de acceso se puede leer desde la página, y la
 * que comprueba el regreso de Google tampoco.
 */
export async function googleEnControl(intent: 'login' | 'reauth', next?: string): Promise<{ url: string } | { error: string }> {
  const fallo = { error: 'No pudimos abrir el acceso con Google. Intenta con tu correo.' };
  const h = await headers();
  const host = hostDeLaPeticion(h);
  if (!host || !esHostDeControl(host)) return fallo;
  if (!(await rateLimit(`google-control:${clientIp(h)}`, 20, 5 * 60_000))) return { error: 'Demasiados intentos. Espera unos minutos.' };

  const vuelta = new URLSearchParams({ intent: intent === 'reauth' ? 'reauth' : 'login' });
  if (typeof next === 'string' && next.startsWith('/')) vuelta.set('next', next);
  const supabase = await createOAuthCallbackClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${hostSeguro(host) ? 'https' : 'http'}://${host}/admin/auth/google/callback?${vuelta}`,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });
  return error || !data.url ? fallo : { url: data.url };
}
