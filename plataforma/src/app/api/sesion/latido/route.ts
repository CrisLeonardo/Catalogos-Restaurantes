import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { isSessionStale, leerActividad, writeSessionActivity } from '@/lib/auth/session-activity';
import { marcaDePinVencida, OPERATOR_COOKIE, writeOperatorCookie } from '@/lib/auth/operator-session';
import { abrirCocina, cocinaAbierta } from '@/lib/auth/cocina-abierta';

/**
 * EL «LATIDO» DE LA SESIÓN, FUERA DE LAS ACCIONES DE SERVIDOR
 * ------------------------------------------------------------
 * Auditoría de Pedidos profesional (2026-12-12, P0-3). El latido
 * (`SessionHeartbeat`, `OperatorHeartbeat`) era una Server Action que
 * escribe una cookie. Next ejecuta las acciones de UNA EN UNA en el
 * navegador, y escribir una cookie desde una acción obliga a volver a pintar
 * la pantalla: el toque en «Servido» quedaba en fila detrás de un latido de
 * ~0,7–0,8 s (dos con sesión de PIN). Una ruta normal no entra en esa fila
 * ni repinta nada.
 *
 * SEGURIDAD: igual que antes, el usuario SIEMPRE sale de la sesión del
 * servidor, nunca del cliente. Sin sesión no se escribe nada.
 */
export const dynamic = 'force-dynamic';

const SIN_CUERPO = { status: 204, headers: { 'Cache-Control': 'no-store' } } as const;

/**
 * Un toque en la pantalla de Cocina. Renueva el pase de Cocina, y las marcas
 * de siempre SOLO si seguían vivas: tocar una cocina que llevaba horas quieta
 * no puede dejar abiertas la caja ni las finanzas.
 */
async function latidoDeCocina(userId: string): Promise<void> {
  const marcaPin = (await cookies()).get(OPERATOR_COOKIE)?.value;
  const actividad = await leerActividad();
  const viva = !marcaDePinVencida(marcaPin, userId, actividad) && !isSessionStale(actividad, userId);
  if (!viva && !(await cocinaAbierta(userId))) return;
  await abrirCocina(userId);
  if (!viva) return;
  await writeSessionActivity(userId);
  if (marcaPin) await writeOperatorCookie(userId);
}

export async function POST(request: Request) {
  const tipo = new URL(request.url).searchParams.get('tipo');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse(null, SIN_CUERPO);
  if (tipo === 'cocina') await latidoDeCocina(user.id);
  else if (tipo === 'operador') await writeOperatorCookie(user.id);
  else await writeSessionActivity(user.id);
  return new NextResponse(null, SIN_CUERPO);
}
