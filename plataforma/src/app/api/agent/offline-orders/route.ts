/* ============================================================
   POST /api/agent/offline-orders
   El hub local manda acá los pedidos que tomó sin conexión (ya
   impresos localmente) para sincronizarlos con la nube. Autenticación:
   Authorization: Bearer <token-del-agente> (igual que /poll y /ack).

   Body: { orders: unknown[] } — cada uno con la misma forma que
   createOrderSchema (lo que checkout-form.tsx ya arma para createOrder;
   el hub reusa ese mismo payload). rewardLines/couponCode se ignoran
   aquí: el hub no soporta cupones ni lealtad sin conexión.

   Cada pedido se re-valida contra la BD REAL (nunca se confía en el
   snapshot del hub, que puede estar desactualizado) y se crea vía
   place_order, idempotente por client_id (migración 061) — reintentar
   el envío de un pedido ya sincronizado no lo duplica.

   IMPORTANTE: NO se encola comanda de cocina aquí (enqueueKitchenForOrder)
   — el hub YA imprimió la comanda al instante cuando aceptó el pedido;
   hacerlo de nuevo sería una impresión duplicada.

   Y como ya se imprimió, casi seguro ya se sirvió: que el platillo se haya
   agotado mientras tanto no es motivo para rechazarlo, porque esa comida se
   perdería de la caja. Solo se rechaza lo que no se puede registrar, y
   entonces se le avisa al local para que lo apunte a mano. Un tropiezo de la
   base NO es un rechazo: el pedido no aparece en la respuesta y el hub lo
   vuelve a mandar en un minuto (los rechazados no los reintenta nunca).

   Respuesta: { results: [{ clientId, ok, orderId?, orderNumber?, error? }] }
   ============================================================ */

import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { authenticateAgent, type AgentIdentity } from '@/lib/print-agent';
import { createOrderSchema } from '@/lib/schemas';
import { resolveItemOptions } from '@/lib/order-options';
import { resolveTheme, computeTip, type ThemeRow } from '@/lib/theme/resolve';
import { sendPushToRestaurant } from '@/lib/push';
import { leerCartel } from '@/lib/db/carteles';
import { baseConCartel } from '@/lib/cartel';
import { faltaLaFuncion } from '@/lib/db/migracion-ausente';
import type { ProductOptionGroup, OrderItemOption } from '@/types';

export const runtime = 'nodejs';

/** El pedido se tomó sin internet y llega después: la oferta de un cartel se
    respeta un día más, y solo si fue el precio que vio el comensal. */
const GRACIA_SIN_INTERNET_MS = 24 * 60 * 60 * 1000;

type Db = ReturnType<typeof createServiceClient>;

interface SyncResult {
  clientId: string | null;
  ok: boolean;
  orderId?: string;
  orderNumber?: string;
  error?: string;
}

/** La base no respondió: el hub conserva el pedido y lo reintenta. */
class VolverAIntentar extends Error {}

