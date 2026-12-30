import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const h = vi.hoisted(() => ({ hay: vi.fn(() => false) }));
vi.mock('@/lib/email', () => ({ emailEnabled: h.hay, sendEmail: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: vi.fn() }));

import { recuperacionAutomatica } from './recovery-email';
import { INTENCIONES } from '@/lib/ayuda/intenciones';

afterEach(() => { vi.unstubAllEnvs(); h.hay.mockReturnValue(false); });

describe('recuperar la contraseña', () => {
  it('sigue por WhatsApp aunque se conecte un proveedor de correo', () => {
    h.hay.mockReturnValue(true);
    vi.stubEnv('AUTH_RECOVERY_VIA_SUPABASE', '1');
    vi.stubEnv('RECUPERAR_POR_CORREO', '');
    expect(recuperacionAutomatica()).toBe(false);
  });

  it('solo pasa al correo si se pide y hay con qué enviarlo', () => {
    vi.stubEnv('AUTH_RECOVERY_VIA_SUPABASE', '');
    vi.stubEnv('RECUPERAR_POR_CORREO', '1');
    expect(recuperacionAutomatica()).toBe(false);
    h.hay.mockReturnValue(true);
    expect(recuperacionAutomatica()).toBe(true);
  });

  it('la ayuda no promete un correo que no llega', () => {
    const r = INTENCIONES.find((i) => i.id === 'no-puedo-entrar')!.respuesta;
    expect(r).toContain('WhatsApp');
    expect(r).not.toContain('enlace a tu correo');
  });
});
