import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildKitchenEscPos, buildReceiptEscPos, ticketTime } from './escpos';

/* LA HORA DE LOS TICKETS (fallo del 2026-08-01).
   Los tickets se arman en el navegador del local y en el servidor, que corre
   en UTC. Sin zona explícita, lo encolado desde el servidor salía seis horas
   adelantado. Era `scripts/test-hora-ticket.mjs`, que no corría en el CI y
   dejó de cargar sin que nadie lo notara. */

const GT = { timezone: 'America/Guatemala', locale: 'es-GT' };
// 2026-08-01 02:30 UTC = 2026-07-31 20:30 en Guatemala (UTC-6).
const createdAt = '2026-08-01T02:30:00.000Z';
const order = {
  id: 'x', order_number: 'ORD-2026-00042', customer_name: 'Cliente Prueba',
  customer_phone: '55551234', order_type: 'DINE_IN', address: 'Mesa 4',
  delivery_zone: null, status: 'PREP', created_at: createdAt,
  subtotal: 100, delivery_fee: 0, discount: 0, tip: 0, total: 100,
  loyalty_points_redeemed: 0, loyalty_discount: 0, coupon_code: null,
  payment_method: 'CASH', cash_amount: null, notes: null, waiter_name: 'Ana',
  items: [{ id: 'i1', quantity: 2, name_snapshot: 'Hamburguesa', subtotal: 100, options_snapshot: null }],
  voids: [],
} as unknown as Parameters<typeof buildKitchenEscPos>[0];
const texto = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('hora de los tickets con el reloj del servidor en UTC', () => {
  const antes = process.env.TZ;
  beforeAll(() => { process.env.TZ = 'UTC'; });
  afterAll(() => { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; });

  const hora = () => ticketTime(createdAt, GT);
  const horaUtc = () => ticketTime(createdAt, { timezone: 'UTC', locale: 'es-GT' });

  it('sale la del restaurante, no la de UTC', () => {
    expect(hora()).toMatch(/8:30|20:30/);
    expect(horaUtc()).not.toBe(hora());
  });

  it('la comanda de cocina y el recibo llevan esa misma hora', () => {
    const comanda = texto(buildKitchenEscPos(order, 'Rincón 502', { format: GT }));
    const recibo = texto(buildReceiptEscPos(
      order, { symbol: 'Q', position: 'prefix', locale: 'es-GT' } as Parameters<typeof buildReceiptEscPos>[1], 'Rincón 502', GT,
    ));
    expect(comanda).toContain(hora());
    expect(comanda).not.toContain(horaUtc());
    expect(recibo).toContain(hora());
  });

  it('la reimpresión avisa que no se cocine otra vez', () => {
    expect(texto(buildKitchenEscPos(order, 'Rincón 502', { format: GT, reprint: true }))).toContain('NO COCINAR');
    expect(texto(buildKitchenEscPos(order, 'Rincón 502', { format: GT }))).not.toContain('NO COCINAR');
  });

  it('otra zona da otra hora', () => {
    expect(ticketTime(createdAt, { timezone: 'America/Bogota', locale: 'es-CO' })).toContain('9:30');
  });
});

describe('nota del platillo en la comanda', () => {
  it('sale en letras: la térmica no tiene el signo de aviso y ponía «?»', () => {
    const conNota = { ...order, items: [{ ...order.items[0], note: 'sin cebolla' }] } as typeof order;
    const ticket = texto(buildKitchenEscPos(conNota, 'Prueba'));
    expect(ticket).toContain('NOTA: sin cebolla');
    expect(ticket).not.toContain('? sin cebolla');
  });
});
