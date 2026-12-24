import { describe, expect, it } from 'vitest';
import type { OrderWithItems } from '@/lib/db/orders';
import { DEFAULT_TICKET_FORMAT, buildKitchenEscPos, buildReceiptEscPos } from '@/lib/escpos';
import { buildKitchenHtml, buildReceiptHtml } from './tickets-navegador';

const item = (persona: string | null, name_snapshot: string, note: string | null = null) =>
  ({ id: name_snapshot, persona, name_snapshot, note, quantity: 1, subtotal: 10, options_snapshot: null });
const pedido = (items: ReturnType<typeof item>[], extra = {}) => ({
  id: 'o', order_number: 'ORD-2026-00057', created_at: '2026-12-23T18:00:00Z', order_type: 'DELIVERY', status: 'NEW',
  customer_name: 'Marcos', customer_phone: '55555555', address: 'Zona 1', notes: null, total: 30, delivery_fee: 0, tip: 0,
  discount: 0, loyalty_discount: 0, payment_method: 'CASH', items, ...extra,
}) as unknown as OrderWithItems;
const GTQ = { symbol: 'Q', position: 'prefix' as const, locale: 'es-GT' };
const texto = (b: Uint8Array) => new TextDecoder('latin1').decode(b);
const enOrden = (t: string, partes: string[]) => {
  let desde = 0;
  for (const p of partes) { const i = t.indexOf(p, desde); expect(i, p).toBeGreaterThanOrEqual(0); desde = i + p.length; }
};

const grupo = pedido([item('Marcos', 'Taco'), item('Ana', 'Sopa'), item('Marcos', 'Agua')]);

describe('el papel de un pedido entre amigos', () => {
  it('térmica: cocina y recibo separan por nombre', () => {
    enOrden(texto(buildKitchenEscPos(grupo, 'Rincon')), ['Marcos y 1 m', 'MARCOS', '1x Taco', '1x Agua', 'ANA', '1x Sopa']);
    enOrden(texto(buildReceiptEscPos(grupo, GTQ, 'Rincon')), ['Marcos y 1 m', 'Marcos', '1x Taco', '1x Agua', 'Ana', '1x Sopa', 'TOTAL']);
  });
  it('navegador: lo mismo', () => {
    enOrden(buildKitchenHtml(grupo, 'Rincón', DEFAULT_TICKET_FORMAT), ['Marcos y 1 más', '>Marcos<', 'Taco', 'Agua', '>Ana<', 'Sopa']);
    enOrden(buildReceiptHtml(grupo, GTQ, 'Rincón', DEFAULT_TICKET_FORMAT), ['Marcos y 1 más', '>Marcos<', 'Taco', 'Agua', '>Ana<', 'Sopa']);
  });
  it('un pedido de una persona sale igual que siempre', () => {
    const solo = pedido([item(null, 'Taco')]);
    expect(buildKitchenHtml(solo, 'R', DEFAULT_TICKET_FORMAT)).not.toContain('class="persona"');
    expect(texto(buildKitchenEscPos(solo, 'R'))).not.toContain('MARCOS');
  });
  it('lo que escribe quien pide no se interpreta como HTML', () => {
    const malo = pedido([item('<b>Ana', 'Taco', '<img src=x>')], { customer_name: '<script>x</script>', address: '<i>z', notes: '<u>n' });
    for (const h of [buildKitchenHtml(malo, 'R', DEFAULT_TICKET_FORMAT), buildReceiptHtml(malo, GTQ, 'R', DEFAULT_TICKET_FORMAT)]) {
      for (const t of ['<script>x', '<img', '<b>Ana', '<i>z', '<u>n']) expect(h).not.toContain(t);
    }
  });
});
