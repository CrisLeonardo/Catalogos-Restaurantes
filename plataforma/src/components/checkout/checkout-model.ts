import { formatPrice } from '@/lib/theme/resolve';
import type { ThemeConfig, ThemeContent } from '@/lib/theme/defaults';
import { fechaCompleta } from '@/lib/programados';

/* ============================================================
   CHECKOUT — lo que no es pantalla
   ------------------------------------------------------------
   `checkout-form.tsx` medía 1.468 líneas con 40 `useState` en un
   solo componente: cada tecla del comensal volvía a pintar el
   resumen, el cupón, la encuesta y la confirmación (auditoría
   2026-10-02, REN-04). Se partió por piezas; aquí quedan los
   tipos y las cuentas puras que comparten.
   ============================================================ */

export type OrderType = 'PICKUP' | 'DELIVERY' | 'DINE_IN';
export type PayMethod = 'CASH' | 'CARD';

/** «Mi zona no aparece» en el selector de zonas. */
export const NO_ZONE = '__fuera__';

export interface ItemSnap { name: string; opts: string; qty: number; sub: number }

/** Snapshot congelado al enviar — un reintento posterior (misma orden, mismo
    clientId) usa exactamente estos valores en vez de releer el estado
    en vivo del formulario. */
export interface PendingSnapshot {
  itemsSnapshot: ItemSnap[];
  feeSnapshot: number;
  tipSnapshot: number;
  totalSnapshot: number;
  discountSnapshot: number;
  paymentSnapshot: PayMethod;
  cashAmountSnapshot: number;
  orderTypeSnapshot: OrderType;
}

/** Un pedido en espera que el servidor rechazó al reintentarlo: se dice
    que NO salió, con la causa del servidor (p. ej. la pausa del local). */
export function noSeEnvio(error: string): string {
  const causa = error.trim();
  if (!causa) return 'Tu pedido no se envió.';
  return `Tu pedido no se envió: ${causa.charAt(0).toLocaleLowerCase('es')}${causa.slice(1)}`;
}

/** Lo que enseña la confirmación. Se fija al confirmarse el pedido y no se
    relee del formulario: si la sesión de mesa caduca después (se cierra al
    pedir), el formulario saltaba a «Para llevar» y la confirmación de un
    pedido EN la mesa decía «Para llevar». */
