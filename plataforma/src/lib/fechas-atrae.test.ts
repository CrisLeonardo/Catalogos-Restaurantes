import { describe, expect, it } from 'vitest';
import { accionDeFecha, esFecha, fechaCercana, fechaDeEsosDias, fechaElegida, fechaQueToca, frasesDeFecha, nombreYDia, proximasFechas } from './fechas-atrae';

const MIE = new Date(2027, 0, 6, 9);

describe('las fechas de aquí', () => {
  it('avisa antes, y la quincena también es fin de mes', () => {
    expect(fechaCercana(new Date(2026, 11, 23))).toBe('Mañana es Nochebuena');
    expect(fechaCercana(new Date(2027, 4, 8))).toBe('Pasado mañana es el Día de la Madre');
    expect(fechaCercana(new Date(2027, 4, 5))).toBe('Faltan 5 días para el Día de la Madre');
    expect(fechaCercana(new Date(2027, 0, 15))).toBe('Hoy es quincena');
    expect(fechaCercana(new Date(2027, 1, 27))).toBe('Mañana es quincena');
    expect(fechaCercana(MIE)).toBeNull();
    // En la semana se nombra el día: «mañana» sería otro.
    expect(fechaCercana(new Date(2026, 11, 24), false)).toBe('Es Nochebuena');
    expect(fechaCercana(new Date(2026, 11, 29), false)).toBe('El jueves es fin de año');
  });

  it('la que toca es la especial que ya se acerca y, si no hay, la quincena', () => {
    expect(fechaQueToca(new Date(2027, 3, 28)).id).toBe('madre');
    expect(fechaQueToca(MIE)).toMatchObject({ id: 'quincena', faltan: 9 });
    expect(fechaDeEsosDias(new Date(2027, 4, 14))).toMatchObject({ id: 'quincena', faltan: 1 });
  });

  it('la que escogió el dueño vale mientras venga', () => {
    expect(fechaElegida(new Date(2027, 3, 28), 'quincena').id).toBe('quincena');
    expect(fechaElegida(new Date(2027, 4, 11), 'madre').id).toBe('quincena');
  });

  it('todos los días hay de cuál hablar, en orden y sin repetir', () => {
    for (let i = 0; i < 366; i++) {
      const xs = proximasFechas(new Date(2027, 0, 1 + i, 20));
      expect(xs.length).toBeGreaterThan(0);
      expect(new Set(xs.map((x) => x.id)).size).toBe(xs.length);
      expect(xs.every((x, j) => !j || x.faltan >= xs[j - 1].faltan)).toBe(true);
      for (const x of xs) {
        expect(frasesDeFecha(x).length).toBeGreaterThanOrEqual(3);
        expect(accionDeFecha(x)).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it('se escoge por su nombre y su día', () => {
    expect(nombreYDia(fechaElegida(new Date(2027, 3, 28), 'madre'))).toBe('Día de la Madre, 10 de mayo');
    expect(nombreYDia(fechaElegida(MIE, 'quincena'))).toBe('Quincena, 15 de enero');
    expect(esFecha('madre') && esFecha('quincena')).toBe(true);
    expect(esFecha('nada') || esFecha(undefined)).toBe(false);
  });
});
