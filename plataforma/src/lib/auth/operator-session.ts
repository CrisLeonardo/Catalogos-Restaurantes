import 'server-only';
import { cookies } from 'next/headers';
import { VIDA_DE_LA_MARCA_S } from '@/lib/auth/session-window';

/** Marca de que en este aparato se entró con PIN — ver src/lib/actions/staff-pin.ts. No caduca sola. */
export const OPERATOR_COOKIE = 'leogin_op_seen';

const rootDomainRaw = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.split(',')[0].trim() ?? '';
const isLocalEnv = !rootDomainRaw || rootDomainRaw.includes('localhost');
/** Mismo alcance de dominio que la cookie de sesión del personal (ver supabase/server.ts). */
export const OPERATOR_COOKIE_DOMAIN = isLocalEnv ? undefined : `.${rootDomainRaw.split(':')[0]}`;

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
 * Escribe/renueva la marca de sesión de PIN para `profileId`.
 *
 * Escribe cookies → solo puede llamarse desde una Server Action o un Route
 * Handler. El `profileId` sale de la sesión del servidor o de un PIN ya
 * validado (actions/staff-pin.ts), nunca del cliente.
 */
export async function writeOperatorCookie(profileId: string): Promise<void> {
  const store = await cookies();
  store.set(OPERATOR_COOKIE, `${profileId}:${Date.now()}`, {
    ...opciones(),
    maxAge: VIDA_DE_LA_MARCA_S,
  });
}
