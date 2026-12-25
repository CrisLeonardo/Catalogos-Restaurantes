'use server';

/* Lo que se guarda en Ajustes. Cada pantalla guarda lo suyo: antes un solo
   formulario mandaba precios y reglas juntos, y lo que faltara quedaba en 0. */

import { revalidatePath } from 'next/cache';
import { currentSuperAdmin, NO_AUTORIZADO, superAdminConfirmado } from '@/lib/auth/super-admin-guard';
import { CLAVE_REVISION } from '@/lib/db/control-sistema';
import { PLAN_ORDER, PLANS } from '@/lib/plans';
import { AVISOS, avisosApagados, CLAVE_AVISOS_APAGADOS } from '@/lib/super/avisos';
import { guardarAjustes } from '@/lib/super/guardar-ajustes';
import { rootDomainForUrls } from '@/lib/tenant';

type Respuesta = { error: string; reauth?: true } | { ok: true; msg: string };
const SIN_CAMBIOS = { ok: true as const, msg: 'No había nada que cambiar' };

const texto = (f: FormData, campo: string) => String(f.get(campo) ?? '').trim();
/** «1,250.50» → 1250.5; lo que no es un número mayor o igual a cero → null. */
function monto(f: FormData, campo: string): number | null {
  const t = texto(f, campo).replace(/,/g, '');
  return /^\d{1,6}(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

export async function guardarPrecios(_previo: null, f: FormData): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;

  const valores: Record<string, string> = {};
  for (const codigo of PLAN_ORDER) {
    for (const [campo, que] of [[`plan_price_${codigo}`, 'el precio al mes'], [`setup_fee_${codigo}`, 'la instalación']] as const) {
      // Lo que la pantalla no enseña se queda como está: nunca en 0.
      if (!f.has(campo)) continue;
      const v = monto(f, campo);
      if (v === null) return { error: `Revisa ${que} de ${PLANS[codigo].name}: escribe solo la cantidad, sin letras.` };
      valores[campo] = String(v);
    }
  }
  const grupo = monto(f, 'group_panel_fee');
  if (grupo === null) return { error: 'Revisa el precio del panel de grupo: escribe solo la cantidad, sin letras.' };
  valores.group_panel_fee = String(grupo);

  const r = await guardarAjustes(sesion, { action: 'ajustes.precios', targetLabel: 'Planes y precios' }, valores);
  if ('error' in r) return r;
  if (!r.cambios) return SIN_CAMBIOS;
  // Pone al día a los automáticos que cambiaron de plan sin volver a fijar su
  // precio. Quien ya paga conserva el suyo (mig. 191).
  await sesion.db.rpc('leogin_apply_auto_price_all');
  for (const ruta of ['/planes', '/registro', '/admin/modulos', '/super/restaurantes', '/super/cobros']) revalidatePath(ruta);
  return { ok: true, msg: 'Precios guardados. Ya salen en la web' };
}

export async function guardarReglas(_previo: null, f: FormData): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;

  const gracia = texto(f, 'billing_grace_days');
  if (!/^\d{1,2}$/.test(gracia) || Number(gracia) > 90) return { error: 'Los días de gracia van de 0 a 90.' };
  const encendido = (campo: string) => f.get(campo) === 'on';
  const r = await guardarAjustes(sesion, { action: 'ajustes.reglas', targetLabel: 'Reglas de cobro' }, {
    billing_grace_days: String(Number(gracia)),
    prueba_voluntaria_activa: encendido('prueba') ? '1' : '0',
    billing_auto_generate: String(encendido('billing_auto_generate')),
    billing_auto_suspend: String(encendido('billing_auto_suspend')),
    cobro_avisos_correo: String(encendido('cobro_avisos_correo')),
  });
  if ('error' in r) return r;
  if (!r.cambios) return SIN_CAMBIOS;
  for (const ruta of ['/planes', '/registro', '/admin/modulos', '/super/restaurantes', '/super/cobros']) revalidatePath(ruta);
  return { ok: true, msg: 'Reglas guardadas' };
}

