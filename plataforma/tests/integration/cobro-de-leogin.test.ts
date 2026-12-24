/**
 * Migración 222 · el cobro de Leogin, contra Postgres real: contratar abre
 * la primera mensualidad ese día, ninguna nace vencida, suspender por impago
 * se deshace al pagar y los avisos salen una sola vez. Cada caso se deshace.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const url = process.env.DINERO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54601/postgres';
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) throw new Error('Sólo bases locales.');
const sql = new pg.Client({ connectionString: url });

const ajuste = (key: string, value: string) => sql.query(
  'insert into platform_settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value', [key, value]);

beforeAll(async () => { await sql.connect(); });
afterAll(async () => { await sql.end(); });
beforeEach(async () => {
  await sql.query('begin');
  await ajuste('plan_price_EN_LINEA', '99');
  await ajuste('plan_price_ESTANDAR', '149');
  await ajuste('billing_grace_days', '10');
  await ajuste('billing_auto_generate', 'true');
  await ajuste('billing_auto_suspend', 'false');
});
afterEach(async () => { await sql.query('rollback'); });

const HOY = `(now() at time zone 'America/Guatemala')::date`;
const uno = async (q: string, p: unknown[] = []) => (await sql.query(q, p)).rows[0];
const diaDeHoy = async () => (await uno(`select least(28, extract(day from ${HOY})::int) as d`)).d as number;

/** Una cuenta propia de la prueba: en el CI la base nace sin usuarios. */
async function cuenta() {
  const id = randomUUID();
  const correo = `${id}@prueba.test`;
  await sql.query(`insert into auth.users (id, email, aud, role) values ($1, $2, 'authenticated', 'authenticated')`, [id, correo]);
  return { id, correo };
}

/** Un local en Gratis, registrado otro día: el caso que nacía vencido. */
async function gratis(diaDeCobro = 1) {
  const id = randomUUID();
  await sql.query(`insert into restaurants (id, name, slug, status, plan_actual, modules) values ($1, 'AUD 222', $2, 'active', 'BASICO', '{"catalog": true}')`,
    [id, `aud-222-${id}`]);
  await sql.query(`insert into restaurant_themes (restaurant_id, config) values ($1, '{"orderTypes": ["pickup"]}')`, [id]);
  await sql.query(
    `insert into restaurant_billing (restaurant_id, auto_price, monthly_fee, active, billing_day, started_at, plan_del_precio)
     values ($1, true, 0, true, $2, ${HOY} - 100, 'BASICO')`, [id, diaDeCobro]);
  return id;
}

async function contratar(id: string, nuevo: string, importe: number) {
  const r = await uno('select plan_actual, modules from restaurants where id = $1', [id]);
  const { modos } = await uno(`select config->'orderTypes' as modos from restaurant_themes where restaurant_id = $1`, [id]);
  return (await uno(
    `select public.leogin_contratar_plan($1, null, $2, $3, 'Plan', $4, $4, $5, $5, $6, 'GTQ') as ok`,
    [id, r.plan_actual, nuevo, JSON.stringify(r.modules), JSON.stringify(modos), importe])).ok;
}
const mensualidades = async (id: string) => (await sql.query(
  `select amount::float as monto, status as estado, due_date - ${HOY} as dias
     from invoices where restaurant_id = $1 and concept = 'MONTHLY' order by due_date`, [id])).rows;
const diaDeCobro = async (id: string) => (await uno('select billing_day as d from restaurant_billing where restaurant_id = $1', [id])).d;
const corte = () => sql.query('select public.leogin_generate_monthly_invoices()');

/** Un local de pago con una mensualidad que venció hace N días. */
async function conDeuda(diasVencida: number) {
  const id = randomUUID();
  await sql.query(`insert into restaurants (id, name, slug, status, plan_actual) values ($1, 'AUD 222', $2, 'active', 'EN_LINEA')`, [id, `aud-222-${id}`]);
  await sql.query(`insert into restaurant_billing (restaurant_id, auto_price, monthly_fee, active, plan_del_precio) values ($1, true, 99, true, 'EN_LINEA')`, [id]);
  const { factura } = await uno(
    `insert into invoices (restaurant_id, concept, description, period, amount, status, due_date)
     values ($1, 'MONTHLY', 'Mensualidad', date_trunc('month', ${HOY} - $2::int)::date, 99, 'PENDING', ${HOY} - $2::int) returning id as factura`,
    [id, diasVencida]);
  return { id, factura: factura as string };
}
const estado = (id: string) => uno(
  `select r.status as local, b.suspended_for_nonpayment as impago
     from restaurants r join restaurant_billing b on b.restaurant_id = r.id where r.id = $1`, [id]);
const sincronizar = async (id: string) => (await uno('select public.leogin_sync_restaurant_status($1) as r', [id])).r;

