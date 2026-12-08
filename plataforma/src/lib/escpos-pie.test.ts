import { describe, expect, it } from 'vitest';
import { buildReceiptEscPos, type EscPosCurrency } from './escpos';
import { pieDeRecibo } from './atrae-clientes';
import type { OrderWithItems } from './db/orders';

/* Pie de Atrae clientes en el recibo de caja (plan 2026-12-07, fase 3):
   sale al final, después del agradecimiento, y el QR siempre va con la
   dirección en texto por si la impresora no entiende el comando. */

const currency: EscPosCurrency = { symbol: 'Q', position: 'prefix', locale: 'es-GT' };

const order = {
  id: 'o1',
  order_number: 'ORD-2026-00042',
  customer_name: 'Mostrador',
  customer_phone: '',
  order_type: 'PICKUP',
  address: null,
  status: 'DELIVERED',
  payment_method: 'CASH',
  subtotal: 138,
  total: 138,
  delivery_fee: 0,
  tip: 0,
  discount: 0,
  loyalty_discount: 0,
  loyalty_points_redeemed: 0,
  cash_amount: null,
  notes: null,
  created_at: '2026-12-07T18:30:00.000Z',
  items: [{ id: 'i1', name_snapshot: 'Pepián de pollo', quantity: 2, subtotal: 96, options_snapshot: null, note: null }],
  voids: [],
} as unknown as OrderWithItems;

const pie = pieDeRecibo({
  puntos: 13,
  cuenta: null,
  delPersonal: true,
  premio: { titulo: 'Horchata', puntos: 100 },
  enlace: 'https://rincon502.distleogin.com',
  direccion: 'rincon502.distleogin.com',
});

const latin1 = (b: Uint8Array) => Buffer.from(b).toString('latin1');
/** GS ( k: el comando de QR. */
const QR = '\x1d(k';

describe('pie del recibo', () => {
  it('sale después del agradecimiento, con el QR y la dirección', () => {
    const t = latin1(buildReceiptEscPos(order, currency, 'Rincón 502', undefined, null, [], pie));
    const gracias = t.indexOf('Gracias por su preferencia');
    expect(gracias).toBeGreaterThan(0);
    expect(t.indexOf('Pidiendo en l')).toBeGreaterThan(gracias);
    expect(t).toContain(QR);
    expect(t).toContain('rincon502.distleogin.com');
    expect(t.indexOf('https://rincon502.distleogin.com')).toBeGreaterThan(gracias);
  });

  it('sin pie el recibo queda igual que antes', () => {
    const sin = buildReceiptEscPos(order, currency, 'Rincón 502');
    expect(latin1(sin)).not.toContain(QR);
    expect(latin1(sin)).not.toContain('puntos');
    expect(buildReceiptEscPos(order, currency, 'Rincón 502', undefined, null, [], null)).toEqual(sin);
  });

  it('el cliente con cuenta no recibe QR', () => {
    const conCuenta = pieDeRecibo({
      puntos: 13, cuenta: { saldo: 81, yaSumado: false }, delPersonal: true,
      premio: { titulo: 'Horchata', puntos: 100 }, enlace: 'https://x', direccion: 'x',
    });
    const t = latin1(buildReceiptEscPos(order, currency, 'Rincón 502', undefined, null, [], conCuenta));
    expect(t).not.toContain(QR);
    expect(t).toContain('llevas 94');
  });
});
