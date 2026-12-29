'use server';

/* «Cambiar de usuario»: cierra la sesión de quien entró con PIN. La sesión no
   se cierra sola (lib/auth/session-window.ts). */

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { borrarMarcaDePin } from '@/lib/auth/operator-session';
import { authPathFor } from '@/lib/tenant';

/** "Cambiar de usuario": cierra la sesión de operador. Capa A (el dispositivo
    ya vinculado a su restaurante) no se toca — solo se vuelve a "¿Quién eres?". */
export async function changeOperatorUser(): Promise<void> {
  // Igual que logout() (lib/actions/auth.ts): el restaurante sale del header
  // que puso el proxy para la página de la que se pulsó "Cambiar de usuario",
  // no de la sesión que se está cerrando. Sin esto, quien tocaba "Cambiar"
  // volvía a un login genérico sin PIN ni marca del local.
  const tenantSlug = (await headers()).get('x-tenant-slug');
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: 'local' });
  await borrarMarcaDePin();
  redirect(authPathFor('/admin/login', tenantSlug));
}
