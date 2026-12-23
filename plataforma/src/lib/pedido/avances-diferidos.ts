import type { OrderStatus } from '@/types';

/**
 * AVANCES QUE SE VEN AL INSTANTE Y SALEN A LOS 4 SEGUNDOS
 * ------------------------------------------------------------
 * Auditoría de Pedidos profesional (2026-12-12, P0-1). Desde EH-09 el
 * avance de una comanda esperaba 4 s con «Deshacer» antes de salir, y la
 * comanda no cambiaba de columna hasta que volvía la respuesta: medido,
 * 5,0 s entre el toque en «Servido» y verla moverse.
 *
 * El «Deshacer» se queda tal cual —deshecho, no llegó a ningún lado: ni
 * comanda impresa, ni WhatsApp, ni factura—, pero la comanda se mueve YA
 * a su columna nueva con el botón de deshacer puesto. El servidor solo se
 * entera al vencer la espera.
 *
 * «Entregado» no se mueve antes de tiempo: su columna («Cerrados hoy») va
 * plegada y el «Deshacer» quedaría escondido.
 */

export const ESPERA_DESHACER_MS = 4000;
/** Si la confirmación no llega en este tiempo, manda lo que diga el servidor. */
export const PLAZO_CONFIRMACION_MS = 15_000;

export interface AvanceDiferido {
  /** Estado que tenía el pedido al tocar. */
  desde: OrderStatus;
  destino: OrderStatus;
  /** Cuándo sale al servidor (epoch ms). */
  vence: number;
  /** Ya salió: solo falta que la lectura lo confirme. */
  enviadoEn: number | null;
}

/** ¿Se pinta ya en su columna nueva? */
export function seMueveAlInstante(destino: OrderStatus): boolean {
  // Lo servido o entregado sale del tablero: mientras se puede deshacer, se queda.
  return destino !== 'SERVED' && destino !== 'DELIVERED' && destino !== 'CANCEL';
}

/** El pedido tal como debe verse con su avance pendiente aplicado. */
export function conAvances<T extends { id: string; status: OrderStatus }>(
  pedidos: T[],
  avances: Record<string, AvanceDiferido>,
): T[] {
  let cambio = false;
  const salida = pedidos.map((p) => {
    const a = avances[p.id];
    if (!a || p.status !== a.desde || !seMueveAlInstante(a.destino)) return p;
    cambio = true;
    return { ...p, status: a.destino };
  });
  return cambio ? salida : pedidos;
}

/**
 * Los avances que ya no hacen falta: el servidor ya dice otra cosa que el
 * estado de partida (salió bien, u otra pantalla lo movió), el pedido ya
 * no está, o se enviaron hace demasiado sin confirmación.
 */
export function avancesResueltos(
  avances: Record<string, AvanceDiferido>,
  estadoActual: (id: string) => OrderStatus | undefined,
  ahora: number,
): string[] {
  return Object.entries(avances).flatMap(([id, a]) => {
    const estado = estadoActual(id);
    if (estado === undefined) return a.enviadoEn != null ? [id] : [];
    if (estado !== a.desde) return [id];
    if (a.enviadoEn != null && ahora - a.enviadoEn > PLAZO_CONFIRMACION_MS) return [id];
    return [];
  });
}

/**
 * Un evento en vivo que SOLO cambia el estado (avanzar, servir, entregar)
 * se aplica tal cual sobre la comanda que ya se tiene: no hace falta volver
 * a leer la pantalla entera. Cualquier otro cambio —platos, total, mesa—
 * sí pide la lectura completa, porque el evento no trae los platos.
 */
export function esSoloCambioDeEstado(
  local: { status: string; total: number | string | null; order_type: string; table_number?: number | null },
  nuevo: { status: string; total: number | string | null; order_type: string; table_number?: number | null },
): boolean {
  return local.status !== nuevo.status
    && Number(local.total) === Number(nuevo.total)
    && local.order_type === nuevo.order_type
    && (local.table_number ?? null) === (nuevo.table_number ?? null);
}
