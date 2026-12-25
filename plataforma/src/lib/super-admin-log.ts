import 'server-only';

import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/service';
import { faltaLaTabla } from '@/lib/db/migracion-ausente';
import { clientIp } from '@/lib/rate-limit';
import type { SuperAdminSession } from '@/lib/auth/super-admin-guard';

/* ============================================================
   ESCRIBIR EN LA BITÁCORA DEL SUPER ADMIN (migración 132)
   ------------------------------------------------------------
   El compañero de `lib/activity.ts`, que es la bitácora DEL LOCAL
   —exige `restaurant_id` y se enseña en /admin/personal, para que el
   dueño vigile a su personal—. Esta es la tuya, y la mitad de lo que
   registra no tiene restaurante ninguno.

   DOS REGLAS:

   1) No interrumpe. Si la bitácora falla, la acción que la llamó ya
      pasó y se queda como está: un fallo al registrar no puede
      convertirse en un rescate a medias, con la contraseña cambiada y
      un error en pantalla. Pero SÍ se grita por consola — callar un
      fallo de la bitácora es cómo se descubre meses después que no
      había nada escrito.

   2) Se congela el texto. `actorEmail` y `targetLabel` se guardan tal
      como son AHORA, no se resuelven al leer. Si esa cuenta o ese
      restaurante desaparecen, la fila tiene que seguir diciendo a
      quién se le hizo qué. Es la misma idea que la falta de claves
      foráneas en la tabla (ver la migración).

   Nunca se guarda una contraseña ni un token en `meta`. Ni la nueva
   ni la vieja ni un trozo: la bitácora se consulta para explicar algo
   a un cliente y no puede ser una lista de credenciales.
   ============================================================ */

/**
 * Qué pasó, en `objeto.verbo`.
 *
 * En la tabla es texto libre a propósito —añadir una acción no puede
 * exigir una migración, o se acaba no registrando la nueva— pero aquí sí
 * es una unión cerrada: lo que hay que evitar es que dos sitios escriban
 * `cuenta.password` y `cuenta.contrasena` y la pantalla enseñe la mitad.
 */
export type AccionSuper =
  // La ficha de una cuenta (fase 2)
  | 'cuenta.contrasena'
  | 'cuenta.correo'
  | 'cuenta.enlace-recuperacion'
  | 'cuenta.verificado'
  | 'cuenta.suspender'
  | 'cuenta.reactivar'
  | 'cuenta.borrar'
  // Los accesos desde la ficha de un restaurante
  | 'acceso.crear'
  | 'acceso.dar'
  | 'acceso.rol'
  | 'acceso.contrasena'
  | 'acceso.pin'
  | 'acceso.quitar'
  // El restaurante. Desde la auditoría del 24-dic TODO cambio deja nota:
  // la pantalla se filtra por dinero, accesos y entradas, así que apuntar
  // de más ya no la hace ilegible y apuntar de menos sí deja huecos.
  | 'restaurante.crear'
  | 'restaurante.duplicar'
  | 'restaurante.datos'
  | 'restaurante.apariencia'
  | 'restaurante.canales'
  | 'restaurante.borrar'
  // Lo que Leogin le cobró, copiado aquí antes de borrarlo (lib/borrar-local.ts).
  | 'restaurante.cobros-guardados'
  | 'restaurante.plan'
  | 'restaurante.estado'
  // Entrar al panel de un cliente. Solo se ve aquí.
  | 'panel.entrar'
  | 'panel.cambios'
  | 'panel.salir'
  // Grupos
  | 'grupo.borrar'
  | 'grupo.agregar'
  | 'grupo.sacar'
  // Comprobantes de pago de la mensualidad (Paga tu plan)
  | 'cobro.aprobar'
  | 'cobro.rechazar'
  | 'cobro.en-linea-resuelto'
  // La mensualidad de cada local
  | 'cobro.configurar'
  | 'cobro.precio-vigente'
  | 'cobro.crear'
  | 'cobro.generar-mes'
  | 'cobro.pagado'
  | 'cobro.reabrir'
  | 'cobro.anular'
  | 'cobro.habilitar'
  // Lo que vale para toda la plataforma
  | 'ajustes.precios'
  | 'ajustes.contacto'
  | 'ajustes.reglas'
  | 'ajustes.cuenta'
  | 'ajustes.avisos'
  | 'ajustes.revision'
  | 'ajustes.portada'
  | 'plantilla.guardar'
  | 'plantilla.borrar'
  | 'llave.crear'
  | 'llave.revocar'
  // Quién puede entrar al control
  | 'seguridad.entrar'
  | 'seguridad.puerta'
  | 'seguridad.telefono-empezar'
  | 'seguridad.telefono'
  | 'seguridad.quitar-telefono'
  | 'seguridad.sesiones'
  | 'seguridad.quitar-control'
  // La cola de trabajo
  | 'cola.posponer'
  | 'cola.resolver'
  | 'cola.reabrir'
  | 'cola.nota'
  // Ventas: los prospectos no son clientes, así que no llevan restaurante
  | 'prospecto.crear'
  | 'prospecto.cambiar'
  | 'prospecto.visita'
  | 'prospecto.carta'
  | 'prospecto.borrar'
  | 'prospecto.importar';

