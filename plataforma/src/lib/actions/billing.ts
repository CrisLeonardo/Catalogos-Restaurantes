'use server';

/* ============================================================
   FACTURACIÓN — Server actions (mig. 028)
   ------------------------------------------------------------
   · Mutaciones (config, generar cobros, marcar pagado): solo
     SUPER_ADMIN.
   · Lectura del propio cobro (getMyBilling): el dueño/staff de
     su restaurante.
   Todo pasa por service role tras validar el rol.
   ============================================================ */

import { createClient } from '@/lib/supabase/server';
import { usuarioDelCobro } from '@/lib/auth/acceso-cobro';
import { createServiceClient } from '@/lib/supabase/service';
import { revalidatePath, updateTag } from 'next/cache';
import { fmtMoney } from '@/lib/money';
import {
  getBillingConfig,
  getInvoices,
  currentPeriod,
  PRICING_SETTINGS_TAG,
  type BillingConfig,
  type Invoice,
} from '@/lib/db/billing';
import { hoyEnGuatemala, vencimientoDelMes } from '@/lib/cobro-fechas';
import { avisarPagoRecibido } from '@/lib/db/avisos-de-cobro';

const UUID_RE = /^[0-9a-f-]{36}$/i;

export type BillingState = { error: string } | { ok: true; msg?: string } | null;

async function verifySuperAdmin(): Promise<ReturnType<typeof createServiceClient> | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();
  if (profile?.role !== 'SUPER_ADMIN') return null;
  return createServiceClient();
}

function num(formData: FormData, key: string): number {
  const n = parseFloat(String(formData.get(key) ?? ''));
  return isNaN(n) ? 0 : n;
}

function revalidateBilling(restaurantId?: string) {
  revalidatePath('/super/finanzas', 'layout');
  revalidatePath('/super/metricas');
  revalidatePath('/admin/suscripcion');
  if (restaurantId) revalidatePath(`/super/restaurantes/${restaurantId}`, 'layout');
}

/* ── Config de cobro (upsert) ───────────────────────────────── */

export async function saveBillingConfig(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };

  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const currency = (String(formData.get('currency') ?? 'GTQ').trim() || 'GTQ').slice(0, 8);
  const billingDay = Math.min(28, Math.max(1, Math.round(num(formData, 'billing_day') || 1)));
  const startedAt = String(formData.get('started_at') ?? '').trim() || null;
  const autoPrice = formData.get('auto_price') === 'on' || formData.get('auto_price') === 'true';

  // Días de gracia: vacío = usa el global (null). Entero 0..90.
  const graceRaw = String(formData.get('grace_days') ?? '').trim();
  const graceDays = graceRaw === '' ? null : Math.min(90, Math.max(0, Math.round(parseFloat(graceRaw) || 0)));

  /* Precio acordado (mig. 191). En automático la mensualidad es el precio
     del plan AL CONTRATARLO: guardar esta ficha para cambiar el día de cobro
     o una nota ya no la reescribe con el precio vigente. Pasar de manual a
     automático sí es aceptar el precio vigente. En manual manda el monto
     tecleado y se anota cuándo se acordó. */
  const previo = await getBillingConfig(restaurantId);
  const ahora = new Date().toISOString();
  const precioManual: Record<string, unknown> = {};
  if (!autoPrice) {
    const monto = Math.max(0, num(formData, 'monthly_fee'));
    precioManual.monthly_fee = monto;
    if (!previo || previo.auto_price || previo.monthly_fee !== monto) {
      const { data: r } = await db.from('restaurants').select('plan_actual').eq('id', restaurantId).maybeSingle();
      precioManual.plan_del_precio = (r?.plan_actual as string | null) ?? null;
      precioManual.precio_fijado_en = ahora;
    }
  }

  const { error } = await db.from('restaurant_billing').upsert({
    restaurant_id: restaurantId,
    currency,
    setup_fee: Math.max(0, num(formData, 'setup_fee')),
    ...precioManual,
    billing_day: billingDay,
    auto_price: autoPrice,
    grace_days: graceDays,
    active: formData.get('active') === 'on' || formData.get('active') === 'true',
    admin_override_suspend: formData.get('admin_override_suspend') === 'on' || formData.get('admin_override_suspend') === 'true',
    started_at: startedAt,
    notes: String(formData.get('notes') ?? '').trim() || null,
    updated_at: ahora,
  });
  if (error) return { error: error.message };

  if (autoPrice) {
    const rpc = !previo || !previo.auto_price ? 'leogin_fijar_precio_vigente' : 'leogin_apply_auto_price';
    const { error: precioErr } = await db.rpc(rpc, { p_restaurant_id: restaurantId });
    if (precioErr) return { error: precioErr.message };
  }

  revalidateBilling(restaurantId);
  return { ok: true, msg: 'Configuración de cobro guardada.' };
}

