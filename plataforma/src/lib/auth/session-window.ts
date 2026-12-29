/* ============================================================
   CUÁNTO VIVE UNA SESIÓN SIN USO — la decisión, sin dependencias
   ------------------------------------------------------------
   Decisión del dueño, 2026-12-28: la de un restaurante NO se cierra sola, ni
   con correo, Google o PIN, ni en la caja. Antes se cerraba a los 30 min en
   los aparatos del local y con ella se iban los pedidos de la pantalla: el
   escritorio dejaba de sonar sin que nadie se diera cuenta.

   Se sigue pudiendo sacar a alguien: «Salir», «Cambiar de usuario», quitarle
   o cambiarle el PIN, quitarlo del equipo o cambiar la contraseña.

   El Super Admin sí se cierra a los 30 min: ve a todos los clientes. Lo
   delicado de un restaurante (borrarlo, sacar el respaldo…) sigue pidiendo la
   contraseña (ACC-09, lib/auth/reauth.ts).
   ============================================================ */

export const VENTANA_SUPER_MS = 30 * 60_000;

/**
 * Cuánto guarda el navegador las marcas (`leogin_seen` y `leogin_op_seen`):
 * lo mismo que la sesión de Supabase, 400 días. NO es el plazo. Una marca
 * ausente se lee como «recién entró», así que no puede irse antes que la
 * sesión.
 */
export const VIDA_DE_LA_MARCA_S = 400 * 24 * 60 * 60;
