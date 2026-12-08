'use server';

import { headers } from 'next/headers';
import { revalidatePath, updateTag } from 'next/cache';
import { createServiceClient } from '@/lib/supabase/service';
// Cliente del COMENSAL: todas las resoluciones de sesión de este módulo son
// del comensal (Google). La cookie es independiente de la del personal.
import { createDinerClient } from '@/lib/supabase/server';
import { authorizeModuleAction } from '@/lib/module-auth';
import { isModuleActive, type ModulesMap, type ModuleSettings } from '@/lib/modules';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { faltaLaColumna } from '@/lib/db/migracion-ausente';
import { fotoParaGuardar } from '@/lib/lealtad-premios';
import {
  getDinerLoyalty, resolveDinerAuthUserId, loyaltyTag, puntosDelPedido,
  type DinerLoyalty,
} from '@/lib/db/loyalty';

export type LoyaltyActionResult = { error?: string; ok?: boolean; balance?: number };

export interface LoyaltySettingsPatch {
  earn_rate: number;
  earn_amount: number;
  min_redeem: number;
  signup_bonus: number;
  rewards_enabled: boolean;
}

export async function saveLoyaltySettings(restaurantId: string, patch: LoyaltySettingsPatch): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;

  const earn = Number(patch.earn_rate);
  if (isNaN(earn) || earn < 0) return { error: 'Tasa de acumulación inválida.' };
  const amount = Number(patch.earn_amount);
  if (isNaN(amount) || amount <= 0) return { error: 'El monto de gasto debe ser mayor a 0.' };

  const db = createServiceClient();
  const { error } = await db.from('loyalty_settings').upsert({
    restaurant_id: restaurantId,
    earn_rate: earn,
    earn_amount: amount,
    min_redeem: Math.max(0, Math.floor(Number(patch.min_redeem) || 0)),
    signup_bonus: Math.max(0, Math.floor(Number(patch.signup_bonus) || 0)),
    rewards_enabled: patch.rewards_enabled !== false,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'restaurant_id' });
  if (error) return { error: error.message };

  revalidatePath('/admin/lealtad');
  updateTag(loyaltyTag(restaurantId)); // el menú público (getPublicLoyaltyCached)
  return { ok: true };
}

/* ── Premio del primer pedido y sorpresa de la casa (migración 147) ─────
   PLAN_MOMENTOS_PICO M3 y M4. Se guardan aparte de las tasas: si la 147
   todavía no corrió, guardar las tasas tiene que seguir funcionando. Y es
   un UPDATE, no un upsert: crear la fila aquí encendería el programa sin
   que el dueño haya guardado sus tasas. */

export interface LealtadExtrasPatch {
  primer_pedido_doble: boolean;
  /** null o vacío = sorpresa apagada. */
  sorpresa_texto: string | null;
  sorpresa_cada: number | null;
}

export async function saveLealtadExtras(restaurantId: string, patch: LealtadExtrasPatch): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;

  const texto = (patch.sorpresa_texto ?? '').trim() || null;
  const cada = texto ? Math.floor(Number(patch.sorpresa_cada)) : null;
  if (texto && texto.length > 80) return { error: 'La sorpresa es muy larga: 80 letras como mucho.' };
  if (texto && (!cada || cada < 2 || cada > 500)) return { error: 'La sorpresa sale en 1 de cada 2 a 500 pedidos.' };

  const db = createServiceClient();
  const { data, error } = await db
    .from('loyalty_settings')
    .update({
      primer_pedido_doble: patch.primer_pedido_doble !== false,
      sorpresa_texto: texto,
      sorpresa_cada: cada,
      updated_at: new Date().toISOString(),
    })
    .eq('restaurant_id', restaurantId)
    .select('restaurant_id');
  if (error) {
    return { error: faltaLaColumna(error) ? 'Falta aplicar la migración 147 en la base de datos.' : error.message };
  }
  if (!data || data.length === 0) return { error: 'Primero guarda la configuración del programa.' };

  revalidatePath('/admin/lealtad');
  return { ok: true };
}

