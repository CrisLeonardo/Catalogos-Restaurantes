import { describe, expect, it } from 'vitest';
import { avisosApagados } from './avisos';
import { accionesDelGrupo, detalleDeNota, fraseDeNota } from './bitacora';

describe('la bitácora en palabras', () => {
  it('dice qué precio cambió, con su plan y su valor de antes', () => {
    expect(detalleDeNota({ action: 'ajustes.precios', meta: { cambios: [{ que: 'plan_price_EN_LINEA', antes: '99', despues: '109' }] } })).toBe('Emprendedor al mes: 99 → 109');
    expect(detalleDeNota({ action: 'ajustes.reglas', meta: { cambios: [{ que: 'billing_auto_suspend', antes: 'true', despues: 'false' }] } })).toBe('pausar a quien no pague: sí → no');
  });

  it('una acción más nueva que este código no rompe la pantalla', () => {
    expect(fraseDeNota('algo.futuro')).toEqual({ con: 'algo.futuro', solo: 'algo.futuro' });
  });

  it('cada filtro trae lo suyo', () => {
    expect(accionesDelGrupo('paneles')).toEqual(['panel.entrar', 'panel.cambios', 'panel.salir']);
    expect(accionesDelGrupo('dinero')).toEqual(expect.arrayContaining(['cobro.anular', 'ajustes.precios', 'ajustes.cuenta']));
    expect(accionesDelGrupo('accesos')).toEqual(expect.arrayContaining(['seguridad.entrar', 'cuenta.contrasena', 'llave.crear']));
  });
});

it('los avisos fijos no se pueden apagar ni escribiéndolos en la base', () => {
  expect([...avisosApagados('salud,entrada,sistema,otra')]).toEqual(['salud']);
  expect(avisosApagados(null).size).toBe(0);
});
