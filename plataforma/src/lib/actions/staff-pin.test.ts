import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Entrar con PIN desde cualquier teléfono (2026-12-27): quién sale en
   «¿Quién eres?», qué aparato refresca su registro y cuál solo recuerda a
   quién entró. */

const LOCAL = '11111111-1111-4111-8111-111111111111';
const CARLOS = '6909289b-900e-4985-af40-dfa60cde50b2';
const PIN_DE_PRUEBA = '4827';

const estado = { confiable: false, candado: false, uso: null as string | null };
const rememberDevice = vi.fn();
const recordarPersona = vi.fn();
/** Lo que este teléfono recuerda, y las claves de límite que se agotaron. */
let telefono: { restaurantId: string; profileId: string; compartido: boolean } | null = null;
const agotadas: string[] = [];
const limites: string[] = [];
const logActivity = vi.fn();
const writeSessionActivity = vi.fn();
const cerrarSesionesDe = vi.fn();
vi.mock('@/lib/cerrar-sesiones', () => ({ cerrarSesionesDe: (_db: unknown, id: string) => cerrarSesionesDe(id) }));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-tenant-slug': 'rincon502' }) }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({
  rateLimit: async (clave: string) => { limites.push(clave); return !agotadas.some((a) => clave.startsWith(a)); },
  clientIp: () => '127.0.0.1',
}));
vi.mock('@/lib/activity', () => ({ logActivity: (...a: unknown[]) => logActivity(...a) }));
vi.mock('@/lib/auth/access-log', () => ({ logPanelAccess: vi.fn() }));
vi.mock('@/lib/auth/destination', () => ({ resolveStaffDestination: async () => '/panel/rincon502' }));
vi.mock('@/lib/auth/operator-session', () => ({ writeOperatorCookie: vi.fn() }));
vi.mock('@/lib/auth/session-activity', () => ({ writeSessionActivity: (...a: unknown[]) => writeSessionActivity(...a) }));
const ctx = { db: null as unknown, restaurantId: LOCAL, userId: 'quien-manda', as: 'OWNER', ownPermissions: null as string[] | null };
vi.mock('@/lib/auth/personal', () => ({ ownerCtx: async () => ctx, assertStaffOfRestaurant: async () => true }));
vi.mock('@/lib/auth/mi-telefono', () => ({
  leerPersona: async () => telefono,
  recordarPersona: (...a: unknown[]) => recordarPersona(...a),
}));
vi.mock('@/lib/db/aparato', () => ({ getEsteAparato: async () => ({ uso: estado.uso, nombre: null }) }));
vi.mock('@/lib/auth/trusted-device', () => ({
  readDeviceId: async () => 'aparato-1',
  rememberDevice: (...a: unknown[]) => rememberDevice(...a),
  getPinAccess: async () => ({ trusted: estado.confiable, requiresTrusted: estado.candado, allowed: estado.confiable || !estado.candado }),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { verifyOtp: async () => ({ error: null }) } }) }));

const guardados: Record<string, unknown>[] = [];
const tablas: Record<string, { fila: unknown; filas: unknown[] }> = {};
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    auth: { admin: {
      getUserById: async () => ({ data: { user: { email: 'staff-prueba@staff.leogin.internal' } } }),
      generateLink: async () => ({ data: { properties: { hashed_token: 'x' } }, error: null }),
    } },
    from: (t: string) => {
      const q: Record<string, unknown> = {
        maybeSingle: async () => ({ data: tablas[t].fila }),
        single: async () => ({ data: tablas[t].fila }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: tablas[t].filas, error: null }).then(ok),
      };
      for (const m of ['select', 'eq', 'update', 'delete']) q[m] = () => q;
      q.upsert = async (fila: Record<string, unknown>) => { guardados.push(fila); return { error: null }; };
      return q;
    },
  }),
}));

const { verifyStaffPin, listStaffForPin, setStaffPin, clearStaffPin } = await import('./staff-pin');
const { hashPin, newPinSalt, verifyPin } = await import('@/lib/staff-pin-crypto');
const { createServiceClient } = await import('@/lib/supabase/service');

