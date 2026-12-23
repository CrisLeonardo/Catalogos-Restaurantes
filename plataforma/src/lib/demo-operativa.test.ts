import { enlaceDeAlta } from '@/lib/alta';
import { defaultPlanPricing } from '@/lib/plans';
import { describe, expect, it } from 'vitest';
import {
  resumenDeMesa,
  ESTADO_INICIAL, alMismoTiempo, billetesSugeridos, billeteDeDemo, cambio, casoDemo, hacerPaso, invitacionDemo, planDeLaDemo, objetivoDe,
  partesIguales, platosDeDemo, rolesEnPantalla, tocar, totalDe, ultimoPaso, type CasoDemo, type EstadoDemo, type PlatoDemo,
} from './demo-operativa';

describe('demo por caso · mostrador y mesas', () => {
  it('solo acepta los dos casos operativos', () => {
    expect(casoDemo('mostrador')).toBe('mostrador');
    expect(casoDemo('mesas')).toBe('mesas');
    expect(casoDemo('carta')).toBeNull();
    expect(casoDemo(undefined)).toBeNull();
  });

  it('da el cambio en centavos exactos y rechaza un pago corto', () => {
    expect(cambio(70, 100)).toBe(30);
    expect(cambio(23.34, 50)).toBe(26.66);
    expect(cambio(70, 50)).toBeNull();
    expect(cambio(70, 70)).toBe(0);
  });

  it('sugiere el exacto y billetes que alcanzan, sin repetir', () => {
    expect(billetesSugeridos(70)).toEqual([70, 100, 200]);
    expect(billetesSugeridos(52)).toEqual([52, 55, 60, 100]);
    expect(billetesSugeridos(23.34)).toEqual([23.34, 25, 30, 50]);
  });

  it('reparte Q70 entre tres como en la auditoría: 23.34 + 23.33 + 23.33', () => {
    const partes = partesIguales(70, 3);
    expect(partes).toEqual([23.34, 23.33, 23.33]);
    expect(Math.round(partes.reduce((s, n) => s + n, 0) * 100)).toBe(7000);
  });

  it('elige primero los platillos de la maqueta y completa con otros disponibles', () => {
    const productos = [
      { id: 'a', name: 'Pizza', price: 80 },
      { id: 'b', name: 'Limonada con Menta', price: 18 },
      { id: 'c', name: 'Rincón Clásica', price: 52 },
      { id: 'd', name: 'Agotada', price: 10, is_available: false },
      { id: 'e', name: 'Sin precio', price: 0 },
    ];
    expect(platosDeDemo(productos, 3).map((p) => p.nombre)).toEqual(['Rincón Clásica', 'Limonada con Menta', 'Pizza']);
  });
});

