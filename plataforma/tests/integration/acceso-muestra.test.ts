/**
 * Migración 229 · el acceso de cada carta de muestra, contra Postgres real:
 * solo el servidor lee la contraseña, y se va con su cuenta o con su local.
 * Cada caso se deshace.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import pg from 'pg';

const url = process.env.DINERO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54601/postgres';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Sólo bases locales.');
const sql = new pg.Client({ connectionString: url });
const uno = async (q: string, p: unknown[] = []) => (await sql.query(q, p)).rows[0];

beforeAll(async () => { await sql.connect(); });
afterAll(async () => { await sql.end(); });
beforeEach(async () => { await sql.query('begin'); });
afterEach(async () => { await sql.query('rollback'); });

/** Corre algo que debe fallar sin perder la transacción. */
async function falla(q: string, p: unknown[] = []) {
  await sql.query('savepoint s');
  try { await sql.query(q, p); return null; } catch (e) { return (e as { code: string }).code; } finally { await sql.query('rollback to savepoint s'); }
}

async function demo() {
  const usuario = randomUUID();
  await sql.query('insert into auth.users (id, email) values ($1, $2)', [usuario, `aud229-${usuario}@local.test`]);
  const local = (await uno(`insert into restaurants (name, slug, es_muestra) values ('AUD 229', $1, true) returning id`, [`aud229-${usuario.slice(0, 8)}`])).id as string;
  await sql.query(`insert into accesos_de_muestra (restaurant_id, user_id, clave) values ($1, $2, 'mango-4827')`, [local, usuario]);
  return { usuario, local };
}
const quedan = async (local: string) => (await uno('select count(*)::int as n from accesos_de_muestra where restaurant_id = $1', [local])).n;

describe('el acceso de una carta de muestra', () => {
  it('ni un visitante ni una sesión lo pueden leer o escribir; el servidor sí', async () => {
    const { local } = await demo();
    for (const rol of ['anon', 'authenticated']) {
      await sql.query(`set local role ${rol}`);
      expect(await falla('select clave from accesos_de_muestra'), rol).toBe('42501');
      expect(await falla(`update accesos_de_muestra set clave = 'otra-0000'`), rol).toBe('42501');
      await sql.query('reset role');
    }
    await sql.query('set local role service_role');
    expect(await uno('select clave from accesos_de_muestra where restaurant_id = $1', [local])).toEqual({ clave: 'mango-4827' });
    await sql.query('reset role');
  });

  it('se va con su cuenta', async () => {
    const { usuario, local } = await demo();
    await sql.query('delete from auth.users where id = $1', [usuario]);
    expect(await quedan(local)).toBe(0);
  });

  it('se va con su local', async () => {
    const { local } = await demo();
    await sql.query('delete from restaurants where id = $1', [local]);
    expect(await quedan(local)).toBe(0);
  });

  it('un local tiene un solo acceso y la contraseña no puede ser corta', async () => {
    const { usuario, local } = await demo();
    expect(await falla(`insert into accesos_de_muestra (restaurant_id, user_id, clave) values ($1, $2, 'canela-1953')`, [local, usuario])).toBe('23505');
    expect(await falla(`update accesos_de_muestra set clave = 'sal-1' where restaurant_id = $1`, [local])).toBe('23514');
  });
});
