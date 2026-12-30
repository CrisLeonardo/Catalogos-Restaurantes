import { describe, expect, it } from 'vitest';
import { telefonoReal, waDigits } from './reminder';

describe('teléfono de relleno', () => {
  it('«00000000» no es un teléfono: ni se imprime ni se le escribe', () => {
    expect(telefonoReal('00000000')).toBeNull();
    expect(waDigits('00000000')).toBeNull();
  });

  it('un número de verdad pasa igual que siempre', () => {
    expect(telefonoReal('5555 1234')).toBe('5555 1234');
    expect(waDigits('5555 1234')).toBe('50255551234');
    expect(waDigits(null)).toBeNull();
    expect(waDigits('123')).toBeNull();
  });
});
