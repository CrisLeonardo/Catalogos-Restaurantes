/** H50 (auditoría externa 16-dic-2026) · el pedido compartido de la mesa,
 * contra Postgres real: repetir «Sumar lo mío a la mesa» tras perder la
 * respuesta no puede duplicar la sopa. Se sustituyen la configuración del
 * local y el límite por IP; la escritura y la clave primaria son reales. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db, sql, state, checked, createRestaurant } from './dinero-fixtures';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true, clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/db/restaurants', () => ({
  getRestaurantByIdCached: async () => ({ resolved: { config: { pedidoDeMesa: true, dineInTableCount: 10 } } }),
}));
vi.mock('@/lib/actions/orders', () => ({ createOrder: vi.fn() }));

import { sumarAMesa } from '@/lib/actions/mesa-compartida';

const rid = () => state.restaurantId;

beforeAll(async () => { await sql.connect(); });
beforeEach(async () => { await createRestaurant(); });
afterEach(async () => {
  if (state.restaurantId) checked(await db.from('restaurants').delete().eq('id', state.restaurantId));
  state.restaurantId = '';
});
afterAll(async () => { await sql.end(); });

async function sopa() {
  return checked(await db.from('products').insert({ restaurant_id: rid(), name: 'Sopa', price: 40 }).select('id').single())!;
}

async function lineasDeLaMesa() {
  const cuenta = checked(await db.from('mesa_cuentas').select('id').eq('restaurant_id', rid()).eq('mesa', 1).eq('estado', 'abierta').maybeSingle());
  if (!cuenta) return [];
  return checked(await db.from('mesa_cuenta_lineas').select('id, quantity, precio').eq('cuenta_id', cuenta.id))!;
}

describe('H50 · sumar a la mesa compartida', () => {
  it('repetir el mismo intento no suma la sopa dos veces', async () => {
    const p = await sopa();
    const visitorId = randomUUID();
    const intentoId = randomUUID();
    const sumar = () => sumarAMesa({
      restaurantId: rid(), mesa: 1, visitorId, persona: 'Ana', intentoId,
      items: [{ productId: p.id, name: 'Sopa', price: 40, quantity: 1 }],
    });
    expect(await sumar()).toEqual({ ok: true });
    // La respuesta «se perdió»: el teléfono vuelve a tocar con el mismo carrito.
    expect(await sumar()).toEqual({ ok: true });
    const lineas = await lineasDeLaMesa();
    expect(lineas, 'Una sola sopa de Q40, no Q80').toHaveLength(1);
  });

  it('dos toques simultáneos del mismo intento dejan una sola línea', async () => {
    const p = await sopa();
    const visitorId = randomUUID();
    const intentoId = randomUUID();
    const sumar = () => sumarAMesa({
      restaurantId: rid(), mesa: 1, visitorId, persona: 'Ana', intentoId,
      items: [{ productId: p.id, name: 'Sopa', price: 40, quantity: 1 }],
    });
    await Promise.all([sumar(), sumar()]);
    expect(await lineasDeLaMesa()).toHaveLength(1);
  });

  it('otro intento sí suma: pedir otra sopa a propósito sigue funcionando', async () => {
    const p = await sopa();
    const visitorId = randomUUID();
    for (const intentoId of [randomUUID(), randomUUID()]) {
      expect(await sumarAMesa({
        restaurantId: rid(), mesa: 1, visitorId, persona: 'Ana', intentoId,
        items: [{ productId: p.id, name: 'Sopa', price: 40, quantity: 1 }],
      })).toEqual({ ok: true });
    }
    expect(await lineasDeLaMesa()).toHaveLength(2);
  });
});