describe('demo guiada · «Toca aquí», «Hazlo por mí», «Verla sola» y «Al mismo tiempo»', () => {
  const PLATOS: PlatoDemo[] = [
    { id: 'clasica', nombre: 'Rincón Clásica', precio: 52 },
    { id: 'limonada', nombre: 'Limonada con Menta', precio: 18 },
    { id: 'bacon', nombre: 'Doble Bacon', precio: 68 },
  ];
  const q = (n: number) => `Q${n.toFixed(2)}`;

  /** Lo que hace «Verla sola»: tocar el objetivo hasta que no quede ninguno. */
  function recorrer(caso: CasoDemo) {
    let e: EstadoDemo = ESTADO_INICIAL;
    const toques: string[] = [];
    for (let i = 0; i < 30; i++) {
      const o = objetivoDe(caso, PLATOS, e);
      if (!o) break;
      toques.push(o.tipo === 'platillo' ? o.id : o.tipo);
      e = tocar(caso, PLATOS, e);
    }
    return { e, toques };
  }

  it('la demo de mostrador sola elige dos platillos, paga con Q100 y termina con la caja cuadrada', () => {
    const { e, toques } = recorrer('mostrador');
    expect(toques).toEqual(['clasica', 'limonada', 'boton', 'billete', 'boton', 'boton']);
    expect(totalDe(PLATOS, e.cuenta)).toBe(70);
    expect(e.recibido).toBe(100);
    expect(e.paso).toBe(ultimoPaso('mostrador'));
  });

  it('la demo de mesas sola abre la Mesa 4, cobra las tres partes y libera la mesa', () => {
    const { e, toques } = recorrer('mesas');
    expect(toques).toEqual(['mesa', 'clasica', 'limonada', 'boton', 'boton', 'boton', 'parte', 'parte', 'parte', 'boton', 'boton']);
    expect(e.pagadas).toEqual([true, true, true]);
    expect(e.paso).toBe(ultimoPaso('mesas'));
  });

  it('«Hazlo por mí» termina solo el paso actual', () => {
    const uno = hacerPaso('mostrador', PLATOS, ESTADO_INICIAL);
    expect(uno.paso).toBe(1);
    expect(uno.cuenta).toEqual({ clasica: 1, limonada: 1 });
    const dos = hacerPaso('mostrador', PLATOS, uno);
    expect(dos).toMatchObject({ paso: 2, recibido: 100 });
    const cobrado = hacerPaso('mesas', PLATOS, { ...ESTADO_INICIAL, paso: 4, cuenta: { clasica: 1, limonada: 1 } });
    expect(cobrado).toMatchObject({ paso: 5, pagadas: [true, true, true] });
  });

  it('respeta lo que la persona ya eligió: con dos platillos cualesquiera, lo siguiente es cobrar', () => {
    const e = { ...ESTADO_INICIAL, cuenta: { bacon: 2 } };
    expect(objetivoDe('mostrador', PLATOS, e)).toEqual({ tipo: 'platillo', id: 'clasica' });
    expect(objetivoDe('mostrador', PLATOS, { ...e, cuenta: { bacon: 1, clasica: 1 } })).toEqual({ tipo: 'boton' });
  });

  it('al final ya no señala nada', () => {
    expect(objetivoDe('mostrador', PLATOS, { ...ESTADO_INICIAL, paso: 3 })).toBeNull();
    expect(objetivoDe('mesas', PLATOS, { ...ESTADO_INICIAL, paso: 6 })).toBeNull();
    const fin = { ...ESTADO_INICIAL, paso: 3 };
    expect(tocar('mostrador', PLATOS, fin)).toBe(fin);
  });

  it('el cliente paga con Q100 si alcanza, o con el billete mayor sugerido', () => {
    expect(billeteDeDemo(70)).toBe(100);
    expect(billeteDeDemo(23.34)).toBe(50);
    expect(billeteDeDemo(150)).toBe(billetesSugeridos(150).at(-1));
  });

  it('después de cobrar dice lo que vieron cocina, caja y dueño, con el cambio real', () => {
    const e = { ...ESTADO_INICIAL, paso: 2, cuenta: { clasica: 1, limonada: 1 }, recibido: 100 };
    const lineas = alMismoTiempo('mostrador', PLATOS, e, q);
    expect(lineas.map((l) => l.rol)).toEqual(['cocina', 'caja', 'duenio']);
    expect(lineas[1].texto).toBe('Entraron Q70.00 en efectivo; diste Q30.00 de cambio.');
    expect(lineas[2].texto).toBe('Ventas de hoy: Q70.00, en su teléfono.');
    expect(lineas.every((l) => l.nueva)).toBe(true);
    expect(alMismoTiempo('mostrador', PLATOS, { ...e, recibido: 70 }, q)[1].texto).toBe('Entraron Q70.00 en efectivo, sin cambio.');
  });

  it('no promete papel: la impresión depende de tener impresora', () => {
    const e = { ...ESTADO_INICIAL, paso: 2, cuenta: { clasica: 1 }, recibido: 100 };
    expect(alMismoTiempo('mostrador', PLATOS, e, q)[0].texto).toContain('si tienes impresora');
  });

  it('en mesas, los tres cobros suman exacto y la nota viaja a cocina', () => {
    const cuenta = { clasica: 1, limonada: 1 };
    expect(alMismoTiempo('mesas', PLATOS, { ...ESTADO_INICIAL, paso: 5, cuenta }, q)[0].texto)
      .toBe('Tres cobros de Q23.34, Q23.33 y Q23.33 en el turno.');
    expect(alMismoTiempo('mesas', PLATOS, { ...ESTADO_INICIAL, paso: 2, cuenta }, q)[0].texto).toContain('«sin cebolla»');
    expect(alMismoTiempo('mesas', PLATOS, { ...ESTADO_INICIAL, paso: 2, cuenta, sinCebolla: false }, q)[0].texto).not.toContain('cebolla');
  });

  it('nunca pasa de tres líneas y al inicio nada aparece como nuevo', () => {
    for (const caso of ['mostrador', 'mesas'] as const) {
      for (let paso = 0; paso <= ultimoPaso(caso); paso++) {
        const lineas = alMismoTiempo(caso, PLATOS, { ...ESTADO_INICIAL, paso, cuenta: { clasica: 1 }, recibido: 100 }, q);
        expect(lineas.length).toBeGreaterThan(0);
        expect(lineas.length).toBeLessThanOrEqual(3);
      }
      expect(alMismoTiempo(caso, PLATOS, ESTADO_INICIAL, q).some((l) => l.nueva)).toBe(false);
    }
  });

  it('en el teléfono no repite lo que ya está en pantalla', () => {
    expect(rolesEnPantalla('mostrador', 2)).toEqual(['cocina']);
    expect(rolesEnPantalla('mostrador', 3)).toEqual(['caja']);
    expect(rolesEnPantalla('mesas', 6)).toEqual(['salon']);
    expect(rolesEnPantalla('mesas', 1)).toEqual([]);
  });
});

