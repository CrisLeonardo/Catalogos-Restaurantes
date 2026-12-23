import { describe, expect, it } from 'vitest';
import { limpiarPlano, mesasSinLugar, mesasTrasAcomodar, siguienteMesa } from './plano-guardar';
import type { FloorPlan } from './theme/defaults';

const base = (extra: Partial<FloorPlan> = {}): FloorPlan => ({
  enabled: true,
  levels: [{ id: 's', name: 'Salón' }],
  tables: [{ n: 1, level: 's', x: 0.2, y: 0.3, seats: 4, shape: 'circle' }],
  fixtures: [{ id: 'k', level: 's', kind: 'kitchen', x: 0.2, y: 0.1, w: 0.3, h: 0.2 }],
  ...extra,
});

describe('limpiarPlano', () => {
  it('deja igual un plano sano', () => {
    expect(limpiarPlano(base())).toEqual(base());
  });

  it('acota posiciones, sillas y nombres largos', () => {
    const p = limpiarPlano(base({
      tables: [{ n: 1, level: 's', x: 3, y: -1, seats: 400, label: `  ${'a'.repeat(40)} ` }],
    }))!;
    expect(p.tables[0]).toEqual({ n: 1, level: 's', x: 1, y: 0, seats: 40, shape: 'circle', label: 'a'.repeat(24) });
  });

  it('rechaza lo que no se entiende', () => {
    expect(limpiarPlano(null)).toBeNull();
    expect(limpiarPlano({})).toBeNull();
    expect(limpiarPlano(base({ levels: [] }))).toBeNull();
    expect(limpiarPlano(base({ levels: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id })) }))).toBeNull();
    expect(limpiarPlano(base({ tables: [{ n: 0, level: 's', x: 0, y: 0 }] }))).toBeNull();
    expect(limpiarPlano(base({ tables: [{ n: 2, level: 'no-existe', x: 0, y: 0 }] }))).toBeNull();
    expect(limpiarPlano(base({ tables: [{ n: 2, level: 's', x: Number.NaN, y: 0 }] }))).toBeNull();
  });

  it('no admite dos veces la misma mesa', () => {
    const t = { n: 3, level: 's', x: 0.1, y: 0.1 };
    expect(limpiarPlano(base({ tables: [t, { ...t, x: 0.9 }] }))).toBeNull();
  });

  it('sin mesas puestas, el plano vuelve a ser el automático', () => {
    expect(limpiarPlano(base({ tables: [] }))!.enabled).toBe(false);
  });
});

describe('numerar mesas', () => {
  const con = (...ns: number[]) => base({ tables: ns.map((n) => ({ n, level: 's', x: 0.5, y: 0.5 })) });

  it('primero coloca las que ya existen', () => {
    expect(siguienteMesa(con(1, 3), 4)).toBe(2);
    expect(mesasSinLugar(con(1, 3), 4)).toEqual([2, 4]);
  });

  it('con todas puestas, crea la siguiente', () => {
    expect(siguienteMesa(con(1, 2, 3), 3)).toBe(4);
    expect(siguienteMesa(con(1, 2, 3, 4), 3)).toBe(5);
    expect(mesasTrasAcomodar(3, con(1, 2, 3, 4))).toBe(4);
  });

  it('quitar una mesa del plano no la borra del restaurante', () => {
    expect(mesasTrasAcomodar(6, con(1, 2))).toBe(6);
  });
});
