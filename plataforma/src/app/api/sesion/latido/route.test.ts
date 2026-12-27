import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* La cocina se queda abierta todo el turno, pero SOLO la cocina: un toque en
   una cocina que llevaba horas quieta no puede revivir la caja. */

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
// `delLocal`: ¿está en la lista de aparatos del restaurante?
let delLocal = true;
vi.mock('@/lib/auth/trusted-device', () => ({ readDeviceId: async () => 'aparato-1', isDeviceTrusted: async () => true }));
const fila = { data: { role: 'RESTAURANT_STAFF', restaurant_id: 'r1', device_id: 'aparato-1' }, error: null };
const consulta: Record<string, unknown> = {
  maybeSingle: async () => fila, single: async () => fila,
  then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: [fila.data], error: null, count: delLocal ? 1 : 0 }).then(ok),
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
  delLocal = true;
  vi.useFakeTimers({ now: new Date('2026-12-27T18:00:00Z') });
  ({ POST } = await import('./route'));
  const cocina = await import('@/lib/auth/cocina-abierta');
  const op = await import('@/lib/auth/operator-session');
  const sesion = await import('@/lib/auth/session-activity');
  abierta = () => cocina.cocinaAbierta(YO);
  vencidaParaElResto = async () => {
    const actividad = await sesion.leerActividad();
    return op.isOperatorSessionStale(tarro.get(op.OPERATOR_COOKIE), 'RESTAURANT_STAFF', YO, actividad)
      || sesion.isSessionStale(actividad, YO);
  };
  await op.writeOperatorCookie(YO);
  await sesion.writeSessionActivity(YO);
});
afterEach(() => { vi.useRealTimers(); });

const latido = (tipo?: string) => POST(new Request(`http://localhost:3000/api/sesion/latido${tipo ? `?tipo=${tipo}` : ''}`, { method: 'POST' }));

describe('cuánto tarda en volver a pedir el PIN', () => {
  const HORA = 60 * MIN;
  const enSuTelefono = async () => { delLocal = false; await latido(); await latido('operador'); };

  it('en la tablet del local, a los 30 minutos sin tocarla', async () => {
    vi.advanceTimersByTime(29 * MIN);
    expect(await vencidaParaElResto()).toBe(false);
    vi.advanceTimersByTime(2 * MIN);
    expect(await vencidaParaElResto()).toBe(true);
  });

  it('en su teléfono, a las 12 horas sin usarlo', async () => {
    await enSuTelefono();
    vi.advanceTimersByTime(11.9 * HORA);
    expect(await vencidaParaElResto()).toBe(false);
    vi.advanceTimersByTime(0.2 * HORA);
    expect(await vencidaParaElResto()).toBe(true);
  });

  it('cada uso cuenta las 12 horas de nuevo', async () => {
    await enSuTelefono();
    vi.advanceTimersByTime(10 * HORA);
    await enSuTelefono();
    vi.advanceTimersByTime(10 * HORA);
    expect(await vencidaParaElResto()).toBe(false);
  });

  it('después de sus vacaciones también lo pide: la marca no se pierde antes que la sesión', async () => {
    await enSuTelefono();
    const op = await import('@/lib/auth/operator-session');
    expect(vidaDe.get(op.OPERATOR_COOKIE)).toBeGreaterThanOrEqual(400 * 24 * 3600);
    vi.advanceTimersByTime(15 * 24 * HORA);
    tarro.delete('leogin_seen'); // la otra marca ya caducó en el navegador
    expect(await vencidaParaElResto()).toBe(true);
  });

  it('nadie se alarga el plazo cambiando la marca firmada', async () => {
    tarro.set('leogin_seen', tarro.get('leogin_seen')!.replace('~corta', '~larga'));
    vi.advanceTimersByTime(31 * MIN);
    expect(await vencidaParaElResto()).toBe(true);
  });

  it('al salir o entrar con contraseña, la marca se va', async () => {
    const op = await import('@/lib/auth/operator-session');
    await op.borrarMarcaDePin();
    expect(tarro.has(op.OPERATOR_COOKIE)).toBe(false);
  });
});

describe('la sesión con correo o Google', () => {
  const DIA = 24 * 60 * MIN;
  // Lo que hace el navegador: tira la cookie al cumplirse su `maxAge`.
  const pasan = (ms: number) => {
    vi.advanceTimersByTime(ms);
    if (ms / 1000 > (vidaDe.get('leogin_seen') ?? 0)) tarro.delete('leogin_seen');
  };
  beforeEach(async () => { (await import('@/lib/auth/operator-session')).borrarMarcaDePin(); });

  it('la del dueño en la tablet no revive después de unos días sin abrirla', async () => {
    await latido();
    pasan(3 * DIA);
    expect(await vencidaParaElResto()).toBe(true);
  });

  it('en su teléfono aguanta una semana, y al mes ya no', async () => {
    delLocal = false;
    await latido();
    pasan(6 * DIA);
    expect(await vencidaParaElResto()).toBe(false);
    pasan(24 * DIA);
    expect(await vencidaParaElResto()).toBe(true);
  });
});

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
