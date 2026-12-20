import { describe, it, expect } from 'vitest';
import { estadoDelTope, primerDiaDelMes } from './tope-pedidos';

describe('estadoDelTope', () => {
  it.each(['EN_LINEA', 'ESTANDAR', 'PREMIUM', 'BASICO', 'PRO', null] as const)('%s carece de tope de pedidos', (plan) => {
    expect(estadoDelTope(plan, 5000)).toBeNull();
  });
});

describe('primerDiaDelMes', () => {
  it('se queda con año y mes', () => {
    expect(primerDiaDelMes('2026-11-28')).toBe('2026-11-01');
  });
});
