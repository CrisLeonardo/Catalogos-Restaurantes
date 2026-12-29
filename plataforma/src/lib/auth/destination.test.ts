import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const membresias = vi.hoisted(() => ({ lista: [] as { restaurantId: string; role: string }[] }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/db/membership', () => ({ getMyMemberships: async () => membresias.lista }));
vi.mock('@/lib/db/admin', () => ({ myOrganizationId: async () => null }));
vi.mock('@/lib/tenant', () => ({ adminUrl: (slug: string) => `/panel/${slug}` }));

const { destinoEnSuLocal, resolveStaffDestination } = await import('./destination');

const slugs: Record<string, string> = { a: 'norte', b: 'sur' };
type Cliente = Parameters<typeof resolveStaffDestination>[0];
const supabase = {
  from: () => ({ select: () => ({ eq: (_c: string, id: string) => ({ single: async () => ({ data: { slug: slugs[id] } }) }) }) }),
} as unknown as Cliente;
const mesero = { role: 'RESTAURANT_WAITER', permissions: null, restaurant_id: 'a' };

describe('a dónde entra el personal', () => {
  beforeEach(() => { membresias.lista = [{ restaurantId: 'a', role: 'WAITER' }]; });

  it('con un solo local entra directo a él', async () => {
    expect(await resolveStaffDestination(supabase, mesero, null)).toBe('/panel/norte/mesero');
  });

  it('con correo y dos locales elige en Mi cuenta', async () => {
    membresias.lista.push({ restaurantId: 'b', role: 'WAITER' });
    expect(await resolveStaffDestination(supabase, mesero, 'norte')).toBe('/mi-cuenta');
  });

  it('con PIN entra al local donde lo marcó, aunque trabaje en dos', async () => {
    membresias.lista.push({ restaurantId: 'b', role: 'WAITER' });
    expect(await destinoEnSuLocal(supabase, mesero, null)).toBe('/panel/norte/mesero');
    expect(await destinoEnSuLocal(supabase, mesero, 'norte', '?welcome=1')).toBe('/admin/mesero?welcome=1');
  });
});
