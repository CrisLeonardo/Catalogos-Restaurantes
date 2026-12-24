/**
 * Migración 221 · carteles que venden, contra Postgres real: el cartel de un
 * pedido solo lo escribe el servidor, la oferta va completa y dura a lo sumo
 * un día, la visita se suma sola y las señales no cuentan ni las pruebas ni
 * lo anulado. Cada caso se deshace.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const url = process.env.DINERO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54601/postgres';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Sólo bases locales.');
const sql = new pg.Client({ connectionString: url });

let r = '', plato = '', numero = 0;
beforeAll(async () => { await sql.connect(); });
afterAll(async () => { await sql.end(); });
beforeEach(async () => {
  await sql.query('begin');
  r = randomUUID(); plato = randomUUID();
  await sql.query(`insert into restaurants (id, name, slug, status, plan_actual) values ($1, 'AUD 221', $2, 'active', 'PREMIUM')`, [r, `aud-221-${r}`]);
  await sql.query(`insert into products (id, restaurant_id, name, price) values ($1, $2, 'Pepián', 40)`, [plato, r]);
});
afterEach(async () => { await sql.query('rollback'); });

const cartel = (codigo: string, oferta: [number, string, string] | [] = []) => sql.query(
  `insert into atrae_carteles (restaurant_id, codigo, tipo, formato, product_id, nombre, oferta_precio, oferta_desde, oferta_hasta)
   values ($1, $2, 'platillo', 'hora', $3, 'Pepián', $4, $5, $6) returning id`,
  [r, codigo, plato, oferta[0] ?? null, oferta[1] ?? null, oferta[2] ?? null]);

async function pedido(x: { status?: string; prueba?: boolean; cuando?: string; cantidad?: number } = {}) {
  const id = randomUUID();
  await sql.query(
    `insert into orders (id, restaurant_id, order_number, customer_name, customer_phone, order_type, status, subtotal, total, es_prueba, created_at)
     values ($1, $2, $6, 'AUD', '00000000', 'PICKUP', $3, 40, 40, $4, coalesce($5::timestamptz, now()))`,
    [id, r, x.status ?? 'NEW', x.prueba ?? false, x.cuando ?? null, `AUD-${++numero}`]);
  await sql.query(
    `insert into order_items (order_id, product_id, name_snapshot, price_snapshot, quantity, subtotal) values ($1, $2, 'Pepián', 40, $3::int, 40 * $3::int)`,
    [id, plato, x.cantidad ?? 1]);
  return id;
}
const falla = async (q: Promise<unknown>) => q.then(() => null, (e: { code?: string }) => e.code ?? 'error');

describe('carteles que venden (221)', () => {
  it('el código es de seis letras y no se repite en el mismo restaurante', async () => {
    await cartel('k7m2xp');
    await sql.query('savepoint s');
    expect(await falla(cartel('k7m2xp'))).toBe('23505');
    await sql.query('rollback to s');
    expect(await falla(cartel('K7M2X0'))).toBe('23514');
  });

  it('la oferta va completa y dura a lo sumo un día', async () => {
    await cartel('k7m2xp', [25, '2026-12-23T21:00:00Z', '2026-12-23T23:00:00Z']);
    await sql.query('savepoint s');
    expect(await falla(cartel('aaaaaa', [25, '2026-12-23T21:00:00Z', '2026-12-25T23:00:00Z']))).toBe('23514');
    await sql.query('rollback to s');
    expect(await falla(sql.query('update atrae_carteles set oferta_precio = null where restaurant_id = $1', [r]))).toBe('23514');
  });

  it('cada visita suma una y solo en su restaurante', async () => {
    await cartel('k7m2xp');
    for (const dueno of [r, r, randomUUID()]) await sql.query('select public.leogin_visita_cartel($1, $2)', [dueno, 'k7m2xp']);
    expect((await sql.query('select visitas from atrae_carteles where restaurant_id = $1', [r])).rows).toEqual([{ visitas: 2 }]);
  });

  it('el navegador no puede cambiar de qué cartel vino un pedido ni leer la tabla', async () => {
    const { rows: [c] } = await cartel('k7m2xp');
    const id = await pedido();
    await sql.query('update orders set cartel_id = $1 where id = $2', [c.id, id]);
    const { rows } = await sql.query(`
      select has_table_privilege('authenticated', 'public.atrae_carteles', 'select') as lee,
             has_table_privilege('anon', 'public.atrae_carteles', 'select') as anon,
             has_function_privilege('anon', 'public.leogin_visita_cartel(uuid, text)', 'execute') as suma,
             has_function_privilege('authenticated', 'public.leogin_atrae_senales(uuid, text)', 'execute') as senales,
             (select prosrc like '%''cartel_id''%' from pg_proc where proname = 'leogin_candado_pedido') as candado`);
    expect(rows[0]).toEqual({ lee: false, anon: false, suma: false, senales: false, candado: true });
  });

  it('borrar el cartel no borra el pedido', async () => {
    const { rows: [c] } = await cartel('k7m2xp');
    const id = await pedido();
    await sql.query('update orders set cartel_id = $1 where id = $2', [c.id, id]);
    await sql.query('delete from atrae_carteles where id = $1', [c.id]);
    expect((await sql.query('select cartel_id from orders where id = $1', [id])).rows).toEqual([{ cartel_id: null }]);
  });

  it('las señales no cuentan pruebas, anulados ni lo viejo', async () => {
    await pedido({ cantidad: 3 });
    await pedido({ prueba: true });
    await pedido({ status: 'CANCEL' });
    await pedido({ cuando: '2020-01-01T18:00:00Z' });
    const { rows } = await sql.query(`select public.leogin_atrae_senales($1, 'America/Guatemala') as s`, [r]);
    const s = rows[0].s as { dias: number; horas: number[][]; platillos: { id: string; total: number; porDia: number[] }[]; agotados: unknown[] };
    expect(s.dias).toBe(1);
    expect(s.horas).toHaveLength(1);
    expect(s.horas[0][2]).toBe(1);
    expect(s.platillos).toMatchObject([{ id: plato, total: 3 }]);
    expect(s.platillos[0].porDia.reduce((a, b) => a + b, 0)).toBe(3);
    expect(s.agotados).toEqual([]);
  });
});
