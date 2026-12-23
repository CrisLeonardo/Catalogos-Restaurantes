import { describe, expect, it } from 'vitest';
import { quienDePedido } from './quien';

describe('quienDePedido', () => {
  it('una mesa se llama por su número y dice quién la atiende', () => {
    const q = quienDePedido({ order_type: 'DINE_IN', table_number: 4, address: 'Mesa 4', customer_name: 'Mesa 4', waiter_name: 'Ana' });
    expect(q.titulo).toBe('Mesa 4');
    expect(q.detalle).toEqual(['Ana']);
  });

  it('una mesa sin mesero pidió por el QR', () => {
    const q = quienDePedido({ order_type: 'DINE_IN', table_number: 9, address: 'Mesa 9', customer_name: 'Lucía', waiter_name: null });
    expect(q.detalle).toEqual(['Lucía', 'Pidió por QR']);
  });

  it('una mesa que se cambió de lugar dice solo la de ahora', () => {
    const q = quienDePedido({ order_type: 'DINE_IN', table_number: 6, customer_name: 'Mesa 1 · Kevin', waiter_name: 'Ana' });
    expect(q).toMatchObject({ titulo: 'Mesa 6', detalle: ['Kevin', 'Ana'] });
  });

  it('para llevar y a domicilio se llaman por el cliente', () => {
    expect(quienDePedido({ order_type: 'PICKUP', customer_name: 'Marco Tulio' })).toMatchObject({ titulo: 'Marco Tulio', detalle: ['Para llevar'] });
    expect(quienDePedido({ order_type: 'DELIVERY', customer_name: 'Familia Paz', delivery_zone: 'Barrio El Porvenir' }))
      .toMatchObject({ titulo: 'Familia Paz', detalle: ['A domicilio', 'Barrio El Porvenir'] });
  });

  it('sin nombre dice el tipo, una sola vez', () => {
    expect(quienDePedido({ order_type: 'PICKUP', customer_name: ' ' })).toMatchObject({ titulo: 'Para llevar', detalle: [] });
    expect(quienDePedido({ order_type: 'PICKUP', customer_name: 'Para llevar', waiter_name: 'Luis' }).detalle).toEqual(['Luis']);
  });
});
