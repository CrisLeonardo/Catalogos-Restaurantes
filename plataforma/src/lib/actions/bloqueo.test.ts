import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Desbloquear y encender el bloqueo. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const LOCAL = '22222222-2222-2222-2222-222222222222';

type Fila = Record<string, unknown>;
const tablas: Record<string, Fila[]> = {};
let autorizado = true;
let bloqueada = false;
const abrir = vi.fn();
const cerrar = vi.fn();
const guardarMinutos = vi.fn();

const db = {
  from(tabla: string) {
    const filtros: [string, string, unknown][] = [];
    let cambio: Fila | null = null;
    const filas = () => (tablas[tabla] ?? []).filter((f) => filtros.every(([op, c, v]) => (op === 'eq' && f[c] === v)));
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => { filtros.push(['eq', c, v]); return q; },
      update: (c: Fila) => { cambio = c; return q; },
      upsert: async (f: Fila) => { tablas[tabla] = [...(tablas[tabla] ?? []).filter((x) => x.user_id !== f.user_id), f]; return { error: null }; },
      maybeSingle: async () => ({ data: filas()[0] ?? null, error: null }),
      then(resolve: (v: { error: null }) => void) {
        if (cambio) filas().forEach((f) => Object.assign(f, cambio));
        resolve({ error: null });
      },
    };
    return q;
  },
};

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: YO } } }) } }),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => db }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true, clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/auth/personal', () => ({ ownerCtx: async () => (autorizado ? { db, userId: YO, restaurantId: LOCAL } : null) }));
vi.mock('@/lib/auth/bloqueo', () => ({
  abrirPantalla: abrir, cerrarPantalla: cerrar, guardarMinutos,
  bloqueoDe: async () => ({ minutos: 5, bloqueada }),
}));
vi.mock('@/lib/actions/staff-pin', () => ({ listStaffForPin: async () => [] }));

const acciones = await import('./bloqueo');
const { hashPin, verifyPin } = await import('@/lib/staff-pin-crypto');

async function conPin(tabla: 'staff_pins' | 'pins_de_bloqueo', pin: string) {
  const columna = tabla === 'staff_pins' ? 'profile_id' : 'user_id';
  tablas[tabla] = [{ [columna]: YO, pin_salt: 'sal', pin_hash: await hashPin(pin, 'sal'), failed_attempts: 0, locked_until: null }];
}

beforeEach(() => {
  for (const k of Object.keys(tablas)) delete tablas[k];
  autorizado = true;
  bloqueada = false;
  vi.clearAllMocks();
});

describe('desbloquear', () => {
  it.each(['staff_pins', 'pins_de_bloqueo'] as const)('con el PIN de %s abre la pantalla', async (tabla) => {
    await conPin(tabla, '4826');
    expect(await acciones.desbloquear('4826')).toEqual({ ok: true });
    expect(abrir).toHaveBeenCalledWith(YO);
  });

  it('con otro PIN no abre, y al quinto intento frena aunque después acierte', async () => {
    await conPin('pins_de_bloqueo', '4826');
    for (let i = 0; i < 4; i++) expect(await acciones.desbloquear('0001')).toEqual({ error: 'PIN incorrecto.' });
    expect(await acciones.desbloquear('0001')).toEqual({ error: 'Demasiados intentos fallidos. Espera unos minutos.' });
    expect(await acciones.desbloquear('4826')).toEqual({ error: 'Demasiados intentos fallidos. Espera unos minutos.' });
    expect(abrir).not.toHaveBeenCalled();
  });

  it('sin PIN lo dice', async () => {
    expect(await acciones.desbloquear('4826')).toEqual({ error: 'No tienes PIN. Entra otra vez con tu cuenta.' });
  });
});

describe('encender el bloqueo', () => {
  const guardar = (minutos: number, pin?: string) => acciones.guardarBloqueo({ restaurantId: LOCAL, minutos, pin });

  it('quien no tiene PIN lo crea antes; el que crea queda cifrado', async () => {
    expect(await guardar(5)).toEqual({ faltaPin: true });
    expect(guardarMinutos).not.toHaveBeenCalled();
    expect(await guardar(5, '4826')).toEqual({ ok: true });
    const fila = tablas.pins_de_bloqueo[0];
    expect(fila.pin_hash).not.toBe('4826');
    expect(await verifyPin('4826', fila.pin_salt as string, fila.pin_hash as string)).toBe(true);
    expect(guardarMinutos).toHaveBeenCalledWith(5);
    expect(abrir).toHaveBeenCalledWith(YO, 5);
  });

  it('no acepta un PIN fácil ni un tiempo que no se ofrece', async () => {
    expect(await guardar(5, '1234')).toEqual({ error: 'Ese PIN se adivina fácil. Elige otro.' });
    expect(await guardar(7, '4826')).toEqual({ error: 'Elige uno de los tiempos.' });
    expect(guardarMinutos).not.toHaveBeenCalled();
  });

  it('quien entra con PIN del equipo no crea otro aquí', async () => {
    await conPin('staff_pins', '4826');
    expect(await guardar(15)).toEqual({ ok: true });
    expect(await guardar(15, '9137')).toHaveProperty('error');
    expect(tablas.pins_de_bloqueo).toBeUndefined();
  });

  it('«Nunca» quita la marca', async () => {
    expect(await guardar(0)).toEqual({ ok: true });
    expect(cerrar).toHaveBeenCalled();
  });

  it('con la pantalla bloqueada no se puede apagar', async () => {
    bloqueada = true;
    expect(await guardar(0)).toHaveProperty('error');
    expect(guardarMinutos).not.toHaveBeenCalled();
  });

  it('quien no lleva al equipo no lo cambia', async () => {
    autorizado = false;
    expect(await guardar(0)).toEqual({ error: 'No autorizado.' });
  });
});
