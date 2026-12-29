import { DIAS_TE_EXTRANAMOS, type Extranado } from '@/lib/te-extranamos';
import { unstable_cache } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
import { isModuleActive, type ModulesMap, type ModuleSettings } from '@/lib/modules';
import type { LoyaltyReward } from '@/types';
import { canjesPorPremio, DIAS_CANJES, type MovimientoCanje } from '@/lib/lealtad-premios';
import { faltaLaFuncion } from '@/lib/db/migracion-ausente';
import { porBloques } from '@/lib/db/por-bloques';
import { telefonoReal } from '@/lib/reminder';

/** ¿Está activo el módulo de lealtad para este restaurante? (entitlement + on) */
export async function loyaltyActive(restaurantId: string): Promise<boolean> {
  const db = createServiceClient();
  const { data: rest } = await db.from('restaurants').select('modules, module_settings').eq('id', restaurantId).single();
  if (!rest) return false;
  return isModuleActive(rest.modules as ModulesMap, rest.module_settings as ModuleSettings, 'loyalty');
}

export interface LoyaltySettings {
  restaurant_id: string;
  earn_rate: number;
  /** Monto (Q) sobre el que se aplica earn_rate. Ej. 1 pt por cada earn_amount=10. */
  earn_amount: number;
  redeem_value: number;
  min_redeem: number;
  signup_bonus: number;
  /** Mostrar el catálogo de recompensas (canje por productos) en el menú. */
  rewards_enabled: boolean;
  /** Hay una fila guardada: el programa está configurado. Sin ella los pedidos
      no suman puntos (puntosDelPedido), así que la carta tampoco los promete. */
  configurada?: boolean;
  updated_at: string;
}

export interface LoyaltyAccount {
  id: string;
  restaurant_id: string;
  customer_id: string;
  points_balance: number;
  lifetime_points: number;
  updated_at: string;
  customer_name?: string;
  customer_phone?: string;
}

export interface LoyaltyTransaction {
  id: string;
  customer_id: string;
  order_id: string | null;
  tipo: string;
  points: number;
  note: string;
  created_at: string;
}

