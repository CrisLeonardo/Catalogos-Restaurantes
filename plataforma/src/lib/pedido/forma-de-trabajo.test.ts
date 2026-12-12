import { describe, expect, it } from 'vitest';
import { FORMAS, ajustesDeFlujo, formaDeTrabajo, hayPantallaDeCocina } from './forma-de-trabajo';

describe('formaDeTrabajo', () => {
  it('reconoce las dos formas ya puestas', () => {
    expect(formaDeTrabajo(FORMAS.directo)).toBe('directo');
    expect(formaDeTrabajo(FORMAS.etapas)).toBe('etapas');
  });

  it('un restaurante de siempre, sin tocar nada, queda en Personalizado', () => {
    // Valores de fábrica: sin confirmar solo, cocina acepta, limpieza encendida.
    expect(formaDeTrabajo({})).toBe('personalizado');
  });

  it('cambiar una sola respuesta deja la forma en Personalizado', () => {
    expect(formaDeTrabajo({ ...FORMAS.directo, pasoLimpieza: true })).toBe('personalizado');
    expect(formaDeTrabajo({ ...FORMAS.etapas, entregaQuienPrepara: true })).toBe('personalizado');
  });

  it('la limpieza ausente cuenta como encendida, como en el resto del panel', () => {
    expect(ajustesDeFlujo({}).pasoLimpieza).toBe(true);
    expect(formaDeTrabajo({ autoConfirmEnabled: false, kdsConfirmFirst: true })).toBe('etapas');
  });
});

describe('hayPantallaDeCocina', () => {
  it('ausente es sí; solo un false explícito la quita', () => {
    expect(hayPantallaDeCocina({})).toBe(true);
    expect(hayPantallaDeCocina({ cocinaConPantalla: true })).toBe(true);
    expect(hayPantallaDeCocina({ cocinaConPantalla: false })).toBe(false);
  });
});
