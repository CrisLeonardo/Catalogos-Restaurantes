'use server';

/* ============================================================
   EL FINAL DEL PEDIDO (PLAN_MOMENTOS_PICO M2 y M4)
   ------------------------------------------------------------
   La pantalla de «pedido enviado» es el pico del comensal y lo
   último que recuerda (estrategia §2.7). Aquí se le dice:

   - cuántos puntos suma con este pedido (y si van dobles por ser
     su primer pedido desde el celular, migración 147) y cuánto le
     falta para su próxima recompensa (gradiente de la meta, §2.9);
   - si no entró con su cuenta, cuántos puntos se le van (§2.1);
   - si le tocó la sorpresa de la casa (recompensa variable, §2.10).

   Se pide con el token público del pedido —el mismo del enlace de
   seguimiento—, así que solo lo ve quien hizo el pedido. El saldo
   y la recompensa salen solo si la sesión es la del dueño de la
   cuenta enlazada al pedido.
   ============================================================ */

import { randomInt } from 'node:crypto';
import { createDinerClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import {
  getPublicRewards, leerAjustesExtraLealtad, loyaltyActive, puntosDelPedido, resolveDinerAuthUserId,
} from '@/lib/db/loyalty';
import { telefonoReal } from '@/lib/reminder';

const UUID_RE = /^[0-9a-f-]{36}$/i;
/** Un pedido viejo ya no entra al sorteo (alguien que reabre el enlace días después). */
const SORTEO_MAX_MS = 2 * 60 * 60 * 1000;

export interface FinalDelPedido {
  lealtad: null | {
    /** Lo que suma este pedido al entregarse por compra, ya con el doble si aplica. */
    puntos: number;
    /** Bono de bienvenida por primer pedido entregado (0 si no aplica). */
    bienvenida: number;
    doble: boolean;
    /** ¿El pedido quedó enlazado a una cuenta? Si no, son puntos que se pierden. */
    conCuenta: boolean;
    /** Saldo de hoy (sin estos puntos), solo para el dueño de la cuenta. */
    saldo: number | null;
    /** La recompensa que ya alcanza con este pedido. */
    alcanza: string | null;
    /** La siguiente recompensa y cuánto le falta después de este pedido. */
    siguiente: { titulo: string; costo: number; faltan: number } | null;
  };
  /** La sorpresa de la casa, si le tocó. */
  sorpresa: string | null;
}

const NADA: FinalDelPedido = { lealtad: null, sorpresa: null };

export async function getFinalDelPedido(restaurantId: string, trackToken: string): Promise<FinalDelPedido> {
  if (!UUID_RE.test(restaurantId) || !UUID_RE.test(trackToken)) return NADA;
  try {
    const db = createServiceClient();
    const { data: order } = await db
      .from('orders')
      .select('id, customer_id, waiter_id, customer_phone, created_at, status')
      .eq('restaurant_id', restaurantId)
      .eq('public_token', trackToken)
      .maybeSingle();
    if (!order || order.status === 'CANCEL') return NADA;
    if (!(await loyaltyActive(restaurantId))) return NADA;

    const [lealtad, sorpresa] = await Promise.all([
      calcularLealtad(restaurantId, order.id as string, {
        waiterId: (order.waiter_id as string | null) ?? null,
        customerPhone: (order.customer_phone as string | null) ?? null,
      }),
      sortearSorpresa(restaurantId, order.id as string, order.created_at as string),
    ]);
    return { lealtad, sorpresa };
  } catch {
    return NADA;
  }
}

async function calcularLealtad(
  restaurantId: string,
  orderId: string,
  orderMeta: { waiterId: string | null; customerPhone: string | null },
): Promise<FinalDelPedido['lealtad']> {
  const db = createServiceClient();
  const [{ puntos, doble, customerId }, { data: ajustes }] = await Promise.all([
    puntosDelPedido(restaurantId, orderId),
    db.from('loyalty_settings').select('rewards_enabled, signup_bonus').eq('restaurant_id', restaurantId).maybeSingle(),
  ]);
  const signupBonus = Math.max(0, Math.floor(Number(ajustes?.signup_bonus) || 0));

  let conCuenta = false;
  let esSuya = false;
  let dueno: string | null = null;
  if (customerId) {
    const { data: cliente } = await db.from('customers').select('auth_user_id').eq('id', customerId).maybeSingle();
    dueno = (cliente?.auth_user_id as string | null) ?? null;
    conCuenta = !!dueno;
    if (dueno) {
      const supabase = await createDinerClient();
      const { data: { user } } = await supabase.auth.getUser();
      esSuya = (await resolveDinerAuthUserId(user?.id ?? null)) === dueno;
    }
  }

  let bienvenida = 0;
  if (signupBonus > 0 && !orderMeta.waiterId) {
    if (conCuenta && customerId && dueno) {
      const [{ count: prevTx }, prevEntregaRes] = await Promise.all([
        db
          .from('loyalty_transactions')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId)
          .eq('customer_id', customerId)
          .in('tipo', ['SIGNUP', 'EARN'])
          .or(`order_id.is.null,order_id.neq.${orderId}`),
        db
          .from('lealtad_pedidos_menu')
          .select('order_id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId)
          .eq('auth_user_id', dueno)
          .eq('primera_entrega', true)
          .neq('order_id', orderId),
      ]);
      const yaTuvoPrimeraEntrega = !prevEntregaRes.error && (prevEntregaRes.count ?? 0) > 0;
      if ((prevTx ?? 0) === 0 && !yaTuvoPrimeraEntrega) {
        bienvenida = signupBonus;
      }
    } else if (!conCuenta) {
      if (telefonoReal(orderMeta.customerPhone)) {
        const { count } = await db
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId)
          .eq('customer_phone', orderMeta.customerPhone as string)
          .neq('id', orderId)
          .neq('status', 'CANCEL');
        if ((count ?? 0) === 0) bienvenida = signupBonus;
      }
    }
  }

  if (puntos <= 0 && bienvenida <= 0) return null;

  if (!esSuya) {
    /* «Con tu cuenta, este pedido te daba X puntos» solo si hay algo que
       canjear: sin premios activos es una promesa vacía (CHK-11). */
    const premiosSin = await getPublicRewards(restaurantId);
    const hayPremios = ajustes?.rewards_enabled !== false && premiosSin.some((p) => p.points_cost > 0);
    if (!hayPremios) return null;
    return { puntos, bienvenida, doble, conCuenta, saldo: null, alcanza: null, siguiente: null };
  }

  const [{ data: cuenta }, premios] = await Promise.all([
    db.from('loyalty_accounts').select('points_balance').eq('restaurant_id', restaurantId).eq('customer_id', customerId).maybeSingle(),
    getPublicRewards(restaurantId),
  ]);
  const saldo = Number(cuenta?.points_balance) || 0;
  const despues = saldo + puntos + bienvenida;
  const catalogo = ajustes?.rewards_enabled === false ? [] : premios.filter((p) => p.points_cost > 0);
  const alcanza = [...catalogo].reverse().find((p) => p.points_cost > saldo && p.points_cost <= despues) ?? null;
  const siguiente = catalogo.find((p) => p.points_cost > despues) ?? null;
  return {
    puntos, bienvenida, doble, conCuenta, saldo,
    alcanza: alcanza?.title ?? null,
    siguiente: siguiente ? { titulo: siguiente.title, costo: siguiente.points_cost, faltan: siguiente.points_cost - despues } : null,
  };
}

