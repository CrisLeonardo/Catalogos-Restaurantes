import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Abrir el pago: qué página se le da al dueño y cuándo no se le da ninguna.
   La base se imita con una cola de respuestas por tabla; lo que decide si un
   pago entra o no vive en Postgres (tests/integration/pago-en-linea). */
const h = vi.hoisted(() => ({
  colas: new Map<string, unknown[]>(),
  escrito: [] as { tabla: string; op: string; valor: unknown }[],
  dueno: vi.fn(), modo: vi.fn(), limite: vi.fn(),
  crear: vi.fn(), vencer: vi.fn(), confirmar: vi.fn(), avisar: vi.fn(),
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (tabla: string) => {
      const cadena: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'is', 'order', 'limit', 'single', 'maybeSingle']) cadena[m] = () => cadena;
      for (const op of ['insert', 'update']) {
        cadena[op] = (valor: unknown) => { h.escrito.push({ tabla, op, valor }); return cadena; };
      }
      cadena.then = (listo: (v: unknown) => unknown) =>
        Promise.resolve(h.colas.get(tabla)?.shift() ?? { data: null, error: null }).then(listo);
      return cadena;
    },
  }),
}));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/auth/acceso-cobro', () => ({ usuarioDelCobro: h.dueno }));
vi.mock('@/lib/auth/super-admin-guard', () => ({ currentSuperAdmin: vi.fn() }));
vi.mock('@/lib/super-admin-log', () => ({ logSuper: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: h.limite }));
vi.mock('@/lib/public-origin', () => ({ publicOrigin: () => 'https://ejemplo.test' }));
vi.mock('@/lib/tenant', () => ({ adminUrl: (slug: string) => `/panel/${slug}` }));
vi.mock('@/lib/db/pagos-en-linea', () => ({
  confirmarPagoEnLinea: h.confirmar, avisarALeogin: h.avisar, registrarFalloDePago: vi.fn(),
}));
vi.mock('@/lib/recurrente/cliente', () => ({
  modoRecurrente: h.modo, crearCheckout: h.crear, vencerCheckout: h.vencer, MINIMO: { GTQ: 5, USD: 1 },
  ErrorRecurrente: class extends Error { constructor(readonly http: number) { super(`Recurrente respondió ${http}`); } },
}));

import { ErrorRecurrente } from '@/lib/recurrente/cliente';
import { comoVaMiPago, pagarEnLinea } from './pago-en-linea';

const LOCAL = '11111111-1111-4111-8111-111111111111';
const PAGO = '22222222-2222-4222-8222-222222222222';
const enDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
const abierto = (cambio: object = {}) => ({
  id: PAGO, invoice_ids: ['f1'], amount: 149, currency: 'GTQ', checkout_id: 'ch_1',
  checkout_url: 'https://pagar.test/1', expires_at: enDias(3), status: 'ABIERTO', ...cambio,
});

/** previo → el pago en curso; cobros → lo pendiente. */
function base({ previo = null as object | null, cobros = [{ id: 'f1', amount: 149, currency: 'GTQ' }] as object[],
  enRevision = [] as object[], estado = 'active', pagos = [] as unknown[] } = {}) {
  h.colas = new Map<string, unknown[]>([
    ['pagos_en_linea', [{ data: previo, error: null }, ...pagos]],
    ['restaurants', [{ data: { name: 'Café Ana', slug: 'cafe-ana', status: estado }, error: null }]],
    ['invoices', [{ data: cobros, error: null }]],
    ['payment_proofs', [{ data: enRevision, error: null }]],
  ]);
}
const NUEVO = { data: abierto({ checkout_id: null, checkout_url: null }), error: null };
const GUARDADO = { data: { id: PAGO }, error: null };

beforeEach(() => {
  vi.clearAllMocks();
  h.escrito = [];
  h.dueno.mockResolvedValue('u1');
  h.modo.mockReturnValue('vivo');
  h.limite.mockResolvedValue(true);
  h.vencer.mockResolvedValue(undefined);
  h.confirmar.mockResolvedValue('sin-pagar');
  h.crear.mockResolvedValue({ id: 'ch_2', url: 'https://pagar.test/2', importe: 149, moneda: 'GTQ' });
});