/* ── Recompensas (catálogo de canje por productos) ────────── */

export interface RewardPatch {
  id?: string;
  product_id: string | null;
  title: string;
  description?: string | null;
  image_url?: string | null;
  points_cost: number;
  active?: boolean;
  stock?: number | null;
  per_customer_limit?: number | null;
  sort_order?: number;
}

export async function saveReward(restaurantId: string, patch: RewardPatch): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;

  const cost = Math.floor(Number(patch.points_cost));
  if (isNaN(cost) || cost <= 0) return { error: 'El costo en puntos debe ser mayor a 0.' };
  const title = (patch.title || '').trim();
  if (!title) return { error: 'Ponle un nombre a la recompensa.' };

  const db = createServiceClient();
  /* El platillo tiene que ser de este restaurante. Si la foto elegida es la
     suya, no se copia: el premio sigue a la foto de la carta cuando cambia. */
  const productId = patch.product_id || null;
  let fotoDelPlatillo: string | null = null;
  if (productId) {
    const { data: prod } = await db.from('products').select('image_url').eq('id', productId).eq('restaurant_id', restaurantId).maybeSingle();
    if (!prod) return { error: 'Ese platillo ya no está en tu carta. Elige otro.' };
    fotoDelPlatillo = (prod.image_url as string | null) ?? null;
  }

  const row = {
    restaurant_id: restaurantId,
    product_id: productId,
    title: title.slice(0, 120),
    description: (patch.description || '').trim().slice(0, 400) || null,
    image_url: fotoParaGuardar(patch.image_url, fotoDelPlatillo),
    points_cost: cost,
    active: patch.active !== false,
    stock: patch.stock == null || patch.stock === undefined || Number.isNaN(Number(patch.stock)) ? null : Math.max(0, Math.floor(Number(patch.stock))),
    per_customer_limit: patch.per_customer_limit == null || Number.isNaN(Number(patch.per_customer_limit)) ? null : Math.max(1, Math.floor(Number(patch.per_customer_limit))),
    sort_order: Math.floor(Number(patch.sort_order) || 0),
  };

  const { error } = patch.id
    ? await db.from('loyalty_rewards').update(row).eq('id', patch.id).eq('restaurant_id', restaurantId)
    : await db.from('loyalty_rewards').insert(row);
  if (error) return { error: error.message };

  revalidatePath('/admin/lealtad');
  updateTag(loyaltyTag(restaurantId)); // el menú público (getPublicLoyaltyCached)
  return { ok: true };
}

export async function deleteReward(restaurantId: string, rewardId: string): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;
  const db = createServiceClient();
  const { error } = await db.from('loyalty_rewards').delete().eq('id', rewardId).eq('restaurant_id', restaurantId);
  if (error) return { error: error.message };
  revalidatePath('/admin/lealtad');
  updateTag(loyaltyTag(restaurantId)); // el menú público (getPublicLoyaltyCached)
  return { ok: true };
}

export async function toggleReward(restaurantId: string, rewardId: string, active: boolean): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;
  const db = createServiceClient();
  const { error } = await db.from('loyalty_rewards').update({ active }).eq('id', rewardId).eq('restaurant_id', restaurantId);
  if (error) return { error: error.message };
  revalidatePath('/admin/lealtad');
  updateTag(loyaltyTag(restaurantId)); // el menú público (getPublicLoyaltyCached)
  return { ok: true };
}

/* ── Comensal: ver y enlazar su saldo de puntos ───────────── */
/* Ver saldo/identidad es getMyAccount() (abajo) — fuente única para "Mi
   cuenta" y "Fidelidad", evita que ambos paneles resuelvan la sesión por
   caminos distintos. */

export interface MyCheckoutProfile {
  name: string;
  phone: string;
  address: string | null;
  zone: string | null;
  /** Último pin de entrega guardado (mig. 065) — null si nunca se colocó uno. */
  lat: number | null;
  lng: number | null;
}