describe('contratar un plan (222)', () => {
  it('desde Gratis abre la primera mensualidad hoy y fija el día de cobro', async () => {
    const r = await gratis();
    expect(await contratar(r, 'EN_LINEA', 99)).toBe(true);
    expect(await mensualidades(r)).toEqual([{ monto: 99, estado: 'PENDING', dias: 0 }]);
    expect(await diaDeCobro(r)).toBe(await diaDeHoy());
  });

  it('el corte de la mañana siguiente no la duplica', async () => {
    const r = await gratis();
    await contratar(r, 'EN_LINEA', 99);
    await corte();
    expect(await mensualidades(r)).toHaveLength(1);
  });

  it('volver a Gratis el mismo día sin pagar no deja deuda, y se puede contratar otra vez', async () => {
    const r = await gratis();
    await contratar(r, 'EN_LINEA', 99);
    await contratar(r, 'BASICO', 0);
    expect(await mensualidades(r)).toEqual([{ monto: 99, estado: 'CANCELLED', dias: 0 }]);
    await contratar(r, 'ESTANDAR', 149);
    expect(await mensualidades(r)).toEqual([{ monto: 149, estado: 'PENDING', dias: 0 }]);
  });

  it('cambiar de plan de pago el mismo día corrige el monto sin pagar', async () => {
    const r = await gratis();
    await contratar(r, 'EN_LINEA', 99);
    await contratar(r, 'ESTANDAR', 149);
    expect(await mensualidades(r)).toEqual([{ monto: 149, estado: 'PENDING', dias: 0 }]);
  });

  it('con el comprobante ya enviado no toca ese cobro', async () => {
    const r = await gratis();
    await contratar(r, 'EN_LINEA', 99);
    await sql.query(
      `insert into payment_proofs (restaurant_id, invoice_ids, amount, file_path)
       select $1, array_agg(id), 99, 'x' from invoices where restaurant_id = $1`, [r]);
    await contratar(r, 'BASICO', 0);
    expect(await mensualidades(r)).toEqual([{ monto: 99, estado: 'PENDING', dias: 0 }]);
  });

  it('entre planes de pago no abre otro cobro ni mueve el día', async () => {
    const { id } = await conDeuda(5);
    await sql.query(`update invoices set status = 'PAID' where restaurant_id = $1`, [id]);
    await sql.query(`insert into restaurant_themes (restaurant_id, config) values ($1, '{"orderTypes": ["pickup"]}')`, [id]);
    await sql.query(`update restaurants set modules = '{"catalog": true}' where id = $1`, [id]);
    const dia = await diaDeCobro(id);
    await contratar(id, 'ESTANDAR', 149);
    expect(await mensualidades(id)).toHaveLength(1);
    expect(await diaDeCobro(id)).toBe(dia);
  });

  it('volver a contratar dentro de un mes ya cobrado conserva su día', async () => {
    const r = await gratis(7);
    await sql.query(
      `insert into invoices (restaurant_id, concept, description, period, amount, status, due_date)
       values ($1, 'MONTHLY', 'Mensualidad', date_trunc('month', ${HOY} - 12)::date, 99, 'PAID', ${HOY} - 12)`, [r]);
    await contratar(r, 'EN_LINEA', 99);
    expect(await mensualidades(r)).toHaveLength(1);
    expect(await diaDeCobro(r)).toBe(7);
  });

  it('la prueba gratis sigue sin crear ningún cobro', async () => {
    await ajuste('prueba_voluntaria_activa', '1');
    const r = await gratis();
    const dueno = await cuenta();
    await sql.query('alter table restaurant_billing disable trigger leogin_validar_prueba_del_dueno');
    await sql.query(
      `select public.leogin_iniciar_prueba_de_plan($1, $2, 'EN_LINEA', 'Plan', '{"catalog": true}', '{"catalog": true}', '["pickup"]', '["pickup"]', 99)`,
      [r, dueno.id]);
    expect(await mensualidades(r)).toEqual([]);
  });

  it('con la generación automática apagada fija el día y no crea el cobro', async () => {
    await ajuste('billing_auto_generate', 'false');
    const r = await gratis();
    await contratar(r, 'EN_LINEA', 99);
    expect(await mensualidades(r)).toEqual([]);
    expect(await diaDeCobro(r)).toBe(await diaDeHoy());
  });
});

describe('corte mensual (222)', () => {
  it('ninguna mensualidad nace vencida, aunque el día de cobro ya haya pasado', async () => {
    const r = await gratis(1);
    await sql.query(`update restaurants set plan_actual = 'EN_LINEA' where id = $1`, [r]);
    await corte();
    const filas = await mensualidades(r);
    expect(filas).toHaveLength(1);
    expect(filas[0].dias).toBeGreaterThanOrEqual(0);
  });
});