describe('pagarEnLinea', () => {
  it('abre una página por todo lo pendiente y guarda cuál es', async () => {
    base({ cobros: [{ id: 'f1', amount: 99.5, currency: 'GTQ' }, { id: 'f2', amount: 49.5, currency: 'GTQ' }], pagos: [
      { data: abierto({ invoice_ids: ['f1', 'f2'], checkout_id: null, checkout_url: null }), error: null }, GUARDADO] });
    expect(await pagarEnLinea(LOCAL)).toEqual({ url: 'https://pagar.test/2' });
    expect(h.crear).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      pagoId: PAGO, importe: 149, moneda: 'GTQ',
      alPagar: `https://ejemplo.test/panel/cafe-ana/suscripcion?pago=${PAGO}`,
      alVolver: 'https://ejemplo.test/panel/cafe-ana/suscripcion',
    }));
    expect(h.escrito.at(-1)).toEqual({ tabla: 'pagos_en_linea', op: 'update', valor: { checkout_id: 'ch_2', checkout_url: 'https://pagar.test/2' } });
  });

  it('en pausa por impago vuelve a Mi cuenta, porque el panel no abre', async () => {
    base({ estado: 'suspended', pagos: [NUEVO, GUARDADO] });
    await pagarEnLinea(LOCAL);
    expect(h.crear.mock.calls[0][0].alVolver).toBe('https://ejemplo.test/mi-cuenta/pagos');
  });

  it('volver a tocar regresa a la misma página', async () => {
    base({ previo: abierto() });
    expect(await pagarEnLinea(LOCAL)).toEqual({ url: 'https://pagar.test/1' });
    expect(h.crear).not.toHaveBeenCalled();
    expect(h.escrito).toEqual([]);
  });

  it.each(['pagado', 'por-revisar'])('si el de antes ya quedó «%s», no se cobra otra vez', async (como) => {
    base({ previo: abierto() });
    h.confirmar.mockResolvedValue(como);
    expect(await pagarEnLinea(LOCAL)).toEqual({ pagado: true });
    expect(h.crear).not.toHaveBeenCalled();
  });

  it('con una transferencia en camino enseña esa, aunque lo pendiente cambie', async () => {
    base({ previo: abierto({ status: 'EN_CAMINO' }), cobros: [{ id: 'f9', amount: 300, currency: 'GTQ' }] });
    h.confirmar.mockResolvedValue('en-proceso');
    expect(await pagarEnLinea(LOCAL)).toEqual({ url: 'https://pagar.test/1' });
    expect(h.vencer).not.toHaveBeenCalled();
  });

  it('si cambió lo que debe, cierra la página vieja y abre otra', async () => {
    base({ previo: abierto({ amount: 99 }), pagos: [{ data: null, error: null }, NUEVO, GUARDADO] });
    expect(await pagarEnLinea(LOCAL)).toEqual({ url: 'https://pagar.test/2' });
    expect(h.vencer).toHaveBeenCalledExactlyOnceWith('ch_1');
    expect(h.escrito[0]).toMatchObject({ op: 'update', valor: { status: 'VENCIDO' } });
  });

  it('una página a punto de caducar se cambia: la transferencia no alcanzaría', async () => {
    base({ previo: abierto({ expires_at: enDias(0.5) }), pagos: [{ data: null, error: null }, NUEVO, GUARDADO] });
    expect(await pagarEnLinea(LOCAL)).toEqual({ url: 'https://pagar.test/2' });
  });

  it('dos pestañas al mismo tiempo terminan en la misma página', async () => {
    base({ pagos: [{ data: null, error: { code: '23505', message: 'duplicado' } }, { data: abierto(), error: null }] });
    expect(await pagarEnLinea(LOCAL)).toEqual({ url: 'https://pagar.test/1' });
    expect(h.crear).not.toHaveBeenCalled();
  });

  it.each([
    ['hay un comprobante en revisión', { enRevision: [{ id: 'c1' }] }, /comprobante/],
    ['no debe nada', { cobros: [] }, /al día/],
    ['debe menos del mínimo', { cobros: [{ id: 'f1', amount: 4, currency: 'GTQ' }] }, /transferencia/],
    ['debe en dos monedas', { cobros: [{ id: 'f1', amount: 99, currency: 'GTQ' }, { id: 'f2', amount: 20, currency: 'USD' }] }, /transferencia/],
  ])('no abre nada si %s', async (_, datos, motivo) => {
    base(datos);
    expect(await pagarEnLinea(LOCAL)).toEqual({ error: expect.stringMatching(motivo) });
    expect(h.crear).not.toHaveBeenCalled();
    expect(h.escrito).toEqual([]);
  });

  it('no entrega una página que cobraría otro monto', async () => {
    base({ pagos: [NUEVO, { data: null, error: null }] });
    h.crear.mockResolvedValue({ id: 'ch_2', url: 'https://pagar.test/2', importe: 14.9, moneda: 'GTQ' });
    expect(await pagarEnLinea(LOCAL)).toHaveProperty('error');
    expect(h.vencer).toHaveBeenCalledWith('ch_2');
  });

  it('si no se pudo guardar cuál es la página, no se la da', async () => {
    base({ pagos: [NUEVO, { data: null, error: { message: 'caída' } }] });
    expect(await pagarEnLinea(LOCAL)).toHaveProperty('error');
  });

  it('avisa a Leogin cuando Recurrente rechaza la cuenta, y al dueño le deja otra salida', async () => {
    base({ pagos: [NUEVO] });
    h.crear.mockRejectedValue(new ErrorRecurrente(422, null));
    expect(await pagarEnLinea(LOCAL)).toEqual({ error: expect.stringMatching(/transfiere directo/) });
    expect(h.avisar).toHaveBeenCalledOnce();
  });

  it('solo el dueño, y solo con la llave puesta', async () => {
    base();
    h.dueno.mockResolvedValueOnce(null);
    expect(await pagarEnLinea(LOCAL)).toEqual({ error: 'No autorizado.' });
    h.modo.mockReturnValueOnce(null);
    expect(await pagarEnLinea(LOCAL)).toHaveProperty('error');
    expect(await pagarEnLinea('x')).toHaveProperty('error');
    expect(h.crear).not.toHaveBeenCalled();
  });
});

