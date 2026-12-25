import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Qué se hace con la respuesta de Recurrente. */
const h = vi.hoisted(() => ({
  fila: null as object | null, escrito: [] as unknown[],
  leer: vi.fn(), rpc: vi.fn(), recibido: vi.fn(), push: vi.fn(), etiqueta: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    rpc: h.rpc,
    from: () => {
      const c: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'maybeSingle']) c[m] = () => c;
      c.update = (v: unknown) => { h.escrito.push(v); return c; };
      c.then = (listo: (v: unknown) => unknown) => Promise.resolve({ data: h.fila, error: null }).then(listo);
      return c;
    },
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: h.etiqueta }));
vi.mock('@/lib/recurrente/cliente', () => ({ leerCheckout: h.leer, modoRecurrente: () => 'vivo', MINIMO: { GTQ: 5 }, ErrorRecurrente: class extends Error {} }));
vi.mock('@/lib/db/avisos-de-cobro', () => ({ avisarPagoRecibido: h.recibido }));
vi.mock('@/lib/push', () => ({ sendPushToSuperAdmins: h.push }));

import { confirmarPagoEnLinea } from './pagos-en-linea';

const PAGINA = { id: 'ch_1', url: 'https://pagar.test/1', estado: 'paid', importe: 149, moneda: 'GTQ', intento: 'in_1', metodo: 'Tarjeta' };

beforeEach(() => {
  vi.clearAllMocks();
  h.escrito = [];
  h.fila = { id: 'p1', status: 'ABIERTO' };
  h.leer.mockResolvedValue(PAGINA);
  h.rpc.mockResolvedValue({ data: { resultado: 'pagado', restaurante: 'r1', importe: 149, moneda: 'GTQ', reactivado: true }, error: null });
});

describe('confirmarPagoEnLinea', () => {
  it('registra lo que Recurrente dice que cobró, reactiva y le escribe al dueño', async () => {
    expect(await confirmarPagoEnLinea('ch_1')).toBe('pagado');
    expect(h.rpc).toHaveBeenCalledExactlyOnceWith('leogin_confirmar_pago_en_linea', {
      p_checkout: 'ch_1', p_importe: 149, p_moneda: 'GTQ', p_intento: 'in_1', p_metodo: 'Tarjeta',
    });
    expect(h.etiqueta).toHaveBeenCalledWith('restaurant:r1', { expire: 0 });
    expect(h.recibido).toHaveBeenCalledExactlyOnceWith('r1', { monto: 149, moneda: 'GTQ', reactivado: true });
  });

  it.each([
    ['payment_in_progress', 'en-proceso', [{ status: 'EN_CAMINO' }]],
    ['unpaid', 'sin-pagar', []],
    ['expired', 'vencido', [{ status: 'VENCIDO' }]],
  ])('«%s» no marca nada pagado', async (estado, resultado, escrito) => {
    h.leer.mockResolvedValue({ ...PAGINA, estado });
    expect(await confirmarPagoEnLinea('ch_1')).toBe(resultado);
    expect(h.escrito).toEqual(escrito);
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('una transferencia que no entró vuelve a dejar pagar', async () => {
    h.fila = { id: 'p1', status: 'EN_CAMINO' };
    h.leer.mockResolvedValue({ ...PAGINA, estado: 'unpaid' });
    expect(await confirmarPagoEnLinea('ch_1')).toBe('sin-pagar');
    expect(h.escrito).toEqual([{ status: 'ABIERTO' }]);
  });

  it('lo que no cuadra avisa a Leogin y no le dice «pagado» al dueño por correo', async () => {
    h.rpc.mockResolvedValue({ data: { resultado: 'por-revisar', restaurante: 'r1', importe: 149, moneda: 'GTQ', nota: 'Puede ser un pago doble.' }, error: null });
    expect(await confirmarPagoEnLinea('ch_1')).toBe('por-revisar');
    expect(h.push).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ body: 'Q149.00. Puede ser un pago doble.' }), 'pago');
    expect(h.recibido).not.toHaveBeenCalled();
  });

  it('repetido no vuelve a escribir ni a preguntar', async () => {
    h.fila = { id: 'p1', status: 'PAGADO' };
    expect(await confirmarPagoEnLinea('ch_1')).toBe('pagado');
    expect(h.leer).not.toHaveBeenCalled();
    h.fila = { id: 'p1', status: 'ABIERTO' };
    h.rpc.mockResolvedValue({ data: { resultado: 'ya-estaba', estado: 'PAGADO', restaurante: 'r1' }, error: null });
    expect(await confirmarPagoEnLinea('ch_1')).toBe('pagado');
    expect(h.recibido).not.toHaveBeenCalled();
  });

  it('ajeno a Leogin no pregunta; sin poder guardar, falla para que se reintente', async () => {
    h.fila = null;
    expect(await confirmarPagoEnLinea('ch_x')).toBe('desconocido');
    expect(h.leer).not.toHaveBeenCalled();
    h.fila = { id: 'p1', status: 'ABIERTO' };
    h.rpc.mockResolvedValue({ data: null, error: { message: 'caída' } });
    await expect(confirmarPagoEnLinea('ch_1')).rejects.toThrow('caída');
  });
});
