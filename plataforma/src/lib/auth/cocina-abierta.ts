import 'server-only';
import { borrarCookieDeAcceso, escribirCookieDeAcceso, leerCookieDeAcceso } from '@/lib/auth/cookie-de-acceso';
import { mintToken, readToken } from '@/lib/auth/signed-token';

/* ============================================================
   LA COCINA NO SE CIERRA SOLA A MEDIO TURNO
   ------------------------------------------------------------
   La sesión caduca a los 30 min sin tocar la pantalla. En la caja protege
   el dinero; en la cocina hacía daño: el tablero se actualiza solo, su
   propia lectura topaba con la sesión vencida y la tablet se iba a
   «¿Quién eres?». El siguiente pedido no se veía ni sonaba.

   La pantalla de Cocina lleva su propio pase, firmado y atado a la persona:
   dura 8 horas desde el último toque, así que cubre un rato tranquilo pero
   al día siguiente vuelve a pedir el PIN. SOLO vale para Cocina: las marcas
   de siempre no se reviven desde aquí, y quien pase de una cocina dormida a
   Caja o a Finanzas vuelve a identificarse.
   ============================================================ */

const COOKIE = 'leogin_cocina';
const SCOPE = 'cocina-abierta';

/** Cuánto aguanta la pantalla de Cocina sin que nadie la toque. */
export const VENTANA_COCINA_MS = 8 * 60 * 60_000;

/** ¿Esta persona tiene la cocina abierta en este aparato? Lectura pura. */
export async function cocinaAbierta(userId: string): Promise<boolean> {
  return readToken(SCOPE, await leerCookieDeAcceso(COOKIE)) === userId;
}

/** Abre o renueva el pase. Escribe cookies: solo desde una acción o una ruta. */
export async function abrirCocina(userId: string): Promise<void> {
  await escribirCookieDeAcceso(COOKIE, mintToken(SCOPE, userId, VENTANA_COCINA_MS), Math.round(VENTANA_COCINA_MS / 1000));
}

export const cerrarCocina = () => borrarCookieDeAcceso(COOKIE);
