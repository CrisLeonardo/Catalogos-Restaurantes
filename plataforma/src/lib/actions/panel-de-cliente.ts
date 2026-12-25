'use server';

/* Entrar al panel de un cliente, poder cambiar algo y salir. Cada paso deja
   su nota en la bitácora del super admin y en ningún otro sitio. */

import { headers } from 'next/headers';
import { currentSuperAdmin, NO_AUTORIZADO, superAdminConfirmado } from '@/lib/auth/super-admin-guard';
import { escribirPase, leerPase } from '@/lib/auth/pase-panel';
import { logSuper } from '@/lib/super-admin-log';
import { panelPath } from '@/lib/tenant';

/** `url` se abre con una navegación completa: ver AuthState en actions/auth.ts. */
export type EntradaState = { url: string } | { error: string; reauth?: true };

export async function entrarAlPanel(restaurantId: string): Promise<EntradaState> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  const { data: r } = await sesion.db.from('restaurants').select('id, slug, name').eq('id', restaurantId).maybeSingle();
  if (!r) return { error: 'Ese local ya no existe.' };
  await escribirPase({ usuario: sesion.actorId, restaurante: r.id as string, slug: r.slug as string, modo: 'ver' });
  await logSuper(sesion, { action: 'panel.entrar', targetRestaurantId: r.id as string, targetLabel: r.name as string });
  return { url: panelPath(r.slug as string) };
}

export async function permitirCambios(): Promise<{ ok: true } | { error: string; reauth?: true }> {
  const r = await superAdminConfirmado();
  if ('fallo' in r) return r.fallo;
  const pase = await leerPase(r.sesion.actorId);
  if (!pase) return { error: 'La entrada venció. Vuelve a entrar desde la ficha del cliente.' };
  await escribirPase({ ...pase, modo: 'cambios' });
  await logSuper(r.sesion, { action: 'panel.cambios', targetRestaurantId: pase.restaurante });
  return { ok: true };
}

export async function salirDelPanel(): Promise<{ url: string }> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return { url: '/super' };
  const pase = await leerPase(sesion.actorId);
  const slug = (await headers()).get('x-tenant-slug') ?? '';
  await escribirPase({ usuario: sesion.actorId, restaurante: pase?.restaurante ?? '', slug: pase?.slug ?? slug, modo: 'fuera' });
  if (pase) await logSuper(sesion, { action: 'panel.salir', targetRestaurantId: pase.restaurante });
  return { url: pase ? `/super/restaurantes/${pase.restaurante}` : '/super' };
}
