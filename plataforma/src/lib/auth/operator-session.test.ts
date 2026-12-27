import { beforeEach, describe, expect, it, vi } from 'vitest';

/* En distleogin.com la marca se escribe para todo el dominio. Borrarla sin
   decir el dominio no la borraba, y a quien tiene PIN y contraseña lo dejaba
   fuera al entrar con la contraseña. */

const escrito: { nombre: string; valor: string; o: Record<string, unknown> }[] = [];
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({ set: (nombre: string, valor: string, o: Record<string, unknown>) => { escrito.push({ nombre, valor, o }); } }),
  headers: async () => new Headers(),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: vi.fn() }));

beforeEach(() => { escrito.length = 0; vi.resetModules(); });

describe('borrarMarcaDePin', () => {
  it('la borra con el mismo alcance con que se escribió', async () => {
    vi.stubEnv('NEXT_PUBLIC_ROOT_DOMAIN', 'distleogin.com');
    const { borrarMarcaDePin, writeOperatorCookie, OPERATOR_COOKIE } = await import('./operator-session');
    await writeOperatorCookie('6909289b-900e-4985-af40-dfa60cde50b2');
    await borrarMarcaDePin();
    const [puesta, borrada] = escrito;
    expect(borrada).toMatchObject({ nombre: OPERATOR_COOKIE, valor: '' });
    expect(puesta.o.domain).toBe('.distleogin.com');
    expect(borrada.o).toEqual({ ...puesta.o, maxAge: 0 });
    vi.unstubAllEnvs();
  });
});
