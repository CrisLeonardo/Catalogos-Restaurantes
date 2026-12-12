'use client';

import { useEffect, useRef, useTransition, useState } from 'react';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons';
import { labelOf, countsAsCash } from '@/lib/payment-method';
import { updateOrderStatus, printReceiptViaAgent, reprintKitchenTicket, type IntentoPedido } from '@/lib/actions/orders';
import type { OrderStatus } from '@/types';
import { terminarPedidoDePrueba } from '@/lib/actions/primeros-pasos';
import { remainingQuantity, type OrderWithItems } from '@/lib/db/orders';
import { printTicket, isKitchenAutoPrintEnabled, markKitchenPrinted, hasPrinterConfigured } from '@/lib/printing';
import { buildKitchenEscPos, buildReceiptEscPos, ticketTime, ticketDateTime, type TicketFormat } from '@/lib/escpos';
import VoidOrderDialog from '@/components/admin/void-order-dialog';
import {
  STATUS_LABEL, STATUS_CHIP, nextStatus, nextLabel, isCardTerminal,
  stageClock, fmtElapsed, clockChipClass,
} from '@/lib/order-status';
import { sourceBadge } from '@/lib/order-source';
import { assignDriver } from '@/lib/actions/drivers';
import { esHoy } from '@/lib/dates';
import { shortOrderNumber } from '@/lib/order-number';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fmtCurrency, type PanelCurrency } from '@/lib/money';
import CobroPedido from '@/components/admin/cobro-pedido';
import { estadoDelCobro, type ResumenPedidoVivo } from '@/lib/pedidos-en-vivo';
import styles from './pedidos-en-vivo.module.css';
import { estacionDe, lineasVivas } from '@/lib/cocina/tablero';

const OrderLocationMap = dynamic(() => import('./order-location-map'), { ssr: false });

/** Moneda del restaurante (viene del tema resuelto en el servidor). */
export type { PanelCurrency };

const money = (n: number, c: PanelCurrency): string => fmtCurrency(n, c);

/* ── Origen del pedido ────────────────────────────────────────
   El dueño necesita distinguir de un vistazo si lo tomó un mesero, si el
   comensal lo pidió con el QR de su mesa o si entró por internet.

   El canal externo (migración 101) manda sobre todo lo demás: si el pedido
   llegó por WhatsApp o por una plataforma, eso es lo que hay que ver — que
   nadie del local lo escribió. "En línea" a secas ocultaría justo ese dato. */
function originLabel(order: OrderWithItems): { icon: string; text: string } {
  const channel = sourceBadge(order.source);
  if (channel) return channel;
  if (order.waiter_name) return { icon: 'userPlus', text: order.waiter_name };
  if (order.order_type === 'DINE_IN') return { icon: 'grid', text: 'QR en mesa' };
  return { icon: 'globe', text: 'En línea' };
}

function typeLabel(order: OrderWithItems): { icon: string; text: string } {
  if (order.order_type === 'PICKUP')  return { icon: 'bag', text: 'Para llevar' };
  if (order.order_type === 'DINE_IN') return { icon: 'utensils', text: 'Comer en local' };
  return { icon: 'truck', text: 'A domicilio' };
}

