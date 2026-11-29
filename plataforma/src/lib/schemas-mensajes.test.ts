import { describe, expect, it } from 'vitest';
import { createOrderSchema, mensajeDeValidacion } from './schemas';

/* Auditoría 28-nov, CHK-04: el checkout nunca enseña el texto de Zod. */
const base = {
  restaurantId: '11111111-1111-4111-8111-111111111111',
  items: [{ productId: '22222222-2222-4222-8222-222222222222', name: 'Café', price: 15, quantity: 1 }],
  customer: { name: 'Ana', phone: '55551234', type: 'PICKUP' },
};

function error(input: unknown): string {
  const r = createOrderSchema.safeParse(input);
  if (r.success) throw new Error('debía fallar');
  return mensajeDeValidacion(r.error.issues);
}

describe('mensajeDeValidacion', () => {
  it('cantidad 0 → español, sin «Too small»', () => {
    const m = error({ ...base, items: [{ ...base.items[0], quantity: 0 }] });
    expect(m).toBe('La cantidad de cada platillo debe ser al menos 1.');
  });
  it('envío negativo → español', () => {
    expect(error({ ...base, deliveryFee: -5 })).toBe('El costo de envío no es válido.');
  });
  it('respeta los mensajes propios en español', () => {
    expect(error({ ...base, items: [] })).toBe('El carrito está vacío');
  });
  it('nunca deja pasar el texto técnico', () => {
    for (const input of [
      { ...base, items: [{ ...base.items[0], price: 0 }] },
      { ...base, cashAmount: -1 },
      { ...base, restaurantId: 'x' },
    ]) {
      expect(error(input)).not.toMatch(/too small|expected|invalid input/i);
    }
  });
});
