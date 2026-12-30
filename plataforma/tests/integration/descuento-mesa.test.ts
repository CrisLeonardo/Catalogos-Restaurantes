/** Descuento de una mesa (migración 240), contra Postgres real: el dinero
 * cuadra al centavo, no pisa lo ya pagado y solo lo firma quien puede. Se
 * sustituye la sesión de Next; permisos, PIN, reparto y cobro son reales. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { actor, checked, createRestaurant, currentActor, db, order, sql, state } from './dinero-fixtures';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock('next/server', async (real) => ({ ...(await real<object>()), after: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn(), createDinerClient: vi.fn(),
  getStaffUser: async () => ({ data: { user: { id: currentActor() } } }) }));
vi.mock('@/lib/salon-cache', () => ({ revalidarSalon: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true, clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/actions/fel', () => ({ emitirFacturaAutomatica: vi.fn() }));

import { descontarMesa, ejecutarAbonoMesa, guardarPartesMesa, leerContextoCobroMesa, quienAutorizaDescuento, transicionDeMesa } from '@/lib/actions/servicio';
import { cuentaConDescuento, montoDescuento, type TipoDescuento } from '@/lib/servicio/descuento';
import { hashPin } from '@/lib/staff-pin-crypto';

const rid = () => state.restaurantId;
const PIN_DE_PRUEBA = '4821';
const ENCARGADO = 0, MESERO = 1;

async function cuenta() {
  const r = await leerContextoCobroMesa(rid(), 1);
  if ('error' in r) throw new Error(r.error);
  return r.contexto;
}
const pedidos = async () => (checked(await db.from('orders').select('id, status, subtotal, discount, tip, total, coupon_id, descuento_motivo')
  .eq('restaurant_id', rid()).order('created_at').order('id')) as { id: string; descuento_motivo: string | null; subtotal: number; discount: number; tip: number; total: number }[])
  .map((o) => ({ ...o, subtotal: Number(o.subtotal), discount: Number(o.discount), tip: Number(o.tip), total: Number(o.total) }));
const suma = (filas: Record<string, unknown>[], campo: string) => Math.round(filas.reduce((s, f) => s + Number(f[campo]) * 100, 0)) / 100;
async function descontar(tipo: TipoDescuento, valor: number, extra: Partial<Parameters<typeof descontarMesa>[1]> = {}) {
  return descontarMesa(rid(), { mesa: 1, cuenta: (await cuenta()).cuenta, tipo, valor, motivo: 'Una queja', ...extra });
}
async function pagar(monto: number, id = randomUUID()) {
  return ejecutarAbonoMesa(rid(), { mesa: 1, operacion: 'abono', cuenta: (await cuenta()).cuenta, reparto: null, partes: [],
    pagos: [{ method: 'CASH', amount: monto }] }, id);
}

beforeAll(async () => {
  await sql.connect();
  for (const nombre of ['Marta', 'Leo']) {
    const u = await db.auth.admin.createUser({ email: `aud-descuento-${randomUUID()}@test.local`, email_confirm: true });
    if (u.error) throw u.error;
    state.users.push(u.data.user.id);
    checked(await db.from('profiles').upsert({ id: u.data.user.id, role: 'RESTAURANT_STAFF', full_name: nombre }));
  }
});
beforeEach(async () => {
  await createRestaurant();
  checked(await db.from('profiles').update({ restaurant_id: rid(), permissions: ['caja.cobrar', 'mesero', 'caja.corregir', 'personal'] }).eq('id', state.users[ENCARGADO]));
  checked(await db.from('profiles').update({ restaurant_id: rid(), permissions: ['caja.cobrar', 'mesero'] }).eq('id', state.users[MESERO]));
  const salt = randomUUID();
  checked(await db.from('staff_pins').upsert({ profile_id: state.users[ENCARGADO], restaurant_id: rid(), pin_hash: await hashPin(PIN_DE_PRUEBA, salt), pin_salt: salt, failed_attempts: 0, locked_until: null }));
});
afterEach(async () => {
  if (state.restaurantId) {
    checked(await db.from('profiles').update({ restaurant_id: null }).in('id', state.users));
    checked(await db.from('restaurants').delete().eq('id', state.restaurantId));
  }
  state.restaurantId = '';
});
afterAll(async () => {
  for (const id of state.users) await db.auth.admin.deleteUser(id);
  await sql.end();
});

describe('240 · descuento de mesa', () => {
  it('rebaja la comida, no la propina, y queda escrito quién y por qué', async () => {
    await order([100], { total: 110, tip: 10 });
    await order([50], { total: 55, tip: 5 });
    expect(await descontar('percent', 10)).toEqual({ aplicado: 15 });
    const filas = await pedidos();
    expect(filas.map((f) => [f.discount, f.tip, f.total])).toEqual([[10, 10, 100], [5, 5, 50]]);
    expect(filas.every((f) => f.descuento_motivo === 'Una queja')).toBe(true);
    expect((await cuenta()).saldo).toBe(150);
    const [log] = checked(await db.from('activity_log').select('actor_id, action, entity, meta').eq('restaurant_id', rid()))!;
    expect(log).toMatchObject({ actor_id: state.users[ENCARGADO], action: 'descuento_mesa', entity: '1',
      meta: { tipo: 'percent', valor: 10, monto: 15, motivo: 'Una queja', firmadoPorOtro: false } });
    expect(log.meta).not.toHaveProperty('autorizo');
  });

  it('sustituye al anterior y con cero se quita', async () => {
    await order([80, 20], { total: 110, tip: 10 });
    await descontar('percent', 10);
    expect(await descontar('percent', 20, { motivo: 'Cumpleaños' })).toEqual({ aplicado: 20 });
    expect((await pedidos())[0]).toMatchObject({ discount: 20, total: 90, descuento_motivo: 'Cumpleaños' });
    expect(await descontar('amount', 0, { motivo: 'Se quitó el descuento' })).toEqual({ aplicado: 0 });
    expect((await pedidos())[0]).toMatchObject({ discount: 0, total: 110, descuento_motivo: null });
  });

  it('cuadra al centavo con cualquier combinación, y la pantalla calcula lo mismo', async () => {
    let semilla = 20261230;
    const azar = (n: number) => { semilla = (semilla * 48271) % 2147483647; return semilla % n; };
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) ids.push((await order([1])).id as string);
    for (let vuelta = 0; vuelta < 40; vuelta++) {
      for (const id of ids) {
        const sub = (1 + azar(20000)) / 100, propina = azar(3) ? azar(900) / 100 : 0;
        await sql.query('update public.orders set subtotal=$2, tip=$3, discount=0, descuento_motivo=null, total=$2::numeric+$3::numeric where id=$1', [id, sub, propina]);
      }
      const antes = await pedidos();
      const base = suma(antes, 'subtotal');
      const [tipo, valor] = azar(2) ? ['percent' as const, azar(10001) / 100] : ['amount' as const, azar(Math.round(base * 100) + 1) / 100];
      const previsto = montoDescuento(cuentaConDescuento(antes as never)!.base, tipo, valor);
      expect(await descontar(tipo, valor)).toEqual({ aplicado: previsto });
      const filas = await pedidos();
      expect(suma(filas, 'discount')).toBe(previsto);
      expect(suma(filas, 'tip')).toBe(suma(antes, 'tip'));
      expect(suma(filas, 'total')).toBe(Math.round((suma(antes, 'total') - previsto) * 100) / 100);
      for (const f of filas) expect(f.discount >= 0 && f.discount <= f.subtotal && f.total >= 0).toBe(true);
    }
  });

  it('si la cuenta cambió mientras se elegía, no toca nada', async () => {
    await order([100]);
    const vista = (await cuenta()).cuenta;
    await order([60]);
    expect((await descontar('percent', 10, { cuenta: vista })).error).toMatch(/cuenta cambió/);
    expect(suma(await pedidos(), 'discount')).toBe(0);
  });

  it('con parte ya pagada no baja de lo cobrado, y lo que falta se cobra exacto', async () => {
    await order([100]);
    await order([60]);
    expect((await pagar(90)).error).toBeUndefined();
    expect((await descontar('amount', 80)).error).toMatch(/hasta Q70/);
    expect(suma(await pedidos(), 'discount')).toBe(0);
    const intento = await descontar('percent', 10);
    const { saldo } = await cuenta();
    // O cabe y el saldo baja justo eso, o se rechaza entero: nunca a medias.
    expect(intento.error ? saldo : saldo + 16).toBe(70);
    if (intento.error) expect(suma(await pedidos(), 'discount')).toBe(0);
    expect((await pagar(saldo)).error).toBeUndefined();
    expect(await cuenta()).toMatchObject({ saldo: 0, saldada: true });
    expect((await descontar('percent', 10)).error).toMatch(/ya está pagada/);
  });

  it('un platillo pagado aparte no se rebaja: el descuento cae en lo que falta', async () => {
    const o = await order([50, 50]);
    checked(await db.rpc('leogin_cobrar_parte_mesa_idempotente', { p_restaurant: rid(), p_mesa: 1, p_items: [o.items[0].id],
      p_pagos: [{ method: 'CASH', amount: 50 }], p_actor: state.users[ENCARGADO], p_intento: randomUUID() }));
    expect(await descontar('percent', 10)).toEqual({ aplicado: 10 });
    expect(await cuenta()).toMatchObject({ saldo: 40, avisoCuotas: null, lineasPendientes: { [o.items[0].id]: 0, [o.items[1].id]: 40 } });
    expect((await pagar(40)).error).toBeUndefined();
    expect((await cuenta()).saldada).toBe(true);
  });

  it('las partes iguales se vuelven a repartir con el total rebajado', async () => {
    await order([100]);
    const r = await guardarPartesMesa(rid(), 1, (await cuenta()).cuenta, null, 3);
    expect('reparto' in r).toBe(true);
    await descontar('percent', 10);
    expect((await cuenta()).reparto?.desactualizado).toBe(true);
    const anterior = (await cuenta()).reparto!.id;
    const n = await guardarPartesMesa(rid(), 1, (await cuenta()).cuenta, anterior, 3);
    expect('reparto' in n && n.reparto.partes.map((p) => p.importe)).toEqual([30, 30, 30]);
  });

  it('un pedido con cupón o puntos se queda como está', async () => {
    const libre = await order([100]);
    const conPuntos = await order([40], { total: 30 });
    checked(await db.from('orders').update({ loyalty_discount: 10 }).eq('id', conPuntos.id));
    expect((await descontar('amount', 120)).error).toMatch(/no puede pasar de Q100/);
    expect(await descontar('percent', 10)).toEqual({ aplicado: 10 });
    const filas = await pedidos();
    expect(filas.find((f) => f.id === libre.id)).toMatchObject({ discount: 10, total: 90 });
    expect(filas.find((f) => f.id === conPuntos.id)).toMatchObject({ discount: 0, total: 30 });
    checked(await db.from('orders').update({ status: 'CANCEL' }).eq('id', libre.id));
    expect((await descontar('percent', 10)).error).toMatch(/no tiene consumo/);
  });

  it('si borran el cupón que usaba la mesa, su rebaja sigue siendo del cupón', async () => {
    const cupon = checked(await db.from('coupons').insert({ restaurant_id: rid(), code: 'PRUEBA10', discount_type: 'PERCENT', discount_value: 10 }).select('id').single())!;
    const o = await order([100], { total: 90 });
    checked(await db.from('orders').update({ coupon_id: cupon.id, coupon_code: 'PRUEBA10', discount: 10 }).eq('id', o.id));
    checked(await db.from('coupons').delete().eq('id', cupon.id));
    expect((await descontar('percent', 20)).error).toMatch(/no tiene consumo/);
    expect((await pedidos())[0]).toMatchObject({ coupon_id: null, discount: 10, total: 90 });
  });

  it('una cortesía completa deja la mesa lista para liberarse, y se puede corregir', async () => {
    await order([75]);
    expect(await descontar('percent', 100)).toEqual({ aplicado: 75 });
    expect(await cuenta()).toMatchObject({ saldo: 0, saldada: true, total: 0 });
    expect(await descontar('percent', 50)).toEqual({ aplicado: 37.5 });
    expect(await cuenta()).toMatchObject({ saldo: 37.5, saldada: false });
    await descontar('percent', 100);
    expect((await transicionDeMesa(rid(), 1, null, (await cuenta()).cuenta, 'limpiar')).error).toBeUndefined();
  });

  it('anular un platillo después no deja un descuento mayor que la comida', async () => {
    const o = await order([78, 35], { total: 123, tip: 10 });
    await descontar('amount', 100);
    const { error } = await db.rpc('void_order_item', { p_order_item_id: o.items[0].id, p_order_id: o.id, p_quantity: 1,
      p_reason: 'Prueba', p_requested_by: state.users[ENCARGADO], p_approved_by: state.users[ENCARGADO] });
    expect(error).toBeNull();
    const [f] = await pedidos();
    expect(f).toMatchObject({ subtotal: 35, discount: 35 });
    expect(f.total).toBe(Math.round((f.subtotal + f.tip - f.discount) * 100) / 100);
  });

  it('cobrar y descontar a la vez: gana uno y la cuenta sigue cuadrando', async () => {
    await order([100]);
    const { cuenta: vista } = await cuenta();
    const [cobro, desc] = await Promise.all([
      ejecutarAbonoMesa(rid(), { mesa: 1, operacion: 'abono', cuenta: vista, reparto: null, partes: [], pagos: [{ method: 'CASH', amount: 100 }] }, randomUUID()),
      descontarMesa(rid(), { mesa: 1, cuenta: vista, tipo: 'percent', valor: 10, motivo: 'Una queja' }),
    ]);
    expect([cobro.error, desc.error].filter(Boolean)).toHaveLength(1);
    const c = await cuenta();
    expect([c.saldo, c.total]).toEqual(cobro.error ? [90, 0] : [0, 100]);
  });
});

describe('240 · quién lo firma', () => {
  const comoMesero = <T,>(f: () => Promise<T>) => actor(MESERO, f);

  it('el mesero necesita el PIN de un encargado, y queda quién firmó', async () => {
    await order([100]);
    expect(await comoMesero(() => quienAutorizaDescuento(rid()))).toEqual({ firmaSolo: false,
      encargados: [{ id: state.users[ENCARGADO], name: 'Marta', role: 'Encargado' }] });
    expect((await comoMesero(() => descontar('percent', 10))).error).toMatch(/encargado con su PIN/);
    expect((await comoMesero(() => descontar('percent', 10, { encargado: state.users[ENCARGADO], pin: '0000' }))).error).toBe('PIN incorrecto.');
    expect((await comoMesero(() => descontar('percent', 10, { encargado: state.users[MESERO], pin: PIN_DE_PRUEBA }))).error).toMatch(/no puede autorizar/);
    expect(suma(await pedidos(), 'discount')).toBe(0);
    expect(await comoMesero(() => descontar('percent', 10, { encargado: state.users[ENCARGADO], pin: PIN_DE_PRUEBA }))).toEqual({ aplicado: 10 });
    const [log] = checked(await db.from('activity_log').select('actor_id, meta').eq('restaurant_id', rid()).eq('action', 'descuento_mesa'))!;
    expect(log).toMatchObject({ actor_id: state.users[MESERO], meta: { firmante: state.users[ENCARGADO], autorizo: 'Marta', firmadoPorOtro: true } });
  });

  it('quitarlo también se firma: si no, se cobraría entero y nadie lo sabría', async () => {
    await order([100]);
    await descontar('percent', 10);
    expect((await comoMesero(() => descontar('amount', 0))).error).toMatch(/encargado/);
    expect(suma(await pedidos(), 'discount')).toBe(10);
  });

  it('el encargado firma solo; quien no cobra no entra', async () => {
    await order([100]);
    expect(await quienAutorizaDescuento(rid())).toEqual({ firmaSolo: true, encargados: [] });
    const { cuenta: vista } = await cuenta();
    checked(await db.from('profiles').update({ permissions: ['cocina'] }).eq('id', state.users[MESERO]));
    expect((await comoMesero(() => descontarMesa(rid(), { mesa: 1, cuenta: vista, tipo: 'percent', valor: 10, motivo: 'Una queja',
      encargado: state.users[ENCARGADO], pin: PIN_DE_PRUEBA }))).error).toBe('No autorizado.');
  });

  it('ni con la llave pública se descuenta ni se cambia el motivo', async () => {
    const o = await order([100]);
    await descontar('percent', 10);
    await sql.query('begin');
    await sql.query('set local role authenticated');
    await sql.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: state.users[MESERO], role: 'authenticated' })]);
    await sql.query('savepoint a');
    await expect(sql.query("select public.leogin_descontar_mesa($1,1,'x','percent',10,'Una queja',$2,$2)", [rid(), state.users[MESERO]])).rejects.toThrow(/permission denied/);
    await sql.query('rollback to savepoint a');
    await expect(sql.query("update public.orders set descuento_motivo='Otro' where id=$1", [o.id])).rejects.toThrow(/solo se cambia desde el servidor/);
    await sql.query('rollback');
  });

  it('datos imposibles se rechazan', async () => {
    await order([100]);
    for (const [tipo, valor] of [['percent', 101], ['percent', -1], ['amount', 10.005], ['amount', Number.NaN], ['otro', 5]] as const) {
      expect((await descontar(tipo as TipoDescuento, valor)).error).toMatch(/válido/);
    }
    expect((await descontar('percent', 10, { motivo: '  ' })).error).toMatch(/motivo/);
    expect(suma(await pedidos(), 'discount')).toBe(0);
  });
});
