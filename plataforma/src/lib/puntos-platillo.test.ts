import { describe, expect, it } from 'vitest';
import { puntosDePlatillo, puntosEnCartaEncendido } from './puntos-platillo';

const regla = { rate: 1, amount: 10 };

describe('puntosDePlatillo', () => {
  it('1 punto por cada Q10, hacia abajo', () => {
    expect(puntosDePlatillo(55, null, regla)).toBe(5);
    expect(puntosDePlatillo(48, undefined, regla)).toBe(4);
    expect(puntosDePlatillo(30, null, regla)).toBe(3);
  });
  it('no llega a 1 punto: 0, para no decir «+0 pts»', () => {
    expect(puntosDePlatillo(8, null, regla)).toBe(0);
    expect(puntosDePlatillo(9.99, null, regla)).toBe(0);
  });
  it('respeta otras reglas', () => {
    expect(puntosDePlatillo(55, null, { rate: 2, amount: 10 })).toBe(11);
    expect(puntosDePlatillo(55, null, { rate: 1, amount: 5 })).toBe(11);
  });
  it('los puntos propios mandan sobre la regla general', () => {
    expect(puntosDePlatillo(55, 20, regla)).toBe(20);
    expect(puntosDePlatillo(55, 0, regla)).toBe(0);
    expect(puntosDePlatillo(8, 3, regla)).toBe(3);
  });
  it('una regla rota no inventa puntos', () => {
    expect(puntosDePlatillo(55, null, { rate: 0, amount: 10 })).toBe(0);
    expect(puntosDePlatillo(55, null, { rate: 1, amount: 0 })).toBe(0);
    expect(puntosDePlatillo(0, null, regla)).toBe(0);
  });
});

describe('puntosEnCartaEncendido', () => {
  it('está encendido salvo que el dueño lo apague', () => {
    expect(puntosEnCartaEncendido(null)).toBe(true);
    expect(puntosEnCartaEncendido({})).toBe(true);
    expect(puntosEnCartaEncendido({ loyalty: { enabled: true } })).toBe(true);
    expect(puntosEnCartaEncendido({ loyalty: { puntosEnCarta: true } })).toBe(true);
    expect(puntosEnCartaEncendido({ loyalty: { puntosEnCarta: false } })).toBe(false);
  });
});