describe('suspender por impago (222)', () => {
  it('marca el impago y el pago lo vuelve a encender', async () => {
    const { id, factura } = await conDeuda(11);
    await sql.query('select public.leogin_suspender_por_impago($1)', [id]);
    expect(await estado(id)).toEqual({ local: 'suspended', impago: true });
    expect(await sincronizar(id)).toBe('unchanged');
    await sql.query(`update invoices set status = 'PAID' where id = $1`, [factura]);
    expect(await sincronizar(id)).toBe('reactivated');
    expect(await estado(id)).toEqual({ local: 'active', impago: false });
  });

  it('dentro de los días de gracia no se puede', async () => {
    const { id } = await conDeuda(10);
    await expect(sql.query('select public.leogin_suspender_por_impago($1)', [id])).rejects.toMatchObject({ code: 'LGP01' });
  });

  it('lo suspendido a mano por otra razón no lo reactiva un pago', async () => {
    const { id, factura } = await conDeuda(11);
    await sql.query(`update restaurants set status = 'suspended' where id = $1`, [id]);
    await sql.query(`update invoices set status = 'PAID' where id = $1`, [factura]);
    expect(await sincronizar(id)).toBe('unchanged');
    expect((await estado(id)).local).toBe('suspended');
  });

  it('la suspensión automática respeta la pausa del Super Admin', async () => {
    await ajuste('billing_auto_suspend', 'true');
    const { id } = await conDeuda(11);
    await sql.query('update restaurant_billing set admin_override_suspend = true where restaurant_id = $1', [id]);
    expect(await sincronizar(id)).toBe('override-active');
    await sql.query('update restaurant_billing set admin_override_suspend = false where restaurant_id = $1', [id]);
    expect(await sincronizar(id)).toBe('suspended');
  });
});

describe('avisos de cobro (222)', () => {
  /** Las 10 de la mañana de Guatemala, a N días de hoy. */
  const alas = (hora: number) => `((${HOY} + time '${String(hora).padStart(2, '0')}:00') at time zone 'America/Guatemala')`;
  const tomar = async (id: string, hora = 10) => (await sql.query(
    `select tipo, correo, importe::float as importe, vence - ${HOY} as vence, limite - ${HOY} as limite
       from public.leogin_tomar_avisos_de_cobro(${alas(hora)}) where restaurante = $1`, [id])).rows;

  async function conDueno(diasVencida: number) {
    // Solo cuenta lo de esta prueba: la base local puede traer otros cobros.
    await sql.query(`update invoices set status = 'CANCELLED' where status = 'PENDING'`);
    const deuda = await conDeuda(diasVencida);
    const dueno = await cuenta();
    await sql.query(`insert into restaurant_members (user_id, restaurant_id, role, status) values ($1, $2, 'OWNER', 'active')`, [dueno.id, deuda.id]);
    return { ...deuda, correo: dueno.correo };
  }

  it('avisa tres días antes, una sola vez', async () => {
    const { id, correo } = await conDueno(-3);
    expect(await tomar(id)).toEqual([{ tipo: 'por-vencer', correo, importe: 99, vence: 3, limite: 13 }]);
    expect(await tomar(id)).toEqual([]);
  });

  it('si el envío falló, lo vuelve a intentar al vencer la reserva', async () => {
    const { id } = await conDueno(-3);
    await tomar(id, 10);
    expect(await tomar(id, 11)).toHaveLength(1);
    await sql.query('update cobro_aviso_envios set enviado_en = now()');
    expect(await tomar(id, 12)).toEqual([]);
  });

  it.each([[-4, []], [0, ['por-vencer']], [1, []], [3, ['pendiente']], [10, ['pendiente']], [11, []]])(
    'a %i días de vencida: %j', async (dias, tipos) => {
      const { id } = await conDueno(dias as number);
      expect((await tomar(id)).map((a) => a.tipo)).toEqual(tipos);
    });

  it('calla de noche, con el comprobante enviado y con el local suspendido', async () => {
    const { id, factura } = await conDueno(3);
    expect(await tomar(id, 7)).toEqual([]);
    expect(await tomar(id, 18)).toEqual([]);
    await sql.query('savepoint a');
    await sql.query(`insert into payment_proofs (restaurant_id, invoice_ids, amount, file_path) values ($1, array[$2::uuid], 99, 'x')`, [id, factura]);
    expect(await tomar(id)).toEqual([]);
    await sql.query('rollback to a');
    await sql.query(`update restaurants set status = 'suspended' where id = $1`, [id]);
    expect(await tomar(id)).toEqual([]);
  });
});

describe('permisos (222)', () => {
  it('solo el servidor puede llamar a estas funciones', async () => {
    const { rows } = await sql.query(
      `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in ('leogin_contratar_plan', 'leogin_abrir_cobro_al_contratar',
              'leogin_fuera_de_plazo', 'leogin_sync_restaurant_status', 'leogin_suspender_por_impago',
              'leogin_correo_del_dueno', 'leogin_tomar_avisos_de_cobro')
          and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`);
    expect(rows).toEqual([]);
  });
});
