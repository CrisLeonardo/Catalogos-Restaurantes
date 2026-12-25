import { describe, expect, it } from 'vitest';
import type { Invoice } from '@/lib/db/billing';
import { cobradoPorMes, cobroEnFila, empezaronAPagar, mesDelPago, porUrgencia, revisarComprobante, tituloDelCobro } from './cobros';

const HOY = '2026-12-24';
const cobro = (o: Partial<Invoice> = {}): Invoice => ({
  id: 'c1', restaurant_id: 'r1', concept: 'MONTHLY', description: 'Mensualidad 2026-12', period: '2026-12-01', amount: 99, currency: 'GTQ',
  status: 'PENDING', due_date: '2026-12-28', paid_at: null, paid_amount: null, payment_method: null, notes: null, anulado_motivo: null, created_at: '2026-12-01T12:00:00Z', ...o,
});
const ninguno = new Map<string, string>();

describe('un cobro en una línea', () => {
  it('nombra el mes, y el año solo si es otro', () => {
    expect(tituloDelCobro(cobro(), HOY)).toBe('Mensualidad de diciembre');
    expect(tituloDelCobro(cobro({ period: '2025-11-01' }), HOY)).toBe('Mensualidad de noviembre de 2025');
    expect(tituloDelCobro(cobro({ description: 'Primera mensualidad 2026-12' }), HOY)).toBe('Primera mensualidad de diciembre');
    expect(tituloDelCobro(cobro({ concept: 'OTHER', description: 'Cambio de diseño', period: null }), HOY)).toBe('Cambio de diseño');
  });

  it('vence hoy no es estar vencido', () => {
    expect(cobroEnFila(cobro({ due_date: HOY }), ninguno, HOY)).toMatchObject({ estado: 'pendiente', detalle: 'Vence hoy' });
    expect(cobroEnFila(cobro({ due_date: '2026-12-23' }), ninguno, HOY)).toMatchObject({ estado: 'vencido', detalle: 'Venció el 23 dic, hace un día' });
  });

  it('con comprobante enviado está por revisar aunque ya haya vencido', () => {
    const f = cobroEnFila(cobro({ due_date: '2026-12-20' }), new Map([['c1', '2026-12-23T18:00:00Z']]), HOY);
    expect(f).toMatchObject({ estado: 'revisar', detalle: 'Mandó comprobante el 23 dic' });
  });

  it('pagado enseña lo que pagó, y anulado su motivo', () => {
    expect(cobroEnFila(cobro({ status: 'PAID', paid_at: '2026-12-22T18:00:00Z', paid_amount: 100, payment_method: 'Transferencia' }), ninguno, HOY))
      .toMatchObject({ estado: 'pagado', monto: 100, detalle: 'Pagado el 22 dic. Transferencia' });
    expect(cobroEnFila(cobro({ status: 'CANCELLED', anulado_motivo: 'Se cobró dos veces' }), ninguno, HOY))
      .toMatchObject({ estado: 'anulado', detalle: 'Anulado: Se cobró dos veces' });
  });
});

describe('la pantalla de Cobros', () => {
  const pagado = (restaurant_id: string, paid_at: string, paid_amount = 99) => cobroEnFila(cobro({ id: `${restaurant_id}${paid_at}`, restaurant_id, status: 'PAID', paid_at, paid_amount }), ninguno, HOY);

  it('lo vencido va primero, y de lo vencido lo más viejo', () => {
    const filas = [cobro({ id: 'pronto', due_date: '2026-12-28' }), cobro({ id: 'ayer', due_date: '2026-12-23' }), cobro({ id: 'viejo', due_date: '2026-11-30' })].map((c) => cobroEnFila(c, ninguno, HOY));
    expect(filas.sort(porUrgencia).map((f) => f.id)).toEqual(['viejo', 'ayer', 'pronto']);
  });

  it('un pago de la noche del 31 cuenta en su mes de Guatemala', () => {
    expect(mesDelPago('2027-01-01T04:00:00Z')).toBe('2026-12');
  });

  it('suma por mes sin saltarse los vacíos, y enseña al menos seis', () => {
    const meses = cobradoPorMes([pagado('a', '2026-12-05T18:00:00Z'), pagado('b', '2026-12-06T18:00:00Z', 149), pagado('a', '2026-10-05T18:00:00Z')], 'GTQ', HOY);
    expect(meses.map((m) => m.mes)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(meses.slice(-3).map((m) => m.total)).toEqual([99, 0, 248]);
  });

  it('empezó a pagar en el mes de su primer pago, no en cada uno', () => {
    const pagos = [pagado('a', '2026-12-05T18:00:00Z'), pagado('a', '2026-11-05T18:00:00Z'), pagado('b', '2026-12-06T18:00:00Z')];
    expect([empezaronAPagar(pagos, '2026-12'), empezaronAPagar(pagos, '2026-11')]).toEqual([1, 1]);
  });

  it('avisa cuando el monto no cuadra o la boleta ya se usó', () => {
    const p = { importe: 99, moneda: 'GTQ', debe: 99, boletaRepetida: null, boleta: '123' };
    expect(revisarComprobante(p).every((c) => c.bien)).toBe(true);
    expect(revisarComprobante({ ...p, importe: 90 })[0]).toEqual({ bien: false, texto: 'Le faltan Q9' });
    expect(revisarComprobante({ ...p, boletaRepetida: 'Café Ana' })[1]).toEqual({ bien: false, texto: 'Esa boleta ya la mandó Café Ana' });
    expect(revisarComprobante({ ...p, debe: 0 })[0].bien).toBe(false);
  });
});