/** Pasa a un restaurante en automático al precio VIGENTE de su plan. Es la
 *  única forma de mover un precio ya acordado (mig. 191): cambiar los
 *  precios globales solo afecta a altas y cambios de plan. */
export async function fijarPrecioVigente(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };
  const { data, error } = await db.rpc('leogin_fijar_precio_vigente', { p_restaurant_id: restaurantId });
  if (error) return { error: error.message };
  revalidateBilling(restaurantId);
  return { ok: true, msg: `Mensualidad actualizada al precio vigente: ${fmtMoney(Number(data ?? 0), 'GTQ')}/mes.` };
}

/* ── Generar la mensualidad de un restaurante ───────────────── */

async function ensureMonthly(
  db: ReturnType<typeof createServiceClient>,
  cfg: BillingConfig,
  period: string,
): Promise<boolean> {
  if (!cfg.active || cfg.monthly_fee <= 0) return false;
  // Idempotente: el índice único (restaurant_id, period) where MONTHLY evita duplicados.
  const { data: existing } = await db
    .from('invoices')
    .select('id')
    .eq('restaurant_id', cfg.restaurant_id)
    .eq('concept', 'MONTHLY')
    .eq('period', period)
    .maybeSingle();
  if (existing) return false;

  const { error } = await db.from('invoices').insert({
    restaurant_id: cfg.restaurant_id,
    concept: 'MONTHLY',
    description: `Mensualidad ${period.slice(0, 7)}`,
    period,
    amount: cfg.monthly_fee,
    currency: cfg.currency,
    status: 'PENDING',
    // Como el corte (mig. 222): ninguna mensualidad nace vencida.
    due_date: vencimientoDelMes(period, cfg.billing_day, hoyEnGuatemala()),
  });
  return !error;
}

/** Corre el motor de cobro ahora mismo (mismo que el cron diario): genera las
 *  mensualidades del mes (precio auto refrescado) y procesa impago/reactivación.
 *  Respaldo manual por si pg_cron no está habilitado. */
export async function generateMonthlyInvoices(): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };

  const period = currentPeriod();
  const { data: created, error } = await db.rpc('leogin_generate_monthly_invoices');
  if (error) return { error: error.message };
  const { data: changed } = await db.rpc('leogin_process_overdue');

  revalidateBilling();
  revalidatePath('/super/restaurantes');

  const n = Number(created ?? 0);
  const c = Number(changed ?? 0);
  const parts: string[] = [];
  parts.push(n > 0 ? `${n} cobro(s) generado(s) para ${period.slice(0, 7)}` : `Sin cobros nuevos para ${period.slice(0, 7)}`);
  if (c > 0) parts.push(`${c} restaurante(s) actualizaron su estado por impago/pago`);
  return { ok: true, msg: parts.join('. ') + '.' };
}

/** Genera la mensualidad SOLO de un restaurante (desde su ficha). */
export async function generateMonthlyForRestaurant(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const cfg = await getBillingConfig(restaurantId);
  if (!cfg) return { error: 'Configura primero la mensualidad.' };
  if (cfg.monthly_fee <= 0) return { error: 'La mensualidad es 0; ajústala antes de generar el cobro.' };

  const period = currentPeriod();
  const ok = await ensureMonthly(db, cfg, period);
  revalidateBilling(restaurantId);
  return { ok: true, msg: ok ? `Cobro de ${period.slice(0, 7)} generado.` : 'La mensualidad de este mes ya estaba generada.' };
}