describe('comoVaMiPago', () => {
  const fila = { data: { restaurant_id: LOCAL, checkout_id: 'ch_1' }, error: null };

  it('le pregunta a Recurrente y dice cómo va', async () => {
    h.colas = new Map([['pagos_en_linea', [fila]]]);
    h.confirmar.mockResolvedValue('pagado');
    expect(await comoVaMiPago(PAGO)).toBe('pagado');
    expect(h.confirmar).toHaveBeenCalledExactlyOnceWith('ch_1');
  });

  it('reconoce el pago aunque la dirección de regreso traiga algo pegado', async () => {
    h.colas = new Map([['pagos_en_linea', [fila]]]);
    h.confirmar.mockResolvedValue('pagado');
    expect(await comoVaMiPago(`${PAGO}?checkout_id=ch_1`)).toBe('pagado');
  });

  it('a quien no es el dueño no le dice nada', async () => {
    h.colas = new Map([['pagos_en_linea', [fila]]]);
    h.dueno.mockResolvedValue(null);
    expect(await comoVaMiPago(PAGO)).toBe('desconocido');
    expect(h.confirmar).not.toHaveBeenCalled();
  });

  it('sin respuesta de Recurrente no dice que faltó pagar', async () => {
    h.colas = new Map([['pagos_en_linea', [fila]]]);
    h.confirmar.mockRejectedValue(new Error('caído'));
    expect(await comoVaMiPago(PAGO)).toBe('error');
  });
});
