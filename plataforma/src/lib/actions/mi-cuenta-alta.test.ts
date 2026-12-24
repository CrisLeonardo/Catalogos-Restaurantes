import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn(), precio: vi.fn(), pricing: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'dueño', email: 'qa@example.com' } } }) } }),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: mocks.from, rpc: mocks.precio }) }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true }));
vi.mock('@/lib/db/membership', () => ({ getMyMemberships: async () => [] }));
vi.mock('@/lib/db/billing', () => ({ getPricingSettings: mocks.pricing }));
vi.mock('@/lib/db/prueba-del-dueno', () => ({ motivoSinPrueba: async () => null }));
vi.mock('@/lib/analytics-server', () => ({ registrarEvento: async () => {} }));
vi.mock('@/lib/slug', () => ({ slugify: () => 'cafe-de-prueba', validateSlug: () => null, uniqueSlug: async () => 'cafe-de-prueba' }));

import { createAnotherRestaurant } from './mi-cuenta';

const id = '11111111-1111-4111-8111-111111111111';
const ok = { error: null };
const fallo = { error: { message: 'fallo de prueba' } };
const tema = vi.fn();
const cobro = vi.fn();
const eliminar = vi.fn();
const membresia = vi.fn();
const nuevo = vi.fn();

function alta(plan = 'ESTANDAR') {
  const form = new FormData();
  form.set('name', 'Café de prueba');
  form.set('plan_code', plan);
  return createAnotherRestaurant(null, form);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  tema.mockResolvedValue(ok);
  cobro.mockResolvedValue(ok);
  eliminar.mockResolvedValue(ok);
  membresia.mockResolvedValue(ok);
  mocks.precio.mockResolvedValue(ok);
  mocks.pricing.mockResolvedValue({ trialDays: 0 });
  const tablas: Record<string, object> = {
    profiles: { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) },
    restaurants: {
      insert: (fila: unknown) => { nuevo(fila); return { select: () => ({ single: async () => ({ data: { id }, error: null }) }) }; },
      delete: () => ({ eq: eliminar }),
    },
    restaurant_themes: { insert: tema },
    restaurant_billing: { insert: cobro },
    restaurant_members: { insert: membresia },
  };
  mocks.from.mockImplementation((tabla: string) => tablas[tabla]);
});

afterEach(() => vi.restoreAllMocks());

describe('alta comercial', () => {
  it('rechaza un plan desconocido o pausado antes de crear o facturar el local', async () => {
    expect(await alta('DESCONOCIDO')).toEqual({ error: 'Elige un plan válido para tu restaurante.' });
    expect(await alta('PRO')).toEqual({ error: 'Elige un plan válido para tu restaurante.' });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each([['tema', tema], ['facturación', cobro], ['precio', mocks.precio]])('revierte el alta si falla %s', async (_, operacion) => {
    operacion.mockResolvedValue(fallo);
    expect(await alta()).toEqual({ error: 'No se pudo terminar de crear el restaurante. Inténtalo de nuevo.' });
    expect(eliminar).toHaveBeenCalledWith('id', id);
    expect(membresia).not.toHaveBeenCalled();
  });

  it('asigna la membresía después de configurar la mensualidad', async () => {
    expect(await alta()).toEqual({ url: '/panel/cafe-de-prueba?welcome=1' });
    expect(cobro).toHaveBeenCalledWith(expect.objectContaining({ restaurant_id: id, active: true, auto_price: true }));
    expect(mocks.precio).toHaveBeenCalledWith('leogin_apply_auto_price', { p_restaurant_id: id });
    expect(mocks.precio.mock.invocationCallOrder[0]).toBeLessThan(membresia.mock.invocationCallOrder[0]);
    expect(eliminar).not.toHaveBeenCalled();
  });

  /* Migración 222: el alta dice «tu primer cobro vence hoy» y así nace. */
  it('un plan de pago abre su primer cobro; Básico no, y si falla el alta sigue', async () => {
    const abrir = ['leogin_abrir_cobro_al_contratar', { p_restaurante: id, p_antes: 0 }];
    await alta('BASICO');
    expect(mocks.precio).not.toHaveBeenCalledWith(...abrir);
    mocks.precio.mockImplementation(async (rpc: string) => rpc === abrir[0] ? fallo : { data: null, error: null });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await alta('EN_LINEA')).toEqual({ url: '/panel/cafe-de-prueba?welcome=1' });
    expect(mocks.precio).toHaveBeenCalledWith(...abrir);
    expect(eliminar).not.toHaveBeenCalled();
  });

  /* Auditoría 28-nov, ONB-01 y MES-03. */
  it('con pedidos nace con horario y sin paso de limpieza; uno mal formado se rechaza', async () => {
    await alta();
    expect(nuevo).toHaveBeenCalledWith(expect.objectContaining({ hours: expect.objectContaining({ 1: [['11:00', '21:00']], 6: [['11:00', '21:00']] }) }));
    expect(nuevo.mock.calls[0][0].hours).not.toHaveProperty('0');
    expect(tema).toHaveBeenCalledWith(expect.objectContaining({ config: expect.objectContaining({ pasoLimpieza: false }) }));

    const form = new FormData();
    form.set('name', 'Café de prueba');
    form.set('plan_code', 'ESTANDAR');
    form.set('horario', JSON.stringify({ dias: [], abre: '11:00', cierra: '21:00' }));
    expect(await createAnotherRestaurant(null, form)).toEqual({ error: 'Elige al menos un día que abras.' });
  });

  it('Básico (solo la carta) nace sin horario', async () => {
    await alta('BASICO');
    expect(nuevo.mock.calls[0][0]).not.toHaveProperty('hours');
  });

  it.each([['EN_LINEA', 5], ['ESTANDAR', 10], ['PREMIUM', 20]])('da de alta %s con prueba y mesas según su plan', async (plan, mesas) => {
    mocks.pricing.mockResolvedValue({ trialDays: 14 });
    expect(await alta(plan)).toEqual({ url: '/panel/cafe-de-prueba?welcome=1' });
    expect(nuevo).toHaveBeenCalledWith(expect.objectContaining({ plan_actual: plan }));
    expect(tema).toHaveBeenCalledWith(expect.objectContaining({ config: expect.objectContaining({ dineInTableCount: mesas }) }));
    expect(cobro).toHaveBeenCalledWith(expect.objectContaining({ active: false, trial_plan: plan }));
    const config = cobro.mock.calls[0][0];
    expect(Date.parse(config.trial_ends_at) - Date.parse(config.trial_started_at)).toBe(14 * 86_400_000);
  });
});
