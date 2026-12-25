import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ user: { id: 'u1', email: 'yo@ejemplo.test' } as unknown, rol: 'SUPER_ADMIN', quieta: false, reciente: true, cerrada: false }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  getStaffUser: async () => ({ data: { user: m.user } }),
  createClient: async () => ({ from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { role: m.rol } }) }) }) }) }),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ servicio: true }) }));
vi.mock('@/lib/auth/session-activity', () => ({ leerActividad: async () => 'x', isSessionStale: () => m.quieta }));
vi.mock('@/lib/auth/puerta-del-super', () => ({ puertaCerrada: async () => m.cerrada }));
vi.mock('@/lib/auth/reauth', () => ({ identidadReciente: async () => m.reciente }));

import { currentSuperAdmin, superAdminConfirmado } from './super-admin-guard';

beforeEach(() => Object.assign(m, { user: { id: 'u1', email: 'yo@ejemplo.test' }, rol: 'SUPER_ADMIN', quieta: false, reciente: true, cerrada: false }));

describe('candado del super admin', () => {
  it('deja pasar solo a un super admin con la sesión viva', async () => {
    expect(await currentSuperAdmin()).toMatchObject({ actorId: 'u1' });
    m.rol = 'RESTAURANT_OWNER';
    expect(await currentSuperAdmin()).toBeNull();
  });

  it('una sesión quieta más de media hora no puede hacer nada, aunque la pantalla siga abierta', async () => {
    m.quieta = true;
    expect(await currentSuperAdmin()).toBeNull();
    expect(await superAdminConfirmado()).toHaveProperty('fallo.error');
  });

  it('con la puerta del dominio público cerrada, desde ahí no se hace nada', async () => {
    m.cerrada = true;
    expect(await currentSuperAdmin()).toBeNull();
  });

  it('lo delicado exige haber confirmado quién es hace poco', async () => {
    m.reciente = false;
    expect(await superAdminConfirmado()).toHaveProperty('fallo.reauth', true);
    m.reciente = true;
    expect(await superAdminConfirmado()).toHaveProperty('sesion.actorId', 'u1');
  });
});
