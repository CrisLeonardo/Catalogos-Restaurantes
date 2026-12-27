import { describe, expect, it } from 'vitest';
import { loQueLeFalta } from './foto-luz';

/** Una foto de mentira: de `negro` a `blanco`, con su tinte por canal. */
function foto(negro: number, blanco: number, tinte: readonly [number, number, number] = [1, 1, 1]): Uint8ClampedArray {
  const n = 4096, d = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const l = negro + ((blanco - negro) * i) / (n - 1);
    d.set([l * tinte[0], l * tinte[1], l * tinte[2], 255], i * 4);
  }
  return d;
}

describe('cuánta corrección pide una foto', () => {
  it('una buena se deja como está', () => {
    expect(loQueLeFalta(foto(5, 245))).toEqual({ luz: 0, color: 0 });
  });

  it('una comida dorada no es un foco amarillo si algo en la foto sigue blanco', () => {
    const d = foto(5, 245, [1, 0.8, 0.45]);
    // El plato: una décima parte de la foto, sin tinte.
    for (let i = 0; i < d.length; i += 40) d.set([230, 230, 230, 255], i);
    expect(loQueLeFalta(d).color).toBe(0);
  });

  it('una oscura y una lavada piden luz; una con foco amarillo, color', () => {
    expect(loQueLeFalta(foto(2, 100)).luz).toBeGreaterThan(0.5);
    expect(loQueLeFalta(foto(95, 200)).luz).toBeGreaterThan(0.5);
    expect(loQueLeFalta(foto(5, 245, [1, 0.8, 0.5])).color).toBeGreaterThan(0.5);
  });
});
