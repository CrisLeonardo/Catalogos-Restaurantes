/* ============================================================
   REGLAS DE PEDIDO A DOMICILIO — Pure domain helper
   ------------------------------------------------------------
   Compartido entre el checkout (cliente) y createOrder (servidor)
   para que la validación y los mensajes sean idénticos:
     1. Un pedido que solo canjea puntos (sin platillos de pago)
        no aplica a domicilio: debe ser para llevar o en el local,
        salvo que agregue algún platillo de valor extra.
     2. Si el restaurante configuró un pedido mínimo opcional a
        domicilio (`deliveryMinOrder > 0`), el subtotal en
        platillos de pago (sin contar envío ni recompensas Q0)
        debe alcanzarlo.
   ============================================================ */

export type TipoPedidoDomicilio = 'DELIVERY' | 'PICKUP' | 'DINE_IN';

export interface ProblemaDomicilio {
  motivo: 'solo_canje' | 'bajo_minimo';
  /** Mínimo configurado por el restaurante (0 si no hay mínimo). */
  minimo: number;
  /** Monto que falta en platillos de pago para cumplir el mínimo (0 si no hay mínimo). */
  faltan: number;
}

export interface EntradaReglasDomicilio {
  orderType: TipoPedidoDomicilio;
  /** Subtotal en platillos de pago (sin envío; las recompensas valen 0). */
  subtotalPagado: number;
  /** True si el pedido incluye al menos un premio canjeado con puntos. */
  tieneCanjes: boolean;
  /** Pedido mínimo opcional configurado por el restaurante (0 = sin mínimo). */
  minimoDomicilio?: number | null;
}

function redondear2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Normaliza el pedido mínimo a domicilio (0..10,000 con 2 decimales). */
export function normalizarMinimoDomicilio(valor: unknown): number {
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(10_000, redondear2(n));
}

/** Devuelve el problema que impide enviar a domicilio, o `null` si cumple. */
export function validarReglasDomicilio(entrada: EntradaReglasDomicilio): ProblemaDomicilio | null {
  if (entrada.orderType !== 'DELIVERY') return null;

  const subtotal = Number.isFinite(entrada.subtotalPagado) ? Math.max(0, entrada.subtotalPagado) : 0;
  const minimo = normalizarMinimoDomicilio(entrada.minimoDomicilio);

  // Regla 1: canje de puntos únicamente (sin consumo pagado) no aplica a domicilio.
  if (entrada.tieneCanjes && subtotal <= 0.001) {
    return {
      motivo: 'solo_canje',
      minimo,
      faltan: minimo,
    };
  }

  // Regla 2: mínimo opcional a domicilio sobre el subtotal de platillos pagados.
  if (minimo > 0 && subtotal + 0.001 < minimo) {
    return {
      motivo: 'bajo_minimo',
      minimo,
      faltan: redondear2(Math.max(0.01, minimo - subtotal)),
    };
  }

  return null;
}

/** Mensaje claro en español guatemalteco para mostrar en checkout o devolver del servidor. */
export function mensajeProblemaDomicilio(
  problema: ProblemaDomicilio,
  fmt: (monto: number) => string,
): string {
  if (problema.motivo === 'solo_canje') {
    if (problema.minimo > 0) {
      return `Los canjes de puntos no aplican solos a domicilio. Pídelo para llevar o en el local, o agrega al menos ${fmt(problema.minimo)} en platillos para envío a domicilio.`;
    }
    return 'Los canjes de puntos no aplican solos a domicilio. Pídelo para llevar o en el local, o agrega algún platillo a tu pedido.';
  }
  return `El pedido mínimo a domicilio es de ${fmt(problema.minimo)} en platillos (sin contar envío). Te faltan ${fmt(problema.faltan)}.`;
}