export async function getLoyaltySettings(restaurantId: string): Promise<LoyaltySettings> {
  const db = createServiceClient();
  const { data } = await db.from('loyalty_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle();
  if (data) return { rewards_enabled: true, ...data, configurada: true } as LoyaltySettings;
  return {
    restaurant_id: restaurantId,
    earn_rate: 1,
    earn_amount: 10,
    redeem_value: 0.1,
    min_redeem: 100,
    signup_bonus: 0,
    rewards_enabled: true,
    updated_at: new Date().toISOString(),
  };
}

export async function loyaltySettingsExist(restaurantId: string): Promise<boolean> {
  const db = createServiceClient();
  const { count } = await db.from('loyalty_settings').select('restaurant_id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId);
  return (count ?? 0) > 0;
}

export async function getLoyaltyAccounts(restaurantId: string, limit = 100): Promise<LoyaltyAccount[]> {
  const db = createServiceClient();
  const { data } = await db
    .from('loyalty_accounts')
    .select('*, customer:customers(name, phone)')
    .eq('restaurant_id', restaurantId)
    .order('points_balance', { ascending: false })
    .limit(limit);

  return ((data ?? []) as Record<string, unknown>[]).map((row) => {
    const { customer, ...acc } = row as Record<string, unknown> & { customer?: { name: string; phone: string } | null };
    return { ...acc, customer_name: customer?.name ?? 'Cliente', customer_phone: customer?.phone ?? '' } as LoyaltyAccount;
  });
}

export interface LoyaltySummary {
  members: number;
  /** Clientes con saldo mayor que cero. */
  conPuntos: number;
  puntosVigentes: number;
  /** Saldos de todas las cuentas (para «ya pueden canjear» contra el premio más barato). */
  saldos: number[];
  /** Premios canjeados en los últimos `DIAS_CANJES` días, sin los de pedidos anulados. */
  canjes: number;
  /** Los mismos, por premio. */
  canjesPorPremio: Record<string, number>;
}

export async function getLoyaltySummary(restaurantId: string): Promise<LoyaltySummary> {
  const db = createServiceClient();
  const desde = new Date(Date.now() - DIAS_CANJES * 86_400_000).toISOString();
  /* Antes se contaba solo `REDEEM` (el descuento a mano) y nunca los premios
     canjeados desde la carta, que se guardan como `REDEEM_REWARD`. */
  const [{ data: accounts }, { data: txns }] = await Promise.all([
    porBloques<{ points_balance: number }>((a, b) => db.from('loyalty_accounts').select('points_balance')
      .eq('restaurant_id', restaurantId).order('id').range(a, b)),
    porBloques<MovimientoCanje>((a, b) => db.from('loyalty_transactions').select('reward_id, order_id, tipo')
      .eq('restaurant_id', restaurantId).in('tipo', ['REDEEM_REWARD', 'REFUND']).gte('created_at', desde).order('id').range(a, b)),
  ]);

  const saldos = (accounts ?? []).map((r) => Number(r.points_balance) || 0);
  const porPremio = canjesPorPremio(txns ?? []);
  return {
    members: saldos.length,
    conPuntos: saldos.filter((n) => n > 0).length,
    puntosVigentes: saldos.reduce((a, n) => a + n, 0),
    saldos,
    canjes: [...porPremio.values()].reduce((a, n) => a + n, 0),
    canjesPorPremio: Object.fromEntries(porPremio),
  };
}

/** Clientes del restaurante (para asignar puntos manualmente). */
export async function getCustomersForLoyalty(restaurantId: string, limit = 200): Promise<{ id: string; name: string; phone: string }[]> {
  const db = createServiceClient();
  const { data } = await db
    .from('customers')
    .select('id, name, phone')
    .eq('restaurant_id', restaurantId)
    .order('name')
    .limit(limit);
  return (data ?? []) as { id: string; name: string; phone: string }[];
}

/* ════════════════════════════════════════════════════════════
   Recompensas (catálogo de canje por productos) — migración 058
   ════════════════════════════════════════════════════════════ */

export interface RewardRow extends LoyaltyReward {
  /** Nombre del producto enlazado (si aplica) — para el panel admin. */
  product_name?: string | null;
  product_available?: boolean | null;
  /** Foto y precio del platillo enlazado: la miniatura y los puntos sugeridos. */
  product_image_url?: string | null;
  product_price?: number | null;
}

/** Catálogo completo (admin): todas las recompensas, activas o no. */
export async function getRewards(restaurantId: string): Promise<RewardRow[]> {
  const db = createServiceClient();
  const { data } = await db
    .from('loyalty_rewards')
    .select('*, product:products(name, is_available, is_active, image_url, price)')
    .eq('restaurant_id', restaurantId)
    .order('sort_order')
    .order('created_at');

  return ((data ?? []) as Record<string, unknown>[]).map((row) => {
    const { product, ...r } = row as Record<string, unknown> & {
      product?: { name: string; is_available: boolean; is_active: boolean; image_url: string | null; price: number | null } | null;
    };
    return {
      ...(r as unknown as LoyaltyReward),
      product_name: product?.name ?? null,
      product_available: product ? product.is_available && product.is_active : null,
      product_image_url: product?.image_url ?? null,
      product_price: product?.price != null ? Number(product.price) : null,
    } as RewardRow;
  });
}

/** Productos del menú para elegir como recompensa (admin). */
export async function getProductsForRewards(restaurantId: string, limit = 500): Promise<{ id: string; name: string; price: number; image_url: string | null; cost: number | null }[]> {
  const db = createServiceClient();
  const { data } = await db
    .from('products')
    .select('id, name, price, image_url, cost')
    .eq('restaurant_id', restaurantId)
    .eq('is_active', true)
    .order('name')
    .limit(limit);
  return (data ?? []) as { id: string; name: string; price: number; image_url: string | null; cost: number | null }[];
}

export interface PublicReward {
  id: string;
  product_id: string | null;
  /** Nombre visible (título de la recompensa o, si no, el del producto). */
  title: string;
  description: string | null;
  image_url: string | null;
  /** Ícono del producto enlazado (para el patrón de marca cuando no hay foto). */
  icon: string | null;
  tags: string[] | null;
  points_cost: number;
  /** Unidades restantes (NULL = ilimitado); 0 = agotado. */
  stock: number | null;
}

/**
 * Catálogo público (menú): solo recompensas activas y con stock. Trae además
 * los datos del producto enlazado (imagen/ícono/tags/descripción) para que las
 * tarjetas se vean IDÉNTICAS a las del menú, solo que con precio en puntos.
 */
export async function getPublicRewards(restaurantId: string): Promise<PublicReward[]> {
  const db = createServiceClient();
  const { data } = await db
    .from('loyalty_rewards')
    .select('id, product_id, title, description, image_url, points_cost, sort_order, stock, product:products(name, description, image_url, icon, tags)')
    .eq('restaurant_id', restaurantId)
    .eq('active', true)
    .order('points_cost')
    .order('sort_order');

  return ((data ?? []) as Record<string, unknown>[])
    .map((row) => {
      const { product, ...r } = row as Record<string, unknown> & {
        product?: { name: string; description: string | null; image_url: string | null; icon: string | null; tags: string[] | null } | null;
      };
      const base = r as unknown as { id: string; product_id: string | null; title: string; description: string | null; image_url: string | null; points_cost: number; stock: number | null };
      return {
        id: base.id,
        product_id: base.product_id,
        title: base.title?.trim() || product?.name || 'Recompensa',
        description: base.description ?? product?.description ?? null,
        image_url: base.image_url ?? product?.image_url ?? null,
        icon: product?.icon ?? null,
        tags: product?.tags ?? null,
        points_cost: Number(base.points_cost) || 0,
        stock: base.stock,
      } as PublicReward;
    })
    .filter((r) => r.stock === null || r.stock > 0);
}

/**
 * El premio más fácil de alcanzar (el de menos puntos, activo y con
 * existencias), o null si no hay ninguno o el catálogo está apagado. Es lo
 * que prometen Atrae clientes y el pie del recibo: sin premio, prometer
 * puntos sería una promesa vacía.
 */
export async function premioMasFacil(restaurantId: string): Promise<{ titulo: string; puntos: number } | null> {
  const [ajustes, premios] = await Promise.all([getLoyaltySettings(restaurantId), getPublicRewards(restaurantId)]);
  if (ajustes.rewards_enabled === false) return null;
  const p = premios.find((r) => r.points_cost > 0 && (r.stock === null || r.stock > 0));
  return p ? { titulo: p.title, puntos: p.points_cost } : null;
}

/** Etiqueta de caché de lo que el MENÚ muestra de la lealtad (ajustes y
    catálogo de canje). Se expira con updateTag() en las acciones que los
    editan (actions/loyalty.ts). */
export const loyaltyTag = (restaurantId: string) => `loyalty:${restaurantId}`;

/**
 * Ajustes + catálogo de canje para el menú público, cacheados entre
 * peticiones (60 s, como la carta). Antes eran dos consultas EN VIVO en cada
 * visita al menú de un restaurante con lealtad, a Virginia y de vuelta.
 *
 * También cuelga de `menu:<id>`: las tarjetas de canje copian nombre, foto y
 * etiquetas del platillo enlazado, así que editar la carta las refresca.
 * El `stock` puede ir hasta un minuto por detrás tras un canje; no importa
 * para cobrar de más o de menos: el canje lo valida la base
 * (leogin_loyalty_redeem_reward), no esta lista.
 */
export function getPublicLoyaltyCached(restaurantId: string) {
  return unstable_cache(
    async () => {
      const [settings, rewards, extra] = await Promise.all([
        getLoyaltySettings(restaurantId),
        getPublicRewards(restaurantId),
        leerAjustesExtraLealtad(restaurantId),
      ]);
      return { settings, rewards, primerPedidoDoble: extra.primerPedidoDoble };
    },
    ['public-loyalty', restaurantId],
    { revalidate: 60, tags: [loyaltyTag(restaurantId), `menu:${restaurantId}`] },
  )();
}

export interface DinerLoyalty {
  /** ¿El módulo de lealtad está activo para este restaurante? */
  active: boolean;
  /** ¿Hay una sesión de Google iniciada? */
  loggedIn: boolean;
  /** ¿La cuenta de Google ya está enlazada a un cliente con historial? */
  identified: boolean;
  name: string | null;
  balance: number;
  lifetimePoints: number;
  redeemValue: number;
  minRedeem: number;
  /** Puntos de bienvenida al entregar el primer pedido con cuenta. */
  signupBonus: number;
  /** Regla de acumulación (earnRate pts por cada earnAmount en moneda local). */
  earnRate?: number;
  earnAmount?: number;
  /** ¿El primer pedido hecho por el comensal suma doble? */
  primerPedidoDoble?: boolean;
}

const NO_DINER: DinerLoyalty = {
  active: false, loggedIn: false, identified: false,
  name: null, balance: 0, lifetimePoints: 0, redeemValue: 0, minRedeem: 0, signupBonus: 0,
  earnRate: 1, earnAmount: 10, primerPedidoDoble: true,
};

/**
 * Resuelve el auth_user_id de un COMENSAL a partir de la sesión de Supabase.
 *
 * Antes descartaba cuentas de staff (si el id existía en `profiles`): como
 * Supabase enlaza identidades por email verificado, un dueño/mesero que
 * entraba con Google usando el correo de su cuenta de staff quedaba con
 * loggedIn=false — la UI le pedía "inicia sesión" en un bucle infinito por
 * más que la sesión de Google fuera válida, y el filtro era GLOBAL: cualquier
 * comensal que fuera staff de CUALQUIER restaurante de la plataforma quedaba
 * vetado de la lealtad en todos. Ese filtro se eliminó: la cuenta de Google
 * de un miembro del personal es un comensal válido (sus consultas de lealtad
 * van siempre por (restaurant_id, auth_user_id), sin privilegios de staff —
 * el panel admin usa su PROPIA cookie de sesión, aquí no interviene).
 */
export async function resolveDinerAuthUserId(rawUserId: string | null | undefined): Promise<string | null> {
  return rawUserId ?? null;
}

/** Customer_id enlazado a una cuenta de Google, o null si no hay enlace (o no hay sesión). */
export async function getCustomerIdByAuthUser(restaurantId: string, authUserId: string | null): Promise<string | null> {
  if (!authUserId) return null;
  const db = createServiceClient();
  const { data } = await db
    .from('customers')
    .select('id')
    .eq('restaurant_id', restaurantId)
    .eq('auth_user_id', authUserId)
    .maybeSingle();
  return (data?.id as string | null) ?? null;
}

/**
 * Saldo y reglas para un comensal concreto. La lealtad SOLO se resuelve por
 * cuenta de Google enlazada (auth_user_id) — nunca por teléfono, para que
 * nadie pueda ver o gastar los puntos de otro con solo escribir su número.
 * Lo usa la sección de recompensas del menú. `authUserId` lo provee el
 * server action (cookie de sesión).
 */
export async function getDinerLoyalty(restaurantId: string, authUserId: string | null): Promise<DinerLoyalty> {
  if (!(await loyaltyActive(restaurantId))) return NO_DINER;
  const db = createServiceClient();

  const [{ data: settings }, extra] = await Promise.all([
    db
      .from('loyalty_settings')
      .select('earn_rate, earn_amount, redeem_value, min_redeem, signup_bonus')
      .eq('restaurant_id', restaurantId)
      .maybeSingle(),
    leerAjustesExtraLealtad(restaurantId),
  ]);

  const earnRate = Number(settings?.earn_rate) || 1;
  const earnAmount = Number(settings?.earn_amount) || 10;
  const redeemValue = Number(settings?.redeem_value) || 0;
  const minRedeem = Number(settings?.min_redeem) || 0;
  const signupBonus = Math.max(0, Math.floor(Number(settings?.signup_bonus) || 0));
  const primerPedidoDoble = extra.primerPedidoDoble;
  const loggedIn = !!authUserId;

  const customerId = await getCustomerIdByAuthUser(restaurantId, authUserId);
  if (!customerId) {
    return { ...NO_DINER, active: true, loggedIn, redeemValue, minRedeem, signupBonus, earnRate, earnAmount, primerPedidoDoble };
  }

  const [{ data: customer }, { data: acct }] = await Promise.all([
    db.from('customers').select('name').eq('id', customerId).maybeSingle(),
    db.from('loyalty_accounts').select('points_balance, lifetime_points').eq('restaurant_id', restaurantId).eq('customer_id', customerId).maybeSingle(),
  ]);

  return {
    active: true,
    loggedIn,
    identified: true,
    name: (customer?.name as string | null) ?? null,
    balance: Number(acct?.points_balance) || 0,
    lifetimePoints: Number(acct?.lifetime_points) || 0,
    redeemValue,
    minRedeem,
    signupBonus,
    earnRate,
    earnAmount,
    primerPedidoDoble,
  };
}

/* ── Premio del primer pedido y sorpresa de la casa (migración 147) ──────
   PLAN_MOMENTOS_PICO M3 y M4. Se leen aparte de los ajustes de siempre:
   si la 147 todavía no corrió, pedir estas columnas junto con las otras
   tumbaría también la lectura de earn_rate y nadie sumaría puntos. */

export interface AjustesExtraLealtad {
  /** El primer pedido con cuenta, hecho por el comensal, suma el doble. */
  primerPedidoDoble: boolean;
  /** «Hoy el postre va por la casa». null = sorpresa apagada. */
  sorpresaTexto: string | null;
  /** Sale en uno de cada N pedidos. */
  sorpresaCada: number | null;
}

const EXTRA_POR_OMISION: AjustesExtraLealtad = { primerPedidoDoble: true, sorpresaTexto: null, sorpresaCada: null };

export async function leerAjustesExtraLealtad(restaurantId: string): Promise<AjustesExtraLealtad> {
  const { data, error } = await createServiceClient()
    .from('loyalty_settings')
    .select('primer_pedido_doble, sorpresa_texto, sorpresa_cada')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();
  if (error || !data) return EXTRA_POR_OMISION;
  const d = data as { primer_pedido_doble?: boolean | null; sorpresa_texto?: string | null; sorpresa_cada?: number | null };
  const texto = d.sorpresa_texto?.trim() || null;
  const cada = Number(d.sorpresa_cada) || null;
  return {
    primerPedidoDoble: d.primer_pedido_doble !== false,
    sorpresaTexto: texto && cada ? texto : null,
    sorpresaCada: texto && cada ? cada : null,
  };
}

export interface PuntosDelPedido {
  /** Lo que suma el pedido, ya con el doble si aplica. */
  puntos: number;
  /** ¿Es el primer pedido del comensal hecho desde su celular y va doble? */
  doble: boolean;
  customerId: string | null;
}

/**
 * Los puntos que da un pedido al entregarse. Una sola regla para acreditar
 * (migración 216) y para avisarle al comensal cuánto va a sumar
 * (la pantalla de «pedido enviado»):
 *
 * - Por línea: si el producto define sus propios puntos, esos × cantidad;
 *   si no, earn_rate puntos por cada earn_amount gastados. Los canjes (Q0)
 *   no dan puntos.
 * - Doble (147) si el restaurante lo deja encendido, el pedido lo hizo el
 *   comensal (sin mesero) y es el primero que le acredita puntos aquí.
 *
 * No mira si el módulo está activo ni si el cliente tiene cuenta: eso lo
 * decide quien llama.
 */
export async function puntosDelPedido(restaurantId: string, orderId: string): Promise<PuntosDelPedido> {
  const NADA: PuntosDelPedido = { puntos: 0, doble: false, customerId: null };
  const db = createServiceClient();
  const [rpcRes, { data: order }] = await Promise.all([
    db.rpc('leogin_puntos_compra', { p_restaurant_id: restaurantId, p_order_id: orderId }),
    db.from('orders').select('id, customer_id, waiter_id, customer_phone').eq('id', orderId).eq('restaurant_id', restaurantId).maybeSingle(),
  ]);
  if (!order) return NADA;
  const customerId = (order.customer_id as string | null) ?? null;

  let puntos = 0;
  if (!rpcRes.error && rpcRes.data != null) {
    puntos = Math.floor(Number(rpcRes.data) || 0);
  } else if (faltaLaFuncion(rpcRes.error)) {
    const { data: settings } = await db.from('loyalty_settings').select('earn_rate, earn_amount').eq('restaurant_id', restaurantId).maybeSingle();
    if (!settings) return NADA;
    const { data: items } = await db
      .from('order_items')
      .select('product_id, quantity, subtotal, is_reward')
      .eq('order_id', orderId);
    const productIds = [...new Set((items ?? [])
      .filter((i) => i.product_id && !i.is_reward)
      .map((i) => i.product_id as string))];
    const { data: prods } = productIds.length
      ? await db.from('products').select('id, loyalty_points').in('id', productIds)
      : { data: [] as { id: string; loyalty_points: number | null }[] };
    const porProducto = new Map<string, number | null>(
      (prods ?? []).map((p) => [p.id as string, p.loyalty_points as number | null]),
    );
    const earnRate = Number(settings.earn_rate) || 0;
    const earnAmount = Number(settings.earn_amount) || 10;
    for (const it of items ?? []) {
      if (it.is_reward) continue;
      const propios = it.product_id ? porProducto.get(it.product_id as string) : undefined;
      if (propios !== null && propios !== undefined) {
        puntos += Math.max(0, Math.floor(Number(propios))) * Number(it.quantity);
      } else {
        puntos += Math.floor(Number(it.subtotal) * earnRate / earnAmount);
      }
    }
    puntos = Math.floor(puntos);
  } else {
    return { ...NADA, customerId };
  }
  if (puntos <= 0) return { ...NADA, customerId };

  let doble = false;
  if (!order.waiter_id) {
    const extra = await leerAjustesExtraLealtad(restaurantId);
    if (extra.primerPedidoDoble) {
      if (!customerId) {
        /* Sin cuenta, «doble por ser el primero» salía en CADA pedido
           (auditoría 28-nov, CHK-11): solo si ese teléfono no había pedido
           antes aquí. */
        if (!telefonoReal(order.customer_phone as string | null)) {
          doble = false;
        } else {
          const { count } = await db
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('restaurant_id', restaurantId)
            .eq('customer_phone', order.customer_phone as string)
            .neq('id', orderId)
            .neq('status', 'CANCEL');
          doble = (count ?? 0) === 0;
        }
      } else {
        const { count } = await db
          .from('loyalty_transactions')
          .select('id', { count: 'exact', head: true })
          .eq('restaurant_id', restaurantId)
          .eq('customer_id', customerId)
          .eq('tipo', 'EARN')
          .neq('order_id', orderId);
        doble = (count ?? 0) === 0;
      }
    }
  }
  return { puntos: doble ? puntos * 2 : puntos, doble, customerId };
}

/**
 * «Te extrañamos» (maqueta 2026-12-08, I2): clientes con puntos, con
 * teléfono y sin pedir desde hace 30 días o más, de más a menos puntos.
 * Ante un error, lista vacía: es una ayuda, no un dato de caja.
 */
export async function getTeExtranamos(restaurantId: string, ahora = Date.now()): Promise<Extranado[]> {
  try {
    const { data, error } = await createServiceClient()
      .from('loyalty_accounts')
      .select('customer_id, points_balance, customer:customers(name, phone, last_order_at)')
      .eq('restaurant_id', restaurantId)
      .gt('points_balance', 0)
      .order('points_balance', { ascending: false })
      .limit(1000);
    if (error || !data) return [];
    const corte = ahora - DIAS_TE_EXTRANAMOS * 86_400_000;
    const out: Extranado[] = [];
    for (const row of data as unknown as { customer_id: string; points_balance: number; customer: { name: string | null; phone: string | null; last_order_at: string | null } | null }[]) {
      const c = row.customer;
      if (!c?.phone || !c.last_order_at || new Date(c.last_order_at).getTime() > corte) continue;
      out.push({ customerId: row.customer_id, nombre: c.name?.trim() || 'Cliente', telefono: c.phone, puntos: Number(row.points_balance), ultimoPedido: c.last_order_at });
      if (out.length >= 100) break;
    }
    return out;
  } catch {
    return [];
  }
}