/**
 * La sorpresa de la casa (147). Se sortea UNA vez por pedido y queda
 * escrita en `orders.sorpresa` ('' = no tocó): recargar la pantalla no
 * vuelve a tirar los dados, y el personal la ve en la tarjeta del pedido.
 */
async function sortearSorpresa(restaurantId: string, orderId: string, creado: string): Promise<string | null> {
  const extra = await leerAjustesExtraLealtad(restaurantId);
  const db = createServiceClient();
  const { data, error } = await db.from('orders').select('sorpresa').eq('id', orderId).maybeSingle();
  if (error || !data) return null; // sin la 147
  const ya = (data as { sorpresa: string | null }).sorpresa;
  if (ya !== null) return ya || null;
  if (!extra.sorpresaTexto || !extra.sorpresaCada) return null;
  if (Date.now() - new Date(creado).getTime() > SORTEO_MAX_MS) return null;

  const toca = randomInt(extra.sorpresaCada) === 0;
  const valor = toca ? extra.sorpresaTexto : '';
  const { data: escrito } = await db
    .from('orders')
    .update({ sorpresa: valor })
    .eq('id', orderId)
    .is('sorpresa', null)
    .select('sorpresa');
  if (escrito && escrito.length > 0) return toca ? valor : null;
  // Otra pestaña sorteó primero: vale lo que quedó escrito.
  const { data: otra } = await db.from('orders').select('sorpresa').eq('id', orderId).maybeSingle();
  return ((otra as { sorpresa: string | null } | null)?.sorpresa) || null;
}