function buildKitchenHtml(order: OrderWithItems, restaurantName: string, format: TicketFormat): string {
  const orderTypeLabel =
    order.order_type === 'PICKUP'  ? 'Para llevar' :
    order.order_type === 'DINE_IN' ? 'Comer en local' : 'A domicilio';

  const timeStr = ticketTime(order.created_at, format);

  const itemsHtml = order.items.map((item) => {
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
  }).join('');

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
<div class="meta"><strong>Cliente:</strong> ${order.customer_name}</div>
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
function showsPayment(order: { order_type: string; status: string }): boolean {
  return order.order_type !== 'DINE_IN' || order.status === 'DELIVERED';
}

function buildReceiptHtml(order: OrderWithItems, currency: PanelCurrency, restaurantName: string, format: TicketFormat): string {
  function fmt(n: number) { return money(n, currency); }

  const orderTypeLabel =
    order.order_type === 'PICKUP'   ? 'Para llevar' :
    order.order_type === 'DINE_IN'  ? 'Comer en local' : 'A domicilio';

  const dateStr = ticketDateTime(order.created_at, format);

  const itemsHtml = order.items.map((item) => {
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
  }).join('');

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
<div class="value">${order.customer_name}</div>
<div class="small">${order.customer_phone}</div>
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
<div class="footer">¡Gracias por su preferencia!</div>
</body>
</html>`;
}

export default function OrderCard({
  order,
  currency,
  restaurantName,
  ticketFormat,
  now = null,
  kitchenYellowMin = 10,
  kitchenRedMin = 20,
  agentKitchen = false,
  agentReceipt = false,
  fallosDeImpresion = {},
  drivers = [],
  restaurantId,
  resumenPorPedido,
  onHistorial,
  onCambios,
  onError,
  online,
  compacto = false,
  abierto = false,
  onAbrir,
  saltarListo = false,
  cocinaConPantalla = true,
}: {
  order: OrderWithItems;
  currency: PanelCurrency;
  restaurantName: string;
  /** Zona horaria + locale del restaurante — la hora del ticket es la del local. */
  ticketFormat: TicketFormat;
  /** Reloj compartido del panel (null antes de hidratar: evita mismatch SSR). */
  now?: number | null;
  kitchenYellowMin?: number;
  kitchenRedMin?: number;
  /** El Agente Leogin imprime la comanda (servidor) → no imprimir también desde el navegador. */
  agentKitchen?: boolean;
  /** Estaciones que no imprimieron, por id de pedido (M-07). */
  fallosDeImpresion?: Record<string, { stationId: string; stationName: string }[]>;
  /** El Agente Leogin imprime el recibo (servidor) → el botón encola en vez de usar el navegador. */
  agentReceipt?: boolean;
  /** Repartidores activos (Fase 2). Vacío o ausente = no se ofrece asignar:
   *  el panel del mesero y el diálogo de anulación reusan esta tarjeta y ahí
   *  no se reparte nada. */
  drivers?: { id: string; nombre: string }[];
  restaurantId?: string;
  resumenPorPedido: Record<string, ResumenPedidoVivo>;
  onHistorial: (id: string) => void;
  onCambios: () => void;
  onError: (texto: string) => void;
  online: boolean;
  /** Teléfono y tablet (auditoría 28-nov, PED-02; maqueta del 29-nov): un
   *  renglón con la acción principal; al tocarlo se abre la tarjeta entera. */
  compacto?: boolean;
  /** ¿Está abierto este pedido en la vista compacta? (uno a la vez). */
  abierto?: boolean;
  onAbrir?: (id: string | null) => void;
  /** Quien prepara también entrega: «En cocina» pasa directo a la entrega. */
  saltarListo?: boolean;
  /** Sin pantalla en la cocina nadie marca estaciones: no se espera por ellas. */
  cocinaConPantalla?: boolean;
}) {
  const [isPending, start] = useTransition();
  const [mapOpen, setMapOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<'order' | { id: string; name: string; remainingQty: number } | null>(null);
  const [printMsg, setPrintMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [printing, setPrinting] = useState<'receipt' | 'kitchen' | null>(null);
  const enviando = useRef(false);
  const ultimoIntento = useRef<IntentoPedido | null>(null);
  const resumen = resumenPorPedido[order.id];
  const flujo = { saltarListo };
  const next = nextStatus(order.status, order.order_type, flujo);
  /* Pedido de prueba del dueño (ficha 2.2, migración 183): recorre aceptar,
     cocina y listo como cualquiera; al final se TERMINA en vez de entregarse
     y no cuenta en cifras, caja, puntos ni existencias. */
  const esPrueba = order.es_prueba === true;
  const terminaPrueba = esPrueba && !!restaurantId && (order.status === 'READY' || order.status === 'TRANSIT');
  /* Entregar no es cobrar (auditoría 26-nov, migración 207): un pedido en
     línea con saldo abre la hoja de cobro al entregarse, y uno entregado
     sin cobro ofrece cobrarlo. Las mesas se cobran en Servicio. */
  const porCobrar = Math.max(0, Math.round((Number(order.total) - (resumen?.cobrado ?? 0)) * 100) / 100);
  const pideCobro = !esPrueba && !!restaurantId && order.order_type !== 'DINE_IN' && Number(order.total) > 0 && porCobrar > 0.004;
  const [hojaCobro, setHojaCobro] = useState<null | 'entregar' | 'cobrar'>(null);
  const lineasEnCocina = order.status === 'PREP' ? lineasVivas(order) : [];
  const esperaEstaciones = cocinaConPantalla
    && new Set(lineasEnCocina.map(estacionDe)).size > 1 && lineasEnCocina.some((l) => !l.cocina_preparada_at);

  function flashPrint(text: string, ok: boolean) {
    setPrintMsg({ text, ok });
    setTimeout(() => setPrintMsg(null), 4500);
  }

  async function handlePrintReceipt() {
    setPrintMsg(null);
    // Con agente: el recibo se genera e imprime en el servidor (funciona en móvil).
    if (agentReceipt) {
      setPrinting('receipt');
      const res = await printReceiptViaAgent(order.id);
      setPrinting(null);
      // Antes esto era `void printReceiptViaAgent(...)`: sin impresora de caja
      // asignada no pasaba nada y nadie sabía por qué.
      flashPrint(res.error ?? 'Recibo enviado a la impresora de caja.', !res.error);
      return;
    }
    void printTicket(
      'receipt',
      buildReceiptHtml(order, currency, restaurantName, ticketFormat),
      () => buildReceiptEscPos(order, currency, restaurantName, ticketFormat),
    );
  }

  /** Copia de la comanda, marcada "NO COCINAR" para que no salga el plato dos veces.
   *  Con `stationId` reintenta SOLO esa estación: si la barra no imprimió,
   *  volver a sacar la comanda entera por la cocina pondría a la plancha a
   *  cocinar dos veces lo mismo. */
  async function handleReprintKitchen(stationId?: string, stationName?: string) {
    setPrintMsg(null);
    setPrinting('kitchen');
    const res = await reprintKitchenTicket(order.id, stationId);
    setPrinting(null);
    flashPrint(
      res.error ?? (stationName ? `Comanda reenviada a ${stationName}.` : 'Copia de la comanda enviada a cocina.'),
      !res.error,
    );
  }

  /* Estaciones que no lograron imprimir este pedido (M-07). Sin este aviso,
     repartir la comanda cambiaría un fallo RUIDOSO —hoy no sale ningún
     papel y todos se enteran en dos minutos— por uno callado: la cocina
     imprime, la barra no, y nadie lo sabe hasta que el cliente pregunta por
     su cerveza. */
  const fallos = fallosDeImpresion[order.id] ?? [];

  function intentoActual(): IntentoPedido {
    if (ultimoIntento.current?.version !== order.updated_at) {
      ultimoIntento.current = { id: crypto.randomUUID(), estado: order.status, version: order.updated_at };
    }
    return ultimoIntento.current;
  }

  /** La entrega desde la hoja de cobro: devuelve el error, o null. */
  async function entregarDesdeCobro(): Promise<string | null> {
    if (!next) return 'Este pedido ya no se puede entregar.';
    try {
      const res = await updateOrderStatus(order.id, next, intentoActual());
      return res.error ?? null;
    } catch {
      return 'Se perdió la respuesta. Revisa el estado del pedido.';
    }
  }

  /* DESHACER ANTES DE QUE OCURRA (auditoría de error humano, EH-09).
     Avanzar el pedido equivocado era un toque sin vuelta: el servidor solo
     deja ir hacia adelante (mig. 176) y entregar mueve puntos, existencias y
     factura, así que deshacer DESPUÉS exigiría revertir todo eso. En su
     lugar el cambio espera unos segundos con «Deshacer» y solo entonces
     sale; deshecho, no llegó a ningún lado. Si la tarjeta desaparece antes
     (otra pantalla, filtro), se envía en ese momento: era lo que se quiso. */
  const ESPERA_DESHACER_MS = 4000;
  const [espera, setEspera] = useState<{ destino: OrderStatus; quedan: number } | null>(null);
  const pendiente = useRef<{ timer: ReturnType<typeof setTimeout>; destino: OrderStatus; intento: IntentoPedido } | null>(null);

  function enviarAvance(destino: OrderStatus, intento: IntentoPedido) {
    enviando.current = true;
    // La comanda por navegador NO se dispara aquí: la imprime el panel al ver
    // que el pedido entró a cocina, venga de donde venga (este botón, la
    // pantalla de cocina, un mesero o la cola offline). Ver OrdersPanel.
    start(async () => {
      try {
        const res = await updateOrderStatus(order.id, destino, intento);
        if (res.error) onError(res.error);
      } catch { onError('Se perdió la respuesta. Revisa el estado. Si la acción sigue disponible, vuelve a pulsarla para recuperar el resultado.'); }
      finally { enviando.current = false; onCambios(); }
    });
  }

  function handleAdvance() {
    if (!next || !online || enviando.current || pendiente.current) return;
    if (next === 'DELIVERED' && pideCobro && !terminaPrueba) { setHojaCobro('entregar'); return; }
    const intento = intentoActual();
    const destino = next;
    onError('');
    const enviar = () => {
      if (!pendiente.current) return;
      clearTimeout(pendiente.current.timer);
      pendiente.current = null;
      setEspera(null);
      enviarAvance(destino, intento);
    };
    pendiente.current = { timer: setTimeout(enviar, ESPERA_DESHACER_MS), destino, intento };
    setEspera({ destino, quedan: Math.round(ESPERA_DESHACER_MS / 1000) });
  }

  function deshacerAvance() {
    if (!pendiente.current) return;
    clearTimeout(pendiente.current.timer);
    pendiente.current = null;
    setEspera(null);
  }

  /* La cuenta atrás que se ve, segundo a segundo. */
  useEffect(() => {
    if (!espera) return;
    const id = setInterval(() => setEspera((e) => (e && e.quedan > 1 ? { ...e, quedan: e.quedan - 1 } : e)), 1000);
    return () => clearInterval(id);
  }, [espera?.destino]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Si la tarjeta se va con un cambio en espera, se manda ya. */
  const idPedido = order.id;
  useEffect(() => () => {
    const p = pendiente.current;
    if (!p) return;
    clearTimeout(p.timer);
    pendiente.current = null;
    void updateOrderStatus(idPedido, p.destino, p.intento).catch(() => {});
  }, [idPedido]);

  function handleTerminarPrueba() {
    if (!restaurantId || !online || enviando.current) return;
    enviando.current = true;
    onError('');
    start(async () => {
      try {
        const res = await terminarPedidoDePrueba(restaurantId, order.id);
        if ('error' in res) onError(res.error);
      } catch { onError('Se perdió la respuesta. Revisa el estado del pedido.'); }
      finally { enviando.current = false; onCambios(); }
    });
  }

  const isTerminal = isCardTerminal(order.status);

  const clock = stageClock(order, kitchenYellowMin, kitchenRedMin);
  const elapsedMs = clock && now != null ? now - new Date(clock.since).getTime() : 0;
  const elapsedMin = elapsedMs / 60000;
  /* UN solo reloj, con color por umbral (PED-02, maqueta D-2): verde a
     tiempo, ámbar al pasar el aviso, rojo al pasar el límite. Antes el
     tiempo salía tres veces (encabezado del grupo, chip y banda) y todo se
     teñía de rojo aunque fuera un aviso: fatiga de alarma. */
  const clockClass = clock && now != null
    ? (elapsedMin < clock.yellowMin ? 'chip-ok' : clockChipClass(elapsedMin, clock))
    : 'chip-neutral';
  /* La alarma de verdad —banda y borde rojos— solo al DOBLE del límite. */
  const isAlarm = clock != null && now != null && elapsedMin >= clock.redMin * 2;

  const origin = originLabel(order);
  const type = typeLabel(order);
  /* En un pedido de mesa sin nombre, nombre y dirección son los dos
     «Mesa 4»: se dice una vez. */
  const showAddress = !!order.address && (order.order_type === 'DELIVERY' || order.address !== order.customer_name);
  const entro = esHoy(order.created_at, ticketFormat.timezone)
    ? `entró a las ${ticketTime(order.created_at, ticketFormat)}`
    : `entró el ${ticketDateTime(order.created_at, ticketFormat)}`;

  /* Lo que necesita atención no se pliega (PED-02): impresora que falló,
     alarma de tiempo, aviso fallido o un cobro pendiente al entregar. */
  const atencion = fallos.length > 0 || isAlarm || !!resumen?.avisoFallido
    || (order.status === 'DELIVERED' && pideCobro) || !!printMsg;
  const plegado = compacto && !abierto && !atencion;
  const etiquetaAccion = isPending ? '…' : terminaPrueba ? 'Terminar la prueba'
    : next === 'DELIVERED' && pideCobro ? 'Entregar y cobrar' : next ? nextLabel(order.status, order.order_type, flujo) : '';

  if (plegado) {
    const platillos = order.items.reduce((n, it) => n + remainingQuantity(it, order.voids ?? []), 0);
    const quien = order.order_type === 'DINE_IN' ? null : order.customer_name?.trim().split(/\s+/)[0] || null;
    return (
      <article aria-label={`Pedido ${shortOrderNumber(order.order_number)}`} className="adm-pedido adm-pedido-fila" data-estado={order.status}>
        <button type="button" className="adm-pedido-fila-cuerpo" aria-expanded={false}
          onClick={() => onAbrir?.(order.id)}>
          <span className="adm-pedido-fila-titulo">
            {shortOrderNumber(order.order_number)} · {type.text} · <span className="t-mono">{money(Number(order.total), currency)}</span>
          </span>
          <span className="adm-pedido-fila-detalle">
            {[quien, `${platillos} ${platillos === 1 ? 'platillo' : 'platillos'}`].filter(Boolean).join(' · ')}
            {clock && now != null && (
              <span className={`chip ${clockClass}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
                <Icon name="clock" size={11} /> {fmtElapsed(elapsedMs)}
              </span>
            )}
          </span>
        </button>
        {/* El mismo «Deshacer» de 4 s que la tarjeta completa (EH-09). */}
        {espera && (
          <button type="button" onClick={deshacerAvance} aria-live="polite" className="press adm-pedido-fila-accion"
            style={{ background: 'var(--adm-card)', color: 'var(--u-text)', border: '1px solid var(--u-hair-2)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Icon name="undo" size={15} /> Deshacer · {espera.quedan} s
          </button>
        )}
        {!isTerminal && next && !esperaEstaciones && !espera && (
          <button type="button" onClick={terminaPrueba ? handleTerminarPrueba : handleAdvance}
            disabled={isPending || !online} className="press btn-accent adm-pedido-fila-accion">
            {etiquetaAccion}
          </button>
        )}
        {hojaCobro && restaurantId && (
          <CobroPedido
            restaurantId={restaurantId}
            orderId={order.id}
            numero={shortOrderNumber(order.order_number)}
            saldo={porCobrar}
            metodoIndicado={order.payment_method}
            pagaCon={order.cash_amount != null ? Number(order.cash_amount) : null}
            entregar={hojaCobro === 'entregar' ? entregarDesdeCobro : undefined}
            money={(n) => money(n, currency)}
            onClose={() => setHojaCobro(null)}
            onListo={(texto) => { setHojaCobro(null); flashPrint(texto, !texto.includes('No se')); onCambios(); }}
          />
        )}
      </article>
    );
  }

  return (
    <article
      aria-label={`Pedido ${shortOrderNumber(order.order_number)}`}
      // Cae con un rebote al llegar y, si es nuevo, se ilumina un instante
      // (`.adm-pedido` en admin.css).
      className="adm-pedido"
      data-estado={order.status}
      style={{
        borderRadius: 'var(--radius-lg)',
        /* La misma ficha que el resto del panel (T-12): el gris al 4 % del
           texto se veía apagado sobre el fondo gris en modo claro. */
        background: 'var(--adm-card, color-mix(in srgb, var(--u-text) 4%, transparent))',
        border: `1px solid ${isAlarm ? 'var(--c-danger-line)' : 'var(--adm-border, var(--u-hair))'}`,
        padding: 14,
        display: 'flex', flexDirection: 'column', gap: 10,
        transition: 'border-color 200ms',
      }}
    >
      {compacto && !atencion && (
        <button type="button" className="adm-pedido-plegar" aria-expanded onClick={() => onAbrir?.(null)}>
          <Icon name="chevronDown" size={14} style={{ transform: 'rotate(180deg)' }} /> Plegar
        </button>
      )}
      {/* Encabezado */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <h3 className={styles.numero}>
              <button type="button" className={styles.accion} onClick={() => onHistorial(order.id)}
                aria-label={`Historial de ${shortOrderNumber(order.order_number)}`}>{shortOrderNumber(order.order_number)}</button>
            </h3>
            <span className={`chip ${STATUS_CHIP[order.status]}`}>{STATUS_LABEL[order.status]}</span>
            {esPrueba && <span className="chip chip-info">Prueba</span>}
            {/* Cronómetro de la etapa actual: en el renglón del título, así
                los datos de abajo usan todo el ancho de la tarjeta. */}
            {clock && (
              <span
                className={`chip ${clockClass}`}
                title={`${clock.label} desde ${ticketTime(clock.since, ticketFormat)}`}
                style={{ flexShrink: 0, marginLeft: 'auto', alignSelf: 'center', fontVariantNumeric: 'tabular-nums' }}
              >
                <Icon name="clock" size={11} />
                {now == null ? '—' : `${elapsedMin >= clock.redMin ? 'Demora · ' : ''}${fmtElapsed(elapsedMs)}`}
              </span>
            )}
          </div>
          {/* Separados por espacio y no por «·»: si el renglón se parte, no
              queda un punto colgando al final (cada dato ya lleva icono). */}
          <p style={{ fontSize: 12, color: 'var(--u-text-3)', marginTop: 4, display: 'flex', alignItems: 'center', columnGap: 12, rowGap: 2, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Icon name={type.icon} size={12} style={{ display: 'inline' }} />
              {type.text}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Icon name={origin.icon} size={12} style={{ display: 'inline' }} />
              {origin.text}
            </span>
            <span style={{ whiteSpace: 'nowrap' }}>{entro}</span>
          </p>
          {showAddress && (
            <p style={{ fontSize: 12, color: 'var(--u-text-2)', marginTop: 3, display: 'flex', alignItems: 'flex-start', gap: 5 }}>
              <Icon name={order.order_type === 'DELIVERY' ? 'mapPin' : 'grid'} size={12} style={{ display: 'inline', flexShrink: 0, marginTop: 2 }} />
              <span>{order.address}{order.delivery_zone ? ` · ${order.delivery_zone}` : ''}</span>
            </p>
          )}
          {order.synced_from_hub && (
            <span
              title="Este pedido se tomó sin conexión (hub local) y se sincronizó al volver la señal."
              className="chip chip-warn"
              style={{ marginTop: 5 }}
            >
              <Icon name="plug" size={11} /> Tomado sin conexión
            </span>
          )}

          {/* Asignación de repartidor (Fase 2). Solo a domicilio, solo mientras
              el pedido sigue vivo y solo si el restaurante tiene repartidores. */}
          {drivers.length > 0 && restaurantId && order.order_type === 'DELIVERY'
            && order.status !== 'DELIVERED' && order.status !== 'CANCEL' && (
            <form action={assignDriver} style={{ marginTop: 8 }}>
              <input type="hidden" name="restaurantId" value={restaurantId} />
              <input type="hidden" name="orderId" value={order.id} />
              <label
                htmlFor={`drv-${order.id}`}
                style={{ fontSize: 11, color: 'var(--u-text-4)', display: 'block', marginBottom: 4 }}
              >
                Repartidor
              </label>
              <select
                id={`drv-${order.id}`}
                name="driverId"
                defaultValue={order.driver_id ?? ''}
                disabled={!online}
                onChange={(e) => e.currentTarget.form?.requestSubmit()}
                className="adm-field adm-field-sm adm-field-auto"
                style={{ maxWidth: '100%' }}
              >
                <option value="">Sin asignar</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>{d.nombre}</option>
                ))}
              </select>
            </form>
          )}
        </div>

      </div>

      {order.notes && <p className="note note-warn"><Icon name="edit" size={14} /> {order.notes}</p>}
      <p className={styles.estadoCobro}>{estadoDelCobro(resumen, Number(order.total), order.cash_collected)}</p>
      {resumen?.avisoFallido && <p className="note note-danger">Falló un aviso al cliente. Revisa el historial.</p>}

      {/* Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, borderTop: '1px solid var(--u-hair)', paddingTop: 8 }}>
        {order.items.map((item) => {
          const remaining = remainingQuantity(item, order.voids ?? []);
          const voidedQty = item.quantity - remaining;
          const unitPrice = item.quantity > 0 ? Number(item.subtotal) / item.quantity : 0;
          return (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <span style={{ fontSize: 14, color: 'var(--u-text-2)', minWidth: 0 }}>
                {remaining}× {item.name_snapshot}
                {voidedQty > 0 && (
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--c-danger)', marginTop: 1, fontWeight: 600 }}>
                    {voidedQty} anulada{voidedQty === 1 ? '' : 's'}
                  </span>
                )}
                {item.options_snapshot && item.options_snapshot.length > 0 && (
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--u-text-3)', marginTop: 1 }}>
                    {item.options_snapshot.map((o) => o.variant ? `${o.choice} (${o.variant})` : o.choice).join(' · ')}
                  </span>
                )}
                {item.note && (
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--c-warn)', marginTop: 1, fontWeight: 700 }}>
                    ⚠ {item.note}
                  </span>
                )}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                <span className="t-mono" style={{ fontSize: 13, fontWeight: 600, color: 'var(--u-text)' }}>
                  {money(unitPrice * remaining, currency)}
                </span>
                {!isTerminal && remaining > 0 && (
                  <button
                    type="button"
                    onClick={() => setVoidTarget({ id: item.id, name: item.name_snapshot, remainingQty: remaining })}
                    disabled={isPending || !online}
                    title="Anular este platillo"
                    aria-label={`Anular ${item.name_snapshot}`}
                    className="press chip-danger order-void-x tap44"
                    style={{ width: 22, height: 22, borderRadius: 'var(--radius-sm)', borderWidth: 1, borderStyle: 'solid', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                  >
                    <Icon name="x" size={11} />
                  </button>
                )}
              </span>
            </div>
          );
        })}
        {Number(order.delivery_fee) > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--u-text-3)' }}>Envío</span>
            <span style={{ fontSize: 12, color: 'var(--u-text-2)' }}>
              {money(Number(order.delivery_fee), currency)}
            </span>
          </div>
        )}
        {Number(order.tip) > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--u-text-3)' }}>Propina</span>
            <span style={{ fontSize: 12, color: 'var(--u-text-2)' }}>
              {money(Number(order.tip), currency)}
            </span>
          </div>
        )}
        {Number(order.discount) > 0 && (
          <div className="note note-ok" style={{ justifyContent: 'space-between', alignItems: 'center', padding: '5px 9px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Icon name="tag" size={12} style={{ display: 'inline' }} /> Cupón
              {order.coupon_code && (
                <span className="t-mono" style={{ fontSize: 11, fontWeight: 700, padding: '2px 6px', borderRadius: 'var(--radius-sm)', background: 'var(--c-ok-bg)' }}>
                  {order.coupon_code}
                </span>
              )}
            </span>
            <span style={{ fontWeight: 700 }}>−{money(Number(order.discount), currency)}</span>
          </div>
        )}
        {Number(order.loyalty_discount) > 0 && (
          <div className="note note-ok" style={{ justifyContent: 'space-between', alignItems: 'center', padding: '5px 9px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Icon name="star" size={12} style={{ display: 'inline' }} /> {Number(order.loyalty_points_redeemed)} puntos canjeados
            </span>
            <span style={{ fontWeight: 700 }}>−{money(Number(order.loyalty_discount), currency)}</span>
          </div>
        )}
        <div style={{ borderTop: '1px solid var(--u-hair)', marginTop: 4, paddingTop: 6, display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14, color: 'var(--u-text-3)' }}>Total</span>
          <div style={{ textAlign: 'right' }}>
            {(Number(order.discount) > 0 || Number(order.loyalty_discount) > 0) && (
              <div style={{ fontSize: 11, color: 'var(--u-text-4)', textDecoration: 'line-through', marginBottom: 1 }}>
                {money(Number(order.total) + Number(order.discount) + Number(order.loyalty_discount), currency)}
              </div>
            )}
            <span className="t-mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--u-text)' }}>
              {money(Number(order.total), currency)}
            </span>
          </div>
        </div>
        {/* Método de pago. En una mesa no se sabe hasta que se cobra, así
            que solo se enseña una vez cerrada (ver freeTable). */}
        {showsPayment(order) && (
          <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span className="chip chip-neutral" style={{ alignSelf: 'flex-start' }}>
              <Icon name={countsAsCash(order.payment_method) ? 'banknote' : 'creditCard'} size={12} />
              Método indicado · {labelOf(order.payment_method)}
            </span>
            {countsAsCash(order.payment_method) && order.cash_amount != null && order.cash_amount > 0 && (
              <p style={{ fontSize: 11, color: 'var(--u-text-3)', margin: 0 }}>
                Paga con <strong style={{ color: 'var(--u-text-2)' }}>{money(Number(order.cash_amount), currency)}</strong>
                {' · '}cambio: <strong style={{ color: 'var(--u-text-2)' }}>{money(Number(order.cash_amount) - Number(order.total), currency)}</strong>
              </p>
            )}
          </div>
        )}
        <p className={styles.contacto}>{order.customer_name}
          {order.customer_phone && order.customer_phone !== '00000000' && <a href={`tel:${order.customer_phone}`} className={styles.accion}>{order.customer_phone}</a>}
        </p>
        {/* La sorpresa de la casa (PLAN_MOMENTOS_PICO M4): el cliente la ve
            al enviar su pedido; aquí el personal sabe qué regalar. */}
        {order.sorpresa && (
          <div className="note note-ok" style={{ marginTop: 4 }}>
            <Icon name="gift" size={13} style={{ flexShrink: 0, marginTop: 1 }} />
            <span><strong>Sorpresa de la casa:</strong> {order.sorpresa}</span>
          </div>
        )}
      </div>

      {/* Mapa de entrega (solo DELIVERY con coordenadas) */}
      {order.order_type === 'DELIVERY' && order.delivery_lat && order.delivery_lng && (
        <div>
          <button
            type="button"
            onClick={() => setMapOpen((v) => !v)}
            className="press btn-tinted chip-info"
            style={{ padding: '6px 12px', fontSize: 12, borderRadius: 'var(--radius-sm)' }}
          >
            <Icon name="mapPin" size={13} /> {mapOpen ? 'Ocultar mapa' : 'Ver ubicación del cliente'}
          </button>
          {mapOpen && (
            <div style={{ marginTop: 8 }}>
              <OrderLocationMap lat={order.delivery_lat} lng={order.delivery_lng} />
            </div>
          )}
        </div>
      )}

      {printMsg && (
        <div className={`note ${printMsg.ok ? 'note-ok' : 'note-danger'}`}>
          <Icon name={printMsg.ok ? 'check' : 'alertCircle'} size={14} style={{ flexShrink: 0, marginTop: 1 }} /> {printMsg.text}
        </div>
      )}

      {order.status === 'DELIVERED' && pideCobro && (
        <button type="button" onClick={() => setHojaCobro('cobrar')} disabled={!online}
          className="press btn-tinted" style={{ minHeight: 44, borderRadius: 'var(--radius-lg)', fontWeight: 700, fontSize: 14, cursor: 'pointer', border: '1px solid var(--u-hair)' }}>
          Cobrar {money(porCobrar, currency)}
        </button>
      )}

      {hojaCobro && restaurantId && (
        <CobroPedido
          restaurantId={restaurantId}
          orderId={order.id}
          numero={shortOrderNumber(order.order_number)}
          saldo={porCobrar}
          metodoIndicado={order.payment_method}
          pagaCon={order.cash_amount != null ? Number(order.cash_amount) : null}
          entregar={hojaCobro === 'entregar' ? entregarDesdeCobro : undefined}
          money={(n) => money(n, currency)}
          onClose={() => setHojaCobro(null)}
          onListo={(texto) => { setHojaCobro(null); flashPrint(texto, !texto.includes('No se')); onCambios(); }}
        />
      )}

      {/* Acciones (PED-02): UN botón principal —lo que toca ahora— y «⋯» con
          lo que se usa de vez en cuando (recibo, copia de comanda) y anular,
          que es destructivo y no debe estar a un dedo del principal. */}
      {!isTerminal && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {esperaEstaciones && <a href="./cocina" className={styles.accion}>Completar estaciones en Cocina</a>}
          {espera && (
            <button
              type="button"
              onClick={deshacerAvance}
              className="press"
              aria-live="polite"
              style={{
                flex: 1, minHeight: 44, padding: '0 12px', borderRadius: 'var(--radius-lg)',
                fontWeight: 700, fontSize: 14, cursor: 'pointer',
                background: 'var(--adm-card)', color: 'var(--u-text)', border: '1px solid var(--u-hair-2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              <Icon name="undo" size={16} />
              {`Deshacer «${STATUS_LABEL[espera.destino]}» · ${espera.quedan} s`}
            </button>
          )}
          {next && !esperaEstaciones && !espera && (
            <button
              onClick={terminaPrueba ? handleTerminarPrueba : handleAdvance}
              disabled={isPending || !online}
              className="press btn-accent"
              style={{
                flex: 1, minHeight: 44, padding: '0 12px',
                borderRadius: 'var(--radius-lg)',
                fontWeight: 700, fontSize: 14,
                cursor: isPending ? 'not-allowed' : 'pointer',
                border: 'none',
                opacity: isPending ? 0.7 : 1,
              }}
            >
              {isPending ? '…' : terminaPrueba ? 'Terminar la prueba'
                : next === 'DELIVERED' && pideCobro ? 'Entregar y cobrar' : nextLabel(order.status, order.order_type, flujo)}
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Más acciones del pedido ${shortOrderNumber(order.order_number)}`}
              className="press"
              disabled={isPending || !online}
              style={{
                width: 44, height: 44, flexShrink: 0, borderRadius: 'var(--radius-lg)',
                display: 'grid', placeItems: 'center', cursor: 'pointer',
                background: 'color-mix(in srgb, var(--u-text) 4%, transparent)',
                border: '1px solid var(--u-hair)', color: 'var(--u-text)',
              }}
            >
              <Icon name="more" size={18} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handlePrintReceipt} disabled={printing !== null} className="min-h-11">
                <Icon name="print" size={15} /> {printing === 'receipt' ? 'Enviando…' : 'Recibo'}
              </DropdownMenuItem>
              {agentKitchen && (
                <DropdownMenuItem onClick={() => handleReprintKitchen()} disabled={printing !== null} className="min-h-11">
                  <Icon name="print" size={15} /> {printing === 'kitchen' ? 'Enviando…' : 'Copia de comanda'}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {esPrueba && restaurantId ? (
                <DropdownMenuItem onClick={handleTerminarPrueba} className="min-h-11">
                  <Icon name="check" size={15} /> Terminar la prueba
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => setVoidTarget('order')} variant="destructive" className="min-h-11">
                  <Icon name="x" size={15} /> Anular pedido
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {/* Una estación que no imprimió, con su remedio al lado: el aviso y
          el botón que lo arregla tienen que estar en el mismo sitio. */}
      {fallos.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {fallos.map((f) => (
            <div
              key={f.stationId}
              className="chip-danger"
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '8px 10px', borderRadius: 'var(--radius-lg)',
                fontSize: 12, fontWeight: 600,
              }}
            >
              <Icon name="alertCircle" size={14} />
              <span style={{ flex: 1, minWidth: 0 }}>{f.stationName}: no imprimió</span>
              <button
                type="button"
                onClick={() => handleReprintKitchen(f.stationId || undefined, f.stationName)}
                disabled={printing !== null}
                className="press"
                style={{
                  padding: '4px 10px', borderRadius: 'var(--radius-md)',
                  fontSize: 12, fontWeight: 700, cursor: printing ? 'wait' : 'pointer',
                  background: 'color-mix(in srgb, currentColor 12%, transparent)',
                  border: '1px solid color-mix(in srgb, currentColor 35%, transparent)',
                  color: 'inherit',
                }}
              >
                {printing === 'kitchen' ? 'Enviando…' : 'Reintentar'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Impresión de un pedido ya cerrado (en uno vivo va en el «⋯»). */}
      {isTerminal && (
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button
          type="button"
          onClick={handlePrintReceipt}
          disabled={printing !== null}
          className="press"
          style={{
            flex: 1, padding: '8px 10px',
            borderRadius: 'var(--radius-lg)',
            fontWeight: 600, fontSize: 12,
            cursor: printing ? 'wait' : 'pointer',
            background: 'color-mix(in srgb, var(--u-text) 4%, transparent)',
            border: '1px solid var(--u-hair)',
            color: 'var(--u-text-3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}
        >
          <Icon name="print" size={14} /> {printing === 'receipt' ? 'Enviando…' : 'Recibo'}
        </button>
        {agentKitchen && (
          <button
            type="button"
            onClick={() => handleReprintKitchen()}
            disabled={printing !== null}
            title="Vuelve a sacar la comanda en cocina, marcada como COPIA para que no la preparen dos veces."
            className="press"
            style={{
              flex: 1, padding: '8px 10px',
              borderRadius: 'var(--radius-lg)',
              fontWeight: 600, fontSize: 12,
              cursor: printing ? 'wait' : 'pointer',
              background: 'color-mix(in srgb, var(--u-text) 4%, transparent)',
              border: '1px solid var(--u-hair)',
              color: 'var(--u-text-3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            }}
          >
            <Icon name="print" size={14} /> {printing === 'kitchen' ? 'Enviando…' : 'Copia de comanda'}
          </button>
        )}
      </div>
      )}

      {voidTarget && (
        <VoidOrderDialog
          orderId={order.id}
          orderStatus={order.status}
          version={order.updated_at}
          cobro={resumen && resumen.movimientos > 0 ? money(resumen.cobrado, currency) : undefined}
          item={voidTarget === 'order' ? null : voidTarget}
          onClose={() => setVoidTarget(null)}
          onDone={() => { setVoidTarget(null); onCambios(); }}
        />
      )}
    </article>
  );
}
