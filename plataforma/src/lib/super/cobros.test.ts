import { describe, expect, it } from 'vitest';
import type { Invoice } from '@/lib/db/billing';
import { cobroEnFila, tituloDelCobro } from './cobros';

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