async function syncOne(db: Db, agent: AgentIdentity, rawOrder: unknown): Promise<SyncResult> {
  const parsed = createOrderSchema.safeParse(rawOrder);
  if (!parsed.success) {
    // Aún inválido, devolver el clientId crudo si viene: sin él, el agente no
    // puede marcar el pedido como fallido y lo reintentaría cada 60s para
    // siempre (mensaje envenenado en la cola del hub).
    const rawClientId = (rawOrder as { clientId?: unknown } | null)?.clientId;
    return {
      clientId: typeof rawClientId === 'string' ? rawClientId : null,
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Datos inválidos.',
    };
  }
  const { restaurantId, items, customer, paymentMethod, cashAmount, tipAccepted, clientId, waiterId } = parsed.data;

  if (restaurantId !== agent.restaurantId) {
    return { clientId: clientId ?? null, ok: false, error: 'El pedido no pertenece a este restaurante.' };
  }
  if (!clientId) {
    return { clientId: null, ok: false, error: 'Falta clientId — no se puede sincronizar de forma segura.' };
  }

  // Idempotente: si este client_id ya sincronizó, no repetir nada (ni
  // siquiera la lectura de productos) — solo confirmar que ya existe.
  const yaEntro = async (): Promise<SyncResult | null> => {
    const { data, error } = await db
      .from('orders')
      .select('id, order_number')
      .eq('restaurant_id', restaurantId)
      .eq('client_id', clientId)
      .maybeSingle();
    if (error) throw new VolverAIntentar(error.message);
    return data ? { clientId, ok: true, orderId: data.id as string, orderNumber: data.order_number as string } : null;
  };
  const existing = await yaEntro();
  if (existing) return existing;

  const { data: restaurant, error: restaurantError } = await db
    .from('restaurants')
    .select('id, modules, status')
    .eq('id', restaurantId)
    .maybeSingle();
  if (restaurantError) throw new VolverAIntentar(restaurantError.message);
  if (!restaurant) return { clientId, ok: false, error: 'Restaurante no encontrado.' };
  if (restaurant.status !== 'active') return { clientId, ok: false, error: 'El restaurante no está activo.' };
  const modules = restaurant.modules as { orders?: boolean } | null;
  if (!modules?.orders) return { clientId, ok: false, error: 'Este restaurante no acepta pedidos.' };

  // Precios autoritativos: SIEMPRE se leen de la BD real,
  // nunca del snapshot que el hub tenía cacheado al tomar el pedido.
  const productIds = [...new Set(items.map((i) => i.productId))];
  const { data: dbProducts, error: productsError } = await db
    .from('products')
    .select('id, name, price, cost, options')
    .eq('restaurant_id', restaurantId)
    .in('id', productIds);
  if (productsError) throw new VolverAIntentar(productsError.message);
  const ahora = Date.now();

  const cartel = parsed.data.cartel ? await leerCartel(restaurantId, parsed.data.cartel, db).catch(() => null) : null;

  const productById = new Map((dbProducts ?? []).map((p) => [p.id as string, p]));
  const verifiedItems: {
    productId: string; name: string; price: number; cost: number | null;
    quantity: number; options: OrderItemOption[]; note?: string;
  }[] = [];

  for (const item of items) {
    const product = productById.get(item.productId);
    if (!product) return { clientId, ok: false, error: `"${item.name}" ya no está en la carta.` };
    const resolvedOpts = resolveItemOptions(
      product.options as ProductOptionGroup[] | null,
      item.options,
      product.name as string,
    );
    if ('error' in resolvedOpts) return { clientId, ok: false, error: resolvedOpts.error };

    verifiedItems.push({
      productId: product.id as string,
      name: product.name as string,
      price: resolvedOpts.delta + baseConCartel({
        precio: Number(product.price), delta: resolvedOpts.delta, visto: item.price, productId: product.id as string,
        oferta: cartel?.oferta, ahora, enMesa: true, graciaMs: GRACIA_SIN_INTERNET_MS,
      }),
      cost: product.cost != null ? Number(product.cost) : null,
      quantity: item.quantity,
      options: resolvedOpts.snapshot,
      note: item.note,
    });
  }

  const { data: themeRow } = await db
    .from('restaurant_themes')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .single();
  const themeConfig = resolveTheme((themeRow as ThemeRow) ?? null).config;

  const subtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const fee = customer.type === 'DELIVERY' ? Math.max(0, Number(themeConfig.deliveryFee) || 0) : 0;
  const tip = computeTip(themeConfig, customer.type, tipAccepted, subtotal);
  const total = Math.max(0, subtotal + fee + tip);

  const address =
    customer.type === 'DINE_IN'
      ? (customer.tableNumber !== undefined ? `Mesa ${customer.tableNumber}` : null)
      : (customer.address ?? null);
  const notes =
    customer.type === 'DINE_IN' && customer.coursePreference
      ? `[Servicio: ${customer.coursePreference}]${customer.notes ? ` · ${customer.notes}` : ''}`
      : (customer.notes ?? null);

  const lineas = verifiedItems.map((i) => ({
    product_id:       i.productId,
    name_snapshot:    i.name,
    price_snapshot:   i.price,
    cost_snapshot:    i.cost,
    quantity:         i.quantity,
    subtotal:         i.price * i.quantity,
    options_snapshot: i.options.length > 0 ? i.options : null,
    note:             i.note || null,
  }));
  const datos = {
    customer_name:  customer.name,
    customer_phone: customer.phone || '00000000',
    order_type:     customer.type,
    address,
    delivery_zone:  customer.type === 'DELIVERY' && customer.zone ? customer.zone : null,
    delivery_lat:   customer.type === 'DELIVERY' && customer.deliveryLat !== undefined ? customer.deliveryLat : null,
    delivery_lng:   customer.type === 'DELIVERY' && customer.deliveryLng !== undefined ? customer.deliveryLng : null,
    subtotal,
    delivery_fee:   fee,
    total,
    notes,
    payment_method: customer.type === 'DINE_IN' ? 'CASH' : (paymentMethod ?? 'CASH'),
    cash_amount:    customer.type === 'DELIVERY' && (paymentMethod ?? 'CASH') === 'CASH' && cashAmount != null ? cashAmount : null,
    tip,
    client_id:      clientId,
    waiter_id:      waiterId ?? null,
  };

  // Con el inventario corto no se rechaza lo que ya se sirvió (migración 237).
  let { data: placed, error: orderError } = await db.rpc('leogin_pedido_sin_internet', {
    p_restaurant_id: restaurantId, p_items: lineas, p_pedido: datos,
  });
  if (faltaLaFuncion(orderError)) {
    // Sin la 237 todavía en esta base: el camino de antes.
    ({ data: placed, error: orderError } = await db.rpc('place_order', {
      p_restaurant_id: restaurantId,
      p_customer_id: null,
      p_items: lineas,
      ...Object.fromEntries(Object.entries(datos).map(([k, v]) => [`p_${k}`, v])),
    }));
  }

  const order = placed as { id: string; order_number: string } | null;
  if (orderError || !order) {
    // Chocó con otro envío del mismo pedido (el teléfono también lo guardaba).
    if (orderError?.code === '23505') {
      const otro = await yaEntro();
      if (otro) return otro;
    }
    // Una regla del local (P0001) o un dato que no cabe (22…, 23…) lo impide,
    // y dentro de un minuto lo seguirá impidiendo.
    if (orderError?.code === 'P0001') return { clientId, ok: false, error: orderError.message };
    if (/^2[23]/.test(orderError?.code ?? '')) {
      console.error('[offline-orders] rechazado', restaurantId, orderError?.message);
      return { clientId, ok: false, error: 'No se pudo guardar.' };
    }
    throw new VolverAIntentar(orderError?.message ?? 'La base no devolvió el pedido.');
  }

  // Marca de reconciliación: este pedido se tomó sin conexión. NO se
  // encola comanda de cocina — el hub ya la imprimió al aceptarlo.
  //
  // Y por eso mismo entra ya como PREP, no como NEW: si quedara "sin
  // confirmar", el panel ofrecería un botón "Confirmar" que mandaría la
  // comanda por SEGUNDA vez (el candado anti-duplicado no puede saberlo: esa
  // primera impresión la hizo el hub, nunca pasó por la cola de la nube).
  await db
    .from('orders')
    .update({
      synced_from_hub: true,
      status: 'PREP',
      accepted_at: new Date().toISOString(),
    })
    .eq('id', order.id);

  sendPushToRestaurant(restaurantId, {
    title: '📶 Pedido sincronizado',
    body: `${order.order_number} · ${customer.name} · tomado sin conexión`,
    tag: order.id,
    url: '/admin/pedidos',
  }).catch(() => {});

  return { clientId, ok: true, orderId: order.id, orderNumber: order.order_number };
}

