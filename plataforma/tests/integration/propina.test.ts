/** La propina la decide el restaurante, contra Postgres real: apagada de
 * fábrica; encendida, ningún pedido entra sin ella. Se sustituyen el límite
 * por IP y los avisos; precios, mesa y pedido son reales. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db, sql, state, checked, createRestaurant } from './dinero-fixtures';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock('next/server', async (real) => ({ ...(await real<object>()), after: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn(), createDinerClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }), getStaffUser: async () => null }));
vi.mock('@/lib/db/loyalty', () => ({ resolveDinerAuthUserId: async () => null, getCustomerIdByAuthUser: async () => null }));
vi.mock('@/lib/push', () => ({ sendPushToRestaurant: vi.fn(async () => {}) }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true, clientIp: () => '127.0.0.1' }));

import { createOrder } from '@/lib/actions/orders';

const rid = () => state.restaurantId;

beforeAll(async () => { await sql.connect(); });
beforeEach(async () => {
  await createRestaurant();
  checked(await db.from('restaurants').update({ modules: { orders: true } }).eq('id', rid()));
});
afterEach(async () => {
  if (state.restaurantId) checked(await db.from('restaurants').delete().eq('id', state.restaurantId));
  state.restaurantId = '';
});
afterAll(async () => { await sql.end(); });

async function configurar(config: Record<string, unknown>) {
  checked(await db.from('restaurant_themes').upsert({ restaurant_id: rid(), config }, { onConflict: 'restaurant_id' }));
}

async function pedir(tipAccepted: boolean) {
  const p = checked(await db.from('products').insert({ restaurant_id: rid(), name: 'Sopa', price: 40 }).select('id').single())!;
  return createOrder({
    restaurantId: rid(), items: [{ productId: p.id, name: 'Sopa', price: 40, quantity: 2 }],
    customer: { name: 'Ana', phone: '55551234', type: 'PICKUP' }, paymentMethod: 'CASH', tipAccepted, clientId: randomUUID(),
  });
}

const pedidos = async () => checked(await db.from('orders').select('total, tip').eq('restaurant_id', rid()))!
  .map((o) => ({ total: Number(o.total), tip: Number(o.tip) }));

describe('propina', () => {
  it('apagada de fábrica: nadie la paga aunque el teléfono la mande', async () => {
    expect((await pedir(true)).error).toBeUndefined();
    expect(await pedidos()).toEqual([{ total: 80, tip: 0 }]);
  });

  it('encendida se suma al total', async () => {
    await configurar({ tipEnabled: true, tipPercent: 10, tipOrderTypes: ['pickup'] });
    expect((await pedir(true)).error).toBeUndefined();
    expect(await pedidos()).toEqual([{ total: 88, tip: 8 }]);
  });

  it('encendida, un teléfono que dice que no la paga no deja pedido', async () => {
    await configurar({ tipEnabled: true, tipPercent: 10, tipOrderTypes: ['pickup'] });
    const r = await pedir(false);
    expect(r.faltabaPropina).toBe(true);
    expect(r.error).toContain('10% de propina');
    expect(await pedidos()).toEqual([]);
  });

  it('encendida solo para otro tipo de pedido, no se cobra en este', async () => {
    await configurar({ tipEnabled: true, tipPercent: 10, tipOrderTypes: ['dine_in'] });
    expect((await pedir(false)).error).toBeUndefined();
    expect(await pedidos()).toEqual([{ total: 80, tip: 0 }]);
  });
});
