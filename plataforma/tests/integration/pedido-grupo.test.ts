/** Pedido entre amigos (migración 223), contra Postgres real: lo de cada
 * persona se guarda una sola vez, nadie ve lo de otro ni envía por otro, y
 * al restaurante le llega UN pedido con el nombre de cada quien. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db, sql, state, checked, createRestaurant } from './dinero-fixtures';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock('next/server', async (real) => ({ ...(await real<object>()), after: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true, clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn(), createDinerClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }), getStaffUser: async () => null }));
vi.mock('@/lib/db/loyalty', () => ({ resolveDinerAuthUserId: async () => null, getCustomerIdByAuthUser: async () => null }));
vi.mock('@/lib/push', () => ({ sendPushToRestaurant: vi.fn(async () => {}) }));
vi.mock('@/lib/db/restaurants', () => ({ getRestaurantByIdCached: async () => ({ resolved: { config: {} } }) }));

import {
  abrirGrupo, cancelarGrupo, darMasTiempo, enviarGrupo, guardarMiParte, quitarDelGrupo, verGrupo,
} from '@/lib/actions/pedido-grupo';
import type { LineaGrupo } from '@/lib/pedido-grupo';

const rid = () => state.restaurantId;
let taco = '', sopa = '';

beforeAll(async () => { await sql.connect(); });
beforeEach(async () => {
  await createRestaurant();
  checked(await db.from('restaurants').update({ modules: { orders: true } }).eq('id', rid()));
  const p = checked(await db.from('products').insert([
    { restaurant_id: rid(), name: 'Taco', price: 20 }, { restaurant_id: rid(), name: 'Sopa', price: 40 },
  ]).select('id, name'))!;
  taco = p.find((x) => x.name === 'Taco')!.id;
  sopa = p.find((x) => x.name === 'Sopa')!.id;
});
afterEach(async () => {
  if (state.restaurantId) {
    await db.from('orders').delete().eq('restaurant_id', state.restaurantId);
    checked(await db.from('restaurants').delete().eq('id', state.restaurantId));
  }
  state.restaurantId = '';
});
afterAll(async () => { await sql.end(); });

const linea = (productId: string, name: string, price: number, extra: Partial<LineaGrupo> = {}): LineaGrupo =>
  ({ lineId: productId, productId, name, price, quantity: 1, image_url: null, ...extra });
const pedido = (name = 'Marcos López') => ({
  customer: { name, phone: '55551234', type: 'PICKUP' }, paymentMethod: 'CASH', tipAccepted: false,
});

async function abrir(items = [linea(taco, 'Taco', 20)]) {
  const visitorId = randomUUID();
  const r = await abrirGrupo({ restaurantId: rid(), visitorId, nombre: 'Marcos López', cierraAt: new Date(Date.now() + 30 * 60_000).toISOString(), items });
  expect(r.error).toBeUndefined();
  return { restaurantId: rid(), codigo: r.vista!.codigo, visitorId };
}
const invitado = (m: { codigo: string }) => ({ restaurantId: rid(), codigo: m.codigo, visitorId: randomUUID() });
const pedidos = async () => checked(await db.from('orders')
  .select('id, customer_name, subtotal, total, items:order_items(name_snapshot, persona, note)').eq('restaurant_id', rid()))!;

describe('pedido entre amigos', () => {
  it('tres personas, un solo pedido con el nombre de cada quien', async () => {
    const marcos = await abrir();
    const ana = invitado(marcos), beto = invitado(marcos);
    expect(await guardarMiParte({ ...ana, persona: 'Ana', rev: 0, items: [linea(sopa, 'Sopa', 40, { note: 'sin cebolla' })] })).toMatchObject({ rev: 1, persona: 'Ana' });
    expect(await guardarMiParte({ ...beto, persona: 'Beto', rev: 0, items: [linea(taco, 'Taco', 20)] })).toMatchObject({ persona: 'Beto' });
    expect(await pedidos(), 'Al restaurante no le llega nada mientras escogen').toHaveLength(0);

    const { vista } = await verGrupo(marcos);
    expect(vista!.partes.map((p) => p.persona)).toEqual(['Marcos', 'Ana', 'Beto']);
    const r = await enviarGrupo({ ...marcos, version: vista!.version, pedido: pedido() });
    expect(r).toMatchObject({ success: true });

    const [o, ...mas] = await pedidos();
    expect(mas).toHaveLength(0);
    expect(o.customer_name).toBe('Marcos López');
    expect(Number(o.subtotal)).toBe(80);
    expect(o.items.map((i) => [i.persona, i.name_snapshot, i.note]).sort()).toEqual(
      [['Ana', 'Sopa', 'sin cebolla'], ['Beto', 'Taco', null], ['Marcos', 'Taco', null]]);

    // Quien fue invitado ve cómo va, y nada del pedido de otro.
    const deAna = (await verGrupo(ana)).vista!;
    expect(deAna.pedido).toEqual({ estado: 'NEW', conEnvio: false });
    expect(deAna.partes).toEqual([]);
    expect((await verGrupo(marcos)).vista!.pedido?.mio?.token).toBeTruthy();
  });

  it('dos «Enviar» a la vez dan un solo pedido', async () => {
    const m = await abrir();
    const version = (await verGrupo(m)).vista!.version;
    const r = await Promise.all([1, 2].map(() => enviarGrupo({ ...m, version, pedido: pedido() })));
    expect(r.filter((x) => x.success).length).toBeGreaterThan(0);
    expect((await enviarGrupo({ ...m, version, pedido: pedido() })).success, 'Tocar otra vez devuelve el mismo pedido').toBe(true);
    expect(await pedidos()).toHaveLength(1);
  });

  it('si alguien agrega algo que quien paga no ha visto, no se envía', async () => {
    const m = await abrir();
    const version = (await verGrupo(m)).vista!.version;
    await guardarMiParte({ ...invitado(m), persona: 'Ana', rev: 0, items: [linea(sopa, 'Sopa', 40)] });
    expect(await enviarGrupo({ ...m, version, pedido: pedido() })).toMatchObject({ cambio: true });
    expect(await pedidos()).toHaveLength(0);
  });

  it('repetir lo mismo no lo duplica ni cambia la versión; dos Anas no se confunden', async () => {
    const m = await abrir();
    const ana = invitado(m);
    const items = [linea(sopa, 'Sopa', 40)];
    await guardarMiParte({ ...ana, persona: 'Ana', rev: 0, items });
    const antes = (await verGrupo(m)).vista!;
    await guardarMiParte({ ...ana, persona: 'Ana', rev: 1, items });
    const despues = (await verGrupo(m)).vista!;
    expect(despues.version).toBe(antes.version);
    expect(despues.partes[1].items).toHaveLength(1);
    expect(await guardarMiParte({ ...invitado(m), persona: 'ana', rev: 0, items })).toMatchObject({ persona: 'ana 2' });
  });

  it('un invitado no puede enviar, cancelar, quitar ni alargar', async () => {
    const m = await abrir();
    const ana = invitado(m);
    const v = (await verGrupo(m)).vista!;
    expect(await enviarGrupo({ ...ana, version: v.version, pedido: pedido('Ana') })).toHaveProperty('error');
    expect(await darMasTiempo(ana)).toHaveProperty('error');
    await cancelarGrupo(ana);
    await quitarDelGrupo({ ...ana, parteId: v.partes[0].id, lineId: taco });
    const ya = (await verGrupo(m)).vista!;
    expect(ya.estado).toBe('abierto');
    expect(ya.partes[0].items).toHaveLength(1);
    expect(await pedidos()).toHaveLength(0);
  });

  it('lo que quita quien paga no vuelve cuando el otro teléfono guarda lo suyo', async () => {
    const m = await abrir();
    const ana = invitado(m);
    const items = [linea(sopa, 'Sopa', 40), linea(taco, 'Taco', 20)];
    await guardarMiParte({ ...ana, persona: 'Ana', rev: 0, items });
    const parte = (await verGrupo(m)).vista!.partes[1];
    await quitarDelGrupo({ ...m, parteId: parte.id, lineId: sopa });
    const r = await guardarMiParte({ ...ana, persona: 'Ana', rev: 1, items });
    expect(r.items!.map((i) => i.name)).toEqual(['Taco']);
  });

  it('pasada la hora no se agrega; con 15 minutos más, sí', async () => {
    const m = await abrir();
    const ana = invitado(m);
    checked(await db.from('pedidos_grupo').update({ cierra_at: new Date(Date.now() - 60_000).toISOString() }).eq('codigo', m.codigo));
    const poner = () => guardarMiParte({ ...ana, persona: 'Ana', rev: 0, items: [linea(sopa, 'Sopa', 40)] });
    expect(await poner()).toMatchObject({ motivo: 'cerrado' });
    expect((await darMasTiempo(m)).vista!.vencido).toBe(false);
    expect(await poner()).toMatchObject({ rev: 1 });
  });

  it('si el precio cambió, no se cobra el viejo: se guarda el nuevo y se vuelve a ver', async () => {
    const m = await abrir();
    await guardarMiParte({ ...invitado(m), persona: 'Ana', rev: 0, items: [linea(sopa, 'Sopa', 40)] });
    checked(await db.from('products').update({ price: 45 }).eq('id', sopa));
    const r = await enviarGrupo({ ...m, version: (await verGrupo(m)).vista!.version, pedido: pedido() });
    expect(r.error).toBeTruthy();
    const v = (await verGrupo(m)).vista!;
    expect(v.estado).toBe('abierto');
    expect(v.partes[1].items[0].price).toBe(45);
    expect((await enviarGrupo({ ...m, version: v.version, pedido: pedido() })).success).toBe(true);
    expect(Number((await pedidos())[0].subtotal)).toBe(65);
  });

  it('quien termina pidiendo solo manda un pedido de siempre, sin nombres', async () => {
    const m = await abrir();
    await enviarGrupo({ ...m, version: (await verGrupo(m)).vista!.version, pedido: pedido() });
    expect((await pedidos())[0].items[0].persona).toBeNull();
  });

  it('nadie entra a estas tablas con la llave pública', async () => {
    const { rows } = await sql.query(`select grantee, table_name from information_schema.role_table_grants
      where table_schema = 'public' and table_name in ('pedidos_grupo','pedido_grupo_partes') and grantee in ('anon','authenticated','PUBLIC')`);
    expect(rows).toEqual([]);
  });
});
