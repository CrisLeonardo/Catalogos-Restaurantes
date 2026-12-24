import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), log: vi.fn(), confirmado: vi.fn(() => true) }));
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(), updateTag: vi.fn(), unstable_cache: (fn: unknown) => fn,
}));
vi.mock('@/lib/auth/super-admin-guard', () => ({
  NO_AUTORIZADO: { error: 'No autorizado.' },
  currentSuperAdmin: async () => ({ db: { from: mocks.from, rpc: mocks.rpc }, actorId: 'super', actorEmail: null }),
  superAdminConfirmado: async () => (mocks.confirmado()
    ? { sesion: { db: { from: mocks.from, rpc: mocks.rpc }, actorId: 'super', actorEmail: null } }
    : { fallo: { error: 'confirma', reauth: true } }),
}));
vi.mock('@/lib/super-admin-log', () => ({ logSuper: mocks.log }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: mocks.from, rpc: mocks.rpc }) }));

import { markInvoicePaid, markInvoiceUnpaid, voidInvoice } from './billing';

const facturaId = '11111111-1111-4111-8111-111111111111';
const restauranteId = '22222222-2222-4222-8222-222222222222';
const leer = vi.fn();
const guardar = vi.fn();
const buscar = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: leer };
const actualizar = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: guardar };
const tabla = { select: vi.fn(), update: vi.fn() };

function pagar(importe: string) {
  const form = new FormData();
  form.set('invoiceId', facturaId);
  form.set('restaurantId', restauranteId);
  form.set('paid_amount', importe);
  form.set('payment_method', 'Transferencia');
  return markInvoicePaid(null, form);
}

beforeEach(() => {
  vi.clearAllMocks();
  leer.mockResolvedValue({ data: { amount: 99 }, error: null });
  guardar.mockResolvedValue({ data: { id: facturaId }, error: null });
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  tabla.select.mockReturnValue(buscar);
  tabla.update.mockReturnValue(actualizar);
  mocks.from.mockReturnValue(tabla);
});

describe('registro de un pago comercial', () => {
  it.each(['10', '', '0', '99.001'])('mantiene el cobro pendiente con un monto insuficiente o inválido (%s)', async (importe) => {
    expect(await pagar(importe)).toHaveProperty('error');
    expect(tabla.update).not.toHaveBeenCalled();
  });

  it('registra el total solo sobre el cobro pendiente del restaurante', async () => {
    expect(await pagar('99.00')).toEqual({ ok: true, msg: 'Pago registrado.' });
    expect(tabla.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'PAID', paid_amount: 99 }));
    expect(actualizar.eq.mock.calls).toEqual([
      ['id', facturaId], ['restaurant_id', restauranteId], ['status', 'PENDING'], ['amount', 99],
    ]);
    expect(mocks.rpc).toHaveBeenCalledWith('leogin_sync_restaurant_status', { p_restaurant_id: restauranteId });
  });

  it('evita confirmar el pago si otra sesión cambió el cobro', async () => {
    guardar.mockResolvedValue({ data: null, error: null });
    expect(await pagar('99')).toEqual({ error: 'El cobro cambió. Actualiza la página antes de registrar el pago.' });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe('corregir un cobro', () => {
  function corregir(accion: typeof voidInvoice, motivo: string) {
    const form = new FormData();
    form.set('invoiceId', facturaId);
    form.set('restaurantId', restauranteId);
    form.set('motivo', motivo);
    return accion(null, form);
  }

  it('no anula sin motivo ni sin confirmar quién es', async () => {
    expect(await corregir(voidInvoice, ' a ')).toHaveProperty('error');
    mocks.confirmado.mockReturnValueOnce(false);
    expect(await corregir(voidInvoice, 'Cobro repetido')).toHaveProperty('reauth', true);
    expect(tabla.update).not.toHaveBeenCalled();
  });

  it('anula solo el cobro pendiente de ese local, con motivo y nota', async () => {
    guardar.mockResolvedValue({ data: { description: 'Mensualidad', amount: 99 }, error: null });
    expect(await corregir(voidInvoice, 'Cobro repetido')).toEqual({ ok: true, msg: 'Cobro anulado.' });
    expect(tabla.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'CANCELLED', anulado_motivo: 'Cobro repetido', anulado_por: 'super' }));
    expect(actualizar.eq.mock.calls).toEqual([['id', facturaId], ['restaurant_id', restauranteId], ['status', 'PENDING']]);
    expect(mocks.log).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'cobro.anular' }));
  });

  it('deshacer un pago guarda en la bitácora cómo estaba pagado', async () => {
    const antes = { paid_amount: 99, payment_method: 'Transferencia' };
    leer.mockResolvedValue({ data: antes, error: null });
    expect(await corregir(markInvoiceUnpaid, 'Era de otro local')).toHaveProperty('ok', true);
    expect(actualizar.eq.mock.calls).toEqual([['id', facturaId], ['restaurant_id', restauranteId], ['status', 'PAID']]);
    expect(mocks.log).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'cobro.reabrir', meta: expect.objectContaining({ antes, motivo: 'Era de otro local' }) }));
  });
});
