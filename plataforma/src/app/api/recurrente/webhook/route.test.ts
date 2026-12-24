import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const confirmar = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db/pagos-en-linea', () => ({ confirmarPagoEnLinea: confirmar, registrarFalloDePago: vi.fn() }));

import { POST } from './route';

const LLAVE = Buffer.from('llave del aviso');
const AVISO = { event_type: 'intent.succeeded', status: 'succeeded', amount_in_cents: 14900, checkout: { id: 'ch_1', status: 'paid' } };

function aviso(cuerpo: unknown = AVISO, firmaBuena = true) {
  const texto = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo);
  const fecha = String(Math.floor(Date.now() / 1000));
  const firma = crypto.createHmac('sha256', firmaBuena ? LLAVE : 'otra').update(`msg_1.${fecha}.${texto}`).digest('base64');
  return POST(new Request('https://distleogin.com/api/recurrente/webhook', {
    method: 'POST', body: texto,
    headers: { 'svix-id': 'msg_1', 'svix-timestamp': fecha, 'svix-signature': `v1,${firma}` },
  }));
}

beforeEach(() => {
  vi.stubEnv('RECURRENTE_WEBHOOK_SECRET', `whsec_${LLAVE.toString('base64')}`);
  confirmar.mockReset().mockResolvedValue('pagado');
});
afterEach(() => vi.unstubAllEnvs());

describe('aviso de pago de Recurrente', () => {
  it('confirma ese pago preguntando por su página', async () => {
    expect((await aviso()).status).toBe(200);
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('ch_1');
  });

  it('sin secreto configurado no existe', async () => {
    vi.stubEnv('RECURRENTE_WEBHOOK_SECRET', '');
    expect((await aviso()).status).toBe(404);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('con firma ajena no toca nada', async () => {
    expect((await aviso(AVISO, false)).status).toBe(401);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it.each([
    ['otro evento', { event_type: 'withdrawal.create' }],
    ['algo que no es JSON', 'hola'],
    ['un JSON vacío', 'null'],
  ])('recibe %s sin hacer nada', async (_, cuerpo) => {
    expect((await aviso(cuerpo)).status).toBe(200);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it.each(['desconocido', 'por-revisar', 'vencido'])('«%s» no se reintenta', async (r) => {
    confirmar.mockResolvedValue(r);
    expect((await aviso()).status).toBe(200);
  });

  it.each([['intent.pending', 'en-proceso'], ['intent.failed', 'sin-pagar']])('«%s» actualiza el pago sin pedir reintento', async (tipo, r) => {
    confirmar.mockResolvedValue(r);
    expect((await aviso({ ...AVISO, event_type: tipo })).status).toBe(200);
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('ch_1');
  });

  it.each(['en-proceso', 'sin-pagar'])('«%s» pide que lo vuelvan a mandar', async (r) => {
    confirmar.mockResolvedValue(r);
    expect((await aviso()).status).toBe(503);
  });

  it('si algo nuestro falla, pide que lo vuelvan a mandar', async () => {
    confirmar.mockRejectedValue(new Error('sin base'));
    expect((await aviso()).status).toBe(503);
  });
});