export async function guardarCuenta(_previo: null, f: FormData): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;

  const cuenta = Object.fromEntries(['pay_bank', 'pay_account_type', 'pay_account_number', 'pay_account_holder'].map((k) => [k, texto(f, k)]));
  if (Object.values(cuenta).some((v) => v.length > 80)) return { error: 'Cada dato de la cuenta admite hasta 80 caracteres.' };
  if (cuenta.pay_account_number && !/^[\d\s-]{4,40}$/.test(cuenta.pay_account_number)) return { error: 'El número de cuenta solo lleva números, espacios y guiones.' };
  const notas = texto(f, 'payment_instructions');
  if (notas.length > 600) return { error: 'Las notas son muy largas: hasta 600 caracteres.' };

  const r = await guardarAjustes(sesion, { action: 'ajustes.cuenta', targetLabel: 'La cuenta donde te pagan' }, { ...cuenta, payment_instructions: notas });
  if ('error' in r) return r;
  revalidatePath('/admin/suscripcion');
  return r.cambios ? { ok: true, msg: 'Cuenta guardada. Tus clientes ya la ven' } : SIN_CAMBIOS;
}

export async function guardarContacto(_previo: null, f: FormData): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;

  const whatsapp = texto(f, 'support_whatsapp'), correo = texto(f, 'support_email');
  if (whatsapp && !/^\+?[\d\s\-()]{7,20}$/.test(whatsapp)) return { error: 'Revisa el WhatsApp: solo números, espacios y guiones.' };
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: 'Revisa el correo: le falta algo.' };

  const r = await guardarAjustes(sesion, { action: 'ajustes.contacto', targetLabel: 'Tu contacto' }, { support_whatsapp: whatsapp, support_email: correo });
  if ('error' in r) return r;
  for (const ruta of ['/admin/ayuda', '/admin/suscripcion']) revalidatePath(ruta);
  return r.cambios ? { ok: true, msg: 'Contacto guardado' } : SIN_CAMBIOS;
}

/** Enciende o apaga un tipo de aviso al celular. Los fijos no pasan de aquí. */
export async function guardarAviso(tipo: string, encendido: boolean): Promise<Respuesta> {
  const sesion = await currentSuperAdmin();
  if (!sesion) return NO_AUTORIZADO;

  const aviso = AVISOS.find((a) => a.tipo === tipo && !a.fijo);
  if (!aviso) return { error: 'Ese aviso no se puede apagar.' };
  const { data, error } = await sesion.db.from('platform_settings').select('value').eq('key', CLAVE_AVISOS_APAGADOS).maybeSingle();
  if (error) return { error: 'No se pudo leer lo que está guardado. Inténtalo de nuevo.' };
  const apagados = avisosApagados(data?.value as string | undefined);
  if (encendido) apagados.delete(aviso.tipo); else apagados.add(aviso.tipo);

  const r = await guardarAjustes(sesion, { action: 'ajustes.avisos', targetLabel: aviso.nombre }, { [CLAVE_AVISOS_APAGADOS]: [...apagados].sort().join(',') });
  return 'error' in r ? r : { ok: true, msg: encendido ? 'Aviso encendido' : 'Aviso apagado' };
}

/** La base empieza a llamar a Leogin cada hora, y una vez ahora mismo (mig. 225). */
export async function encenderRevision(): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;

  const dominio = rootDomainForUrls();
  if (/^(localhost|127\.)/.test(dominio)) return { error: 'Solo se enciende en la web publicada: la base no puede llamar a esta computadora.' };
  const r = await guardarAjustes(sesion, { action: 'ajustes.revision', targetLabel: 'Revisión de cada hora' }, { [CLAVE_REVISION]: `https://${dominio}/api/cron/salud-clientes` });
  if ('error' in r) return r;
  const { data, error } = await sesion.db.rpc('leogin_pedir_revision');
  if (error || data !== 'pedida') return { error: 'Quedó encendida, pero la primera revisión no salió. Corre sola en menos de una hora.' };
  return { ok: true, msg: 'Revisión encendida. Ya va la primera' };
}

export async function apagarRevision(): Promise<Respuesta> {
  const paso = await superAdminConfirmado();
  if ('fallo' in paso) return paso.fallo;
  const { sesion } = paso;
  const r = await guardarAjustes(sesion, { action: 'ajustes.revision', targetLabel: 'Revisión de cada hora' }, { [CLAVE_REVISION]: '' });
  return 'error' in r ? r : { ok: true, msg: 'Revisión apagada' };
}
