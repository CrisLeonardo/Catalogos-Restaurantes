import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Un restaurante en pausa por impago no abre su panel. El dueño tiene que
   acabar donde puede pagar; antes veía «No pudimos abrir ese restaurante». */
const estado = vi.hoisted(() => ({
  fila: null as Record<string, unknown> | null,
  rol: null as string | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: estado.fila }) }) }) }),
  }),
}));
vi.mock('@/lib/db/membership', () => ({
  resolveEffectiveRole: vi.fn(),
  getMyMembership: async (restaurantId: string) =>
    estado.rol ? { restaurantId, role: estado.rol, permissions: null } : null,
}));

import { destinoDelPanelEnPausa } from './acceso-cobro';

const enPausa = { id: 'r1', status: 'suspended', restaurant_billing: { suspended_for_nonpayment: true } };

describe('panel de un restaurante en pausa por impago', () => {
  beforeEach(() => { estado.fila = enPausa; estado.rol = 'OWNER'; });

  it('manda al dueño a pagar', async () => {
    expect(await destinoDelPanelEnPausa('comedor')).toBe('/mi-cuenta/pagos');
  });

  it.each(['MANAGER', 'STAFF', 'WAITER'])('a %s le dice que está en pausa, no lo manda a Pagos', async (rol) => {
    estado.rol = rol;
    expect(await destinoDelPanelEnPausa('comedor')).toBe('/mi-cuenta?acceso=en-pausa');
  });

  it('a quien no es de ese restaurante no le cuenta nada', async () => {
    estado.rol = null;
    expect(await destinoDelPanelEnPausa('comedor')).toBeNull();
  });

  it('pausado a mano por Leogin: lo dice, sin mandar a pagar ni culpar a la dirección', async () => {
    estado.fila = { ...enPausa, restaurant_billing: { suspended_for_nonpayment: false } };
    expect(await destinoDelPanelEnPausa('comedor')).toBe('/mi-cuenta?acceso=pausado');
    estado.rol = 'WAITER';
    expect(await destinoDelPanelEnPausa('comedor')).toBe('/mi-cuenta?acceso=en-pausa');
    estado.rol = null;
    expect(await destinoDelPanelEnPausa('comedor')).toBeNull();
  });

  it('activo, inexistente o sin restaurante en la dirección: nada que desviar', async () => {
    estado.fila = { ...enPausa, status: 'active' };
    expect(await destinoDelPanelEnPausa('comedor')).toBeNull();
    estado.fila = null;
    expect(await destinoDelPanelEnPausa('no-existe')).toBeNull();
    expect(await destinoDelPanelEnPausa(null)).toBeNull();
  });
});
