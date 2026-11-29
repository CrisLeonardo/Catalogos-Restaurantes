import { describe, expect, it } from 'vitest';
import { costoPorDistancia, leerTramosEnvio } from './envio-por-distancia';

const TRAMOS = [{ hastaKm: 2, costo: 10 }, { hastaKm: 4, costo: 15 }, { hastaKm: 5, costo: 20 }];

describe('costo de envío por distancia (ENTREGA-01)', () => {
  it('cobra el tramo que corresponde, con el borde incluido', () => {
    expect(costoPorDistancia(TRAMOS, 0.4)).toBe(10);
    expect(costoPorDistancia(TRAMOS, 2)).toBe(10);
    expect(costoPorDistancia(TRAMOS, 2.04)).toBe(10); // 2.0 a un decimal
    expect(costoPorDistancia(TRAMOS, 2.1)).toBe(15);
    expect(costoPorDistancia(TRAMOS, 4.9)).toBe(20);
  });
  it('sin tramos, sin distancia o fuera de todos: null (manda la tarifa única)', () => {
    expect(costoPorDistancia(null, 3)).toBeNull();
    expect(costoPorDistancia([], 3)).toBeNull();
    expect(costoPorDistancia(TRAMOS, null)).toBeNull();
    expect(costoPorDistancia(TRAMOS, 7)).toBeNull();
  });
  it('lee y valida lo que manda el formulario', () => {
    expect(leerTramosEnvio('', 5)).toEqual({ tramos: null });
    expect(leerTramosEnvio(JSON.stringify(TRAMOS), 5)).toEqual({ tramos: TRAMOS });
    expect(leerTramosEnvio(JSON.stringify([{ hastaKm: 3, costo: 10 }, { hastaKm: 2, costo: 5 }]), 3)).toHaveProperty('error');
    expect(leerTramosEnvio(JSON.stringify([{ hastaKm: 2, costo: -1 }]), 2)).toHaveProperty('error');
    expect(leerTramosEnvio(JSON.stringify([{ hastaKm: 2, costo: 10 }]), 5)).toEqual({ error: 'El último tramo tiene que llegar hasta tu radio (5 km).' });
    expect(leerTramosEnvio(JSON.stringify([1, 2, 3, 4, 5].map((k) => ({ hastaKm: k, costo: k }))), 5)).toHaveProperty('error');
    expect(leerTramosEnvio('{roto', 5)).toHaveProperty('error');
  });
});
