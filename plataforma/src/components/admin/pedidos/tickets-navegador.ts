/* La comanda y el recibo que imprime ESTE navegador (Web USB), para los
   locales que no usan el Agente de impresión. */

import { labelOf, countsAsCash } from '@/lib/payment-method';
import type { OrderWithItems } from '@/lib/db/orders';
import { printTicket, isKitchenAutoPrintEnabled, markKitchenPrinted, hasPrinterConfigured } from '@/lib/printing';
import { buildKitchenEscPos, ticketTime, ticketDateTime, type TicketFormat } from '@/lib/escpos';
import { shortOrderNumber } from '@/lib/order-number';
import { fmtCurrency, type PanelCurrency } from '@/lib/money';
import { nombreConGrupo, porPersona } from '@/lib/pedido-grupo';
import { lineasEnPie } from '@/lib/pedido-cantidades';
import { telefonoReal } from '@/lib/reminder';

/** Todo el texto del pedido, escapado: el nombre, la dirección y las notas
    los escribe quien pide, y aquí se arma HTML con ellos. */
export function textoSeguro<T>(v: T): T {
  if (typeof v === 'string') return v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`) as T;
  if (Array.isArray(v)) return v.map(textoSeguro) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, textoSeguro(x)])) as T;
  return v;
}

/** Los renglones, con el nombre de cada persona encima si el pedido es de
    varias (migración 223). */
function renglones(items: OrderWithItems['items'], nombre: (persona: string) => string, renglon: (item: OrderWithItems['items'][number]) => string): string {
  return (porPersona(items, (i) => i.persona) ?? [{ persona: null, items }])
    .map((g) => (g.persona ? nombre(g.persona) : '') + g.items.map(renglon).join('')).join('');
}

export function buildKitchenHtml(pedido: OrderWithItems, restaurante: string, format: TicketFormat): string {
  const order = textoSeguro({ ...pedido, items: lineasEnPie(pedido.items, pedido.voids) });
  const restaurantName = textoSeguro(restaurante);
  const orderTypeLabel =
    order.order_type === 'PICKUP'  ? 'Para llevar' :
    order.order_type === 'DINE_IN' ? 'Comer en local' : 'A domicilio';

  const timeStr = ticketTime(order.created_at, format);

  const itemsHtml = renglones(order.items, (p) => `<div class="persona">${p}</div>`, (item) => {
    const opts = item.options_snapshot?.length
      ? `<div class="opts">– ${item.options_snapshot.map((o) => o.variant ? `${o.choice} (${o.variant})` : o.choice).join(' · ')}</div>`
      : '';
    const itemNote = item.note
      ? `<div class="item-note">⚠ ${item.note}</div>`
      : '';
    return `
      <div class="row">
        <span class="qty">${item.quantity}×</span>
        <span class="item">${item.name_snapshot}</span>
      </div>${opts}${itemNote}`;
  });

  const addressHtml = (() => {
    if (order.order_type === 'DELIVERY' && order.address)
      return `<div class="meta">📍 ${order.address}${order.delivery_zone ? ` · ${order.delivery_zone}` : ''}</div>`;
    if (order.order_type === 'DINE_IN' && order.address)
      return `<div class="meta">🪑 ${order.address}${order.waiter_name ? ` · Mesero: ${order.waiter_name}` : ''}</div>`;
    return '';
  })();

  const notesHtml = order.notes
    ? `<div class="notes"><div class="notes-label">⚠ Nota especial</div>${order.notes}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Comanda ${order.order_number}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Courier New', monospace; font-size: 14px; color: #000; background: #fff; width: 80mm; margin: 0 auto; padding: 6mm 4mm; }
  .header { text-align: center; border: 3px solid #000; padding: 8px; margin-bottom: 10px; }
  .kitchen-label { font-size: 28px; font-weight: 900; letter-spacing: 4px; }
  .order-num { font-size: 40px; font-weight: 900; letter-spacing: 2px; margin: 4px 0; }
  .sep { border: none; border-top: 2px dashed #000; margin: 8px 0; }
  .sep-solid { border: none; border-top: 2px solid #000; margin: 8px 0; }
  .meta { font-size: 13px; margin: 3px 0; }
  .tag { display: inline-block; background: #000; color: #fff; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 13px; }
  .persona { font-size: 18px; font-weight: 900; margin-top: 12px; }
  .row { display: flex; align-items: flex-start; gap: 6px; margin: 10px 0 3px; }
  .qty { font-size: 24px; font-weight: 900; min-width: 40px; }
  .item { font-size: 20px; font-weight: 700; line-height: 1.25; }
  .opts { font-size: 13px; font-weight: 600; color: #333; padding-left: 46px; margin-bottom: 4px; line-height: 1.4; }
  .item-note { font-size: 13px; font-weight: 800; color: #000; padding-left: 46px; margin-bottom: 6px; line-height: 1.4; }
  .notes { border: 2px solid #000; padding: 7px 9px; margin-top: 10px; font-size: 15px; font-weight: 700; line-height: 1.4; }
  .notes-label { font-size: 11px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 3px; }
  .footer { text-align: center; font-size: 11px; color: #888; margin-top: 12px; }
  @media print { body { width: 100%; padding: 0; } @page { margin: 4mm; size: 80mm auto; } }
</style>
</head>
<body>
<div class="header">
  <div class="kitchen-label">COCINA</div>
  <div class="order-num">${shortOrderNumber(order.order_number)}</div>
  <div class="meta">${timeStr} · <span class="tag">${orderTypeLabel}</span></div>
</div>
<div class="meta"><strong>Cliente:</strong> ${nombreConGrupo(order.customer_name, order.items)}</div>
${addressHtml}
<hr class="sep-solid">
${itemsHtml}
${notesHtml}
<hr class="sep">
<div class="footer">${restaurantName || 'Restaurante'}</div>
</body>
</html>`;
}

/**
 * Imprime la comanda DESDE EL NAVEGADOR (Web USB), para los locales que
 * no usan el Agente de impresión.
 *
 * Una sola vez por pedido y por dispositivo: el candado del servidor
 * (print_jobs) no cubre este camino porque aquí no hay cola que consultar —
 * el papel sale directo de esta máquina.
 */
export function printKitchenTicket(order: OrderWithItems, restaurantName: string, format: TicketFormat) {
  if (typeof window === 'undefined') return;
  if (!isKitchenAutoPrintEnabled()) return;
  // Sin impresora asignada aquí, imprimir significaría abrir una ventana del
  // navegador con el diálogo de imprimir por CADA pedido. Mejor no participar.
  if (!hasPrinterConfigured('kitchen')) return;
  if (!markKitchenPrinted(order.id)) return;
  void printTicket(
    'kitchen',
    buildKitchenHtml(order, restaurantName, format),
    () => buildKitchenEscPos(order, restaurantName, { format }),
  );
}


/** ¿Se puede decir ya cómo se pagó este pedido?
    En domicilio y para llevar se sabe desde que entra. En una mesa no se
    sabe hasta que alguien la cobra, así que solo se enseña una vez cerrada
    (`freeTable` es quien lo escribe). */
export function showsPayment(order: { order_type: string; status: string }): boolean {
  return order.order_type !== 'DINE_IN' || order.status === 'DELIVERED';
}

export function buildReceiptHtml(pedido: OrderWithItems, currency: PanelCurrency, restaurante: string, format: TicketFormat): string {
  const order = textoSeguro({ ...pedido, items: lineasEnPie(pedido.items, pedido.voids) });
  const restaurantName = textoSeguro(restaurante);
  function fmt(n: number) { return fmtCurrency(n, currency); }

  const orderTypeLabel =
    order.order_type === 'PICKUP'   ? 'Para llevar' :
    order.order_type === 'DINE_IN'  ? 'Comer en local' : 'A domicilio';

  const dateStr = ticketDateTime(order.created_at, format);

  const itemsHtml = renglones(order.items, (p) => `<tr class="persona"><td colspan="3">${p}</td></tr>`, (item) => {
    const opts = item.options_snapshot?.length
      ? `<div class="opts">${item.options_snapshot.map((o) => o.variant ? `${o.choice} (${o.variant})` : o.choice).join(', ')}</div>`
      : '';
    const itemNote = item.note ? `<div class="opts">Nota: ${item.note}</div>` : '';
    return `
      <tr>
        <td class="qty">${item.quantity}×</td>
        <td class="desc">${item.name_snapshot}${opts}${itemNote}</td>
        <td class="amount">${fmt(Number(item.subtotal))}</td>
      </tr>`;
  });

  const extraRows: string[] = [];
  if (Number(order.delivery_fee) > 0)
    extraRows.push(`<tr class="sub"><td colspan="2">Envío</td><td class="amount">${fmt(Number(order.delivery_fee))}</td></tr>`);
  if (Number(order.tip) > 0)
    extraRows.push(`<tr class="sub"><td colspan="2">Propina</td><td class="amount">${fmt(Number(order.tip))}</td></tr>`);
  if (Number(order.discount) > 0) {
    const couponLabel = order.coupon_code ? ` (${order.coupon_code})` : '';
    extraRows.push(`<tr class="sub discount"><td colspan="2">Descuento${couponLabel}</td><td class="amount">−${fmt(Number(order.discount))}</td></tr>`);
  }
  if (Number(order.loyalty_discount) > 0) {
    extraRows.push(`<tr class="sub discount"><td colspan="2">Puntos canjeados (${Number(order.loyalty_points_redeemed)})</td><td class="amount">−${fmt(Number(order.loyalty_discount))}</td></tr>`);
  }

  const paymentHtml = showsPayment(order) ? (() => {
    const method = labelOf(order.payment_method);
    let changeHtml = '';
    if (countsAsCash(order.payment_method) && order.cash_amount && order.cash_amount > 0) {
      const change = Number(order.cash_amount) - Number(order.total);
      changeHtml = `<p class="small">Paga con ${fmt(Number(order.cash_amount))} · Cambio: ${fmt(change)}</p>`;
    }
    return `<p class="payment">${method}</p>${changeHtml}`;
  })() : '';

  const notesHtml = order.notes
    ? `<div class="notes">Nota: ${order.notes}</div>`
    : '';

  const addressHtml = (() => {
    if (order.order_type === 'DELIVERY' && order.address)
      return `<p class="small">${order.address}${order.delivery_zone ? ` · ${order.delivery_zone}` : ''}</p>`;
    if (order.order_type === 'DINE_IN' && order.address)
      return `<p class="small">${order.address}</p>`;
    return '';
  })();

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Recibo ${order.order_number}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Courier New', monospace;
    font-size: 12px;
    color: #000;
    background: #fff;
    width: 80mm;
    margin: 0 auto;
    padding: 8mm 4mm;
  }
  .center { text-align: center; }
  .restaurant { font-size: 16px; font-weight: bold; margin-bottom: 2px; }
  .order-num { font-size: 22px; font-weight: bold; letter-spacing: 2px; margin: 6px 0 2px; }
  .date { font-size: 10px; color: #555; margin-bottom: 6px; }
  .sep { border: none; border-top: 1px dashed #999; margin: 7px 0; }
  .label { font-size: 10px; color: #777; text-transform: uppercase; letter-spacing: .5px; }
  .value { font-size: 12px; font-weight: 600; }
  .small { font-size: 10px; color: #555; }
  table { width: 100%; border-collapse: collapse; margin: 4px 0; }
  .qty { width: 22px; vertical-align: top; padding-top: 2px; font-size: 11px; }
  .desc { padding: 0 4px; line-height: 1.35; }
  .opts { font-size: 10px; color: #666; }
  .amount { text-align: right; white-space: nowrap; font-weight: 600; vertical-align: top; padding-top: 2px; }
  tr.persona td { font-weight: 700; padding-top: 6px; }
  tr.sub td { font-size: 11px; padding-top: 2px; }
  tr.discount td { color: #008800; }
  .total-row { font-size: 15px; font-weight: bold; border-top: 1px solid #000; padding-top: 5px; margin-top: 4px; display: flex; justify-content: space-between; }
  .payment { font-size: 12px; font-weight: 600; margin-top: 5px; }
  .notes { font-size: 11px; color: #333; font-style: italic; margin-top: 4px; padding: 4px 0; border-top: 1px dashed #ccc; }
  .footer { text-align: center; font-size: 10px; color: #888; margin-top: 10px; }
  @media print {
    body { width: 100%; padding: 0; }
    @page { margin: 4mm; size: 80mm auto; }
  }
</style>
</head>
<body>
<div class="center">
  <div class="restaurant">${restaurantName || 'Restaurante'}</div>
  <div class="order-num">#${order.order_number}</div>
  <div class="date">${dateStr}</div>
</div>
<hr class="sep">
<div class="label">Cliente</div>
<div class="value">${nombreConGrupo(order.customer_name, order.items)}</div>
${telefonoReal(order.customer_phone) ? `<div class="small">${order.customer_phone}</div>` : ''}
<div class="label" style="margin-top:5px">Tipo</div>
<div class="value">${orderTypeLabel}</div>
${addressHtml}
<hr class="sep">
<table>
  <tbody>
    ${itemsHtml}
  </tbody>
</table>
<table>
  <tbody>
    ${extraRows.join('')}
  </tbody>
</table>
<hr class="sep">
<div class="total-row">
  <span>TOTAL</span>
  <span>${fmt(Number(order.total))}</span>
</div>
${paymentHtml}
${notesHtml}
<div class="footer">Este recibo no es una factura<br>¡Gracias por su preferencia!</div>
</body>
</html>`;
}
