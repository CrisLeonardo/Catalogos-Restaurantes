import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Qué recuerda un teléfono de quién entra con PIN (2026-12-27). */

const tarro = new Map<string, string>();
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (tarro.has(n) ? { value: tarro.get(n) } : undefined),
    set: (n: string, v: string) => { if (v) tarro.set(n, v); else tarro.delete(n); },
  }),
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({}) }));

process.env.LEOGIN_SECRET_KEY = 'clave-de-prueba';
const { esSuTelefono, leerPersona, recordarPersona } = await import('./mi-telefono');

beforeEach(() => tarro.clear());

describe('el teléfono de cada quien', () => {
  it('si solo entra una persona, es suyo', async () => {
    await recordarPersona('local', 'ana');
    await recordarPersona('local', 'ana');
    expect(await leerPersona()).toEqual({ restaurantId: 'local', profileId: 'ana', compartido: false });
    expect(await esSuTelefono('local', 'ana')).toBe(true);
  });

  it('en cuanto entra otra, queda como compartido y ya no vuelve a ser de nadie', async () => {
    await recordarPersona('local', 'ana');
    await recordarPersona('local', 'luis');
    await recordarPersona('local', 'luis');
    expect((await leerPersona())?.compartido).toBe(true);
    expect(await esSuTelefono('local', 'luis')).toBe(false);
  });

  it('cambiar de restaurante no lo vuelve compartido', async () => {
    await recordarPersona('local', 'ana');
    await recordarPersona('otro', 'luis');
    expect((await leerPersona())?.compartido).toBe(false);
  });
});
