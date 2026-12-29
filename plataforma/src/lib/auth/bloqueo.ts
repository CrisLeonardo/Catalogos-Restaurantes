import 'server-only';
import { borrarCookieDeAcceso, escribirCookieDeAcceso, leerCookieDeAcceso } from '@/lib/auth/cookie-de-acceso';
import { mintToken, readToken } from '@/lib/auth/signed-token';
import { VIDA_DE_LA_MARCA_S } from '@/lib/auth/session-window';
import { GRACIA_MS, minutosValidos, type MinutosDeBloqueo } from '@/lib/bloqueo-opciones';

/* ============================================================
   BLOQUEO DE PANTALLA — lo que recuerda el servidor
   ------------------------------------------------------------
   Dos cookies de ESTE aparato: a los cuántos minutos se bloquea, y una
   marca firmada de «quién la tiene abierta y hasta cuándo». Sin marca
   vigente para quien entró, la pantalla se pinta bloqueada: recargar no la
   abre. La sesión sigue puesta; esto no la cierra.

   Es un bloqueo de PANTALLA: frena a quien llega al aparato, no impide las
   peticiones que esa sesión ya podía hacer.
   ============================================================ */

const AJUSTE = 'leogin_bloqueo';
const MARCA = 'leogin_pantalla';
const SCOPE = 'pantalla-abierta';

export const minutosDeBloqueo = async () => minutosValidos(await leerCookieDeAcceso(AJUSTE));

/** Solo desde una acción o un Route Handler (escriben cookies). */
export async function guardarMinutos(minutos: MinutosDeBloqueo): Promise<void> {
  if (!minutos) return borrarCookieDeAcceso(AJUSTE);
  await escribirCookieDeAcceso(AJUSTE, String(minutos), VIDA_DE_LA_MARCA_S);
}

/** Quien llama responde por que `userId` salga de una sesión verificada. */
export async function abrirPantalla(userId: string, minutos?: MinutosDeBloqueo): Promise<void> {
  const cuantos = minutos ?? await minutosDeBloqueo();
  if (!cuantos) return;
  await escribirCookieDeAcceso(MARCA, mintToken(SCOPE, userId, cuantos * 60_000 + GRACIA_MS), VIDA_DE_LA_MARCA_S);
}

export const cerrarPantalla = () => borrarCookieDeAcceso(MARCA);

/** Quién la tiene abierta y cuánto lleva sin usarse; null si está cerrada. */
export async function pantallaAbierta(): Promise<{ userId: string; minutos: MinutosDeBloqueo; sinUsoMs: number } | null> {
  const [minutos, marca] = await Promise.all([minutosDeBloqueo(), leerCookieDeAcceso(MARCA)]);
  const userId = readToken(SCOPE, marca);
  if (!minutos || !userId) return null;
  const vence = Number(marca!.split('.')[1]);
  return { userId, minutos, sinUsoMs: Math.max(0, Date.now() - (vence - minutos * 60_000 - GRACIA_MS)) };
}

/** Alarga la marca vigente. Una que ya venció no revive: hace falta el PIN. */
export async function renovarPantalla(): Promise<string | null> {
  const abierta = await pantallaAbierta();
  if (!abierta) return null;
  await abrirPantalla(abierta.userId, abierta.minutos);
  return abierta.userId;
}

/** Cómo pintar el panel de esta persona en este aparato. Lectura pura. */
export async function bloqueoDe(userId: string): Promise<{ minutos: MinutosDeBloqueo; bloqueada: boolean }> {
  const minutos = await minutosDeBloqueo();
  if (!minutos) return { minutos, bloqueada: false };
  return { minutos, bloqueada: readToken(SCOPE, await leerCookieDeAcceso(MARCA)) !== userId };
}
