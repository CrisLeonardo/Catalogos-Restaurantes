import { describe, expect, it } from 'vitest';
import {
  mensajeProblemaDomicilio,
  normalizarMinimoDomicilio,
  validarReglasDomicilio,
} from './reglas-domicilio';

const fmtQ = (n: number) => `Q${n.toFixed(2)}`;

describe('normalizarMinimoDomicilio', () => {
  it('convierte vacíos, negativos o inválidos en 0 (sin mínimo)', () => {
    expect(normalizarMinimoDomicilio(undefined)).toBe(0);
    expect(normalizarMinimoDomicilio(null)).toBe(0);
    expect(normalizarMinimoDomicilio(0)).toBe(0);
    expect(normalizarMinimoDomicilio(-25)).toBe(0);
    expect(normalizarMinimoDomicilio(NaN)).toBe(0);
  });

  it('redondea a dos decimales y respeta el tope de 10,000', () => {
    expect(normalizarMinimoDomicilio(49.999)).toBe(50);
    expect(normalizarMinimoDomicilio(35.5)).toBe(35.5);
    expect(normalizarMinimoDomicilio(99999)).toBe(10_000);
  });
});

describe('validarReglasDomicilio — canje de puntos', () => {
  it('bloquea a domicilio cuando solo se canjean puntos sin platillos de pago', () => {
    const r = validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 0,
      tieneCanjes: true,
      minimoDomicilio: 0,
    });
    expect(r).toEqual({ motivo: 'solo_canje', minimo: 0, faltan: 0 });
    expect(mensajeProblemaDomicilio(r!, fmtQ)).toContain('para llevar o en el local');
  });

  it('permite solo canje de puntos para llevar o comer en local', () => {
    expect(validarReglasDomicilio({
      orderType: 'PICKUP',
      subtotalPagado: 0,
      tieneCanjes: true,
      minimoDomicilio: 50,
    })).toBeNull();
    expect(validarReglasDomicilio({
      orderType: 'DINE_IN',
      subtotalPagado: 0,
      tieneCanjes: true,
      minimoDomicilio: 50,
    })).toBeNull();
  });

  it('permite a domicilio con canje si agrega algún platillo pagado (y no hay mínimo)', () => {
    expect(validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 15,
      tieneCanjes: true,
      minimoDomicilio: 0,
    })).toBeNull();
  });

  it('si hay mínimo y solo canje, informa ambos para evitar dos errores seguidos', () => {
    const r = validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 0,
      tieneCanjes: true,
      minimoDomicilio: 60,
    });
    expect(r).toEqual({ motivo: 'solo_canje', minimo: 60, faltan: 60 });
    expect(mensajeProblemaDomicilio(r!, fmtQ)).toContain('Q60.00');
  });
});

describe('validarReglasDomicilio — pedido mínimo opcional a domicilio', () => {
  it('sin mínimo configurado (0) no bloquea pedidos pagados', () => {
    expect(validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 10,
      tieneCanjes: false,
      minimoDomicilio: 0,
    })).toBeNull();
  });

  it('bloquea a domicilio cuando el subtotal pagado es menor al mínimo y dice cuánto falta', () => {
    const r = validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 35,
      tieneCanjes: true,
      minimoDomicilio: 50,
    });
    expect(r).toEqual({ motivo: 'bajo_minimo', minimo: 50, faltan: 15 });
    expect(mensajeProblemaDomicilio(r!, fmtQ)).toContain('Q50.00');
    expect(mensajeProblemaDomicilio(r!, fmtQ)).toContain('Q15.00');
  });

  it('permite a domicilio cuando el subtotal alcanza o supera el mínimo', () => {
    expect(validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 50,
      tieneCanjes: false,
      minimoDomicilio: 50,
    })).toBeNull();
    expect(validarReglasDomicilio({
      orderType: 'DELIVERY',
      subtotalPagado: 75.5,
      tieneCanjes: true,
      minimoDomicilio: 50,
    })).toBeNull();
  });

  it('nunca aplica el mínimo a domicilio a pedidos para llevar o en el local', () => {
    expect(validarReglasDomicilio({
      orderType: 'PICKUP',
      subtotalPagado: 10,
      tieneCanjes: false,
      minimoDomicilio: 100,
    })).toBeNull();
    expect(validarReglasDomicilio({
      orderType: 'DINE_IN',
      subtotalPagado: 10,
      tieneCanjes: false,
      minimoDomicilio: 100,
    })).toBeNull();
  });
});