async function fetchCheckoutProfile(restaurantId: string, authUserId: string | null): Promise<MyCheckoutProfile | null> {
  if (!authUserId) return null;
  const db = createServiceClient();
  const { data } = await db
    .from('customers')
    .select('name, phone, default_address, default_zone, default_lat, default_lng')
    .eq('restaurant_id', restaurantId)
    .eq('auth_user_id', authUserId)
    .maybeSingle();
  if (!data) return null;

  return {
    name: data.name as string,
    phone: data.phone as string,
    address: (data.default_address as string | null) ?? null,
    zone: (data.default_zone as string | null) ?? null,
    lat: (data.default_lat as number | null) ?? null,
    lng: (data.default_lng as number | null) ?? null,
  };
}

/**
 * Perfil guardado en la cuenta (Google) del comensal — nombre/teléfono/
 * dirección del último pedido enlazado a esta cuenta. Permite autocompletar
 * el checkout en CUALQUIER dispositivo, no solo el que guardó el localStorage.
 * Null si no hay sesión o la cuenta todavía no tiene un pedido enlazado (el
 * checkout sigue funcionando con el perfil local en ese caso).
 */
export async function getMyCheckoutProfile(restaurantId: string): Promise<MyCheckoutProfile | null> {
  const supabase = await createDinerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const authUserId = await resolveDinerAuthUserId(user?.id ?? null);
  return fetchCheckoutProfile(restaurantId, authUserId);
}

export interface MyAccount {
  /** ¿Hay una sesión de Google iniciada? */
  loggedIn: boolean;
  /** ¿Esa cuenta ya está enlazada a un cliente con historial en ESTE restaurante? */
  identified: boolean;
  email: string | null;
  /** Nombre de la cuenta de Google (perfil de Google, no el del pedido). */
  name: string | null;
  avatarUrl: string | null;
  checkout: MyCheckoutProfile | null;
  /** null = módulo de lealtad inactivo para este restaurante. */
  loyalty: DinerLoyalty | null;
}

/**
 * Fuente ÚNICA de verdad para "¿quién es este comensal?" — la usan tanto
 * "Mi cuenta" como "Fidelidad". Resuelve la sesión UNA sola vez, siempre
 * server-side (cookies), y trae en la misma llamada el perfil de Google
 * (nombre/avatar), el enlace con el cliente del restaurante y el saldo de
 * puntos. Antes cada panel hacía su propia resolución (una de ellas con un
 * `supabase.auth.getUser()` desde el navegador) y podían desincronizarse:
 * si esa llamada cliente fallaba (red, bloqueadores) la UI mostraba "inicia
 * sesión" a alguien con sesión válida y ocultaba sus datos/puntos ya
 * guardados. Nunca lanza: en el peor caso devuelve el estado "invitado".
 */
export async function getMyAccount(restaurantId: string): Promise<MyAccount> {
  const GUEST: MyAccount = { loggedIn: false, identified: false, email: null, name: null, avatarUrl: null, checkout: null, loyalty: null };
  try {
    const supabase = await createDinerClient();
    const { data: { user } } = await supabase.auth.getUser();
    const authUserId = await resolveDinerAuthUserId(user?.id ?? null);
    const loggedIn = !!authUserId;

    const [checkout, loyalty] = await Promise.all([
      fetchCheckoutProfile(restaurantId, authUserId),
      getDinerLoyalty(restaurantId, authUserId),
    ]);

    return {
      loggedIn,
      identified: !!checkout,
      email: user?.email ?? null,
      name: (user?.user_metadata?.full_name as string | undefined) ?? null,
      // Google mete la foto en `avatar_url`, pero algunas cuentas viejas o
      // según el scope que se pidió la traen solo en `picture` — sin el
      // fallback, esas cuentas se quedaban sin imagen aunque Google sí la
      // hubiera mandado.
      avatarUrl: (user?.user_metadata?.avatar_url as string | undefined)
        ?? (user?.user_metadata?.picture as string | undefined)
        ?? null,
      checkout,
      loyalty: loyalty.active ? loyalty : null,
    };
  } catch {
    return GUEST;
  }
}

