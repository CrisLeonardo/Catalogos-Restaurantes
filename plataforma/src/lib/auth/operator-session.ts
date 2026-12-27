import 'server-only';
import { cookies } from 'next/headers';
import { tipoDeActividad } from '@/lib/auth/session-activity';
import { msDePin, VIDA_DE_LA_MARCA_S } from '@/lib/auth/session-window';

/** Marca de "sesión de operador" (login por PIN) — ver src/lib/actions/staff-pin.ts. */
export const OPERATOR_COOKIE = 'leogin_op_seen';

const rootDomainRaw = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.split(',')[0].trim() ?? '';
const isLocalEnv = !rootDomainRaw || rootDomainRaw.includes('localhost');
/** Mismo alcance de dominio que la cookie de sesión del personal (ver supabase/server.ts). */
export const OPERATOR_COOKIE_DOMAIN = isLocalEnv ? undefined : `.${rootDomainRaw.split(':')[0]}`;

/**
 * ¿Ya venció por inactividad la sesión de operador (PIN) de este profile?
 * Solo aplica a RESTAURANT_STAFF/RESTAURANT_WAITER que tienen la marca
 * `leogin_op_seen` puesta (login por PIN) — una sesión de staff antigua por
 * email+contraseña, o la del dueño, nunca la tienen y no expiran por esto.
 *
 * CUÁNTO DURA: 30 min en los aparatos del local, 12 horas en el teléfono de
 * cada quien (session-window.ts). Qué aparato es lo dice `actividad`, la marca
 * de `leerActividad()`: va firmada, así que nadie se alarga el plazo editando
 * la suya.
 *
 * Lectura pura (no escribe cookies) — apta para llamarse desde un Server
 * Component (layout), donde escribir cookies no está permitido.
 */
export function isOperatorSessionStale(
  cookieValue: string | undefined,
  role: string | null | undefined,
  profileId: string,
  actividad: string | undefined,
): boolean {
  if (role !== 'RESTAURANT_STAFF' && role !== 'RESTAURANT_WAITER') return false;
  return marcaDePinVencida(cookieValue, profileId, actividad);
}

/** Lo mismo, sin mirar el papel: ¿la marca de ESTA persona ya pasó su plazo? */
export function marcaDePinVencida(cookieValue: string | undefined, profileId: string, actividad: string | undefined): boolean {
  if (!esSesionDePin(cookieValue, profileId)) return false;
  const seenAt = Number(cookieValue!.split(':')[1]);
  return !Number.isFinite(seenAt) || Date.now() - seenAt > msDePin(tipoDeActividad(actividad, profileId));
}

/** ¿Esta persona entró con su PIN en este aparato? */
export function esSesionDePin(cookieValue: string | undefined, profileId: string): boolean {
  return !!cookieValue && cookieValue.split(':')[0] === profileId;
}

const opciones = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: !!OPERATOR_COOKIE_DOMAIN,
  path: '/',
  ...(OPERATOR_COOKIE_DOMAIN ? { domain: OPERATOR_COOKIE_DOMAIN } : {}),
});

/**
 * Quita la marca: al salir, y al entrar con contraseña, Google o un enlace del
 * correo (desde ahí ya no es una sesión de PIN). Escribe cookies → solo desde
 * una acción o un Route Handler.
 *
 * Con el MISMO dominio con que se escribió: `cookies().delete(nombre)` no lo
 * manda, y en distleogin.com el navegador dejaba la marca puesta. Quien tiene
 * PIN y además contraseña no podía entrar con ella hasta que caducara.
 */
export async function borrarMarcaDePin(): Promise<void> {
  (await cookies()).set(OPERATOR_COOKIE, '', { ...opciones(), maxAge: 0 });
}

/**
 * Escribe/renueva la marca de sesión de operador para `profileId`.
 *
 * Escribe cookies → solo puede llamarse desde una Server Action o un Route
 * Handler, nunca desde un Server Component.
 *
 * El `profileId` es el sujeto real de la sesión y quien llama responde por él:
 * · `touchOperatorSession()` (actions/operator.ts) lo saca de `auth.getUser()`.
 * · el login por PIN (actions/staff-pin.ts) lo usa tras validar el PIN y
 *   confirmar que el perfil pertenece a ese restaurante.
 * Nunca se debe pasar aquí un id que venga del cliente sin verificar: la
 * caducidad por inactividad solo se evalúa cuando el id de la cookie coincide
 * con el del perfil de la sesión, así que un id ajeno la desactivaría.
 */
export async function writeOperatorCookie(profileId: string): Promise<void> {
  const store = await cookies();
  store.set(OPERATOR_COOKIE, `${profileId}:${Date.now()}`, {
    ...opciones(),
    // OJO (bug real, encontrado 2026-08-25 arreglando el checklist de login
    // compartido): el `maxAge` de la cookie NO es lo que hace cumplir la
    // ventana de inactividad — eso lo decide `isOperatorSessionStale()`
    // comparando el reloj de adentro. Si `maxAge` fuera igual a la
    // ventana (como estaba antes), el navegador BORRARÍA la
    // cookie justo cuando toca detectarla como vencida, y una cookie
    // ausente se lee como "todavía no hay marca" (línea de arriba) en vez
    // de "llevaba vencida" — el candado nunca llegaba a dispararse. Mismo
    // bug que tenía `session-activity.ts` antes de corregirlo; ver
    // CHECKLIST_LOGIN_COMPARTIDO_2026-08-25.md. Por eso vive lo mismo que
    // la sesión de Supabase (400 días): con 24 horas, quien volvía de su
    // día libre entraba sin PIN.
    maxAge: VIDA_DE_LA_MARCA_S,
  });
}
