import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEMO_PRODUCTS } from './demo-menu';
import { CLIENTA_EJEMPLO, PRECIOS_EJEMPLO, PREMIOS_EJEMPLO, lineasEjemplo, totalEjemplo } from './ejemplos-rincon502';

describe('ejemplos de Rincón 502 en la web pública (D12-13)', () => {
  it('cobra los precios de la carta de la demo', () => {
    for (const [nombre, precio] of Object.entries(PRECIOS_EJEMPLO)) {
      expect(DEMO_PRODUCTS.find((p) => p.name === nombre)?.price, nombre).toBe(precio);
    }
  });

  it('el #129 trae lo mismo en la lista y en el ticket, y suma Q103', () => {
    expect(lineasEjemplo(129)).toEqual(['1× Doble Bacon', '1× Papas con Queso']);
    expect(lineasEjemplo(129, true)).toEqual(['1× Doble Bacon', '1× Papas']);
    expect(totalEjemplo(129)).toBe('Q103');
    expect([128, 130, 131, 132, 133].map((n) => totalEjemplo(n as 128))).toEqual(['Q139', 'Q213', 'Q171', 'Q84', 'Q201']);
  });

  it('las papas cuestan los mismos puntos en la portada y en la demo', () => {
    expect(PREMIOS_EJEMPLO.find((r) => r.title === CLIENTA_EJEMPLO.premio)?.points_cost).toBe(80);
    expect(CLIENTA_EJEMPLO.puntos + CLIENTA_EJEMPLO.faltan).toBe(80);
    expect(CLIENTA_EJEMPLO.sellos).toBe(4);
  });

  it('nadie vuelve a escribir estos importes a mano', () => {
    for (const f of ['turno', 'escritorio-portada', 'escritorio-simulador', 'fidelidad', 'incluye-tabs']) {
      const src = readFileSync(`src/components/propuesta/${f}.tsx`, 'utf8');
      expect(src, f).not.toMatch(/Q(68|84|103|139|171|189|201|213)\b|\b(180|200) (pts|puntos)/);
    }
  });
});
