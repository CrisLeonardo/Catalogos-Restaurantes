import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), in: vi.fn(), single: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => db }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: () => unknown) => fn }));

import { getRestaurantBySlugCached } from './restaurants';

describe('restaurante público con tema en una lectura', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const theme = { restaurant_id: id, brand_name: 'Café de prueba', config: null };
  const local = { id, name: 'Café de prueba', slug: 'cafe-prueba', plan_actual: 'PREMIUM', modules: { orders: true } };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://prueba.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-de-prueba');
    for (const fn of [db.from, db.select, db.eq, db.in]) fn.mockReturnValue(db);
    db.single.mockResolvedValueOnce({ data: { id, status: 'active' } });
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([theme, [theme]])('admite la relación uno a uno: %j', async (embedded) => {
    db.single.mockResolvedValueOnce({ data: { ...local, restaurant_themes: embedded } });
    const data = await getRestaurantBySlugCached('cafe-prueba');
    expect(data?.restaurant).toEqual(local);
    expect(data?.theme).toEqual(theme);
    expect(db.from.mock.calls).toEqual([['restaurants'], ['restaurants']]);
    expect(db.select).toHaveBeenCalledWith('*, restaurant_themes(*)');
    expect(db.eq).toHaveBeenCalledWith('id', id);
  });

  it('sin tema conserva los valores por defecto', async () => {
    db.single.mockResolvedValueOnce({ data: { ...local, restaurant_themes: null } });
    const data = await getRestaurantBySlugCached('cafe-prueba');
    expect(data?.restaurant).toEqual(local);
    expect(data?.theme.restaurant_id).toBe(id);
    expect(data?.resolved.config).toBeDefined();
  });

  it('una suspensión manual sigue cerrando el acceso antes de leer la caché', async () => {
    db.single.mockReset().mockResolvedValueOnce({ data: {
      id, status: 'suspended', restaurant_billing: { suspended_for_nonpayment: false },
    } });
    expect(await getRestaurantBySlugCached('cafe-prueba')).toBeNull();
    expect(db.from).toHaveBeenCalledTimes(1);
  });

  it('por impago conserva la carta y desactiva los pedidos', async () => {
    db.single.mockReset()
      .mockResolvedValueOnce({ data: { id, status: 'suspended', restaurant_billing: [{ suspended_for_nonpayment: true }] } })
      .mockResolvedValueOnce({ data: { ...local, restaurant_themes: theme } });
    const data = await getRestaurantBySlugCached('cafe-prueba');
    expect(data?.restaurant.id).toBe(id);
    expect(data?.restaurant.modules.orders).toBe(false);
  });

  it('sin datos completos no inventa un restaurante', async () => {
    db.single.mockResolvedValueOnce({ data: null });
    expect(await getRestaurantBySlugCached('cafe-prueba')).toBeNull();
  });
});