/* ── Precios globales del plan + gracia (platform_settings) ─── */

export async function savePricingSettings(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };

  const nonNeg = (key: string) => String(Math.max(0, num(formData, key)));
  const graceDays = String(Math.min(90, Math.max(0, Math.round(num(formData, 'grace_days') || 0))));
  const pruebaActiva = (num(formData, 'trial_days') || 0) > 0 ? '1' : '0';

  const rows = [
    { key: 'plan_price_BASICO',        value: nonNeg('plan_price_BASICO') },
    ...(formData.has('plan_price_EN_LINEA') ? [{ key: 'plan_price_EN_LINEA', value: nonNeg('plan_price_EN_LINEA') }] : []),
    { key: 'plan_price_ESTANDAR',      value: nonNeg('plan_price_ESTANDAR') },
    { key: 'plan_price_PREMIUM',       value: nonNeg('plan_price_PREMIUM') },
    { key: 'plan_price_PRO',           value: nonNeg('plan_price_PRO') },
    { key: 'setup_fee_BASICO',     value: nonNeg('setup_fee_BASICO') },
    ...(formData.has('setup_fee_EN_LINEA') ? [{ key: 'setup_fee_EN_LINEA', value: nonNeg('setup_fee_EN_LINEA') }] : []),
    { key: 'setup_fee_ESTANDAR',   value: nonNeg('setup_fee_ESTANDAR') },
    { key: 'setup_fee_PREMIUM',    value: nonNeg('setup_fee_PREMIUM') },
    { key: 'setup_fee_PRO',        value: nonNeg('setup_fee_PRO') },
    { key: 'group_panel_fee',              value: nonNeg('group_panel_fee') },
    { key: 'setup_fee_default',            value: nonNeg('setup_fee_default') },
    { key: 'billing_grace_days',           value: graceDays },
    { key: 'prueba_voluntaria_activa',     value: pruebaActiva },
    { key: 'billing_auto_suspend',  value: formData.get('billing_auto_suspend')  === 'on' || formData.get('billing_auto_suspend')  === 'true' ? 'true' : 'false' },
    { key: 'billing_auto_generate', value: formData.get('billing_auto_generate') === 'on' || formData.get('billing_auto_generate') === 'true' ? 'true' : 'false' },
  ];

  const { error } = await db.from('platform_settings').upsert(rows, { onConflict: 'key' });
  if (error) return { error: error.message };

  // Los precios nuevos aplican a altas y cambios de plan; quien ya paga
  // conserva su precio acordado (mig. 191). Esto solo pone al día a los
  // automáticos que cambiaron de plan sin volver a fijar su precio.
  await db.rpc('leogin_apply_auto_price_all');
  // getPricingSettings() cachea esta fila entre peticiones (es config de
  // plataforma, la leen la landing y media app): sin esto, el precio nuevo
  // tardaría hasta 5 minutos en salir en la web.
  updateTag(PRICING_SETTINGS_TAG);
  revalidateBilling();
  revalidatePath('/super/configuracion');
  // Las superficies PÚBLICAS muestran estos precios: hay que regenerarlas
  // ya, no esperar el ciclo ISR (la landing '/' es dinámica y no lo necesita).
  revalidatePath('/planes');
  revalidatePath('/registro');
  revalidatePath('/admin/modulos');
  return { ok: true, msg: 'Precios guardados y publicados en la web. Aplican a altas y cambios de plan; los restaurantes que ya pagan conservan su precio acordado.' };
}

/* ── Cobro prorrateado por lo que resta del mes ─────────────── */

