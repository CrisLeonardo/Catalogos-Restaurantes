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

  const name = String(formData.get('name') ?? '').trim();
  if (!name) return { error: 'Ponle un nombre a la llave.' };

  const scopesRaw = String(formData.get('scopes') ?? '').trim();
  const scopes = scopesRaw ? scopesRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const live = String(formData.get('live') ?? 'true') !== 'false';

  const res = await createApiKey({ name, scopes, live, createdBy: sesion.actorId });
  if ('error' in res) return { error: res.error };

  // El nombre de la llave; el secreto, nunca.
  await logSuper(sesion, { action: 'llave.crear', targetLabel: name, meta: { llave: res.row.id, permisos: scopes, de_prueba: !live } });
  revalidatePath('/super/configuracion');
  return { ok: true, token: res.token, row: res.row };
}

export async function revokeApiKeyAction(id: string): Promise<{ error?: string; ok?: boolean; reauth?: true }> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const res = await revokeApiKey(id);
  if (res.error) return { error: res.error };
  await logSuper(sesion, { action: 'llave.revocar', meta: { llave: id } });
  revalidatePath('/super/configuracion');
  return { ok: true };
}

export async function getApiKeys(): Promise<ApiKeyRow[]> {
  if (!(await currentSuperAdmin())) return [];
  return listApiKeys();
}