/**
 * Un usuario con sesión iniciada reclama el historial de puntos de su número
 * (pedidos hechos antes sin cuenta). Enlace 1:1: no roba un número ya enlazado
 * a otra cuenta.
 *
 * `confirmTotal` es la prueba de titularidad del número: el total exacto (Q)
 * del pedido más reciente hecho con ese teléfono, un dato que solo conoce
 * quien recibió ese pedido — no alguien que solo adivinó/conoce el número.
 * Cierra el hallazgo de la auditoría del 2026-07-03 (§2.4): antes, cualquier
 * sesión de Google podía reclamar un número no enlazado y ver de inmediato
 * el nombre y la dirección guardada de ese comensal.
 */
export async function linkMyAccountByPhone(restaurantId: string, phone: string, confirmTotal: number): Promise<LoyaltyActionResult> {
  const supabase = await createDinerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const authUserId = await resolveDinerAuthUserId(user?.id ?? null);
  if (!authUserId) return { error: 'Inicia sesión para enlazar tu número.' };

  const phoneKey = (phone || '').replace(/\D/g, '');
  if (phoneKey.length < 7) return { error: 'Número inválido.' };

  // Anti fuerza bruta: sin esto, el total de 2 dígitos decimales sigue siendo
  // adivinable a punta de intentos repetidos.
  const ip = clientIp(await headers());
  if (!(await rateLimit(`link-phone:${ip}`, 8, 15 * 60_000)) ||
      !(await rateLimit(`link-phone:${restaurantId}:${phoneKey}`, 5, 15 * 60_000))) {
    return { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' };
  }

  const db = createServiceClient();
  const { data: c } = await db
    .from('customers')
    .select('id, auth_user_id')
    .eq('restaurant_id', restaurantId)
    .eq('phone', phoneKey)
    .maybeSingle();
  if (!c) return { error: 'No encontramos pedidos con ese número todavía.' };
  if (c.auth_user_id && c.auth_user_id !== authUserId) return { error: 'Ese número ya está enlazado a otra cuenta.' };

  const { data: lastOrder } = await db
    .from('orders')
    .select('total')
    .eq('restaurant_id', restaurantId)
    .eq('customer_id', c.id as string)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const expectedCents = Math.round(Number(lastOrder?.total ?? NaN) * 100);
  const givenCents = Math.round(Number(confirmTotal) * 100);
  if (!lastOrder || !Number.isFinite(givenCents) || expectedCents !== givenCents) {
    return { error: 'El total no coincide con tu pedido más reciente. Revisa tu último recibo.' };
  }

  // 1:1 — suelta el enlace previo de esta cuenta y asigna al número pedido.
  await db.from('customers').update({ auth_user_id: null }).eq('restaurant_id', restaurantId).eq('auth_user_id', authUserId);
  const { error } = await db.from('customers').update({ auth_user_id: authUserId }).eq('id', c.id as string);
  if (error) return { error: error.message };

  await maybeAwardSignupBonus(restaurantId, c.id as string);
  return { ok: true };
}

/**
 * Puntos de bienvenida (`loyalty_settings.signup_bonus`) al vincular POR
 * PRIMERA VEZ una cuenta de Google a un cliente de este restaurante — ya sea
 * al enlazar manualmente (arriba) o automáticamente al pedir con sesión
 * iniciada (ver `createOrder`). Idempotente: revisa que no exista ya un
 * movimiento 'SIGNUP' para este cliente antes de aplicarlo. Best-effort.
 */
export async function maybeAwardSignupBonus(restaurantId: string, customerId: string): Promise<void> {
  try {
    const db = createServiceClient();
    const { data: rest } = await db.from('restaurants').select('modules, module_settings').eq('id', restaurantId).single();
    if (!rest || !isModuleActive(rest.modules as ModulesMap, rest.module_settings as ModuleSettings, 'loyalty')) return;

    const { data: settings } = await db.from('loyalty_settings').select('signup_bonus').eq('restaurant_id', restaurantId).maybeSingle();
    const bonus = Math.floor(Number(settings?.signup_bonus) || 0);
    if (bonus <= 0) return;

    const { count } = await db
      .from('loyalty_transactions')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId)
      .eq('customer_id', customerId)
      .eq('tipo', 'SIGNUP');
    if ((count ?? 0) > 0) return;

    await db.rpc('leogin_loyalty_apply', {
      p_restaurant_id: restaurantId,
      p_customer_id: customerId,
      p_order_id: null,
      p_tipo: 'SIGNUP',
      p_points: bonus,
      p_note: 'Puntos de bienvenida',
    });
  } catch {
    /* best-effort */
  }
}

