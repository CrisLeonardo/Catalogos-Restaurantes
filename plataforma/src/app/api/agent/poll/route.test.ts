import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  update: vi.fn(),
  rpc: vi.fn(),
  tls: vi.fn(),
  liberar: vi.fn(),
}));

vi.mock('@/lib/print-agent', () => ({ authenticateAgentResult: mocks.auth }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({ from: () => ({ update: mocks.update }), rpc: mocks.rpc }),
}));
vi.mock('@/lib/hub-tls', () => ({ ensureHubTls: mocks.tls }));
vi.mock('@/lib/programados-servidor', () => ({ liberarProgramados: mocks.liberar }));

import { POST } from './route';

describe('consulta de trabajos del agente', () => {
  const urlHub = 'http://192.168.1.10:47100';

  function request() {
    return new Request('http://localhost/api/agent/poll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hubUrl: urlHub, printers: [] }),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ status: 'ok', identity: { agentId: 'pc', restaurantId: 'restaurante' } });
    mocks.tls.mockResolvedValue(null);
    mocks.liberar.mockResolvedValue(0);
    mocks.rpc.mockResolvedValue({ data: [{ id: 'comanda', role: 'kitchen', target: 'impresora', payload_b64: 'AA==' }], error: null });
  });

  it('guarda la dirección una sola vez y entrega los trabajos', async () => {
    const single = vi.fn().mockResolvedValue({ data: { hub_hostname: null, hub_lan_ip: null, hub_dns_synced_ip: null }, error: null });
    mocks.update.mockReturnValue({ eq: () => ({ select: () => ({ single }) }) });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ jobs: [{ id: 'comanda' }] });
    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ hub_url: urlHub }));
    expect(mocks.rpc).toHaveBeenCalledWith('claim_print_jobs', { p_restaurant_id: 'restaurante', p_limit: 10 });
  });

  it('intenta guardar la dirección por separado si falla el heartbeat', async () => {
    const single = vi.fn().mockResolvedValue({ data: null, error: { message: 'columna no disponible' } });
    const fallback = vi.fn().mockResolvedValue({ error: null });
    mocks.update
      .mockReturnValueOnce({ eq: () => ({ select: () => ({ single }) }) })
      .mockReturnValueOnce({ eq: fallback });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ jobs: [{ id: 'comanda' }] });
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenLastCalledWith({ hub_url: urlHub });
    expect(fallback).toHaveBeenCalledWith('id', 'pc');
  });

  it('no confunde una caída de la base con una revocación del agente', async () => {
    mocks.auth.mockResolvedValue({ status: 'unavailable' });

    const response = await POST(request());

    expect(response.status).toBe(503);
    expect(await response.json()).not.toHaveProperty('revoked');
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('informa al agente cuando su acceso está revocado', async () => {
    mocks.auth.mockResolvedValue({ status: 'revoked' });

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ revoked: true });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