describe('el plan que ofrece la demo (D12-01)', () => {
  const pricing = { ...defaultPlanPricing(), trialDays: 14 };

  it('ofrece Estándar, no Premium', () => {
    expect(planDeLaDemo()).toBe('ESTANDAR');
    expect(planDeLaDemo('PRO')).toBe('ESTANDAR');
    expect(planDeLaDemo('BASICO')).toBe('ESTANDAR');
    expect(enlaceDeAlta({ plan: planDeLaDemo(), caso: 'mesas' })).toBe('/registro?plan=ESTANDAR&caso=mesas');
  });
  it('respeta Premium si ya lo había elegido', () => {
    expect(planDeLaDemo('PREMIUM')).toBe('PREMIUM');
  });
  it('dice la prueba y el precio vigentes', () => {
    expect(invitacionDemo('ESTANDAR', pricing)).toEqual({ boton: 'Probar Estándar 14 días gratis', detalle: 'Q149 / mes después. Sin tarjeta.' });
    expect(invitacionDemo('ESTANDAR', { ...pricing, trialDays: 0 })).toEqual({ boton: 'Empezar con Estándar', detalle: 'Q149 / mes.' });
    expect(invitacionDemo('ESTANDAR', null)).toEqual({ boton: 'Empezar con Estándar', detalle: '' });
  });
});

describe('final de la demo de mesas (D12-12)', () => {
  const lineas = [{ id: 'a', nombre: 'Rincón Clásica', precio: 52, cantidad: 1 }, { id: 'b', nombre: 'Limonada con Menta', precio: 18, cantidad: 1 }];
  const q = (n: number) => `Q${n.toFixed(2)}`;
  it('cuenta lo que hizo el visitante, con la división exacta', () => {
    const r = resumenDeMesa(lineas, true, q);
    expect(r.map((x) => x.titulo)).toEqual(['Comanda con nota', 'Cocina', 'Cuenta dividida entre tres', 'Mesa 4 liberada']);
    expect(r[0].detalle).toBe('1× Rincón Clásica, sin cebolla · 1× Limonada con Menta');
    expect(r[2].detalle).toBe('Q23.34 + Q23.33 + Q23.33 = Q70.00');
  });
  it('sin la nota no dice que hubo nota', () => {
    expect(JSON.stringify(resumenDeMesa(lineas, false, q))).not.toMatch(/nota|cebolla/);
  });
});