/** Ajuste manual de puntos: sumar (EARN/ADJUST) o restar (REDEEM). */
export async function adjustPoints(
  restaurantId: string,
  customerId: string,
  points: number,
  tipo: 'ADJUST' | 'REDEEM',
  note: string,
): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;

  const pts = Math.floor(Number(points));
  if (!customerId) return { error: 'Selecciona un cliente.' };
  if (isNaN(pts) || pts <= 0) return { error: 'Indica una cantidad de puntos válida.' };
  /* Los puntos valen dinero: cada ajuste a mano dice por qué (línea N,
     decisión del dueño del 2026-11-18). */
  if (!note?.trim()) return { error: 'Di por qué cambias los puntos.' };

  const signed = tipo === 'REDEEM' ? -pts : pts;
  const db = createServiceClient();
  const { data, error } = await db.rpc('leogin_loyalty_apply', {
    p_restaurant_id: restaurantId,
    p_customer_id: customerId,
    p_order_id: null,
    p_tipo: tipo,
    p_points: signed,
    p_note: note.trim().slice(0, 200),
  });
  if (error) return { error: error.message };

  revalidatePath('/admin/lealtad');
  return { ok: true, balance: data as number };
}

export interface MovimientoPuntos {
  id: string;
  tipo: string;
  points: number;
  note: string | null;
  order_id: string | null;
  created_at: string;
}

/** Los últimos movimientos de puntos de un cliente, para su hoja en el panel. */
export async function movimientosDePuntos(
  restaurantId: string,
  customerId: string,
): Promise<{ error?: string; movimientos?: MovimientoPuntos[] }> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;
  const db = createServiceClient();
  const { data, error } = await db
    .from('loyalty_transactions')
    .select('id, tipo, points, note, order_id, created_at')
    .eq('restaurant_id', restaurantId)
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) return { error: 'No se pudieron leer los movimientos. Inténtalo de nuevo.' };
  return { movimientos: (data ?? []) as MovimientoPuntos[] };
}

/**
 * Acumula puntos por un pedido entregado. Best-effort: lo llama el flujo de
 * pedidos al pasar a DELIVERED. No-op si el módulo no está activo, no hay
 * cliente, no hay configuración, O el cliente del pedido no tiene una cuenta
 * de Google enlazada (`customers.auth_user_id`) — los pedidos de invitados
 * (sin sesión iniciada) NUNCA acumulan puntos automáticamente; la identidad
 * de lealtad es exclusivamente la cuenta de Google. Nunca lanza (no debe
 * romper el pedido).
 */
