/** Los correos del cobro al dueño (migración 222). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rpc: vi.fn(), enviar: vi.fn(), hay: vi.fn(), marcar: vi.fn(), ajuste: null as string | null }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/email', () => ({ emailEnabled: h.hay, sendEmail: h.enviar }));
vi.mock('@/lib/tenant', () => ({ rootDomainForUrls: () => 'ejemplo.test' }));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    rpc: h.rpc,
    from: (tabla: string) => tabla === 'restaurants'
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { name: 'Café Ana', slug: 'cafe-ana' } }) }) }) }
      : tabla === 'platform_settings'
      ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.ajuste && { value: h.ajuste } }) }) }) }
      : { update: () => { const q = { eq: () => q, then: (r: (v: unknown) => void) => r(h.marcar()) }; return q; } },
  }),
}));

import { avisarPagoRechazado, avisarPagoRecibido, correoDeCobro, enviarAvisosDeCobro } from './avisos-de-cobro';

const aviso = {
  tipo: 'por-vencer' as const, correo: 'ana@ejemplo.test', nombre: 'Café Ana', slug: 'cafe-ana',
  importe: 99, moneda: 'GTQ', vence: '2026-12-26', limite: '2027-01-05',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  h.hay.mockReturnValue(true);
  h.ajuste = null;
  h.enviar.mockResolvedValue({ ok: true });
  h.marcar.mockReturnValue({ error: null });
  h.rpc.mockResolvedValue({ data: 'ana@ejemplo.test', error: null });
});

describe('correoDeCobro', () => {
  it('por vencer: cuánto, cuándo y dónde', () => {
    const c = correoDeCobro(aviso, '2026-12-23');
    expect(c.subject).toBe('Tu pago de Leogin vence el 26 de diciembre');
    expect(c.body[0]).toBe('El pago de Café Ana es de Q99.00.');
    expect(c.cta?.url).toBe('https://ejemplo.test/panel/cafe-ana/suscripcion');
    expect(correoDeCobro(aviso, '2026-12-26').subject).toBe('Tu pago de Leogin vence hoy');
  });

  it('pendiente: hasta cuándo pagar sin que se pausen los pedidos', () => {
    const cuerpo = correoDeCobro({ ...aviso, tipo: 'pendiente' }, '2026-12-29').body.join(' ');
    expect(cuerpo).toContain('venció el 26 de diciembre');
    expect(cuerpo).toContain('a más tardar el 5 de enero');
  });

  it('con el pago en línea conectado no manda a subir un comprobante para pagar', () => {
    vi.stubEnv('RECURRENTE_SECRET_KEY', 'sk_live_x');
    expect(correoDeCobro(aviso, '2026-12-23').body[1]).toBe('Lo pagas en Mi suscripción con tarjeta o transferencia, y se confirma solo.');
    vi.unstubAllEnvs();
  });
});

describe('enviarAvisosDeCobro', () => {
  it('sin correo configurado no reserva nada', async () => {
    h.hay.mockReturnValue(false);
    expect(await enviarAvisosDeCobro()).toEqual({ enviados: 0, fallidos: 0 });
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('apagado en Ajustes, no reserva nada', async () => {
    h.ajuste = 'false';
    expect(await enviarAvisosDeCobro()).toEqual({ enviados: 0, fallidos: 0 });
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('marca lo que salió y cuenta lo que falló', async () => {
    h.rpc.mockResolvedValue({ data: [{ ...aviso, factura: 'a', reserva: 'x' }, { ...aviso, factura: 'b', reserva: 'x' }], error: null });
    h.enviar.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: 'caído' });
    expect(await enviarAvisosDeCobro()).toEqual({ enviados: 1, fallidos: 1 });
    expect(h.marcar).toHaveBeenCalledTimes(1);
  });

  it('el registro del servidor no guarda la dirección del dueño', async () => {
    h.rpc.mockResolvedValue({ data: [{ ...aviso, factura: 'a', reserva: 'x' }], error: null });
    h.enviar.mockResolvedValue({ ok: false, error: 'El proveedor de correo respondió 422. {"to":"ana@ejemplo.test"}' });
    await enviarAvisosDeCobro();
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).toMatch(/respondió 422/);
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('ana@');
  });
});

describe('respuesta a un pago', () => {
  it('aprobado y rechazado le escriben al dueño', async () => {
    expect(await avisarPagoRecibido('r', { monto: 99, moneda: 'GTQ', reactivado: true })).toBe(true);
    expect(h.enviar.mock.calls[0][0]).toMatchObject({ to: 'ana@ejemplo.test', heading: 'Recibimos tu pago' });
    expect(h.enviar.mock.calls[0][0].body).toContain('Tu carta ya vuelve a recibir pedidos en línea.');
    await avisarPagoRechazado('r', { monto: 99, moneda: 'GTQ', motivo: 'No se lee la boleta' });
    expect(h.enviar.mock.calls[1][0].body).toContain('Motivo: No se lee la boleta');
    expect(h.enviar.mock.calls[1][0].cta.url).toBe('https://ejemplo.test/panel/cafe-ana/suscripcion');
  });

  it('un fallo del correo nunca llega a quien registró el pago', async () => {
    h.enviar.mockRejectedValue(new Error('red'));
    expect(await avisarPagoRecibido('r', { monto: 99, moneda: 'GTQ', reactivado: false })).toBe(false);
    h.rpc.mockResolvedValue({ data: null, error: null });
    expect(await avisarPagoRecibido('r', { monto: 99, moneda: 'GTQ', reactivado: false })).toBe(false);
  });
});