/** Ya se cocinó y no se pudo registrar: que alguien lo cobre a mano. */
function avisarQueNoEntro(restaurantId: string, rawOrder: unknown, r: SyncResult): void {
  const pedido = (rawOrder ?? {}) as { customer?: { name?: unknown }; items?: unknown };
  const lineas = (Array.isArray(pedido.items) ? pedido.items : []) as { name?: unknown; quantity?: unknown }[];
  const que = lineas.slice(0, 4).map((i) => `${Number(i?.quantity) || 1} ${String(i?.name ?? '')}`.trim()).join(', ');
  sendPushToRestaurant(restaurantId, {
    title: 'Un pedido sin internet no entró a la caja',
    body: `${String(pedido.customer?.name ?? 'Pedido')}: ${que}. ${r.error ?? ''} Apúntalo a mano.`.slice(0, 240),
    tag: `sin-internet-${r.clientId ?? 'pedido'}`,
    url: '/admin/mesero',
    requireInteraction: true,
  }).catch(() => {});
}

export async function POST(req: Request) {
  const agent = await authenticateAgent(req);
  if (!agent) return new NextResponse('Token de agente inválido.', { status: 401 });

  const body = await req.json().catch(() => ({}) as Record<string, unknown>);
  const orders = Array.isArray(body.orders) ? body.orders : [];
  if (orders.length === 0) return NextResponse.json({ results: [] });

  const db = createServiceClient();
  const results: SyncResult[] = [];
  for (const rawOrder of orders) {
    try {
      const r = await syncOne(db, agent, rawOrder);
      if (!r.ok) avisarQueNoEntro(agent.restaurantId, rawOrder, r);
      results.push(r);
    } catch (e) {
      if (!(e instanceof VolverAIntentar)) throw e;
      console.error('[offline-orders] se reintentará', agent.restaurantId, e.message);
    }
  }

  return NextResponse.json({ results });
}
