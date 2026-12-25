/**
 * Migración 227 · seguridad del super admin, contra Postgres real: con estas
 * funciones no se le cierra la sesión a un cliente, nadie se quita el control
 * a sí mismo y a quien se lo quitan se le cierra todo. Cada caso se deshace.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const url = process.env.DINERO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54601/postgres';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Sólo bases locales.');
const sql = new pg.Client({ connectionString: url });
const uno = async (q: string, p: unknown[] = []) => (await sql.query(q, p)).rows[0];

beforeAll(async () => { await sql.connect(); });
afterAll(async () => { await sql.end(); });
beforeEach(async () => { await sql.query('begin'); });
afterEach(async () => { await sql.query('rollback'); });

async function cuenta(rol: 'SUPER_ADMIN' | 'RESTAURANT_OWNER', sesiones = 2) {
  const id = randomUUID();
  await sql.query(`insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, now(), now())`, [id, `aud-227-${id}@test.local`]);
  await sql.query(`insert into profiles (id, role, full_name) values ($1, $2, 'AUD 227') on conflict (id) do update set role = excluded.role`, [id, rol]);
  const ids: string[] = [];
  for (let i = 0; i < sesiones; i++) {
    ids.push(randomUUID());
    await sql.query('insert into auth.sessions (id, user_id, created_at, updated_at) values ($1, $2, now(), now())', [ids[i], id]);
  }
  return { id, ids };
}
const sesionesDe = async (id: string) => (await uno('select count(*)::int as n from auth.sessions where user_id = $1', [id])).n;
/** Corre algo que debe fallar sin perder la transacción. */
async function falla(q: string, p: unknown[] = []) {
  await sql.query('savepoint s');
  try { await sql.query(q, p); return null; } catch (e) { return (e as { code: string }).code; } finally { await sql.query('rollback to savepoint s'); }
}

describe('sesiones del super admin', () => {
  it('enseña desde qué aparato se usa cada una, y al cerrarla se va el aparato', async () => {
    const yo = await cuenta('SUPER_ADMIN');
    await sql.query(`insert into super_aparatos (sesion, aparato, ip) values ($1, 'Windows · Chrome', '10.0.0.1')`, [yo.ids[0]]);
    const { rows } = await sql.query('select id, aparato from leogin_super_sesiones($1)', [yo.id]);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id === yo.ids[0])?.aparato).toBe('Windows · Chrome');
    expect(await uno('select leogin_super_cerrar_sesiones($1, $2) as n', [yo.id, [yo.ids[0]]])).toEqual({ n: 1 });
    expect(await uno('select count(*)::int as n from super_aparatos where sesion = $1', [yo.ids[0]])).toEqual({ n: 0 });
    expect(await sesionesDe(yo.id)).toBe(1);
  });

  it('no sirve para ver ni cerrar la sesión de un cliente', async () => {
    const yo = await cuenta('SUPER_ADMIN'), cliente = await cuenta('RESTAURANT_OWNER');
    expect((await sql.query('select * from leogin_super_sesiones($1)', [cliente.id])).rowCount).toBe(0);
    expect(await falla('select leogin_super_cerrar_sesiones($1, $2)', [cliente.id, cliente.ids])).toBe('42501');
    // Con el id de otro dentro de la lista propia tampoco.
    expect(await uno('select leogin_super_cerrar_sesiones($1, $2) as n', [yo.id, cliente.ids])).toEqual({ n: 0 });
    expect(await sesionesDe(cliente.id)).toBe(2);
  });
});

describe('quitar el control total', () => {
  it('a otra cuenta: pierde el rol, el segundo paso obligatorio y las sesiones, pero sigue existiendo', async () => {
    const yo = await cuenta('SUPER_ADMIN'), otra = await cuenta('SUPER_ADMIN');
    expect((await sql.query('select id from leogin_super_cuentas()')).rows.map((r) => r.id)).toEqual(expect.arrayContaining([yo.id, otra.id]));
    expect((await uno('select leogin_super_quitar_control($1, $2) as correo', [yo.id, otra.id])).correo).toContain('aud-227-');
    expect(await uno('select role::text from profiles where id = $1', [otra.id])).toEqual({ role: 'RESTAURANT_OWNER' });
    expect((await uno(`select coalesce(raw_app_meta_data ->> 'requiere_segundo_factor', 'false') as marca from auth.users where id = $1`, [otra.id])).marca).toBe('false');
    expect(await sesionesDe(otra.id)).toBe(0);
    expect(await sesionesDe(yo.id)).toBe(2);
  });

  it('ni a uno mismo, ni por alguien sin control, ni dos veces', async () => {
    const yo = await cuenta('SUPER_ADMIN'), cliente = await cuenta('RESTAURANT_OWNER');
    expect(await falla('select leogin_super_quitar_control($1, $1)', [yo.id])).toBe('42501');
    expect(await falla('select leogin_super_quitar_control($1, $2)', [cliente.id, yo.id])).toBe('42501');
    expect(await falla('select leogin_super_quitar_control($1, $2)', [yo.id, cliente.id])).toBe('P0002');
  });
});

it('nadie con la llave pública ni con sesión puede llamarlas', async () => {
  for (const rol of ['anon', 'authenticated']) {
    await sql.query(`set local role ${rol}`);
    for (const f of ['leogin_super_cuentas()', 'leogin_super_tareas()', 'leogin_super_sesiones(gen_random_uuid())', 'leogin_super_quitar_control(gen_random_uuid(), gen_random_uuid())']) {
      expect(await falla(`select * from ${f}`), `${rol} · ${f}`).toBe('42501');
    }
    expect(await falla('select * from super_aparatos'), rol).toBe('42501');
    await sql.query('reset role');
  }
});
