/** Las fechas del cobro de Leogin: lo que se le promete al dueño es lo que
 *  hace Postgres (migración 222, tests/integration/cobro-de-leogin.test.ts). */
import { describe, expect, it } from 'vitest';
import {
  cobroAlContratar, cobroVencido, diaDelCobro, hoyEnGuatemala, lineaDeVencimiento, proximoCobro, vencimientoDelMes,
} from './cobro-fechas';

const mes = (due_date: string, status = 'PENDING', description = 'Mensualidad') =>
  ({ concept: 'MONTHLY', status, period: `${due_date.slice(0, 7)}-01`, due_date, description });

describe('hoyEnGuatemala', () => {
  it('a las nueve de la noche del 23 sigue siendo 23', () => {
    expect(hoyEnGuatemala(new Date('2026-12-24T03:00:00Z'))).toBe('2026-12-23');
    expect(hoyEnGuatemala(new Date('2026-12-24T06:00:00Z'))).toBe('2026-12-24');
  });
});

describe('proximoCobro', () => {
  it('este mes si falta, el siguiente si ya se cobró', () => {
    expect(proximoCobro(23, [], '2026-12-10')).toBe('2026-12-23');
    expect(proximoCobro(23, [mes('2026-12-23')], '2026-12-10')).toBe('2026-12-23');
    expect(proximoCobro(23, [mes('2026-12-23', 'PAID')], '2026-12-23')).toBe('2027-01-23');
    expect(proximoCobro(23, [mes('2026-12-23')], '2026-12-26')).toBe('2027-01-23');
  });

  it('contratar el 31 deja las siguientes en el 28', () => {
    expect(proximoCobro(28, [mes('2026-12-31', 'PAID')], '2026-12-31')).toBe('2027-01-28');
  });

  it('nunca promete una fecha pasada', () => {
    expect(vencimientoDelMes('2026-12-01', 5, '2026-12-23')).toBe('2026-12-23');
    expect(vencimientoDelMes('2026-12-01', 31, '2026-12-23')).toBe('2026-12-28');
  });
});

describe('cobroAlContratar', () => {
  const gratis = { monthly_fee: 0, billing_day: 5 };
  it('desde Gratis se cobra hoy, no el día en que se registró', () => {
    expect(cobroAlContratar(gratis, [], '2026-12-23')).toBe('2026-12-23');
    expect(cobroAlContratar(null, [], '2026-12-23')).toBe('2026-12-23');
  });

  it('entre planes de pago sigue su día', () => {
    expect(cobroAlContratar({ monthly_fee: 99, billing_day: 5 }, [mes('2026-12-05', 'PAID')], '2026-12-23')).toBe('2027-01-05');
  });

  it('cambiar el mismo día en que contrató ajusta el cobro de hoy', () => {
    expect(cobroAlContratar({ monthly_fee: 99, billing_day: 23 }, [mes('2026-12-23', 'PENDING', 'Primera mensualidad')], '2026-12-23')).toBe('2026-12-23');
  });

  it('volver dentro de un mes ya cobrado conserva su día; retirado o ya pasado, no', () => {
    expect(cobroAlContratar(gratis, [mes('2026-12-05', 'PAID')], '2026-12-23')).toBe('2027-01-05');
    expect(cobroAlContratar({ monthly_fee: 0, billing_day: 28 }, [mes('2026-11-28', 'PAID')], '2026-12-10')).toBe('2026-12-28');
    expect(cobroAlContratar(gratis, [mes('2026-12-05', 'CANCELLED')], '2026-12-23')).toBe('2026-12-23');
    expect(cobroAlContratar(gratis, [mes('2026-11-05', 'PAID')], '2026-12-23')).toBe('2026-12-23');
  });
});

describe('lo que lee el dueño', () => {
  const carta = { recibePedidos: true, pausado: false };
  it('vencer hoy todavía no es estar vencido', () => {
    expect(cobroVencido(mes('2026-12-23'), '2026-12-23')).toBe(false);
    expect(cobroVencido(mes('2026-12-23'), '2026-12-24')).toBe(true);
    expect(lineaDeVencimiento([mes('2026-12-23')], 10, carta, '2026-12-23')).toBe('Vence hoy.');
    expect(diaDelCobro('2026-12-23', '2026-12-23')).toBe('hoy');
  });

  it('vencido dice hasta cuándo pagar sin pausar los pedidos', () => {
    const linea = (hoy: string, o = carta) => lineaDeVencimiento([mes('2026-12-23')], 10, o, hoy);
    expect(linea('2026-12-24')).toMatch(/^Venció el 23 dic\.? 2026\. Págalo a más tardar el 2 ene\.? 2027 para no pausar tus pedidos en línea\.$/);
    expect(linea('2027-01-02')).toContain('a más tardar hoy');
    expect(linea('2027-01-03')).toMatch(/^Venció el 23 dic\.? 2026\.$/);
    expect(linea('2026-12-24', { recibePedidos: false, pausado: false })).not.toContain('pedidos');
    expect(linea('2027-01-09', { recibePedidos: true, pausado: true })).toContain('Al confirmar tu pago vuelves a recibir pedidos.');
  });

  it('sin nada pendiente no hay línea', () => {
    expect(lineaDeVencimiento([mes('2026-12-23', 'PAID')], 10, carta, '2026-12-24')).toBeNull();
  });
});
