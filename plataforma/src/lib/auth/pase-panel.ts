import 'server-only';

import { redirect } from 'next/navigation';
import { escribirCookieDeAcceso, leerCookieDeAcceso } from '@/lib/auth/cookie-de-acceso';
import { puertaCerrada } from '@/lib/auth/puerta-del-super';
import { mintToken, readToken } from '@/lib/auth/signed-token';
import { PASE_COOKIE, partesDelPase, type ModoPase, type Pase } from '@/lib/super/solo-mirar';
import { controlUrl } from '@/lib/tenant';

/* ============================================================
   EL PASE PARA ENTRAR AL PANEL DE UN CLIENTE
   ------------------------------------------------------------
   Antes el super admin abría cualquier panel con solo escribir la
   dirección: sin quedar anotado y con todo listo para guardar por
   accidente. Ahora hace falta un pase, que se pide en la ficha del
   cliente, deja nota en la bitácora privada y vale una hora. Empieza en
   «ver»; pasar a «cambios» es otra nota.
   ============================================================ */

const ALCANCE = 'pase-panel';
const VALE_MS = 60 * 60_000;

/** El pase vigente y con firma buena de esta persona, o null. */
export async function leerPase(usuario: string): Promise<Pase | null> {
  const cruda = await leerCookieDeAcceso(PASE_COOKIE);
  if (!readToken(ALCANCE, cruda)) return null;
  const p = partesDelPase(cruda);
  return p && p.usuario === usuario && p.modo !== 'fuera' ? p : null;
}

export async function escribirPase(p: { usuario: string; restaurante: string; slug: string; modo: ModoPase }): Promise<void> {
  const token = mintToken(ALCANCE, [p.usuario, p.restaurante, p.slug, p.modo].join('~'), VALE_MS);
  // Dura más que el pase a propósito: con el pase vencido (o ya fuera) las
  // pestañas que quedaron abiertas siguen sin poder guardar.
  await escribirCookieDeAcceso(PASE_COOKIE, token, 12 * 60 * 60);
}

/** En los marcos del panel: el super admin necesita pase para ESTE local. */
export async function exigirPase(rol: string | null | undefined, usuario: string, restaurante: string | null): Promise<Pase | null> {
  if (rol !== 'SUPER_ADMIN') return null;
  if (await puertaCerrada()) redirect(controlUrl(restaurante ? `/super/restaurantes/${restaurante}` : '/super'));
  const p = await leerPase(usuario);
  if (p && p.restaurante === restaurante) return p;
  redirect(restaurante ? `/super/restaurantes/${restaurante}?entrar=1` : '/super/restaurantes');
}