const sal = newPinSalt();
const huella = await hashPin(PIN_DE_PRUEBA, sal);

function entrar(campos: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ restaurantId: LOCAL, pin: PIN_DE_PRUEBA, ...campos })) f.set(k, v);
  return verifyStaffPin(null, f);
}

beforeEach(() => {
  vi.clearAllMocks();
  guardados.length = 0;
  telefono = null;
  agotadas.length = 0;
  limites.length = 0;
  Object.assign(ctx, { db: createServiceClient(), as: 'OWNER', ownPermissions: null });
  Object.assign(estado, { confiable: false, candado: false, uso: null });
  tablas.staff_pins = {
    fila: { pin_hash: huella, pin_salt: sal, failed_attempts: 0, locked_until: null },
    filas: [
      { profile_id: CARLOS, profiles: { full_name: 'Carlos Méndez', permissions: ['mesero', 'caja.cobrar'] } },
      { profile_id: 'otra', profiles: { full_name: 'Ana Ruiz', permissions: ['cocina'] } },
    ],
  };
  tablas.profiles = { fila: { id: CARLOS, role: 'RESTAURANT_STAFF', restaurant_id: LOCAL, permissions: ['mesero'], full_name: 'Carlos Méndez' }, filas: [] };
  tablas.restaurant_members = { fila: null, filas: [{ user_id: CARLOS, puesto: 'mesero', permissions: ['mesero', 'caja.cobrar'] }] };
});

describe('entrar con PIN', () => {
  it('desde un teléfono: entra, lo recuerda y NO lo vuelve aparato del local', async () => {
    expect(await entrar({ profileId: CARLOS })).toEqual({ url: '/panel/rincon502' });
    expect(recordarPersona).toHaveBeenCalledWith(LOCAL, CARLOS);
    expect(rememberDevice).not.toHaveBeenCalled();
    // El teléfono se anota antes de decidir cuánto dura la sesión.
    expect(writeSessionActivity.mock.invocationCallOrder[0]).toBeGreaterThan(recordarPersona.mock.invocationCallOrder[0]);
  });

  it('en una tablet ya registrada: solo refresca su visita, sin recordar a nadie', async () => {
    estado.confiable = true;
    await entrar({ profileId: CARLOS });
    expect(rememberDevice).toHaveBeenCalledWith({ restaurantId: LOCAL, deviceId: 'aparato-1' });
    expect(recordarPersona).not.toHaveBeenCalled();
  });

  it('con un PIN malo no recuerda el teléfono', async () => {
    expect(await entrar({ profileId: CARLOS, pin: '1111' })).toHaveProperty('error');
    expect(rememberDevice).not.toHaveBeenCalled();
    expect(recordarPersona).not.toHaveBeenCalled();
  });

  it('con el candado puesto, un aparato de fuera no entra', async () => {
    estado.candado = true;
    expect(await entrar({ profileId: CARLOS })).toHaveProperty('error');
    expect(recordarPersona).not.toHaveBeenCalled();
  });

  it('sin decir quién es no hay PIN que probar', async () => {
    expect(await entrar({ nombre: 'carlos' })).toHaveProperty('error');
  });
});

describe('intentos desde teléfonos desconocidos', () => {
  it('se cuentan por persona y, agotados, ni el PIN correcto entra', async () => {
    agotadas.push('pin-fuera:');
    expect(await entrar({ profileId: CARLOS })).toEqual({ error: expect.stringContaining('tablet del local') });
    expect(limites).toContain(`pin-fuera:${LOCAL}:${CARLOS}`);
  });

  it.each([
    ['la tablet del local', () => { estado.confiable = true; }],
    ['su propio teléfono', () => { telefono = { restaurantId: LOCAL, profileId: CARLOS, compartido: false }; }],
    ['un teléfono que comparten varios', () => { telefono = { restaurantId: LOCAL, profileId: 'otra', compartido: true }; }],
  ])('no cuentan en %s', async (_, preparar) => {
    preparar();
    agotadas.push('pin-fuera:');
    expect(await entrar({ profileId: CARLOS })).toHaveProperty('url');
  });

  it('el teléfono de otra persona sigue siendo desconocido para él', async () => {
    telefono = { restaurantId: LOCAL, profileId: 'otra', compartido: false };
    agotadas.push('pin-fuera:');
    expect(await entrar({ profileId: CARLOS })).toHaveProperty('error');
  });
});

