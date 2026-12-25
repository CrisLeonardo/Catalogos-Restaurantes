import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ enControl: false, solo: null as string | null, rol: 'SUPER_ADMIN' }));
vi.mock('server-only', () => ({}));
vi.mock('react', async (real) => ({ ...(await real<typeof import('react')>()), cache: <T>(f: T) => f }));
vi.mock('@/lib/auth/cookie-de-acceso', () => ({ estaEnControl: async () => m.enControl }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (tabla: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: tabla === 'profiles' ? { role: m.rol } : m.solo && { value: m.solo } }) }) }) }),
  }),
}));

import { puertaCerrada, puertaDe } from './puerta-del-super';

beforeEach(() => Object.assign(m, { enControl: false, solo: null, rol: 'SUPER_ADMIN' }));
afterEach(() => vi.unstubAllEnvs());

describe('por qué puerta se entra', () => {
  it('mientras no la cierres, el dominio público también te deja entrar', async () => {
    expect(await puertaCerrada()).toBe(false);
    expect(await puertaDe('u1')).toBe('bien');
  });

  it('cerrada, el super admin solo entra por Leogin Control', async () => {
    m.solo = '1';
    expect(await puertaCerrada()).toBe(true);
    expect(await puertaDe('u1')).toBe('por-control');
    m.enControl = true;
    expect(await puertaCerrada()).toBe(false);
    expect(await puertaDe('u1')).toBe('bien');
  });

  it('a un restaurante no le cambia nada, y a Leogin Control no entra', async () => {
    Object.assign(m, { solo: '1', rol: 'RESTAURANT_OWNER' });
    expect(await puertaDe('u2')).toBe('bien');
    m.enControl = true;
    expect(await puertaDe('u2')).toBe('ajena');
  });

  it('la variable de emergencia vuelve a abrir el dominio público', async () => {
    m.solo = '1';
    vi.stubEnv('SUPER_EN_DOMINIO_PUBLICO', '1');
    expect(await puertaCerrada()).toBe(false);
    expect(await puertaDe('u1')).toBe('bien');
  });
});
