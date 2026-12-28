'use server';

/* Lo que el control pide mientras lo usas: el buscador, pausar un local,
   reactivarlo y marcarlo como carta de muestra. */

import { revalidatePath, updateTag } from 'next/cache';
import { currentSuperAdmin, NO_AUTORIZADO, superAdminConfirmado } from '@/lib/auth/super-admin-guard';
import { listAccounts } from '@/lib/db/accounts';
import { getControl } from '@/lib/db/control';
import { logSuper } from '@/lib/super-admin-log';
import { quitarAccesoDeMuestra } from '@/lib/super/acceso-muestra';
import { AJUSTES, hrefDeAjuste } from '@/lib/super/ajustes';
import { hashPin, isValidPin, newPinSalt, PIN_LENGTH } from '@/lib/staff-pin-crypto';
import { estadoDe, sinTildes } from '@/lib/super/clientes';
import { clavesDe, enPalabrasLaEtapa, queEs } from '@/lib/super/prospectos';

export type Hallazgo = { tipo: 'Cliente' | 'Muestra' | 'Prospecto' | 'Persona' | 'Ajuste'; icono: string | null; titulo: string; detalle: string; href: string; claves: string };
export type ResultadoControl = { ok: true; aviso: string } | { error: string; reauth?: true };

const UUID = /^[0-9a-f-]{36}$/i;
const claves = (...v: (string | null | undefined)[]) => sinTildes(v.filter(Boolean).join(' '));

/** Todo lo que se puede encontrar. Se pide al abrir el buscador y se filtra en pantalla. */
export async function indiceDelBuscador(): Promise<Hallazgo[]> {
  if (!(await currentSuperAdmin())) return [];
  const [{ clientes, prospectos }, cuentas] = await Promise.all([getControl(), listAccounts()]);
  const plan = (c: (typeof clientes)[number]) => (c.etapa === 'muestra' ? 'Carta de muestra' : `${c.planNombre}. ${estadoDe(c).texto}`);
  return [
    ...clientes.map((c): Hallazgo => ({
      tipo: c.etapa === 'muestra' ? 'Muestra' : 'Cliente', icono: null, titulo: c.nombre, detalle: plan(c),
      href: `/super/restaurantes/${c.id}`, claves: claves(c.nombre, c.slug, c.whatsapp, c.telefono, c.grupo?.nombre),
    })),
    ...prospectos.map((p): Hallazgo => ({
      tipo: 'Prospecto', icono: null, titulo: p.nombre, detalle: [queEs(p), enPalabrasLaEtapa(p.etapa)].filter(Boolean).join('. '),
      href: `/super/ventas?p=${p.id}`, claves: `${clavesDe(p)} ${p.whatsapp ?? ''}`,
    })),
    ...cuentas.rows.filter((p) => !p.esPin).map((p): Hallazgo => ({
      tipo: 'Persona', icono: 'user', titulo: p.fullName || p.email || 'Sin nombre',
      detalle: p.locales.length ? p.locales.map((l) => l.name).join(' y ') : 'Sin restaurante',
      href: `/super/cuentas/${p.id}`, claves: claves(p.fullName, p.email),
    })),
    ...AJUSTES.map((a): Hallazgo => ({
      tipo: 'Ajuste', icono: a.icono, titulo: a.titulo, detalle: a.detalle, href: hrefDeAjuste(a), claves: claves(a.titulo, a.detalle),
    })),
  ];
}

function refrescar(id: string) {
  updateTag(`restaurant:${id}`);
  revalidatePath('/super', 'layout');
}

/**
 * Deja de recibir pedidos. Si ya se le pasó el plazo de pago, es por impago:
 * su carta sigue a la vista y vuelve solo al pagar. Si no, se esconde hasta
 * que tú lo reactives. La regla del plazo la decide la base.
 */
export async function pausarLocal(id: string): Promise<ResultadoControl> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  if (!UUID.test(id)) return { error: 'Local inválido.' };
  const { db } = paso.sesion;
  const { data: local } = await db.from('restaurants').select('name').eq('id', id).maybeSingle();
  if (!local) return { error: 'Ese local ya no existe.' };

  const { data: porImpago, error: plazoErr } = await db.rpc('leogin_fuera_de_plazo', { p_restaurant_id: id });
  if (plazoErr) return { error: 'No se pudo revisar su plazo. Inténtalo de nuevo.' };
  const { error } = porImpago
    ? await db.rpc('leogin_suspender_por_impago', { p_restaurant_id: id })
    : await db.from('restaurants').update({ status: 'suspended' }).eq('id', id);
  if (error) return { error: error.code === 'LGP01' ? error.message : 'No se pudo pausar. Inténtalo de nuevo.' };

  await logSuper(paso.sesion, {
    action: 'restaurante.estado', targetRestaurantId: id, targetLabel: local.name as string,
    meta: { estado: 'suspended', motivo: porImpago ? 'impago' : 'a mano' },
  });
  refrescar(id);
  return { ok: true, aviso: porImpago ? 'Pausado. Vuelve solo cuando pague' : 'Pausado. Su carta ya no se ve' };
}

