import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Prueba de fuego 2026-12-29: la PC del local ya imprimió estos pedidos. Si el
   platillo se agotó durante el corte se rechazaban, y un tropiezo de la base
   también contaba como rechazo: comida servida que nunca llegaba a la caja. */

const RID = '11111111-1111-4111-8111-111111111111';
const PLATO = '22222222-2222-4222-8222-222222222222';
const clave = (n: number) => `33333333-3333-4333-8333-33333333333${n}`;

let platos: { data: unknown; error: { message: string } | null };
let yaEstan: ({ id: string; order_number: string } | null)[];
let respuestas: { data: unknown; error: { code?: string; message: string } | null }[];
const llamadas: { fn: string; args: Record<string, unknown> }[] = [];
const avisos: { title: string; body: string }[] = [];

vi.mock('@/lib/print-agent', () => ({ authenticateAgent: async () => ({ restaurantId: RID }) }));
vi.mock('@/lib/db/carteles', () => ({ leerCartel: async () => null }));
vi.mock('@/lib/push', () => ({ sendPushToRestaurant: async (_r: string, a: { title: string; body: string }) => { avisos.push(a); } }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => { llamadas.push({ fn, args }); return respuestas.shift(); },
    from: (tabla: string) => {
      const q: Record<string, unknown> = {};
      for (const f of ['select', 'eq', 'update']) q[f] = () => q;
      q.in = async () => platos;
      q.single = async () => ({ data: null, error: null });
      q.maybeSingle = async () => tabla === 'restaurants'
        ? { data: { id: RID, status: 'active', modules: { orders: true } }, error: null }
        : { data: yaEstan.shift() ?? null, error: null };
      return q;
    },
  }),
}));

const { POST } = await import('./route');

const pedido = (n: number) => ({
  restaurantId: RID, clientId: clave(n), tipAccepted: false,
  items: [{ productId: PLATO, name: 'Flan', price: 20, quantity: 3 }],
  customer: { name: 'Mesa 3', phone: '', type: 'DINE_IN', tableNumber: 3 },
});
const mandar = async (...orders: unknown[]) => {
  const res = await POST(new Request('http://x/api', { method: 'POST', body: JSON.stringify({ orders }) }));
  return ((await res.json()) as { results: { clientId: string; ok: boolean; orderNumber?: string; error?: string }[] }).results;
};
const entro = (numero: string) => ({ data: { id: numero, order_number: numero }, error: null });

beforeEach(() => {
  platos = { data: [{ id: PLATO, name: 'Flan', price: 20, cost: 5, options: null }], error: null };
  yaEstan = []; respuestas = []; llamadas.length = 0; avisos.length = 0;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('pedidos que la PC del local tomó sin internet', () => {
  it('entra aunque el platillo se haya agotado mientras tanto, con el precio de la base', async () => {
    respuestas = [entro('ORD-1')];
    expect(await mandar(pedido(1))).toEqual([{ clientId: clave(1), ok: true, orderId: 'ORD-1', orderNumber: 'ORD-1' }]);
    expect(llamadas[0].fn).toBe('leogin_pedido_sin_internet');
    expect((llamadas[0].args.p_pedido as { total: number }).total).toBe(60);
  });

  it('sin la migración 237 usa el camino de antes con los mismos datos', async () => {
    respuestas = [{ data: null, error: { code: 'PGRST202', message: 'no existe' } }, entro('ORD-2')];
    expect((await mandar(pedido(2)))[0].ok).toBe(true);
    expect(llamadas[1].fn).toBe('place_order');
    expect(llamadas[1].args).toMatchObject({ p_restaurant_id: RID, p_customer_name: 'Mesa 3', p_client_id: clave(2), p_total: 60, p_address: 'Mesa 3' });
  });

  it('si la base tropieza no lo da por rechazado: el siguiente intento lo vuelve a mandar', async () => {
    respuestas = [{ data: null, error: { code: '57014', message: 'statement timeout' } }, entro('ORD-4')];
    expect((await mandar(pedido(3), pedido(4))).map((r) => r.clientId)).toEqual([clave(4)]);
    platos = { data: null, error: { message: 'fetch failed' } };
    expect(await mandar(pedido(3))).toEqual([]);
    expect(avisos.filter((a) => a.title.includes('no entró'))).toEqual([]);
  });

  it('si el teléfono lo mandó a la vez, es el mismo pedido', async () => {
    yaEstan = [null, { id: 'o9', order_number: 'ORD-9' }];
    respuestas = [{ data: null, error: { code: '23505', message: 'duplicate key' } }];
    expect(await mandar(pedido(5))).toEqual([{ clientId: clave(5), ok: true, orderId: 'o9', orderNumber: 'ORD-9' }]);
  });

  it('lo que de verdad no se puede registrar se avisa al local con lo que llevaba', async () => {
    respuestas = [{ data: null, error: { code: 'P0001', message: 'La mesa 3 no está habilitada en el plan de este local.' } }];
    expect((await mandar(pedido(6)))[0]).toMatchObject({ ok: false });
    expect(avisos[0].title).toBe('Un pedido sin internet no entró a la caja');
    expect(avisos[0].body).toContain('Mesa 3: 3 Flan. La mesa 3 no está habilitada');
  });
});
