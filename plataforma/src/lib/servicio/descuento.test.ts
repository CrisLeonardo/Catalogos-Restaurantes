import { describe, expect, it } from 'vitest';
import { cuentaConDescuento, descuentoValido, montoDescuento } from './descuento';

const pedido = (extra = {}) => ({ status: 'SERVED' as const, subtotal: 100, discount: 0, ...extra });

describe('descuento de mesa', () => {
  it('suma la comida que se puede rebajar y recuerda el motivo', () => {
    expect(cuentaConDescuento([pedido({ discount: 10, descuento_motivo: 'Una queja' }), pedido({ subtotal: 32.85, discount: 3.29 })]))
      .toEqual({ base: 132.85, actual: 13.29, motivo: 'Una queja' });
  });
  it('deja fuera lo que trae cupón, puntos o vale, y lo ya cerrado', () => {
    expect(cuentaConDescuento([
      pedido({ coupon_id: 'c' }), pedido({ coupon_id: null, coupon_code: 'BORRADO10', discount: 10 }), pedido({ loyalty_discount: 5 }), pedido({ gift_card_id: 'v' }),
      pedido({ status: 'CANCEL' as const }), pedido({ status: 'DELIVERED' as const }),
    ])).toBeNull();
  });
  it('redondea como la base: el medio centavo sube', () => {
    expect(montoDescuento(32.85, 'percent', 5)).toBe(1.64);
    expect(montoDescuento(0.1, 'percent', 5)).toBe(0.01);
    expect(montoDescuento(1.005 * 100, 'percent', 1)).toBe(1.01);
    expect(montoDescuento(113, 'amount', 25)).toBe(25);
  });
  it('solo acepta cantidades posibles', () => {
    for (const [t, v] of [['percent', 0], ['percent', 100], ['amount', 0.01], ['amount', 19.99]] as const) expect(descuentoValido(t, v)).toBe(true);
    for (const [t, v] of [['percent', 100.01], ['amount', -1], ['amount', 1.005], ['amount', Infinity], ['x', 5], ['amount', '5']]) expect(descuentoValido(t, v)).toBe(false);
  });
});