/** Vuelve a recibir pedidos. Si estaba pausado por impago, no se le pausa solo otra vez. */
export async function reactivarLocal(id: string): Promise<ResultadoControl> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  if (!UUID.test(id)) return { error: 'Local inválido.' };
  const { db } = paso.sesion;
  const { data: local, error } = await db.from('restaurants').update({ status: 'active' }).eq('id', id).select('name').maybeSingle();
  if (error || !local) return { error: 'No se pudo reactivar. Inténtalo de nuevo.' };
  const { data: impago, error: cobroErr } = await db.from('restaurant_billing')
    .update({ suspended_for_nonpayment: false, admin_override_suspend: true })
    .eq('restaurant_id', id).eq('suspended_for_nonpayment', true).select('restaurant_id');
  if (cobroErr) return { error: 'Volvió a recibir pedidos, pero su cobro sigue marcado como impago. Inténtalo de nuevo.' };

  const eraImpago = !!impago?.length;
  await logSuper(paso.sesion, {
    action: 'restaurante.estado', targetRestaurantId: id, targetLabel: local.name as string,
    meta: { estado: 'active', ...(eraImpago ? { suspension_automatica: 'pausada' } : {}) },
  });
  refrescar(id);
  return { ok: true, aviso: eraImpago ? 'Reactivado. Ya no se pausa solo aunque deba' : 'Reactivado' };
}

/** Una carta de muestra no cuenta como cliente, no se le cobra y no sale en buscadores. */
export async function marcarMuestra(id: string, esMuestra: boolean): Promise<ResultadoControl> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;
  if (!UUID.test(id)) return { error: 'Local inválido.' };
  const { data: local, error } = await sesion.db.from('restaurants').update({ es_muestra: esMuestra }).eq('id', id).select('name').maybeSingle();
  if (error || !local) return { error: 'No se pudo guardar. Inténtalo de nuevo.' };
  if (!esMuestra && !(await quitarAccesoDeMuestra(sesion.db, id))) {
    await sesion.db.from('restaurants').update({ es_muestra: true }).eq('id', id);
    return { error: 'No se pudo quitar su acceso de muestra. Sigue como muestra; inténtalo de nuevo.' };
  }
  await logSuper(sesion, {
    action: 'restaurante.datos', targetRestaurantId: id, targetLabel: local.name as string,
    meta: { cambios: [{ que: 'es_muestra', antes: String(!esMuestra), despues: String(esMuestra) }] },
  });
  refrescar(id);
  return { ok: true, aviso: esMuestra ? 'Ya es una carta de muestra' : 'Ya cuenta como cliente' };
}

/** Otro PIN para quien entra con PIN en este local. El PIN no se anota, solo que cambió. */
export async function ponerOtroPin(_previo: unknown, formData: FormData): Promise<ResultadoControl> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { db } = paso.sesion;
  const id = String(formData.get('restaurantId') ?? '');
  const persona = String(formData.get('userId') ?? '');
  const pin = String(formData.get('pin') ?? '');
  if (!UUID.test(id) || !UUID.test(persona)) return { error: 'Datos incompletos.' };
  if (formData.get('identidadConfirmada') !== 'on') return { error: 'Primero confirma quién te lo pide.' };
  if (!isValidPin(pin)) return { error: `El PIN lleva ${PIN_LENGTH} números.` };

  // Solo a quien ya entra con PIN en este local: el PIN abre su sesión.
  const salt = newPinSalt();
  const { data, error } = await db.from('staff_pins')
    .update({ pin_hash: await hashPin(pin, salt), pin_salt: salt, failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString() })
    .eq('profile_id', persona).eq('restaurant_id', id).select('profile_id').maybeSingle();
  if (error) return { error: 'No se pudo cambiar el PIN. Inténtalo de nuevo.' };
  if (!data) return { error: 'Esa persona no entra con PIN en este local.' };

  const { data: perfil } = await db.from('profiles').select('full_name').eq('id', persona).maybeSingle();
  await logSuper(paso.sesion, { action: 'acceso.pin', targetUserId: persona, targetRestaurantId: id, targetLabel: (perfil?.full_name as string | null) ?? null });
  refrescar(id);
  return { ok: true, aviso: 'PIN cambiado. Díselo a su encargado' };
}