describe('la lista «¿Quién eres?»', () => {
  it('sale en cualquier teléfono, en orden y con su puesto', async () => {
    expect((await listStaffForPin(LOCAL)).map((m) => m.full_name)).toEqual(['Ana Ruiz', 'Carlos Méndez']);
  });

  it('con el candado puesto, fuera del local no enseña a nadie', async () => {
    estado.candado = true;
    expect(await listStaffForPin(LOCAL)).toEqual([]);
  });

  it('en Cocina, primero los de cocina', async () => {
    Object.assign(estado, { confiable: true, uso: 'cocina' });
    expect(await listStaffForPin(LOCAL)).toEqual([
      { id: 'otra', full_name: 'Ana Ruiz', puesto: 'Cocina', aqui: true },
      { id: CARLOS, full_name: 'Carlos Méndez', puesto: 'Mesero', aqui: false },
    ]);
  });
});

describe('crear un PIN nuevo', () => {
  function crear() {
    const f = new FormData();
    f.set('restaurantId', LOCAL);
    f.set('userId', CARLOS);
    f.set('pin', '1111'); // lo que mande el navegador no cuenta: lo pone el sistema
    return setStaffPin(null, f);
  }

  it('lo pone el sistema, se guarda cifrado y se devuelve una vez', async () => {
    const r = await crear();
    if (!r || !('pin' in r)) throw new Error('no devolvió el PIN');
    expect(r.pin).toMatch(/^\d{4}$/);
    expect(r.pin).not.toBe('1111');
    expect(JSON.stringify(guardados)).not.toContain(`"${r.pin}"`);
    expect(await verifyPin(r.pin, guardados[0].pin_salt as string, guardados[0].pin_hash as string)).toBe(true);
  });

  it('un encargado no se lo crea a quien hace más que él', async () => {
    tablas.restaurant_members.fila = { permissions: ['mesero', 'caja.devolver'] };
    Object.assign(ctx, { as: 'MANAGER', ownPermissions: ['personal', 'mesero'] });
    expect(await crear()).toHaveProperty('error');
    expect(guardados).toHaveLength(0);
  });

  it('un encargado sí se lo crea a su mesero', async () => {
    tablas.restaurant_members.fila = { permissions: ['mesero'] };
    Object.assign(ctx, { as: 'MANAGER', ownPermissions: ['personal', 'mesero'] });
    expect(await crear()).toHaveProperty('pin');
  });
});

describe('las sesiones abiertas, que ya no vencen solas', () => {
  const formulario = () => {
    const f = new FormData();
    f.set('restaurantId', LOCAL);
    f.set('userId', CARLOS);
    return f;
  };

  it('cambiar un PIN las cierra', async () => {
    tablas.staff_pins.fila = { profile_id: CARLOS };
    cerrarSesionesDe.mockClear();
    await setStaffPin(null, formulario());
    expect(cerrarSesionesDe).toHaveBeenCalledWith(CARLOS);
  });

  it('crear el primero no saca a nadie', async () => {
    tablas.staff_pins.fila = null;
    cerrarSesionesDe.mockClear();
    await setStaffPin(null, formulario());
    expect(cerrarSesionesDe).not.toHaveBeenCalled();
  });

  it('quitar el PIN las cierra', async () => {
    cerrarSesionesDe.mockClear();
    await clearStaffPin(formulario());
    expect(cerrarSesionesDe).toHaveBeenCalledWith(CARLOS);
  });
});
