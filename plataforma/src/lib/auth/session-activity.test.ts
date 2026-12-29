import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// El módulo es de servidor: se aíslan sus dependencias de Next.
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));

const USER = '6909289b-900e-4985-af40-dfa60cde50b2';
const OTRO = '15fe3b20-262e-4404-80ae-4ea58d40ae0a';

let marcaCaducada: typeof import('./session-activity').marcaCaducada;
let isSessionStale: typeof import('./session-activity').isSessionStale;
let mintToken: typeof import('./signed-token').mintToken;

beforeAll(async () => {
  process.env.LEOGIN_SECRET_KEY = 'clave-de-prueba';
  ({ marcaCaducada, isSessionStale } = await import('./session-activity'));
  ({ mintToken } = await import('./signed-token'));
});

afterEach(() => {
  vi.useRealTimers();
});

const marca = (valor: string, ms = 30 * 60_000) => mintToken('session-seen', valor, ms);
const caducada = (valor: string) => {
  vi.useFakeTimers();
  const m = marca(valor);
  vi.advanceTimersByTime(31 * 60_000);
  return m;
};

describe('isSessionStale — solo el Super Admin se cierra', () => {
  it('el Super Admin, pasado el plazo', () => {
    expect(isSessionStale(caducada(USER), USER, 'SUPER_ADMIN')).toBe(true);
  });

  it('nadie de un restaurante, por más que pase', () => {
    const m = caducada(USER);
    for (const role of ['RESTAURANT_OWNER', 'RESTAURANT_STAFF', 'RESTAURANT_WAITER', null, undefined]) {
      expect(isSessionStale(m, USER, role)).toBe(false);
    }
  });
});

describe('marcaCaducada — formato firmado (ACC-08)', () => {
  it('sin cookie: no (recién entró)', () => {
    expect(marcaCaducada(undefined, USER)).toBe(false);
  });

  it('dentro del plazo: no', () => {
    expect(marcaCaducada(marca(USER), USER)).toBe(false);
  });

  it('pasado el plazo: sí', () => {
    expect(marcaCaducada(caducada(USER), USER)).toBe(true);
  });

  it('las marcas con `~corta` de antes del despliegue se siguen leyendo', () => {
    expect(marcaCaducada(marca(`${USER}~corta`), USER)).toBe(false);
    expect(marcaCaducada(caducada(`${USER}~corta`), USER)).toBe(true);
  });

  it('vencimiento alterado a mano: sí, la firma no cuadra', () => {
    const [valor, , firma] = marca(USER).split('.');
    expect(marcaCaducada(`${valor}.${Date.now() + 9e9}.${firma}`, USER)).toBe(true);
  });

  it('la marca de OTRA cuenta no cuenta', () => {
    expect(marcaCaducada(caducada(OTRO), USER)).toBe(false);
  });
});

describe('marcaCaducada — formato viejo `uuid:ms`', () => {
  it('reciente: no', () => {
    expect(marcaCaducada(`${USER}:${Date.now() - 5 * 60_000}`, USER)).toBe(false);
  });

  it('de hace más de 30 min: sí', () => {
    expect(marcaCaducada(`${USER}:${Date.now() - 31 * 60_000}`, USER)).toBe(true);
  });

  it('de otra cuenta: no cuenta', () => {
    expect(marcaCaducada(`${OTRO}:${Date.now() - 99 * 60_000}`, USER)).toBe(false);
  });
});
