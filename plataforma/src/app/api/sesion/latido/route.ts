import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { leerActividad, marcaCaducada, writeSessionActivity } from '@/lib/auth/session-activity';
import { esSesionDePin, OPERATOR_COOKIE, writeOperatorCookie } from '@/lib/auth/operator-session';

/**
 * EL «LATIDO» DE LA SESIÓN, FUERA DE LAS ACCIONES DE SERVIDOR
 * ------------------------------------------------------------
 * Auditoría de Pedidos profesional (2026-12-12, P0-3). El latido
 * (`SessionHeartbeat`) era una Server Action que escribe una cookie. Next
 * ejecuta las acciones de UNA EN UNA en el navegador, y escribir una cookie
 * desde una acción obliga a volver a pintar la pantalla: el toque en
 * «Servido» quedaba en fila detrás de un latido de ~0,7–0,8 s. Una ruta normal
 * no entra en esa fila ni repinta nada.
 *
 * SEGURIDAD: el usuario SIEMPRE sale de la sesión del servidor, nunca del
 * cliente. Sin sesión no se escribe nada.
 */
export const dynamic = 'force-dynamic';

const SIN_CUERPO = { status: 204, headers: { 'Cache-Control': 'no-store' } } as const;

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse(null, SIN_CUERPO);
  // Un toque no revive una marca ya vencida: hay que volver a entrar.
  if (!marcaCaducada(await leerActividad(), user.id)) await writeSessionActivity(user.id);
  // La de PIN se renueva para que dure lo que dura la sesión.
  if (esSesionDePin((await cookies()).get(OPERATOR_COOKIE)?.value, user.id)) await writeOperatorCookie(user.id);
  return new NextResponse(null, SIN_CUERPO);
}