export type EntradaDeBitacora = {
  action: AccionSuper;
  /** Sobre quién. */
  targetUserId?: string | null;
  /** Sobre qué local. */
  targetRestaurantId?: string | null;
  /** Su correo o su nombre, para que la fila se lea sin resolver nada. Si falta
   *  y hay local, se congela el nombre que tiene ahora. */
  targetLabel?: string | null;
  /** Detalle de la acción. Nunca contraseñas ni tokens. */
  meta?: Record<string, unknown> | null;
};

/**
 * Deja constancia. Nunca lanza.
 *
 * El actor sale de `currentSuperAdmin()` y se pasa entero: así no hay forma
 * de registrar como actor a alguien que no pasó por el candado, ni de
 * olvidarse de comprobar quién llama antes de escribir.
 */
export async function logSuper(
  sesion: Pick<SuperAdminSession, 'actorId' | 'actorEmail'>,
  entrada: EntradaDeBitacora,
): Promise<void> {
  try {
    const db = createServiceClient();
    let etiqueta = entrada.targetLabel ?? null;
    if (!etiqueta && entrada.targetRestaurantId) {
      const { data } = await db.from('restaurants').select('name').eq('id', entrada.targetRestaurantId).maybeSingle();
      etiqueta = (data?.name as string | null) ?? null;
    }
    const { error } = await db.from('super_admin_log').insert({
      actor_id: sesion.actorId,
      actor_email: sesion.actorEmail,
      action: entrada.action,
      target_user_id: entrada.targetUserId ?? null,
      target_restaurant_id: entrada.targetRestaurantId ?? null,
      target_label: etiqueta,
      meta: entrada.meta ?? null,
      ip: clientIp(await headers()),
    });

    if (!error) return;

    // La migración todavía no ha corrido en esta base. Es el caso normal
    // entre que sale el código y alguien pega el SQL en producción, así
    // que se avisa una vez y sin ruido de error.
    if (faltaLaTabla(error)) {
      console.warn(
        `[bitacora] la migración 132 no ha corrido aquí: «${entrada.action}» no quedó registrada`,
      );
      return;
    }
    console.error(`[bitacora] no se pudo registrar «${entrada.action}»:`, error.message);
  } catch (e) {
    // Ni un fallo de red ni uno de `headers()` pueden tumbar la acción que
    // ya se hizo. Pero tampoco pueden pasar en silencio.
    console.error(`[bitacora] no se pudo registrar «${entrada.action}»:`, e);
  }
}
