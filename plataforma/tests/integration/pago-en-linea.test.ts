/**
 * Migración 224 · pagar la mensualidad en línea, contra Postgres real:
 * un pago confirmado salda sus cobros una sola vez y reactiva al que estaba
 * en pausa; lo que no cuadra queda por revisar y no marca nada.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const url = process.env.DINERO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54601/postgres';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Sólo bases locales.');
const sql = new pg.Client({ connectionString: url });

beforeAll(async () => { await sql.connect(); });
afterAll(async () => { await sql.end(); });
beforeEach(async () => { await sql.query('begin'); });
afterEach(async () => { await sql.query('rollback'); });

const uno = async (c: pg.Client, q: string, p: unknown[] = []) => (await c.query(q, p)).rows[0];

async function local(c: pg.Client = sql, enPausa = false) {
  const id = randomUUID();
  await c.query(`insert into restaurants (id, name, slug, status, plan_actual) values ($1, 'AUD 224', $2, $3, 'EN_LINEA')`,
    [id, `aud-224-${id}`, enPausa ? 'suspended' : 'active']);
  await c.query(`insert into restaurant_billing (restaurant_id, auto_price, monthly_fee, active, plan_del_precio, suspended_for_nonpayment)
                 values ($1, true, 99, true, 'EN_LINEA', $2)`, [id, enPausa]);
  return id;
}
async function cobro(id: string, monto: number, hace = 0, c: pg.Client = sql) {
  return (await uno(c, `insert into invoices (restaurant_id, concept, description, amount, status, due_date)
    values ($1, 'OTHER', 'Cobro', $2, 'PENDING', current_date - $3::int) returning id`, [id, monto, hace])).id as string;
}
async function pago(id: string, cobros: string[], monto: number, c: pg.Client = sql) {
  const checkout = `ch_${randomUUID().slice(0, 8)}`;
  await c.query('insert into pagos_en_linea (restaurant_id, invoice_ids, amount, checkout_id) values ($1, $2, $3, $4)',
    [id, cobros, monto, checkout]);
  return checkout;
}
const confirmar = async (checkout: string, monto: number, moneda = 'GTQ', c: pg.Client = sql) =>
  (await uno(c, 'select public.leogin_confirmar_pago_en_linea($1, $2, $3, $4, $5) as r', [checkout, monto, moneda, 'in_1', 'Tarjeta'])).r;
const cobroEs = (id: string) => uno(sql, 'select status, paid_amount::float as pagado, payment_method as metodo from invoices where id = $1', [id]);
const pagoEs = (ch: string) => uno(sql, 'select status, nota, amount::float as monto from pagos_en_linea where checkout_id = $1', [ch]);

describe('confirmar un pago en línea (224)', () => {
  it('salda todos sus cobros, cada uno por lo suyo', async () => {
    const r = await local();
    const [a, b] = [await cobro(r, 99), await cobro(r, 50.5)];
    const ch = await pago(r, [a, b], 149.5);
    expect(await confirmar(ch, 149.5)).toMatchObject({ resultado: 'pagado', restaurante: r, importe: 149.5, reactivado: false });
    expect(await cobroEs(a)).toEqual({ status: 'PAID', pagado: 99, metodo: 'Tarjeta' });
    expect(await cobroEs(b)).toEqual({ status: 'PAID', pagado: 50.5, metodo: 'Tarjeta' });
    expect((await pagoEs(ch)).status).toBe('PAGADO');
  });

  it('repetido no hace nada', async () => {
    const r = await local();
    const ch = await pago(r, [await cobro(r, 99)], 99);
    await confirmar(ch, 99);
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'ya-estaba', estado: 'PAGADO' });
  });

  it('vuelve a encender al que estaba en pausa por impago', async () => {
    const r = await local(sql, true);
    const ch = await pago(r, [await cobro(r, 99, 40)], 99);
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'pagado', reactivado: true });
    expect(await uno(sql, 'select status from restaurants where id = $1', [r])).toEqual({ status: 'active' });
  });

  it('no toca los cobros que no entraron en el pago', async () => {
    const r = await local();
    const a = await cobro(r, 99);
    const ch = await pago(r, [a], 99);
    const nuevo = await cobro(r, 149);
    await confirmar(ch, 99);
    expect((await cobroEs(nuevo)).status).toBe('PENDING');
  });

  it('no salda cobros de otro restaurante', async () => {
    const [r, otro] = [await local(), await local()];
    const ajeno = await cobro(otro, 99);
    const ch = await pago(r, [ajeno], 99);
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'por-revisar' });
    expect((await cobroEs(ajeno)).status).toBe('PENDING');
  });

  it('si ya lo había pagado por transferencia, queda por revisar', async () => {
    const r = await local();
    const a = await cobro(r, 99);
    const ch = await pago(r, [a], 99);
    await sql.query(`update invoices set status = 'PAID', paid_amount = 99, payment_method = 'Transferencia' where id = $1`, [a]);
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'por-revisar' });
    expect((await cobroEs(a)).metodo).toBe('Transferencia');
    expect((await pagoEs(ch)).nota).toMatch(/pago doble/);
  });

  it.each([
    ['cobraron de menos', 98.99, 'GTQ'],
    ['cobraron de más', 100, 'GTQ'],
    ['cobraron en otra moneda', 99, 'USD'],
  ])('si %s, no marca nada y guarda lo que entró', async (_, monto, moneda) => {
    const r = await local();
    const a = await cobro(r, 99);
    const ch = await pago(r, [a], 99);
    expect(await confirmar(ch, monto, moneda)).toMatchObject({ resultado: 'por-revisar' });
    expect((await cobroEs(a)).status).toBe('PENDING');
    expect(await pagoEs(ch)).toMatchObject({ status: 'POR_REVISAR', monto });
  });

  it('si el cobro cambió de precio mientras pagaba, no lo da por saldado', async () => {
    const r = await local();
    const a = await cobro(r, 99);
    const ch = await pago(r, [a], 99);
    await sql.query('update invoices set amount = 149 where id = $1', [a]);
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'por-revisar' });
    expect((await cobroEs(a)).status).toBe('PENDING');
  });

  it('uno en camino se salda igual al acreditarse', async () => {
    const r = await local();
    const a = await cobro(r, 99);
    const ch = await pago(r, [a], 99);
    await sql.query(`update pagos_en_linea set status = 'EN_CAMINO' where checkout_id = $1`, [ch]);
    await expect(sql.query('savepoint s').then(() => pago(r, [a], 99))).rejects.toMatchObject({ code: '23505' });
    await sql.query('rollback to s');
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'pagado' });
  });

  it('un pago que terminó cuando la página ya se daba por vencida sí cuenta', async () => {
    const r = await local();
    const a = await cobro(r, 99);
    const ch = await pago(r, [a], 99);
    await sql.query(`update pagos_en_linea set status = 'VENCIDO' where checkout_id = $1`, [ch]);
    expect(await confirmar(ch, 99)).toMatchObject({ resultado: 'pagado' });
  });

  it('un pago de Recurrente que no es de Leogin no hace nada', async () => {
    expect(await confirmar('ch_ajeno', 99)).toEqual({ resultado: 'desconocido' });
  });

  it('un restaurante tiene una sola página abierta', async () => {
    const r = await local();
    const a = await cobro(r, 99);
    await pago(r, [a], 99);
    await expect(pago(r, [a], 99)).rejects.toMatchObject({ code: '23505' });
  });

  it('solo el servidor lee la tabla y confirma', async () => {
    for (const rol of ['anon', 'authenticated']) {
      const p = await uno(sql, `select has_table_privilege($1, 'public.pagos_en_linea', 'select') as lee,
        has_function_privilege($1, 'public.leogin_confirmar_pago_en_linea(text,numeric,text,text,text)', 'execute') as confirma`, [rol]);
      expect(p).toEqual({ lee: false, confirma: false });
    }
  });
});

/* Dos conexiones de verdad: el aviso de Recurrente y el dueño que vuelve
   llegan juntos. Esto sí se guarda, así que se limpia al final. */
describe('dos confirmaciones a la vez (224)', () => {
  it('solo una registra el pago', async () => {
    const [x, y] = [new pg.Client({ connectionString: url }), new pg.Client({ connectionString: url })];
    await Promise.all([x.connect(), y.connect()]);
    const r = await local(x);
    try {
      const ch = await pago(r, [await cobro(r, 99, 0, x)], 99, x);
      const resultados = await Promise.all([confirmar(ch, 99, 'GTQ', x), confirmar(ch, 99, 'GTQ', y)]);
      expect(resultados.map((p) => p.resultado).sort()).toEqual(['pagado', 'ya-estaba']);
    } finally {
      await x.query('delete from restaurants where id = $1', [r]);
      await Promise.all([x.end(), y.end()]);
    }
  });
});