export async function generateProrate(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const cfg = await getBillingConfig(restaurantId);
  if (!cfg || cfg.monthly_fee <= 0) return { error: 'Configura primero la mensualidad.' };

  const hoy = hoyEnGuatemala();
  const [y, m, today] = hoy.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daysRemaining = daysInMonth - today + 1; // incluye hoy
  const amount = Math.round((cfg.monthly_fee * daysRemaining / daysInMonth) * 100) / 100;
  const period = currentPeriod();

  const { error } = await db.from('invoices').insert({
    restaurant_id: restaurantId,
    concept: 'PRORATE',
    description: `Prorrateo ${period.slice(0, 7)} (${daysRemaining}/${daysInMonth} días)`,
    period,
    amount,
    currency: cfg.currency,
    status: 'PENDING',
    due_date: hoy,
  });
  if (error) return { error: error.message };
  revalidateBilling(restaurantId);
  return { ok: true, msg: `Cobro prorrateado por ${fmtMoney(amount, cfg.currency)} (${daysRemaining} de ${daysInMonth} días).` };
}

/* ── Cobro de implementación (setup) ────────────────────────── */

export async function generateSetupInvoice(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const cfg = await getBillingConfig(restaurantId);
  const amount = cfg?.setup_fee ?? num(formData, 'amount');
  if (amount <= 0) return { error: 'El costo de implementación es 0.' };

  const { error } = await db.from('invoices').insert({
    restaurant_id: restaurantId,
    concept: 'SETUP',
    description: 'Implementación del servicio',
    amount,
    currency: cfg?.currency ?? 'GTQ',
    status: 'PENDING',
    due_date: hoyEnGuatemala(),
  });
  if (error) return { error: error.message };
  revalidateBilling(restaurantId);
  return { ok: true, msg: 'Cobro de implementación generado.' };
}

/* ── Cobro manual (otro concepto) ───────────────────────────── */

export async function createManualInvoice(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const amount = num(formData, 'amount');
  if (amount <= 0) return { error: 'El monto debe ser mayor a 0.' };
  const cfg = await getBillingConfig(restaurantId);
  const dueDate = String(formData.get('due_date') ?? '').trim() || hoyEnGuatemala();

  const { error } = await db.from('invoices').insert({
    restaurant_id: restaurantId,
    concept: 'OTHER',
    description: String(formData.get('description') ?? '').trim() || 'Cobro',
    amount,
    currency: cfg?.currency ?? 'GTQ',
    status: 'PENDING',
    due_date: dueDate,
  });
  if (error) return { error: error.message };
  revalidateBilling(restaurantId);
  return { ok: true, msg: 'Cobro creado.' };
}

/* ── Marcar pagado / pendiente / cancelar / borrar ──────────── */

export async function markInvoicePaid(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const invoiceId = String(formData.get('invoiceId') ?? '').trim();
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(invoiceId)) return { error: 'Factura inválida.' };
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const { data: inv, error: lecturaErr } = await db.from('invoices')
    .select('amount, currency')
    .eq('id', invoiceId)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'PENDING')
    .maybeSingle();
  if (lecturaErr) return { error: lecturaErr.message };
  if (!inv) return { error: 'No encontramos un cobro pendiente para este restaurante.' };

  const paidAmount = Number(formData.get('paid_amount'));
  if (!Number.isFinite(paidAmount) || paidAmount <= 0 || paidAmount !== Math.round(paidAmount * 100) / 100) {
    return { error: 'Ingresa un monto pagado válido, con hasta dos decimales.' };
  }
  if (paidAmount < Number(inv.amount)) {
    return { error: 'El monto pagado debe cubrir el total del cobro.' };
  }

  const { data: pago, error } = await db.from('invoices').update({
    status: 'PAID',
    paid_at: new Date().toISOString(),
    paid_amount: paidAmount,
    payment_method: String(formData.get('payment_method') ?? '').trim() || 'Efectivo',
  }).eq('id', invoiceId)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'PENDING')
    .eq('amount', inv.amount)
    .select('id')
    .maybeSingle();
  if (error) return { error: error.message };
  if (!pago) return { error: 'El cobro cambió. Actualiza la página antes de registrar el pago.' };

  // Si ya no quedan cobros vencidos, reactiva al restaurante suspendido por impago.
  const { data } = await db.rpc('leogin_sync_restaurant_status', { p_restaurant_id: restaurantId });
  const reactivado = data === 'reactivated';
  if (reactivado) updateTag(`restaurant:${restaurantId}`);
  const avisado = await avisarPagoRecibido(restaurantId, {
    monto: paidAmount, moneda: (inv.currency as string | null) ?? 'GTQ', reactivado,
  });
  revalidateBilling(restaurantId);
  revalidatePath('/super/restaurantes');
  return { ok: true, msg: `Pago registrado.${reactivado ? ' El restaurante se reactivó.' : ''}${avisado ? ' Le avisamos por correo.' : ''}` };
}

