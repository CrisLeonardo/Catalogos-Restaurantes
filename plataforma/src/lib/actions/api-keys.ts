'use server';

/* ============================================================
   API KEYS — Server actions (solo SUPER_ADMIN)
   Crear / listar / revocar llaves que Leogin emite a integradores.
   El secreto en claro se devuelve UNA sola vez al crear.
   ============================================================ */

import { revalidatePath } from 'next/cache';
import { currentSuperAdmin, superAdminConfirmado } from '@/lib/auth/super-admin-guard';
import { logSuper } from '@/lib/super-admin-log';
import { createApiKey, listApiKeys, revokeApiKey, type ApiKeyRow } from '@/lib/api-keys';

export type ApiKeyCreateResult =
  | { error: string; reauth?: true }
  | { ok: true; token: string; row: ApiKeyRow };

export async function createApiKeyAction(
  prev: ApiKeyCreateResult | null,
  formData: FormData,
): Promise<ApiKeyCreateResult> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;

  const name = String(formData.get('name') ?? '').trim().slice(0, 60);
  if (!name) return { error: 'Escribe qué sistema la va a usar.' };
  // Una llave sin local no abre nada: /api/v1/orders la rechaza.
  const { data: local } = await sesion.db.from('restaurants').select('id, name').eq('id', String(formData.get('restaurantId') ?? '')).maybeSingle();
  if (!local) return { error: 'Elige para qué local es.' };

  const scopes = ['orders:write'];
  const res = await createApiKey({ name, scopes, restaurantId: local.id as string, createdBy: sesion.actorId });
  if ('error' in res) return { error: 'No se pudo crear la llave. Inténtalo de nuevo.' };

  // El nombre de la llave; el secreto, nunca.
  await logSuper(sesion, { action: 'llave.crear', targetLabel: name, targetRestaurantId: local.id as string, meta: { llave: res.row.id, permisos: scopes, local: local.name } });
  revalidatePath('/super/ajustes/llaves');
  return { ok: true, token: res.token, row: res.row };
}

export async function revokeApiKeyAction(id: string): Promise<{ error?: string; ok?: boolean; reauth?: true }> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const res = await revokeApiKey(id);
  if (res.error) return { error: 'No se pudo apagar. Inténtalo de nuevo.' };
  await logSuper(sesion, { action: 'llave.revocar', meta: { llave: id } });
  revalidatePath('/super/ajustes/llaves');
  return { ok: true };
}

export async function getApiKeys(): Promise<ApiKeyRow[]> {
  if (!(await currentSuperAdmin())) return [];
  return listApiKeys();
}
