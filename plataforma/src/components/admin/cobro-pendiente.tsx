import PagaTuPlan from '@/components/admin/paga-tu-plan';
import AvisoLectura from '@/components/admin/aviso-lectura';
import { isOverdue } from '@/lib/db/billing';
import { pagoEnLineaDe } from '@/lib/db/pagos-en-linea';
import type { MyBilling } from '@/lib/actions/billing';
import type { getPlatformContactSettings } from '@/lib/db/contacto-plataforma';
import type { ultimoComprobante } from '@/lib/db/comprobantes';
import { lineaDeVencimiento } from '@/lib/cobro-fechas';
import { CONTACT_WHATSAPP } from '@/lib/contacto';
import { fmtMoney } from '@/lib/money';
import { codigoDePago } from '@/lib/pago-plan';

/* ============================================================
   LO PENDIENTE, CON SU FORMA DE PAGARLO
   ------------------------------------------------------------
   La misma tarjeta en los dos sitios donde se paga: Mi suscripción
   (el caso normal) y Mi cuenta › Pagos, para el restaurante en pausa
   por impago: su panel está cerrado, así que ahí no puede pagarse.
   ============================================================ */

interface Props {
  restaurantId: string;
  restaurantName: string;
  billing: MyBilling;
  contacto: Awaited<ReturnType<typeof getPlatformContactSettings>>;
  comprobante: Awaited<ReturnType<typeof ultimoComprobante>>;
  /** Días de gracia generales; los del restaurante, si tiene, mandan. */
  graciaGeneral: number;
  recibePedidos: boolean;
}

export default async function CobroPendiente({
  restaurantId, restaurantName, billing, contacto, comprobante, graciaGeneral, recibePedidos,
}: Props) {
  const { config, invoices, pendingTotal, currency } = billing;
  if (pendingTotal <= 0) return null;
  const pendientes = invoices.filter((i) => i.status === 'PENDING');
  const enLinea = await pagoEnLineaDe(restaurantId, pendingTotal, currency);

  /* «Enviar comprobante»: WhatsApp de soporte (Super › Ajustes › Tu contacto) o, si
     no está, el del entorno. Con el monto y el restaurante ya escritos. */
  const wa = (contacto.support_whatsapp || CONTACT_WHATSAPP || '').replace(/[^\d]/g, '');
  const waHref = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(`Hola, soy de ${restaurantName}. Te envío el comprobante de pago de ${fmtMoney(pendingTotal, currency)}.`)}`
    : null;

  return (
    <>
      {/* Si no se pudo consultar el último comprobante, «no has mandado
          ninguno» sería falso: el dueño volvería a mandarlo (auditoría
          2026-11-03, N13). */}
      {comprobante.estado === 'error' && (
        <AvisoLectura
          estado="error"
          que="tu último comprobante"
          noConcluir="Si ya lo mandaste, no hace falta volver a enviarlo."
          leidoEn={comprobante.leidoEn}
        />
      )}
      <PagaTuPlan
        restaurantId={restaurantId}
        amount={pendingTotal}
        enLinea={enLinea.disponible}
        enCamino={enLinea.enCamino}
        currency={currency}
        vencido={pendientes.some((i) => isOverdue(i))}
        vence={lineaDeVencimiento(pendientes, config?.grace_days ?? graciaGeneral, {
          recibePedidos,
          pausado: config?.suspended_for_nonpayment === true,
        })}
        codigo={codigoDePago(restaurantId)}
        cuenta={{
          banco: contacto.pay_bank,
          tipoCuenta: contacto.pay_account_type,
          numeroCuenta: contacto.pay_account_number,
          titular: contacto.pay_account_holder,
        }}
        notas={contacto.payment_instructions}
        waHref={waHref}
        ultimo={comprobante.datos
          ? { status: comprobante.datos.status, createdAt: comprobante.datos.createdAt, reviewNote: comprobante.datos.reviewNote }
          : null}
      />
    </>
  );
}