export async function markInvoiceUnpaid(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const invoiceId = String(formData.get('invoiceId') ?? '').trim();
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(invoiceId)) return { error: 'Factura inválida.' };

  const { error } = await db.from('invoices').update({
    status: 'PENDING', paid_at: null, paid_amount: null, payment_method: null,
  }).eq('id', invoiceId);
  if (error) return { error: error.message };
  revalidateBilling(restaurantId);
  return { ok: true, msg: 'Marcado como pendiente.' };
}

export async function deleteInvoice(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const invoiceId = String(formData.get('invoiceId') ?? '').trim();
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(invoiceId)) return { error: 'Factura inválida.' };
  const { error } = await db.from('invoices').delete().eq('id', invoiceId);
  if (error) return { error: error.message };
  revalidateBilling(restaurantId);
  return { ok: true, msg: 'Cobro eliminado.' };
}

/* ── Habilitar manualmente un restaurante suspendido por impago ── */

/** Reactiva el restaurante y activa el override para que el cron no lo
 *  vuelva a suspender automáticamente. El admin desactiva el override
 *  cuando el restaurante regularice su pago. */
export async function liftSuspension(
  prevState: BillingState,
  formData: FormData,
): Promise<BillingState> {
  const db = await verifySuperAdmin();
  if (!db) return { error: 'No autorizado.' };
  const restaurantId = String(formData.get('restaurantId') ?? '').trim();
  if (!UUID_RE.test(restaurantId)) return { error: 'Restaurante inválido.' };

  const { error: e1 } = await db
    .from('restaurants')
    .update({ status: 'active' })
    .eq('id', restaurantId);
  if (e1) return { error: e1.message };

  const { error: e2 } = await db
    .from('restaurant_billing')
    .update({ suspended_for_nonpayment: false, admin_override_suspend: true })
    .eq('restaurant_id', restaurantId);
  if (e2) return { error: e2.message };

  updateTag(`restaurant:${restaurantId}`);
  revalidateBilling(restaurantId);
  revalidatePath('/super/restaurantes');
  return {
    ok: true,
    msg: 'Restaurante habilitado. La suspensión automática está pausada; desactiva el override cuando regularice el pago.',
  };
}

/* ── Lectura del propio cobro (panel del dueño) ─────────────── */

export interface MyBilling {
  config: BillingConfig | null;
  invoices: Invoice[];
  pendingTotal: number;
  currency: string;
}

/** El dueño/staff ve la config + facturas de SU restaurante. */
export async function getMyBilling(restaurantId: string): Promise<MyBilling> {
  const empty: MyBilling = { config: null, invoices: [], pendingTotal: 0, currency: 'GTQ' };
  if (!UUID_RE.test(restaurantId)) return empty;

  if (!(await usuarioDelCobro(restaurantId))) return empty;

  const [config, invoices] = await Promise.all([
    getBillingConfig(restaurantId),
    getInvoices(restaurantId, 100),
  ]);
  const pendingTotal = invoices
    .filter((i) => i.status === 'PENDING')
    .reduce((s, i) => s + i.amount, 0);
  return { config, invoices, pendingTotal, currency: config?.currency ?? 'GTQ' };
}
