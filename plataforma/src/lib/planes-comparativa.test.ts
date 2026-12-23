import { describe, expect, it } from 'vitest';
import { PLAN_ORDER, PUBLIC_PLANS } from './plans';
import { FUNCIONES_PLAN, etiquetaPlan, nombrePlanMinimo, planIncluye, planMinimo } from './planes-comparativa';

describe('plan mínimo por función (D12-02)', () => {
  it('las 8 filas que la landing contradecía', () => {
    expect(etiquetaPlan('waiter')).toBe('Desde Estándar');
    expect(etiquetaPlan('llamada_mesero')).toBe('Desde Estándar');
    expect(etiquetaPlan('orders')).toBe('Desde Emprendedor');
    expect(etiquetaPlan('encargos')).toBe('Desde Emprendedor');
    expect(etiquetaPlan('cupones')).toBe('Desde Emprendedor');
    expect(etiquetaPlan('advanced-coupons')).toBe('Premium');
    expect(etiquetaPlan('finance')).toBe('Desde Emprendedor');
    expect(etiquetaPlan('inventory')).toBe('Desde Emprendedor');
    expect(etiquetaPlan('staff')).toBe('Desde Estándar');
    expect(etiquetaPlan('escritorio')).toBe('Desde Estándar');
  });

  it('todas las etiquetas tienen la misma forma', () => {
    for (const f of FUNCIONES_PLAN) expect(etiquetaPlan(f)).toMatch(/^(Gratis|Desde Emprendedor|Desde Estándar|Premium)$/);
    expect(nombrePlanMinimo('print-stations')).toBe('Premium');
  });

  it('«Desde» es cierto: los planes de arriba también la traen', () => {
    for (const f of FUNCIONES_PLAN) {
      const desde = PLAN_ORDER.indexOf(planMinimo(f));
      for (const c of PUBLIC_PLANS) expect(planIncluye(c, f)).toBe(PLAN_ORDER.indexOf(c) >= desde);
    }
  });
});
