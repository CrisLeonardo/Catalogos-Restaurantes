import type { RealtimeChannel } from '@supabase/supabase-js';

/** Lo que manda el servidor de tiempo real cuando acepta o rechaza lo pedido. */
type AvisoDelSistema = { extension?: string; status?: string; message?: string };

/** ¿El servidor rechazó los cambios de tabla que se le pidieron? */
export function esRechazo(aviso: AvisoDelSistema | null | undefined): boolean {
  return aviso?.extension === 'postgres_changes' && aviso.status === 'error';
}

/** ¿Los está entregando ya? Es más que `SUBSCRIBED`. */
export function esEntrega(aviso: AvisoDelSistema | null | undefined): boolean {
  return aviso?.extension === 'postgres_changes' && aviso.status === 'ok';
}

/**
 * Escucha si el servidor aceptó de verdad los `postgres_changes` del canal.
 *
 * `SUBSCRIBED` solo dice que el canal se abrió. Si UNA de las tablas que pide
 * no está en la publicación `supabase_realtime`, el servidor rechaza TODAS y
 * lo cuenta por el evento `system`, que nadie leía: el salón y las llamadas al
 * mesero estuvieron sin tiempo real en producción, en verde y en silencio
 * (auditoría 2026-12-29; la tabla la agrega la migración 233).
 *
 * Hay que llamarla antes de `subscribe()`.
 */
export function vigilarEntrega(
  canal: RealtimeChannel,
  avisos: { rechazo: () => void; entrega?: () => void },
): RealtimeChannel {
  return canal.on('system', {}, (aviso: AvisoDelSistema) => {
    if (esRechazo(aviso)) avisos.rechazo();
    else if (esEntrega(aviso)) avisos.entrega?.();
  });
}
