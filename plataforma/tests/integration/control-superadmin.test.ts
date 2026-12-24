/**
 * Migración 225 · control del super admin, contra Postgres real: un cobro no
 * se borra, anularlo exige motivo y el corte no lo vuelve a crear; el pase de
 * la revisión sirve una vez y vence. Cada caso se deshace.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';

const url = process.env.DINERO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54601/postgres';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Sólo bases locales.');
const sql = new pg.Client({ connectionString: url });
const uno = async (q: string, p: unknown[] = []) => (await sql.query(q, p)).rows[0];

beforeAll(async () => { await sql.connect(); });
afterAll(async () => { await sql.end(); });
beforeEach(async () => { await sql.query('begin'); });
afterEach(async () => { await sql.query('rollback'); });

async function conCobro() {
  const id = randomUUID();
  await sql.query(`insert into restaurants (id, name, slug, status, plan_actual, modules) values ($1, 'AUD 225', $2, 'active', 'ESTANDAR', '{"catalog": true}')`, [id, `aud-225-${id}`]);
  const mes = `date_trunc('month', now() at time zone 'America/Guatemala')::date`;
  await sql.query(`insert into restaurant_billing (restaurant_id, auto_price, monthly_fee, active, billing_day, started_at) values ($1, false, 99, true, 1, current_date - 90)`, [id]);
  const { id: cobro } = await uno(`insert into invoices (restaurant_id, concept, period, amount, status, due_date) values ($1, 'MONTHLY', ${mes}, 99, 'PENDING', current_date) returning id`, [id]);
  return { id, cobro: cobro as string };
}
/** Corre algo que debe fallar sin perder la transacción. */
async function falla(q: string, p: unknown[]) {
  await sql.query('savepoint s');
  try { await sql.query(q, p); return null; } catch (e) { return (e as { code: string }).code; } finally { await sql.query('rollback to savepoint s'); }
}

describe('un cobro se anula, no se borra', () => {
  it('la base impide borrarlo, pero borrar el restaurante sí se lo lleva', async () => {
    const { id, cobro } = await conCobro();
    expect(await falla('delete from invoices where id = $1', [cobro])).toBe('LGP02');
    await sql.query('delete from restaurants where id = $1', [id]);
    expect(await uno('select count(*)::int as n from invoices where id = $1', [cobro])).toEqual({ n: 0 });
  });

  it('anular exige motivo, y el corte del día siguiente no lo vuelve a crear', async () => {
    const { id, cobro } = await conCobro();
    expect(await falla(`update invoices set status = 'CANCELLED', anulado_en = now() where id = $1`, [cobro])).toBe('23514');
    expect(await falla(`update invoices set anulado_en = now(), anulado_motivo = 'Repetido' where id = $1`, [cobro])).toBe('23514');
    await sql.query(`update invoices set status = 'CANCELLED', anulado_en = now(), anulado_motivo = 'Repetido' where id = $1`, [cobro]);
    await sql.query(`insert into platform_settings (key, value) values ('billing_auto_generate', 'true') on conflict (key) do update set value = 'true'`);
    await sql.query('select leogin_generate_monthly_invoices()');
    expect(await uno('select count(*)::int as n from invoices where restaurant_id = $1', [id])).toEqual({ n: 1 });
  });
});

describe('la revisión de cada hora', () => {
  const huella = (p: string) => createHash('sha256').update(p).digest('hex');
  const usar = async (p: string) => (await uno('select leogin_usar_pase_de_revision($1) as id', [huella(p)])).id;

  it('nace apagada y solo llama a una dirección segura', async () => {
    await sql.query(`delete from platform_settings where key = 'revision_url'`);
    expect(await uno('select leogin_pedir_revision() as r')).toEqual({ r: 'apagada' });
    await sql.query(`insert into platform_settings (key, value) values ('revision_url', 'http://ejemplo.test/api/cron/salud-clientes')`);
    expect(await uno('select leogin_pedir_revision() as r')).toEqual({ r: 'direccion-invalida' });
    await sql.query(`update platform_settings set value = 'https://ejemplo.test/api/cron/salud-clientes' where key = 'revision_url'`);
    expect(await uno('select leogin_pedir_revision() as r')).toEqual({ r: 'pedida' });
    // Queda la huella, no el pase: con lo que hay en la tabla no se puede entrar.
    const { pase } = await uno('select pase from super_revisiones order by pedida_en desc limit 1');
    expect(await usar(pase)).toBeNull();
  });

  it('el pase sirve una sola vez y vence a los 10 minutos', async () => {
    await sql.query('insert into super_revisiones (pase) values ($1)', [huella('uno')]);
    expect(await usar('uno')).toBeTruthy();
    expect(await usar('uno')).toBeNull();
    await sql.query(`insert into super_revisiones (pase, pedida_en) values ($1, now() - interval '11 minutes')`, [huella('viejo')]);
    expect(await usar('viejo')).toBeNull();
    expect(await usar('inventado')).toBeNull();
  });

  it('nadie desde el navegador puede pedirla, usarla ni leerla', async () => {
    for (const rol of ['anon', 'authenticated']) {
      const r = await uno(`select has_function_privilege($1, 'public.leogin_pedir_revision()', 'execute') as a,
        has_function_privilege($1, 'public.leogin_usar_pase_de_revision(text)', 'execute') as b,
        has_table_privilege($1, 'public.super_revisiones', 'select') as c,
        has_table_privilege($1, 'public.rate_limit_buckets', 'select') as d`, [rol]);
      expect(r).toEqual({ a: false, b: false, c: false, d: false });
    }
  });
});
