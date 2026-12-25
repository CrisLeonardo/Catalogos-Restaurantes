import 'server-only';

/* ============================================================
   CORREOS DEL COBRO DE LEOGIN AL DUEÑO (migración 222)
   ------------------------------------------------------------
   Hasta ahora solo Leogin recibía correos: el dueño se enteraba de su
   mensualidad, de que su pago se aprobó o de que su comprobante no servía
   únicamente si entraba al panel. Tres momentos:

     · la mensualidad: por vencer y, si sigue pendiente, una vez más
       (los reserva Postgres para que no se repitan);
     · el pago registrado o el comprobante aprobado;
     · el comprobante rechazado, con el motivo.

   Los dos últimos son cortesía: nunca lanzan ni deshacen el pago.
   ============================================================ */

import { createServiceClient } from '@/lib/supabase/service';
import { emailEnabled, sendEmail, type MailMessage } from '@/lib/email';
import { rootDomainForUrls } from '@/lib/tenant';
import { modoRecurrente } from '@/lib/recurrente/cliente';
import { fmtMoney } from '@/lib/money';
import { hoyEnGuatemala } from '@/lib/cobro-fechas';

type Aviso = {
  factura: string;
  tipo: 'por-vencer' | 'pendiente';
  correo: string;
  nombre: string;
  slug: string;
  importe: number;
  moneda: string;
  /** «2026-12-23» */
  vence: string;
  /** Último día para pagar sin que se pausen los pedidos. */
  limite: string;
  reserva: string;
};

function enlaceSuscripcion(slug: string): string {
  const dominio = rootDomainForUrls();
  const origen = dominio.includes('localhost') ? `http://${dominio}` : `https://${dominio}`;
  return `${origen}/panel/${encodeURIComponent(slug)}/suscripcion`;
}

