import 'server-only';

import { cookies, headers } from 'next/headers';
import { passCookieOptions } from '@/lib/auth/signed-token';
import { cookieDeControl, esHostDeControl, hostDeLaPeticion, hostSeguro, opcionesDeControl } from '@/lib/super/control-host';

/* ============================================================
   LAS COOKIES DE ACCESO, SEGÚN LA DIRECCIÓN
   ------------------------------------------------------------
   En el dominio público valen para todos los subdominios. En `control.`
   (lib/super/control-host.ts) tienen otro nombre y no salen de ahí: el
   navegador manda las dos juntas, y con el mismo nombre no habría forma de
   saber cuál es cuál.
   ============================================================ */

/** ¿Esta petición entró por Leogin Control? */
export async function estaEnControl(): Promise<boolean> {
  return esHostDeControl(hostDeLaPeticion(await headers()));
}

async function deEsta(nombre: string) {
  const host = hostDeLaPeticion(await headers());
  if (!esHostDeControl(host)) return { nombre, opciones: passCookieOptions() };
  const seguro = hostSeguro(host);
  return { nombre: cookieDeControl(nombre, seguro), opciones: opcionesDeControl(seguro) };
}

export async function leerCookieDeAcceso(base: string): Promise<string | undefined> {
  const [{ nombre }, tarro] = await Promise.all([deEsta(base), cookies()]);
  return tarro.get(nombre)?.value;
}

/** Solo desde una acción o un Route Handler. `maxAge` en segundos. */
export async function escribirCookieDeAcceso(base: string, valor: string, maxAge: number): Promise<void> {
  const [{ nombre, opciones }, tarro] = await Promise.all([deEsta(base), cookies()]);
  tarro.set(nombre, valor, { ...opciones, maxAge });
}

export const borrarCookieDeAcceso = (base: string) => escribirCookieDeAcceso(base, '', 0);
