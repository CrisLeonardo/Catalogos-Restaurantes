import 'server-only';
import { abrirPantalla } from '@/lib/auth/bloqueo';
import { borrarCookieDeAcceso, escribirCookieDeAcceso, leerCookieDeAcceso } from '@/lib/auth/cookie-de-acceso';
import { mintToken, readToken } from '@/lib/auth/signed-token';
import { VENTANA_SUPER_MS, VIDA_DE_LA_MARCA_S } from '@/lib/auth/session-window';

/* ============================================================
   LA MARCA DE ACTIVIDAD
   ------------------------------------------------------------
   Cookie firmada con «quién» y «hasta cuándo». Solo el Super Admin se cierra
   cuando pasa (session-window.ts). Va firmada: se comprueba sin consultar
   nada, y nadie puede alargarse el plazo editando la cookie.
   ============================================================ */

const COOKIE = 'leogin_seen';
const SCOPE = 'session-seen';

/** La marca de este aparato, tal cual: se le pasa a `isSessionStale`. */
export const leerActividad = () => leerCookieDeAcceso(COOKIE);
export const borrarActividad = () => borrarCookieDeAcceso(COOKIE);

/**
 * ¿Ya pasó el plazo de la marca de este usuario?
 *
 * Sin cookie (login recién hecho, antes de que el latido o el propio login la
 * escriban) NO cuenta como pasado, para no dejar sin entrar a quien recién
 * inició sesión.
 *
 * Lectura pura (no escribe cookies) — apta para un Server Component.
 */
export function marcaCaducada(cookieValue: string | undefined, userId: string): boolean {
  if (!cookieValue) return false;

  // Formato viejo, de antes de ACC-08: `<uuid>:<ms>`.
  if (cookieValue.includes(':')) {
    const [seenUserId, seenAtRaw] = cookieValue.split(':');
    if (seenUserId !== userId) return false;
    const seenAt = Number(seenAtRaw);
    return !Number.isFinite(seenAt) || Date.now() - seenAt > VENTANA_SUPER_MS;
  }

  // Formato firmado: `<uuid>.<vence>.<firma>` (hasta el 2026-12-28 el valor
  // llevaba además `~corta` o `~larga`). La marca de OTRA cuenta no cuenta; la
  // propia vale mientras su firma sea buena y no haya vencido.
  if (cookieValue.split('.')[0]?.split('~')[0] !== userId) return false;
  return readToken(SCOPE, cookieValue) === null;
}

/** ¿Hay que sacarlo por inactividad? Solo al Super Admin. */
export function isSessionStale(cookieValue: string | undefined, userId: string, role: string | null | undefined): boolean {
  return role === 'SUPER_ADMIN' && marcaCaducada(cookieValue, userId);
}

/**
 * Renueva la marca de actividad para `userId` (el latido).
 *
 * Escribe cookies → solo desde una Server Action o un Route Handler. Quien
 * llama responde por que `userId` salga de una sesión ya verificada del lado
 * del servidor, nunca del cliente.
 */
export async function renovarActividad(userId: string): Promise<void> {
  // El `maxAge` NO es el plazo (ese va firmado dentro): si fueran iguales, el
  // navegador borraría la marca justo cuando toca detectarla como vencida.
  await escribirCookieDeAcceso(COOKIE, mintToken(SCOPE, userId, VENTANA_SUPER_MS), VIDA_DE_LA_MARCA_S);
}

/** Alguien acaba de entrar de verdad: además de la marca, la pantalla queda
    abierta (lib/auth/bloqueo.ts). El latido NO pasa por aquí. */
export async function writeSessionActivity(userId: string): Promise<void> {
  await renovarActividad(userId);
  await abrirPantalla(userId);
}
