import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* La sesión de un restaurante no se cierra sola; la del Super Admin sí, y un
   toque después de vencida no la revive. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const tarro = new Map<string, string>();
const vidaDe = new Map<string, number>();

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (tarro.has(n) ? { value: tarro.get(n) } : undefined),
    set: (n: string, v: string, o?: { maxAge?: number }) => { vidaDe.set(n, o?.maxAge ?? 0); if (v) tarro.set(n, v); else tarro.delete(n); },
    delete: (n: string) => { tarro.delete(n); },
  }),
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: YO } } }) } }) }));

const MIN = 60_000;
const DIA = 24 * 60 * MIN;
let POST: typeof import('./route').POST;
let sesion: typeof import('@/lib/auth/session-activity');
let pin: typeof import('@/lib/auth/operator-session');

beforeEach(async () => {
  process.env.LEOGIN_SECRET_KEY = 'clave-de-prueba';
  tarro.clear();
  vi.useFakeTimers({ now: new Date('2026-12-28T18:00:00Z') });
  ({ POST } = await import('./route'));
  sesion = await import('@/lib/auth/session-activity');
  pin = await import('@/lib/auth/operator-session');
  await sesion.writeSessionActivity(YO);
});
afterEach(() => { vi.useRealTimers(); });

const cerrada = async (role: string) => sesion.isSessionStale(await sesion.leerActividad(), YO, role);

describe('la sesión de un restaurante', () => {
  it.each(['RESTAURANT_OWNER', 'RESTAURANT_STAFF', 'RESTAURANT_WAITER'])('%s: un mes sin tocarla y sigue abierta', async (role) => {
    await pin.writeOperatorCookie(YO);
    vi.advanceTimersByTime(30 * DIA);
    expect(await cerrada(role)).toBe(false);
  });

  it('la marca de PIN se renueva y dura lo que dura la sesión', async () => {
    await pin.writeOperatorCookie(YO);
    vi.advanceTimersByTime(10 * DIA);
    await POST();
    expect(tarro.get(pin.OPERATOR_COOKIE)).toBe(`${YO}:${Date.now()}`);
    expect(vidaDe.get(pin.OPERATOR_COOKIE)).toBeGreaterThanOrEqual(400 * 24 * 3600);
  });

  it('el latido no inventa una sesión de PIN', async () => {
    await POST();
    expect(tarro.has(pin.OPERATOR_COOKIE)).toBe(false);
  });
});

describe('el Super Admin', () => {
  it('se cierra a los 30 minutos sin tocar', async () => {
    vi.advanceTimersByTime(29 * MIN);
    expect(await cerrada('SUPER_ADMIN')).toBe(false);
    vi.advanceTimersByTime(2 * MIN);
    expect(await cerrada('SUPER_ADMIN')).toBe(true);
  });

  it('usándola no se cierra', async () => {
    for (let i = 0; i < 4; i++) { vi.advanceTimersByTime(20 * MIN); await POST(); }
    expect(await cerrada('SUPER_ADMIN')).toBe(false);
  });

  it('un toque después de vencida NO la revive', async () => {
    vi.advanceTimersByTime(5 * 60 * MIN);
    await POST();
    expect(await cerrada('SUPER_ADMIN')).toBe(true);
  });
});
