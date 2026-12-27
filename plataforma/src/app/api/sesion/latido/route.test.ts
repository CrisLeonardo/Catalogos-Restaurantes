import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* La cocina se queda abierta todo el turno, pero SOLO la cocina: un toque en
   una cocina que llevaba horas quieta no puede revivir la caja. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const tarro = new Map<string, string>();

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (tarro.has(n) ? { value: tarro.get(n) } : undefined),
    set: (n: string, v: string) => { if (v) tarro.set(n, v); else tarro.delete(n); },
    delete: (n: string) => { tarro.delete(n); },
  }),
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: YO } } }) } }) }));
// Aparato del local: la marca de sesión dura 30 min.
vi.mock('@/lib/auth/trusted-device', () => ({ readDeviceId: async () => 'aparato-1', isDeviceTrusted: async () => true }));
const fila = { data: { role: 'RESTAURANT_STAFF', restaurant_id: 'r1', device_id: 'aparato-1' }, error: null };
const consulta: Record<string, unknown> = {
  maybeSingle: async () => fila, single: async () => fila,
  then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [fila.data], error: null }).then(ok),
};
for (const m of ['select', 'eq', 'or', 'in', 'limit', 'order']) consulta[m] = () => consulta;
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: () => consulta }) }));

const MIN = 60_000;
let POST: typeof import('./route').POST;
let abierta: () => Promise<boolean>;
let vencidaParaElResto: () => Promise<boolean>;

beforeEach(async () => {
  process.env.LEOGIN_SECRET_KEY = 'clave-de-prueba';
  tarro.clear();
  vi.useFakeTimers({ now: new Date('2026-12-27T18:00:00Z') });
  ({ POST } = await import('./route'));
  const cocina = await import('@/lib/auth/cocina-abierta');
  const op = await import('@/lib/auth/operator-session');
  const sesion = await import('@/lib/auth/session-activity');
  abierta = () => cocina.cocinaAbierta(YO);
  vencidaParaElResto = async () =>
    op.isOperatorSessionStale(tarro.get(op.OPERATOR_COOKIE), 'RESTAURANT_STAFF', YO)
    || sesion.isSessionStale(await sesion.leerActividad(), YO);
  await op.writeOperatorCookie(YO);
  await sesion.writeSessionActivity(YO);
});
afterEach(() => { vi.useRealTimers(); });

const latido = (tipo?: string) => POST(new Request(`http://localhost:3000/api/sesion/latido${tipo ? `?tipo=${tipo}` : ''}`, { method: 'POST' }));

describe('latido de la cocina', () => {
  it('a las dos horas sin tocarla, la cocina sigue y el resto ya venció', async () => {
    await latido('cocina');
    vi.advanceTimersByTime(120 * MIN);
    expect(await abierta()).toBe(true);
    expect(await vencidaParaElResto()).toBe(true);
  });

  it('un toque en la cocina dormida la mantiene, sin revivir la caja', async () => {
    await latido('cocina');
    vi.advanceTimersByTime(120 * MIN);
    await latido('cocina');
    expect(await vencidaParaElResto()).toBe(true);
    vi.advanceTimersByTime(7 * 60 * MIN);
    expect(await abierta()).toBe(true);
  });

  it('en uso normal renueva las dos cosas', async () => {
    for (let i = 0; i < 4; i++) { await latido('cocina'); vi.advanceTimersByTime(20 * MIN); }
    expect(await vencidaParaElResto()).toBe(false);
  });

  it('al día siguiente vuelve a pedir el PIN, y tocarla no la abre', async () => {
    await latido('cocina');
    vi.advanceTimersByTime(9 * 60 * MIN);
    expect(await abierta()).toBe(false);
    await latido('cocina');
    expect(await abierta()).toBe(false);
  });

  it('el latido de las demás pantallas no abre la cocina', async () => {
    await latido();
    await latido('operador');
    expect(await abierta()).toBe(false);
  });
});
