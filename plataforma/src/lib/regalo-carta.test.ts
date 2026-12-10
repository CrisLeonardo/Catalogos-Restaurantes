import { describe, expect, it } from 'vitest';
import { lineaDePuntos, puntosDelCarrito, regaloEnCartaEncendido, textosDelRegalo } from './regalo-carta';

describe('la tarjeta del regalo', () => {
  it('dice el regalo y el doble con los números del restaurante', () => {
    expect(textosDelRegalo({ bono: 20, doble: true })).toEqual({ titulo: '20 puntos de regalo', detalle: 'Entra y tu primer pedido suma el doble' });
    expect(textosDelRegalo({ bono: 1, doble: false }).titulo).toBe('1 punto de regalo');
    expect(textosDelRegalo({ bono: 0, doble: true }).titulo).toBe('Tu primer pedido suma el doble');
    expect(textosDelRegalo({ bono: 0, doble: false }).titulo).toBe('Gana puntos en cada pedido');
  });

  it('en inglés también', () => {
    expect(textosDelRegalo({ bono: 0, doble: true }, false).detalle).toBe('Sign in and collect points for rewards');
  });

  it('encendida salvo un false explícito', () => {
    expect(regaloEnCartaEncendido(null)).toBe(true);
    expect(regaloEnCartaEncendido({ loyalty: { regaloEnCarta: false } })).toBe(false);
    expect(regaloEnCartaEncendido({ loyalty: { regaloEnCarta: 'no' } })).toBe(true);
  });
});

describe('los puntos del carrito (misma regla que al acreditar)', () => {
  const regla = { rate: 1, amount: 10 };

  it('por línea y hacia abajo; los canjes no suman', () => {
    expect(puntosDelCarrito([
      { productId: 'a', price: 52, quantity: 2 },   // 104 → 10
      { productId: 'b', price: 18, quantity: 1 },   // 18 → 1
      { productId: 'c', price: 0, quantity: 1, rewardId: 'r' },
    ], regla)).toBe(11);
  });

  it('los puntos propios del platillo mandan', () => {
    expect(puntosDelCarrito([{ productId: 'a', price: 52, quantity: 3 }], regla, { a: 4 })).toBe(12);
    expect(puntosDelCarrito([{ productId: 'a', price: 52, quantity: 3 }], regla, { a: 0 })).toBe(0);
  });

  it('una regla rota no inventa puntos', () => {
    expect(puntosDelCarrito([{ productId: 'a', price: 52, quantity: 1 }], { rate: 1, amount: 0 })).toBe(0);
  });
});

describe('lo que se dice al pagar', () => {
  const r = { bono: 20, doble: true };

  it('sin cuenta habla en condicional', () => {
    expect(lineaDePuntos(12, r, { conCuenta: false, primero: null })).toEqual({
      titulo: 'Con tu cuenta, este pedido suma 12 puntos',
      detalle: 'Si es tu primer pedido aquí: el doble y 20 de regalo (44 puntos en total).',
    });
    expect(lineaDePuntos(12, { bono: 0, doble: false }, { conCuenta: false, primero: null })?.detalle).toBeNull();
  });

  it('con cuenta y primer pedido, todo sumado', () => {
    expect(lineaDePuntos(12, r, { conCuenta: true, primero: true })).toEqual({
      titulo: 'Este pedido te da 44 puntos',
      detalle: '12 por el pedido, el doble por ser el primero y 20 de regalo.',
    });
  });

  it('con cuenta y ya pidió antes, solo lo del pedido', () => {
    expect(lineaDePuntos(12, r, { conCuenta: true, primero: false })).toEqual({ titulo: 'Este pedido te da 12 puntos', detalle: null });
  });

  it('sin nada que sumar no dice nada', () => {
    expect(lineaDePuntos(0, { bono: 0, doble: true }, { conCuenta: false, primero: null })).toBeNull();
    expect(lineaDePuntos(0, r, { conCuenta: true, primero: false })).toBeNull();
  });

  it('un pedido que no llega a un punto igual avisa del regalo', () => {
    expect(lineaDePuntos(0, r, { conCuenta: false, primero: null })?.titulo).toBe('Con tu cuenta, 20 puntos de regalo');
  });
});