/** «23 de diciembre» de una fecha sola. */
function diaLargo(ymd: string): string {
  return new Intl.DateTimeFormat('es-GT', { day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(`${ymd}T00:00:00Z`));
}

/** El correo de un aviso. Aparte para poder leerlo en una prueba. */
export function correoDeCobro(a: Omit<Aviso, 'factura' | 'reserva'>, hoy: string = hoyEnGuatemala()): MailMessage {
  const monto = fmtMoney(Number(a.importe), a.moneda);
  const enLinea = modoRecurrente() !== null;
  const cta = { label: 'Pagar mi mensualidad', url: enlaceSuscripcion(a.slug) };
  if (a.tipo === 'por-vencer') {
    const cuando = a.vence === hoy ? 'hoy' : `el ${diaLargo(a.vence)}`;
    const titulo = `Tu pago de Leogin vence ${cuando}`;
    return {
      to: a.correo, subject: titulo, heading: titulo, cta,
      body: [
        `El pago de ${a.nombre} es de ${monto}.`,
        enLinea
          ? 'Lo pagas en Mi suscripción con tarjeta o transferencia, y se confirma solo.'
          : 'En Mi suscripción están la cuenta para transferir, tu código de pago y dónde subir el comprobante.',
      ],
    };
  }
  const titulo = 'Tienes un pago pendiente de Leogin';
  return {
    to: a.correo, subject: titulo, heading: titulo, cta,
    body: [
      `El pago de ${a.nombre} por ${monto} venció el ${diaLargo(a.vence)}.`,
      a.limite >= hoy
        ? `Si lo pagas a más tardar ${a.limite === hoy ? 'hoy' : `el ${diaLargo(a.limite)}`}, tus pedidos en línea siguen sin pausa.`
        : 'Págalo para que tus pedidos en línea sigan sin pausa.',
      enLinea
        ? 'Lo pagas en Mi suscripción con tarjeta o transferencia. Si ya transferiste a la cuenta de Leogin, sube ahí el comprobante.'
        : 'Si ya pagaste, sube el comprobante en Mi suscripción y lo revisamos.',
    ],
  };
}

/* El detalle que devuelve el proveedor puede traer la dirección del dueño:
   al registro va solo la primera frase («…respondió 403») y un id. */
function registrarFallo(id: string, error: string) {
  const motivo = error.split('. ')[0];
  console.error('[avisos de cobro] no salió', id, motivo);
}

/** Lo llama el reloj de cada hora (api/cron/salud-clientes). */
export async function enviarAvisosDeCobro(): Promise<{ enviados: number; fallidos: number }> {
  if (!emailEnabled()) return { enviados: 0, fallidos: 0 };
  const db = createServiceClient();
  // Se apaga en Super › Ajustes › Reglas de cobro. Sin guardar nada, encendido.
  const { data: ajuste } = await db.from('platform_settings').select('value').eq('key', 'cobro_avisos_correo').maybeSingle();
  if (ajuste?.value === 'false') return { enviados: 0, fallidos: 0 };
  const { data, error } = await db.rpc('leogin_tomar_avisos_de_cobro');
  if (error) {
    console.error('[avisos de cobro] no se pudieron tomar:', error.message);
    return { enviados: 0, fallidos: 1 };
  }
  const entregas = await Promise.all(((data ?? []) as Aviso[]).map(async (aviso) => {
    const envio = await sendEmail(correoDeCobro(aviso));
    if (!envio.ok) {
      registrarFallo(aviso.factura, envio.error);
      return false;
    }
    const { error: errorMarca } = await db.from('cobro_aviso_envios')
      .update({ enviado_en: new Date().toISOString() })
      .eq('invoice_id', aviso.factura).eq('tipo', aviso.tipo).eq('reservado_hasta', aviso.reserva);
    return !errorMarca;
  }));
  const enviados = entregas.filter(Boolean).length;
  return { enviados, fallidos: entregas.length - enviados };
}

/** Manda un correo al dueño de ese restaurante. Devuelve si salió; nunca lanza. */
async function escribirAlDueno(
  restaurantId: string,
  armar: (local: { nombre: string }) => Omit<MailMessage, 'to'>,
): Promise<boolean> {
  if (!emailEnabled()) return false;
  try {
    const db = createServiceClient();
    const [{ data: correo, error }, { data: local }] = await Promise.all([
      db.rpc('leogin_correo_del_dueno', { p_restaurant_id: restaurantId }),
      db.from('restaurants').select('name, slug').eq('id', restaurantId).maybeSingle(),
    ]);
    if (error || !correo || !local) return false;
    const envio = await sendEmail({
      to: correo as string,
      cta: { label: 'Ver mi suscripción', url: enlaceSuscripcion(local.slug as string) },
      ...armar({ nombre: local.name as string }),
    });
    if (!envio.ok) registrarFallo(restaurantId, envio.error);
    return envio.ok;
  } catch (e) {
    registrarFallo(restaurantId, e instanceof Error ? e.message : 'error desconocido');
    return false;
  }
}

export function avisarPagoRecibido(
  restaurantId: string,
  pago: { monto: number; moneda: string; reactivado: boolean },
): Promise<boolean> {
  return escribirAlDueno(restaurantId, ({ nombre }) => ({
    subject: 'Recibimos tu pago de Leogin',
    heading: 'Recibimos tu pago',
    body: [
      `Confirmamos el pago de ${nombre} por ${fmtMoney(pago.monto, pago.moneda)}. ¡Gracias!`,
      ...(pago.reactivado ? ['Tu carta ya vuelve a recibir pedidos en línea.'] : []),
      'El recibo queda en tu historial de cobros, en Mi suscripción.',
    ],
  }));
}

export function avisarPagoRechazado(
  restaurantId: string,
  comprobante: { monto: number; moneda: string; motivo: string },
): Promise<boolean> {
  return escribirAlDueno(restaurantId, ({ nombre }) => ({
    subject: 'No pudimos confirmar tu pago de Leogin',
    heading: 'No pudimos confirmar tu pago',
    body: [
      `Revisamos el comprobante de ${nombre} por ${fmtMoney(comprobante.monto, comprobante.moneda)}.`,
      `Motivo: ${comprobante.motivo}`,
      'Sube otro comprobante en Mi suscripción y lo revisamos de nuevo.',
    ],
  }));
}
