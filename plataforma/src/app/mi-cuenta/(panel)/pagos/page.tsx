import { Fragment } from 'react';
import { redirect } from 'next/navigation';
import { getStaffUser } from '@/lib/supabase/server';
import { getMyRestaurantCards } from '@/lib/db/membership';
import { getMyBilling } from '@/lib/actions/billing';
import { getPricingSettings, getRestaurantPlanPresentation } from '@/lib/db/billing';
import { getPlatformContactSettings } from '@/lib/db/contacto-plataforma';
import { ultimoComprobante } from '@/lib/db/comprobantes';
import CobroPendiente from '@/components/admin/cobro-pendiente';
import VueltaDePago from '@/components/admin/vuelta-de-pago';
import { fmtMoney } from '@/lib/money';
import { fechaCorta } from '@/lib/dates';
import { diaDelCobro, proximoCobro } from '@/lib/cobro-fechas';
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
   restaurante: este enlace lleva ahí. Salvo el que está en pausa por
   impago: su panel no abre, así que se paga aquí y va primero.
   ============================================================ */

const ESTADO: Record<string, string> = { PENDING: 'Pendiente', PAID: 'Pagado', CANCELLED: 'Anulado' };

export default async function PagosPage({ searchParams }: { searchParams: Promise<{ pago?: string | string[] }> }) {
  const { pago } = await searchParams;
  const { data: { user } } = await getStaffUser();
  if (!user) redirect('/admin/login');

  const propios = (await getMyRestaurantCards()).filter((c) => c.role === 'OWNER');
  const filas = await Promise.all(propios.map(async (c) => {
    const [billing, plan] = await Promise.all([getMyBilling(c.restaurantId), getRestaurantPlanPresentation(c.restaurantId)]);
    const enPausa = billing.config?.suspended_for_nonpayment === true && billing.pendingTotal > 0;
    return { c, billing, plan, enPausa, comprobante: enPausa ? await ultimoComprobante(c.restaurantId) : null };
  }));
  filas.sort((a, b) => Number(b.enPausa) - Number(a.enPausa));
  const [contacto, ajustes] = filas.some((f) => f.enPausa)
    ? await Promise.all([getPlatformContactSettings(), getPricingSettings()])
    : [null, null];

  const lista = (
    <>
      {filas.length === 0 && <p className={s.linea}>Todavía no tienes restaurantes propios.</p>}
      {filas.map(({ c, billing, plan, enPausa, comprobante }) => {
        const { config, invoices, pendingTotal, currency } = billing;
        const ultimos = invoices.slice(0, 4);
        return (
          <Fragment key={c.restaurantId}>
            <section className={s.tarjeta} aria-labelledby={`pago-${c.restaurantId}`}>
              <div style={{ padding: '14px 14px 10px', display: 'grid', gap: 4 }}>
                <span id={`pago-${c.restaurantId}`} className={s.nombre}>{c.name}</span>
                <span className={s.meta}>
                  <b>{plan?.name ?? 'Gratis'}</b>
                  {/* En el plan Gratis el precio repetía el nombre: «Gratis · Gratis». */}
                  {plan && plan.monthlyLabel !== plan.name && <> · {plan.monthlyLabel}</>}
                  {!enPausa && config?.active && config.monthly_fee > 0 && <> · próximo cobro {diaDelCobro(proximoCobro(config.billing_day, invoices))}</>}
                </span>
                {pendingTotal > 0 && (
                  <span className={s.chip} data-tono="aviso" style={{ justifySelf: 'start', marginTop: 4 }}>
                    {enPausa ? 'En pausa: no recibe pedidos' : <>Pendiente {fmtMoney(pendingTotal, currency)}</>}
                  </span>
                )}
              </div>
              {!enPausa && ultimos.length > 0 && (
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
              {!enPausa && (
                /* `<a>` y no `<Link>`: el panel se pinta con otro `<html>`
                   (ver components/documento-del-panel.tsx). */
                <a href={`${adminUrl(c.slug)}/suscripcion`} className={s.accion} style={{ borderTop: '1px solid var(--adm-border)' }}>
                  <Icon name="creditCard" size={18} />
                  <span>{pendingTotal > 0 ? 'Pagar o ver cobros' : 'Ver suscripción y cobros'}</span>
                  <Icon name="chevronRight" size={16} className={s.chevron} />
                </a>
              )}
            </section>
            {enPausa && comprobante && contacto && ajustes && (
              <CobroPendiente
                restaurantId={c.restaurantId}
                restaurantName={c.name}
                billing={billing}
                contacto={contacto}
                comprobante={comprobante}
                graciaGeneral={ajustes.graceDays}
                recibePedidos
              />
            )}
          </Fragment>
        );
      })}
    </>
  );

  return (
    <div className={s.inicio}>
      <h1 className={s.hola}>Pagos</h1>
      <p className={s.linea}>Lo que pagas por cada restaurante.</p>
      {typeof pago === 'string' ? <VueltaDePago pagoId={pago}>{lista}</VueltaDePago> : lista}
    </div>
  );
}
