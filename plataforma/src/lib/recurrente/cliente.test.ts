import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const dominio = vi.hoisted(() => ({ valor: 'distleogin.com' }));
vi.mock('@/lib/tenant', () => ({ rootDomainForUrls: () => dominio.valor }));

import { crearCheckout, ErrorRecurrente, leerCheckout, modoRecurrente } from './cliente';

const red = vi.fn();
/* Como lo documenta docs.recurrente.com/openapi.json: `checkout_url` viene al
   crear el checkout, no al consultarlo. */
const CONSULTADO = {
  id: 'ch_1', status: 'unpaid', total_in_cents: 14950, currency: 'GTQ', live_mode: true, latest_intent: null,
};
const PAGINA = { ...CONSULTADO, checkout_url: 'https://app.recurrente.com/checkout-session/ch_1' };
const responde = (cuerpo: object, status = 200) => red.mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));

beforeEach(() => {
  dominio.valor = 'distleogin.com';
  vi.stubEnv('RECURRENTE_SECRET_KEY', 'sk_live_abc');
  vi.stubGlobal('fetch', red);
  red.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('qué llave vale', () => {
  it.each([
    ['sk_live_abc', 'distleogin.com', 'vivo'],
    ['sk_test_abc', 'localhost:3000', 'prueba'],
    ['sk_test_abc', 'distleogin.com', null], // la tarjeta de prueba saldaría mensualidades
    ['sk_org_live_abc', 'distleogin.com', null], // de solo lectura
    ['', 'distleogin.com', null],
  ])('%s en %s → %s', (llave, donde, modo) => {
    vi.stubEnv('RECURRENTE_SECRET_KEY', llave);
    dominio.valor = donde;
    expect(modoRecurrente()).toBe(modo);
  });
});

describe('abrir la página de pago', () => {
  const nuevo = {
    pagoId: 'p1', concepto: 'Leogin · Mensualidad de Rincón', importe: 149.5, moneda: 'GTQ',
    alPagar: 'https://distleogin.com/x?tarjeta=p1', alVolver: 'https://distleogin.com/x', vence: '2026-12-24T18:00:00.000Z',
  };

  it('pide tarjeta o transferencia, de contado, por los centavos exactos', async () => {
    responde(PAGINA, 201);
    expect(await crearCheckout(nuevo)).toMatchObject({ id: 'ch_1', url: PAGINA.checkout_url, importe: 149.5, estado: 'unpaid' });
    const [url, init] = red.mock.calls[0];
    expect(url).toBe('https://app.recurrente.com/api/checkouts');
    expect(init.headers).toMatchObject({ 'X-SECRET-KEY': 'sk_live_abc', 'Idempotency-Key': 'p1' });
    expect(JSON.parse(init.body).items).toEqual([expect.objectContaining({
      amount_in_cents: 14950, currency: 'GTQ', charge_type: 'one_time', payment_method_types: ['card', 'bank_transfer'], available_installments: [],
    })]);
  });

  it('no manda la llave a otra dirección en producción', async () => {
    vi.stubEnv('RECURRENTE_API_URL', 'https://otro.sitio');
    responde(PAGINA, 201);
    await crearCheckout(nuevo);
    expect(red.mock.calls[0][0]).toMatch(/^https:\/\/app\.recurrente\.com\//);
  });

  it.each([
    ['no viene', undefined],
    ['no es segura', 'http://sitio.com'],
  ])('no manda a nadie a pagar si la dirección %s', async (_, checkout_url) => {
    responde({ ...PAGINA, checkout_url }, 201);
    await expect(crearCheckout(nuevo)).rejects.toMatchObject({ codigo: 'respuesta-inesperada: checkout_url' });
  });

  it('dice por qué la rechazaron, sin la llave', async () => {
    responde({ message: 'x', code: 'amount_exceeds_unverified_limit' }, 422);
    const error = await crearCheckout(nuevo).catch((e) => e);
    expect(error).toBeInstanceOf(ErrorRecurrente);
    expect(error).toMatchObject({ http: 422, codigo: 'amount_exceeds_unverified_limit' });
    expect(String(error)).not.toContain('sk_live');
  });
});

describe('leer cómo va un pago', () => {
  it('trae estado, monto e intento', async () => {
    responde({ ...CONSULTADO, status: 'paid', latest_intent: { id: 'in_9' } });
    expect(await leerCheckout('ch_1')).toMatchObject({ estado: 'paid', importe: 149.5, moneda: 'GTQ', intento: 'in_9' });
  });

  it.each([
    ['Tarjeta', { payment_method: { type: 'card', card: { last4: '4242' } }, latest_intent: { id: 'in_9', type: 'payment' } }],
    ['Transferencia en línea', { latest_intent: { id: 'in_9', type: 'bank_transfer' } }],
    ['Pago en línea', { latest_intent: null }],
  ])('dice con qué se pagó: %s', async (metodo, cambio) => {
    responde({ ...CONSULTADO, status: 'paid', ...cambio });
    expect((await leerCheckout('ch_1')).metodo).toBe(metodo);
  });

  it.each([
    ['es un pago simulado', { live_mode: false }, 'otro-ambiente'],
    ['el estado es uno que no conocemos', { status: 'refunded' }, 'respuesta-inesperada: status'],
    ['no trae monto', { total_in_cents: null }, 'respuesta-inesperada: total_in_cents'],
  ])('no lo da por bueno si %s, y dice qué falló', async (_, cambio, codigo) => {
    responde({ ...CONSULTADO, status: 'paid', ...cambio });
    await expect(leerCheckout('ch_1')).rejects.toMatchObject({ codigo });
  });
});
