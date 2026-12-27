import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Aceptar una invitación con contraseña es entrar: arranca el reloj de
   inactividad. Sin eso, la marca vencida de la última visita devolvía a la
   persona al login justo después de aceptar. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const CORREO = 'ana@ejemplo.test';

const writeSessionActivity = vi.fn();
const borrarMarcaDePin = vi.fn();
const signInWithPassword = vi.fn();
let abierta: { id: string; email: string } | null;
let cuentas: { id: string; email: string }[];

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => true, clientIp: () => '127.0.0.1' }));
vi.mock('@/lib/auth/personal', () => ({ ownerCtx: vi.fn() }));
vi.mock('@/lib/cupo-usuarios', () => ({ verificarCupo: async () => null }));
vi.mock('@/lib/activity', () => ({ logActivity: vi.fn() }));
vi.mock('@/lib/auth/session-activity', () => ({ writeSessionActivity: (...a: unknown[]) => writeSessionActivity(...a) }));
vi.mock('@/lib/auth/operator-session', () => ({ borrarMarcaDePin: () => borrarMarcaDePin() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: abierta } }),
      signInWithPassword: (...a: unknown[]) => signInWithPassword(...a),
    },
  }),
}));

const filas: Record<string, unknown> = {
  restaurant_invitations: {
    restaurant_id: 'r1', email: CORREO, role: 'STAFF', permissions: ['pedidos'],
    expires_at: '2999-01-01T00:00:00Z', accepted_at: null,
  },
  restaurants: { name: 'Rincón 502', slug: 'rincon502' },
  profiles: { id: YO, restaurant_id: 'r1' },
};
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (tabla: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'is', 'update', 'insert', 'upsert']) q[m] = () => q;
      q.maybeSingle = async () => ({ data: filas[tabla], error: null });
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(ok);
      return q;
    },
    auth: {
      admin: {
        listUsers: async () => ({ data: { users: cuentas }, error: null }),
        createUser: async () => ({ data: { user: { id: YO } }, error: null }),
      },
    },
  }),
}));

const aceptar = async () => {
  const { acceptInvitation } = await import('./invitations');
  const f = new FormData();
  f.set('token', 'x'.repeat(40));
  f.set('password', 'clave-de-prueba');
  return acceptInvitation(null, f);
};

beforeEach(() => {
  vi.clearAllMocks();
  abierta = null;
  cuentas = [{ id: YO, email: CORREO }];
  signInWithPassword.mockResolvedValue({ error: null });
});

describe('acceptInvitation y el reloj de inactividad', () => {
  it('con su cuenta de siempre, arranca de nuevo', async () => {
    expect(await aceptar()).toHaveProperty('url');
    expect(writeSessionActivity).toHaveBeenCalledWith(YO);
    expect(borrarMarcaDePin).toHaveBeenCalled();
  });

  it('con una cuenta recién creada, también', async () => {
    cuentas = [];
    expect(await aceptar()).toHaveProperty('url');
    expect(writeSessionActivity).toHaveBeenCalledWith(YO);
  });

  it('con la contraseña equivocada, no', async () => {
    signInWithPassword.mockResolvedValue({ error: { message: 'no' } });
    expect(await aceptar()).toHaveProperty('error');
    expect(writeSessionActivity).not.toHaveBeenCalled();
  });

  it('con una sesión que ya estaba abierta, no la revive: no escribió su contraseña', async () => {
    abierta = { id: YO, email: CORREO };
    expect(await aceptar()).toHaveProperty('url');
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(writeSessionActivity).not.toHaveBeenCalled();
  });
});