export async function awardLoyaltyForOrder(restaurantId: string, orderId: string): Promise<void> {
  try {
    const db = createServiceClient();
    const { data: rest } = await db
      .from('restaurants')
      .select('modules, module_settings')
      .eq('id', restaurantId)
      .single();
    if (!rest || !isModuleActive(rest.modules as ModulesMap, rest.module_settings as ModuleSettings, 'loyalty')) return;

    const { data: order } = await db
      .from('orders')
      .select('id, customer_id')
      .eq('id', orderId)
      .eq('restaurant_id', restaurantId)
      .single();
    if (!order || !order.customer_id) return;

    // Invitado (sin cuenta de Google enlazada al momento de entregar) → sin puntos.
    const { data: customer } = await db.from('customers').select('auth_user_id').eq('id', order.customer_id).maybeSingle();
    if (!customer?.auth_user_id) return;

    // Evitar doble acumulación por el mismo pedido.
    const { count } = await db
      .from('loyalty_transactions')
      .select('id', { count: 'exact', head: true })
      .eq('order_id', orderId)
      .eq('tipo', 'EARN');
    if ((count ?? 0) > 0) return;

    // La regla de cuántos puntos da (y si va doble por ser el primer pedido
    // desde el celular, migración 147) vive en lib/db/loyalty.ts: la misma
    // que le avisa al comensal al enviar el pedido.
    const { puntos: points, doble } = await puntosDelPedido(restaurantId, orderId);
    if (points <= 0) return;

    await db.rpc('leogin_loyalty_apply', {
      p_restaurant_id: restaurantId,
      p_customer_id: order.customer_id,
      p_order_id: orderId,
      p_tipo: 'EARN',
      p_points: points,
      p_note: doble ? 'Puntos por pedido (doble: primer pedido)' : 'Puntos por pedido',
    });
  } catch {
    /* best-effort: la lealtad no debe romper el flujo de pedidos */
  }
}

/**
 * Enciende o apaga el pie de Atrae clientes en el recibo de caja (plan
 * 2026-12-07, fase 3). Se guarda en `module_settings.loyalty.pieRecibo`,
 * junto al on/off de Lealtad, sin tocar lo demás: no necesita migración.
 */
export async function setPieRecibo(restaurantId: string, encendido: boolean): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;
  const db = createServiceClient();
  const { data: rest, error: errLeer } = await db.from('restaurants').select('module_settings').eq('id', restaurantId).single();
  if (errLeer || !rest) return { error: 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.' };
  const actual = (rest.module_settings ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const siguiente = { ...actual, loyalty: { ...(actual.loyalty ?? {}), pieRecibo: encendido } };
  const { error } = await db.from('restaurants').update({ module_settings: siguiente }).eq('id', restaurantId);
  if (error) return { error: 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.' };
  revalidatePath('/admin/mi-pc');
  return { ok: true };
}

/**
 * «Mostrar en la carta cuántos puntos da cada platillo». Se guarda en
 * `module_settings.loyalty.puntosEnCarta` (como el pie del recibo, sin
 * migración). Encendido por omisión: solo se escribe lo que el dueño cambia.
 */
export async function setPuntosEnCarta(restaurantId: string, encendido: boolean): Promise<LoyaltyActionResult> {
  const auth = await authorizeModuleAction(restaurantId, 'loyalty');
  if ('error' in auth) return auth;
  const db = createServiceClient();
  const { data: rest, error: errLeer } = await db.from('restaurants').select('module_settings').eq('id', restaurantId).single();
  if (errLeer || !rest) return { error: 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.' };
  const actual = (rest.module_settings ?? {}) as Record<string, Record<string, unknown> | undefined>;
  if ((actual.loyalty?.puntosEnCarta !== false) === encendido) return { ok: true };
  const siguiente = { ...actual, loyalty: { ...(actual.loyalty ?? {}), puntosEnCarta: encendido } };
  const { error } = await db.from('restaurants').update({ module_settings: siguiente }).eq('id', restaurantId);
  if (error) return { error: 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.' };
  revalidatePath('/admin/lealtad');
  // module_settings decide qué ve el menú público: sin esto el caché de 60 s lo serviría igual.
  updateTag(`restaurant:${restaurantId}`);
  updateTag(loyaltyTag(restaurantId));
  return { ok: true };
}
