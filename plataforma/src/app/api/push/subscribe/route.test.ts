import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Los avisos se apuntan al local donde se tocó la campana, y a nombre de
   quien los pidió para poder quitarlos cuando deje el equipo. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const CASA = '11111111-1111-4111-8111-111111111111';
const SUCURSAL = '22222222-2222-4222-8222-222222222222';
const AJENO = '33333333-3333-4333-8333-333333333333';

type Fila = Record<string, unknown>;
const guardadas: Fila[] = [];
let sinColumna = false;
let soySuper = false;

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: YO } } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { restaurant_id: CASA } }) }) }) }),
  }),
}));
vi.mock('@/lib/auth/capacidades', () => ({
  actorEn: async (id: string) => (soySuper ? { esSuper: true } : id === CASA || id === SUCURSAL ? { esSuper: false } : null),
}));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: () => ({
      upsert: async (fila: Fila) => {
        if (sinColumna && 'user_id' in fila) return { error: { code: 'PGRST204' } };
        guardadas.push(fila);
        return { error: null };
      },
    }),
  }),
}));

const pedir = async (extra: Record<string, unknown> = {}) => {
  const { POST } = await import('./route');
  return POST(new Request('http://localhost/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ endpoint: 'https://push.example/abc', keys: { p256dh: 'p', auth: 'a' }, ...extra }),
  }) as never);
};

beforeEach(() => { guardadas.length = 0; sinColumna = false; soySuper = false; });

describe('suscribir este aparato a los avisos', () => {
  it('se apunta al local del panel, no al primero de la persona', async () => {
    expect((await pedir({ restaurantId: SUCURSAL })).status).toBe(200);
    expect(guardadas).toEqual([expect.objectContaining({ restaurant_id: SUCURSAL, user_id: YO })]);
  });

  it('nadie se apunta a un local del que no es', async () => {
    expect((await pedir({ restaurantId: AJENO })).status).toBe(403);
    expect(guardadas).toEqual([]);
  });

  it('sin local en la petición (una pestaña vieja), el de su perfil', async () => {
    expect((await pedir()).status).toBe(200);
    expect(guardadas[0]).toMatchObject({ restaurant_id: CASA });
  });

  it('antes de la migración 230 se guarda igual, sin dueño', async () => {
    sinColumna = true;
    expect((await pedir({ restaurantId: CASA })).status).toBe(200);
    expect(guardadas).toEqual([expect.not.objectContaining({ user_id: YO })]);
  });

  it('el repaso al abrir el panel no apunta a soporte a los avisos del cliente', async () => {
    soySuper = true;
    expect((await pedir({ restaurantId: AJENO, repaso: true })).status).toBe(200);
    expect(guardadas).toEqual([]);
  });

  it('soporte sí puede activarlos a propósito', async () => {
    soySuper = true;
    await pedir({ restaurantId: AJENO });
    expect(guardadas).toHaveLength(1);
  });
});
