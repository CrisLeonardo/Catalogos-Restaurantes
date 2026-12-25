/**
 * Migración 228 · prospectos y visitas, contra Postgres real: la visita mueve
 * al prospecto y queda anotada de una sola vez, el mismo negocio no entra dos
 * veces, y nadie que no sea el servidor los puede leer. Cada caso se deshace.
 */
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
const nuevo = async (nombre = 'AUD 228', lugar: string | null = 'Aquí', etapa = 'carta') =>
  (await uno('insert into prospectos (nombre, lugar, etapa) values ($1, $2, $3) returning id', [nombre, lugar, etapa])).id as string;
const estado = (id: string) => uno('select etapa, sigue, volver_el::text as volver, (select count(*)::int from prospecto_visitas where prospecto_id = $1) as visitas from prospectos where id = $1', [id]);
const visitar = (id: string, como: string, volver: string | null) => sql.query('select leogin_prospecto_visita($1, $2, $3, $4)', [id, como, volver, '  Usa cuaderno  ']);

describe('anotar una visita', () => {
  it('si le interesa pasa a visitados y queda cuándo volver', async () => {
    const id = await nuevo();
    await visitar(id, 'interesa', '2027-01-04');
    expect(await estado(id)).toEqual({ etapa: 'visitado', sigue: 'Volver a visitarlo', volver: '2027-01-04', visitas: 1 });
    expect(await uno('select nota from prospecto_visitas where prospecto_id = $1', [id])).toEqual({ nota: 'Usa cuaderno' });
  });

  it('si no estaba quien decide se queda donde iba', async () => {
    const id = await nuevo();
    await visitar(id, 'ausente', '2027-01-04');
    expect(await estado(id)).toMatchObject({ etapa: 'carta', volver: '2027-01-04', visitas: 1 });
  });

  it('un «no por ahora» lo saca de la lista y le quita la fecha', async () => {
    const id = await nuevo();
    await visitar(id, 'interesa', '2027-01-04');
    await visitar(id, 'no', '2027-01-09');
    expect(await estado(id)).toEqual({ etapa: 'no', sigue: null, volver: null, visitas: 2 });
  });

  it('a quien ya es cliente, o no existe, no se le anota nada', async () => {
    const id = await nuevo('AUD 228 cliente', null, 'cliente');
    expect(await falla('select leogin_prospecto_visita($1, $2, $3, $4)', [id, 'interesa', null, null])).toBe('P0002');
    expect(await estado(id)).toMatchObject({ etapa: 'cliente', visitas: 0 });
  });

  it('un resultado desconocido no deja nada a medias', async () => {
    const id = await nuevo();
    expect(await falla('select leogin_prospecto_visita($1, $2, $3, $4)', [id, 'quizá', '2027-01-04', null])).toBe('23514');
    expect(await estado(id)).toMatchObject({ etapa: 'carta', volver: null, visitas: 0 });
  });
});

describe('la lista', () => {
  it('el mismo negocio en el mismo lugar no entra dos veces; en otro pueblo sí', async () => {
    await nuevo('Pupusería AUD', 'Jutiapa');
    expect(await falla(`insert into prospectos (nombre, lugar) values ('  pupusería aud', 'JUTIAPA ')`)).toBe('23505');
    await nuevo('Pupusería AUD', 'Jalapa');
    await nuevo('Pupusería AUD', null);
    expect(await falla(`insert into prospectos (nombre) values ('Pupusería AUD')`)).toBe('23505');
  });

  it('solo el servidor la toca', async () => {
    for (const rol of ['anon', 'authenticated']) {
      await sql.query(`set local role ${rol}`);
      expect(await falla('select * from prospectos'), rol).toBe('42501');
      expect(await falla('select * from prospecto_visitas'), rol).toBe('42501');
      expect(await falla(`select leogin_prospecto_visita(gen_random_uuid(), 'no', null, null)`), rol).toBe('42501');
      await sql.query('reset role');
    }
    await sql.query('set local role service_role');
    expect(await falla('select * from prospectos')).toBeNull();
    // Lo que pasó en una visita no se cambia ni se borra suelto.
    expect(await falla('delete from prospecto_visitas')).toBe('42501');
  });
});
