import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Cerrar sesión en los otros aparatos: se van sus sesiones y sus avisos, no
   los de este; y no se puede desde una pantalla bloqueada. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const borrados: [string, string, string, unknown][] = [];
let bloqueada = false;
const signOut = vi.fn(async () => ({ error: null }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: YO } } }), signOut } }),
}));
vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from(tabla: string) {
      let borrar = false;
      const q = {
        select: () => q,
        delete: () => { borrar = true; return q; },
        eq: (c: string, v: unknown) => { if (borrar) borrados.push([tabla, 'eq', c, v]); return q; },
        neq: (c: string, v: unknown) => { borrados.push([tabla, 'neq', c, v]); return q; },
        maybeSingle: async () => ({ data: null }),
        then: (ok: (v: { error: null }) => void) => ok({ error: null }),
      };
      return q;
    },
  }),
}));
vi.mock('@/lib/activity', () => ({ logActivity: vi.fn() }));
vi.mock('@/lib/auth/bloqueo', () => ({ bloqueoDe: async () => ({ minutos: 5, bloqueada }) }));

const { cerrarOtrasSesiones } = await import('./otros-aparatos');

beforeEach(() => { borrados.length = 0; bloqueada = false; vi.clearAllMocks(); });

describe('cerrar sesión en otros aparatos', () => {
  it('cierra las demás sesiones y quita sus avisos, no los de este', async () => {
    expect(await cerrarOtrasSesiones('https://push.test/este')).toEqual({ ok: true });
    expect(signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(borrados).toEqual([
      ['push_subscriptions', 'eq', 'user_id', YO],
      ['push_subscriptions', 'neq', 'endpoint', 'https://push.test/este'],
    ]);
  });

  it('no se puede desde una pantalla bloqueada', async () => {
    bloqueada = true;
    expect(await cerrarOtrasSesiones(null)).toHaveProperty('error');
    expect(signOut).not.toHaveBeenCalled();
  });
});
