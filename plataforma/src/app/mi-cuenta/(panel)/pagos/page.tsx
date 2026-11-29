import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getStaffUser } from '@/lib/supabase/server';
import { getMyRestaurantCards } from '@/lib/db/membership';
import { getMyBilling } from '@/lib/actions/billing';
import { getRestaurantPlanPresentation } from '@/lib/db/billing';
import { fmtMoney } from '@/lib/money';
import { fechaCorta } from '@/lib/dates';
import { adminUrl } from '@/lib/tenant';
import { Icon } from '@/components/icons';
import s from '@/components/mi-cuenta/mi-cuenta.module.css';

export const metadata = { title: 'Pagos — Leogin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/* ============================================================
   PAGOS — la mensualidad de cada restaurante (auditoría 28-nov, P0-05)
   ------------------------------------------------------------
   Quien tiene varios restaurantes no sabía cuánto pagaba ni cuándo sin
   entrar al panel de cada uno. Aquí, por restaurante del que es dueño:
   plan, mensualidad, próximo cobro, lo pendiente y los últimos cobros.
   Pagar (cuenta, código y comprobante) sigue en la suscripción de cada
   restaurante: este enlace lleva ahí.
   ============================================================ */

const ESTADO: Record<string, string> = { PENDING: 'Pendiente', PAID: 'Pagado', CANCELLED: 'Anulado' };

function proximoCobro(billingDay: number): string {
  const now = new Date();
  const day = Math.min(28, Math.max(1, billingDay || 1));
  if (now.getUTCDate() === day) return 'hoy';
  let y = now.getUTCFullYear();
  let m = now.getUTCMonth();
  if (now.getUTCDate() > day) { m += 1; if (m > 11) { m = 0; y += 1; } }
  return fechaCorta(`${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
}

export default async function PagosPage() {
  const { data: { user } } = await getStaffUser();
  if (!user) redirect('/admin/login');

  const propios = (await getMyRestaurantCards()).filter((c) => c.role === 'OWNER');
  const filas = await Promise.all(propios.map(async (c) => {
    const [billing, plan] = await Promise.all([getMyBilling(c.restaurantId), getRestaurantPlanPresentation(c.restaurantId)]);
    return { c, billing, plan };
  }));

  return (
    <div className={s.inicio}>
      <h1 className={s.hola}>Pagos</h1>
      <p className={s.linea}>Lo que pagas por cada restaurante. Para pagar o ver todos los cobros, entra a su suscripción.</p>
      {filas.length === 0 && <p className={s.linea}>Todavía no tienes restaurantes propios.</p>}
      {filas.map(({ c, billing, plan }) => {
        const { config, invoices, pendingTotal, currency } = billing;
        const ultimos = invoices.slice(0, 4);
        return (
          <section key={c.restaurantId} className={s.tarjeta} aria-labelledby={`pago-${c.restaurantId}`}>
            <div style={{ padding: '14px 14px 10px', display: 'grid', gap: 4 }}>
              <span id={`pago-${c.restaurantId}`} className={s.nombre}>{c.name}</span>
              <span className={s.meta}>
                <b>{plan?.name ?? 'Básico'}</b> · {plan?.monthlyLabel ?? 'Gratis'}
                {config?.active && config.monthly_fee > 0 && <> · próximo cobro {proximoCobro(config.billing_day)}</>}
              </span>
              {pendingTotal > 0 && (
                <span className={s.chip} data-tono="aviso" style={{ justifySelf: 'start', marginTop: 4 }}>
                  Pendiente {fmtMoney(pendingTotal, currency)}
                </span>
              )}
            </div>
            {ultimos.length > 0 && (
              <ul className={s.lista} style={{ borderTop: '1px solid var(--adm-border)' }}>
                {ultimos.map((inv) => (
                  <li key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 14px', fontSize: 13 }}>
                    <span style={{ color: 'var(--u-text-2)' }}>
                      {inv.description || (inv.period ? `Mensualidad ${fechaCorta(inv.period)}` : 'Cobro')}
                    </span>
                    <span style={{ display: 'flex', gap: 10, whiteSpace: 'nowrap' }}>
                      <span className="t-mono" style={{ color: 'var(--u-text)' }}>{fmtMoney(inv.amount, inv.currency || currency)}</span>
                      <span style={{ color: inv.status === 'PENDING' ? 'var(--c-warn)' : 'var(--u-text-3)' }}>{ESTADO[inv.status] ?? inv.status}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`${adminUrl(c.slug)}/suscripcion`} className={s.accion} style={{ borderTop: '1px solid var(--adm-border)' }}>
              <Icon name="creditCard" size={18} />
              <span>{pendingTotal > 0 ? 'Pagar o ver cobros' : 'Ver suscripción y cobros'}</span>
              <Icon name="chevronRight" size={16} className={s.chevron} />
            </Link>
          </section>
        );
      })}
    </div>
  );
}
