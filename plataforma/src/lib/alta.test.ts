import { describe, expect, it } from 'vitest';
import { PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';
import { enlaceDeAlta, leerIntencion, leerPlatosDelAlta, modosEstandar, planParaTuCaso, planSugerido, horarioDelAlta, textoHorarioAlta, HORARIO_ALTA_INICIAL } from '@/lib/alta';

describe('planSugerido', () => {
  it('sugiere el plan por cómo le piden, no Premium para todos', () => {
    expect(planSugerido('carta')).toBe('BASICO');
    expect(planSugerido('llevar')).toBe(PLAN_EN_LINEA_HABILITADO ? 'EN_LINEA' : 'ESTANDAR');
    expect(planSugerido('mesas')).toBe('PREMIUM');
  });
  it('en mostrador sugiere Estándar con local y para llevar (LZ-11)', () => {
    expect(planSugerido('mostrador')).toBe('ESTANDAR');
    expect(modosEstandar('mostrador')).toEqual(['dine_in', 'pickup']);
  });
  it('Estándar toma dos modos que encajan', () => {
    expect(modosEstandar('llevar')).toEqual(['pickup', 'delivery']);
    expect(modosEstandar('mesas')).toEqual(['dine_in', 'pickup']);
  });
});

describe('leerPlatosDelAlta', () => {
  const leer = (filas: unknown) => leerPlatosDelAlta(JSON.stringify(filas));

  it('sin platillos no es un error: «Lo hago después»', () => {
    expect(leerPlatosDelAlta(null)).toEqual({ lista: [] });
    expect(leer([{ nombre: '', precio: '' }])).toEqual({ lista: [] });
  });
  it('acepta coma decimal y redondea a centavos', () => {
    expect(leer([{ nombre: 'Café americano', precio: '15,5' }, { nombre: ' Pan con frijol ', precio: '12.005' }]))
      .toEqual({ lista: [{ nombre: 'Café americano', precio: 15.5 }, { nombre: 'Pan con frijol', precio: 12.01 }] });
  });
  it('rechaza una fila a medias en vez de crear un precio en cero', () => {
    expect(leer([{ nombre: 'Café', precio: '' }])).toEqual({ error: 'Revisa el precio de «Café».' });
    expect(leer([{ nombre: '', precio: '10' }])).toEqual({ error: 'A un platillo le falta el nombre.' });
    expect(leer([{ nombre: 'Café', precio: '-3' }])).toEqual({ error: 'Revisa el precio de «Café».' });
  });
  it('no pasa de veinte platillos', () => {
    const muchos = Array.from({ length: 30 }, (_, i) => ({ nombre: `Plato ${i}`, precio: '10' }));
    const r = leer(muchos);
    expect('lista' in r && r.lista.length).toBe(20);
  });
  it('un texto que no es JSON se explica', () => {
    expect(leerPlatosDelAlta('{roto')).toEqual({ error: 'No pudimos leer tus platillos. Vuelve a escribirlos.' });
  });
});

describe('planParaTuCaso (web pública, V.2/V.3)', () => {
  it('usa la misma regla que el alta en sus tres casos', () => {
    expect(planParaTuCaso('carta')).toBe(planSugerido('carta'));
    expect(planParaTuCaso('llevar')).toBe(planSugerido('llevar'));
    expect(planParaTuCaso('mesas')).toBe(planSugerido('mesas'));
  });

  it('mostrador va a Estándar', () => {
    expect(planParaTuCaso('mostrador')).toBe('ESTANDAR');
  });

  it('para llevar con más de 300 pedidos al mes pasa a Estándar', () => {
    expect(planParaTuCaso('llevar', true)).toBe('ESTANDAR');
    expect(planParaTuCaso('mesas', true)).toBe('PREMIUM');
  });
});

describe('intención que viaja de la web al alta (LZ-11)', () => {
  it('conserva plan y caso válidos', () => {
    expect(leerIntencion('ESTANDAR', 'mostrador')).toEqual({ plan: 'ESTANDAR', caso: 'mostrador' });
    expect(leerIntencion('ESTANDAR', 'llevar')).toEqual({ plan: 'ESTANDAR', caso: 'llevar' });
  });
  it('con solo el caso, el plan sale de la regla de la web', () => {
    expect(leerIntencion(null, 'llevar')).toEqual({ plan: PLAN_EN_LINEA_HABILITADO ? 'EN_LINEA' : 'ESTANDAR', caso: 'llevar' });
  });
  it('con solo el plan, el caso es el que lo sugiere', () => {
    expect(leerIntencion('PREMIUM', undefined)).toEqual({ plan: 'PREMIUM', caso: 'mesas' });
  });
  it('ignora valores fuera de lista: no se elige un plan que no existe ni uno deshabilitado', () => {
    expect(leerIntencion('PRO', 'cocina')).toBeNull();
    expect(leerIntencion('premium', ['mesas'])).toBeNull();
    expect(leerIntencion('GRATIS', 'carta')).toEqual({ plan: 'BASICO', caso: 'carta' });
    if (!PLAN_EN_LINEA_HABILITADO) {
      expect(leerIntencion('EN_LINEA', null)).toBeNull();
      expect(leerIntencion('EN_LINEA', 'llevar')).toEqual({ plan: 'ESTANDAR', caso: 'llevar' });
    }
  });
  it('arma el enlace del registro', () => {
    expect(enlaceDeAlta({ plan: 'ESTANDAR', caso: 'mostrador' })).toBe('/registro?plan=ESTANDAR&caso=mostrador');
    expect(enlaceDeAlta(null)).toBe('/registro');
  });
});

describe('horario del alta (ONB-01)', () => {
  it('lo puesto es lunes a sábado de 11:00 a 21:00', () => {
    expect(textoHorarioAlta(HORARIO_ALTA_INICIAL)).toBe('Lun a sáb, 11:00 a 21:00');
    expect(horarioDelAlta(JSON.stringify(HORARIO_ALTA_INICIAL))).toEqual({ hours: {
      1: [['11:00', '21:00']], 2: [['11:00', '21:00']], 3: [['11:00', '21:00']],
      4: [['11:00', '21:00']], 5: [['11:00', '21:00']], 6: [['11:00', '21:00']],
    } });
  });
  it('dice los días como se leen', () => {
    expect(textoHorarioAlta({ dias: [0, 1, 2, 3, 4, 5, 6], abre: '07:00', cierra: '15:00' })).toBe('Todos los días, 07:00 a 15:00');
    expect(textoHorarioAlta({ dias: [5, 1, 3], abre: '18:00', cierra: '01:00' })).toBe('Lun, mié y vie, 18:00 a 01:00');
    expect(textoHorarioAlta({ dias: [0], abre: '08:00', cierra: '12:00' })).toBe('Dom, 08:00 a 12:00');
  });
  it('rechaza sin días, horas mal escritas o iguales', () => {
    expect(horarioDelAlta(JSON.stringify({ dias: [], abre: '11:00', cierra: '21:00' }))).toEqual({ error: 'Elige al menos un día que abras.' });
    expect(horarioDelAlta(JSON.stringify({ dias: [1], abre: '25:00', cierra: '21:00' }))).toHaveProperty('error');
    expect(horarioDelAlta(JSON.stringify({ dias: [1], abre: '11:00', cierra: '11:00' }))).toHaveProperty('error');
    expect(horarioDelAlta('no es json')).toHaveProperty('error');
  });
});
