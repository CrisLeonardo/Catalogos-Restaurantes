import { beforeEach, describe, expect, it, vi } from 'vitest';

/* La aceptación de un encargo va atada a la propuesta que el cliente tiene en
   pantalla. Antes, si el local subía el precio en ese momento, el toque en
   «Confirmar encargo · Q400» lo dejaba aceptado a Q550. */

const fila = { id: 'e1', estado: 'COTIZADO', cotizado_at: '2026-12-29T21:49:34.987+00:00' };
const filtros: Array<[string, unknown]> = [];
let actualizada: { id: string } | null = { id: 'e1' };

function consulta() {
  let escribe = false;
  const q = {
    select: () => q,
    update: () => { escribe = true; return q; },
    eq: (c: string, v: unknown) => { if (escribe) filtros.push([c, v]); return q; },
    maybeSingle: async () => ({ data: escribe ? actualizada : fila, error: null }),
  };
  return q;
}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ updateTag: vi.fn(), revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f, cacheTag: vi.fn(), cacheLife: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: consulta }) }));
vi.mock('@/lib/db/encargos', () => ({ getEncargoPublicoPorToken: async () => ({ estado: 'COTIZADO' }) }));

import { confirmarPropuestaCliente } from './encargos';

const token = '6be02420-33ed-4fa9-9c3c-e4c1e208683c';
const restaurantId = 'd6fab16f-7017-44fd-95bd-e42d9a265a62';

beforeEach(() => { filtros.length = 0; actualizada = { id: 'e1' }; });

describe('confirmarPropuestaCliente', () => {
  it('acepta la propuesta que se ve y la fija al escribir', async () => {
    expect(await confirmarPropuestaCliente({ token, restaurantId, cotizadoAt: fila.cotizado_at })).toEqual({ ok: true });
    expect(filtros).toContainEqual(['cotizado_at', fila.cotizado_at]);
  });

  it.each([['2026-12-29T21:40:00.000+00:00'], [null]])('no acepta otra propuesta (%s)', async (cotizadoAt) => {
    const r = await confirmarPropuestaCliente({ token, restaurantId, cotizadoAt });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/cambió su propuesta/) });
    expect(filtros).toEqual([]);
  });

  it('si cambia justo al escribir, tampoco la acepta', async () => {
    actualizada = null;
    expect(await confirmarPropuestaCliente({ token, restaurantId, cotizadoAt: fila.cotizado_at }))
      .toMatchObject({ ok: false, error: expect.stringMatching(/cambió su propuesta/) });
  });
});
