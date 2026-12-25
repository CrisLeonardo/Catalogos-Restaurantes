/* ============================================================
   LEOGIN CONTROL — la dirección propia del super admin
   ------------------------------------------------------------
   `control.<raíz>` es otra puerta al MISMO servidor, y por ser otra
   dirección es otra app en el teléfono: su ícono, sus avisos y, sobre
   todo, su sesión. La del dominio público la comparten todos los
   subdominios (cada carta es uno); la de aquí no sale de aquí.

   En producción las cookies llevan `__Host-`: el navegador solo acepta ese
   prefijo si vienen de esta misma dirección, sin `Domain` y por https, así
   que una carta con código ajeno no puede plantar una con el mismo nombre.

   Puro: lo usan el proxy, el servidor y el navegador.
   ============================================================ */

export const SUBDOMINIO_CONTROL = 'control';

const soloNombre = (host: string) => host.toLowerCase().split(',')[0].trim().split(':')[0];

/** La dirección que escribió el navegador. Tras el `redirect()` de una acción,
 *  Next se pide a sí mismo la página siguiente: ahí `host` es el interno y la
 *  de verdad viene en `x-forwarded-host`. */
export function hostDeLaPeticion(cabeceras: Pick<Headers, 'get'>): string | null {
  return cabeceras.get('x-forwarded-host')?.split(',')[0].trim() || cabeceras.get('host');
}

export function esHostDeControl(
  host: string | null | undefined,
  raices: string | undefined = process.env.NEXT_PUBLIC_ROOT_DOMAIN,
): boolean {
  if (!host) return false;
  const nombre = soloNombre(host);
  return (raices || 'localhost:3000').split(',').some((raiz) => nombre === `${SUBDOMINIO_CONTROL}.${soloNombre(raiz)}`);
}

/** Solo en local se habla http; ahí ni `Secure` ni `__Host-`. */
export function hostSeguro(host: string | null | undefined): boolean {
  return !!host && !soloNombre(host).endsWith('localhost');
}

/** El nombre de una cookie de acceso en `control.`: nunca el mismo que en el dominio público. */
export function cookieDeControl(nombre: string, seguro: boolean): string {
  return `${seguro ? '__Host-' : ''}control-${nombre}`;
}

export const SESION_DE_CONTROL = 'sesion';

export function opcionesDeControl(seguro: boolean) {
  return { httpOnly: true, sameSite: 'lax' as const, secure: seguro, path: '/' };
}

export type RutaDeControl = 'servir' | 'fuera' | { ir: string };

const ACCESO = new Set(['/admin/login', '/admin/dos-pasos', '/admin/logout-operator', '/admin/auth/google/callback']);

/**
 * Qué se atiende en `control.`: el control, los paneles a los que se entra
 * desde él y la puerta. Lo demás (la web, las cartas, Mi cuenta) vive en el
 * dominio público y ahí se manda.
 */
export function rutaDeControl(ruta: string): RutaDeControl {
  if (ruta === '/' || ruta === '/admin' || ruta === '/admin/') return { ir: '/super' };
  if (ruta === '/login') return { ir: '/admin/login' };
  if (ACCESO.has(ruta)) return 'servir';
  if (/^\/(super|panel|api|preview|img|_next)(\/|$)/.test(ruta)) return 'servir';
  // Archivos: el manifiesto, la página sin conexión, los sonidos del panel.
  if (/\.[a-z0-9]{2,11}$/i.test(ruta)) return 'servir';
  return 'fuera';
}