export interface CheckoutDone {
  orderNumber: string;
  trackToken: string;
  orderId: string;
  orderType: OrderType;
  payment: PayMethod;
  tableNumber: number | null;
  coursePreference: string;
  /** Enlace de WhatsApp con el pedido ya escrito, solo si el restaurante
      pide que también se mande por ahí (`pedidoPorWhatsapp`). */
  waUrl: string | null;
  /** «¿Dudas? Escríbele al restaurante»: se abre solo si el cliente lo toca. */
  waDudas: string | null;
  /** Pedido programado (209): la hora elegida. */
  programadoPara?: string | null;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Lo que escribió el comensal, tal como sale en el mensaje de WhatsApp. */
export interface WhatsAppForm {
  name: string;
  phone: string;
  address: string;
  zone: string;
  notes: string;
  tableNumber: number | null;
  coursePreference: string;
  deliveryLat?: number;
  deliveryLng?: number;
}

/** El pedido escrito para WhatsApp, o null si no aplica (sin número o en el local). */
/** Montos a un toque para pagar en efectivo (CHK-03): el exacto y los dos
    billetes redondos que lo cubren («Exacto · Q50 · Q100»). */
export function billetesRapidos(total: number): number[] {
  const exacto = Math.round(total * 100) / 100;
  if (!(exacto > 0)) return [];
  const redondos = [20, 50, 100, 200, 500, 1000].filter((b) => b > exacto).slice(0, 2);
  return [exacto, ...redondos];
}

/** «¿Dudas?»: un saludo con el número del pedido, no el pedido entero. */
export function buildWhatsAppDudasUrl(whatsappNumber: string | null, orderNumber: string): string | null {
  const clean = (whatsappNumber ?? '').replace(/\D/g, '');
  if (!clean) return null;
  const n = numeroCorto(orderNumber);
  return `https://wa.me/${clean}?text=${encodeURIComponent(`Hola, tengo una duda sobre mi pedido${n ? ` ${n}` : ''}.`)}`;
}

/** «ORD-2026-00118» → «#118», como lo dicen cocina y mostrador (CHK-09). */
export function numeroCorto(orderNumber: string): string {
  const m = /(\d+)\s*$/.exec(orderNumber ?? '');
  return m ? `#${Number(m[1])}` : (orderNumber ?? '');
}

export function buildWhatsAppUrl({
  whatsappNumber, config, content, orderNumber, snap, form, programado = null,
}: {
  whatsappNumber: string | null;
  config: ThemeConfig;
  content: ThemeContent;
  orderNumber: string;
  snap: PendingSnapshot;
  form: WhatsAppForm;
  /** Pedido programado (209): sin la hora, el local lo preparaba ya. */
  programado?: { iso: string; timezone: string } | null;
}): string | null {
  if (!whatsappNumber) return null;
  const type = snap.orderTypeSnapshot;
  if (type === 'DINE_IN') return null;
  const clean = whatsappNumber.replace(/\D/g, '');

  const mapsLink = type === 'DELIVERY' && form.deliveryLat !== undefined && form.deliveryLng !== undefined
    ? `\nhttps://maps.google.com/?q=${form.deliveryLat.toFixed(6)},${form.deliveryLng.toFixed(6)}`
    : '';

  const where = type === 'PICKUP'
    ? content.checkout.pickup
    : `${content.checkout.delivery}: ${form.address}${form.zone && form.zone !== NO_ZONE ? ` (${form.zone})` : ''}${mapsLink}`;

  // Nota: emojis del set Unicode 6.0 (2010) — el más compatible entre
  // versiones viejas de WhatsApp/fuentes de emoji. Se evitan adiciones más
  // recientes (🛒 es Unicode 9.0, 🏷/🍽 son Unicode 7.0) que en teléfonos
  // con fuente de emoji desactualizada salen como el cuadro "�".
  const lines: string[] = [
    `🍴 Nuevo pedido *${orderNumber}*`, '',
    ...(programado ? [`🕒 *PROGRAMADO para ${fechaCompleta(programado.iso, programado.timezone)}*`, ''] : []),
    `👤 ${form.name}`, `📱 ${form.phone}`,
    `📦 ${where}`, '',
    '📋 Pedido:',
    ...snap.itemsSnapshot.map((i) => `• ${i.qty}x ${i.name}${i.opts ? ` (${i.opts})` : ''} — ${formatPrice(i.sub, config)}`), '',
  ];
  if (snap.feeSnapshot > 0) {
    lines.push(`📦 ${content.cart.shipping}: ${formatPrice(snap.feeSnapshot, config)}`);
  }
  if (snap.discountSnapshot > 0) {
    lines.push(`➖ Descuento: -${formatPrice(snap.discountSnapshot, config)}`);
  }
  if (snap.tipSnapshot > 0) {
    lines.push(`🙏 Propina (${config.tipPercent}%): ${formatPrice(snap.tipSnapshot, config)}`);
  }
  lines.push(`💰 ${content.cart.total}: *${formatPrice(snap.totalSnapshot, config)}*`);
  if (snap.paymentSnapshot === 'CARD') {
    lines.push(`💳 Pago: Tarjeta al recibir`);
  } else {
    const cAmt = snap.cashAmountSnapshot;
    const changeInfo = cAmt > 0 ? ` — paga con ${formatPrice(cAmt, config)} (cambio: ${formatPrice(cAmt - snap.totalSnapshot, config)})` : '';
    lines.push(`💵 Pago: Efectivo${changeInfo}`);
  }
  if (form.notes) lines.push('', `📝 ${form.notes}`);
  return `https://wa.me/${clean}?text=${encodeURIComponent(lines.join('\n'))}`;
}
