import { describe, expect, it } from 'vitest';
import { createOrderSchema, waiterOrderSchema } from './schemas';

const base = {
  restaurantId: '11111111-1111-4111-8111-111111111111',
  items: [{ productId: '11111111-1111-4111-8111-111111111111', name: 'Rincón Clásica', price: 52, quantity: 1, options: [] }],
};

// Desde el 26 de noviembre la regla del teléfono también se aplicaba al
// mesero y ningún «para llevar» del mostrador se podía enviar.
describe('pedido de mostrador · para llevar', () => {
  it('se envía sin teléfono', () => {
    const r = waiterOrderSchema.safeParse({ ...base, customer: { name: 'Ana', phone: '', type: 'PICKUP' } });
    expect(r.success).toBe(true);
  });

  it('si se escribe un teléfono, tiene que ser válido', () => {
    const r = waiterOrderSchema.safeParse({ ...base, customer: { name: 'Ana', phone: '123', type: 'PICKUP' } });
    expect(r.success).toBe(false);
  });

  it('el checkout público sigue pidiendo teléfono para llevar', () => {
    const r = createOrderSchema.safeParse({ ...base, customer: { name: 'Ana', phone: '', type: 'PICKUP' } });
    expect(r.success).toBe(false);
  });
});
