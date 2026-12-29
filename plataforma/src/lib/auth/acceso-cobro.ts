import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getMyMembership, resolveEffectiveRole } from '@/lib/db/membership';
import { estadoPublico } from '@/lib/db/restaurants';

/**
 * ¿Quien llama puede ver y pagar el cobro de ESTE restaurante?
 * Devuelve su id de usuario, o null.
 *
 * Qué es esta persona EN ESTE restaurante: mirar solo el perfil dejaba
 * fuera al dueño del modelo de membresías, que lo tiene en null; y el rol
 * se toma también del efectivo para no abrirle esto a quien es personal de
 * OTRO restaurante y aquí solo es mesero.
 *
 * Lo comparten la lectura del estado de cuenta (getMyBilling) y el envío
 * del comprobante (Paga tu plan): quien ve lo que debe tiene que poder
 * pagarlo, y nadie más.
 */
export async function usuarioDelCobro(restaurantId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, restaurant_id')
    .eq('id', user.id)
    .single();

  const efectivo = await resolveEffectiveRole(
    { role: profile?.role ?? null, permissions: null },
    restaurantId,
  );
  const allowed =
    profile?.role === 'SUPER_ADMIN' ||
    (['RESTAURANT_OWNER', 'RESTAURANT_STAFF'].includes(efectivo.role) &&
      (efectivo.isMember || profile?.restaurant_id === restaurantId));
  return allowed ? user.id : null;
}

/**
 * ¿Quien llama es el DUEÑO de este restaurante (o Super Admin)? Para
 * cambiar de plan no basta con ver el cobro: el personal puede pagar lo
 * que se debe, pero cambiar lo que se contrata es decisión del dueño.
 */
export async function duenoDelRestaurante(restaurantId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, restaurant_id')
    .eq('id', user.id)
    .single();
  if (profile?.role === 'SUPER_ADMIN') return user.id;

  const efectivo = await resolveEffectiveRole(
    { role: profile?.role ?? null, permissions: null },
    restaurantId,
  );
  const esDueno = efectivo.role === 'RESTAURANT_OWNER'
    && (efectivo.isMember || profile?.restaurant_id === restaurantId);
  return esDueno ? user.id : null;
}

/**
 * A dónde mandar a quien quiso abrir el panel de un restaurante en pausa por
 * impago. El panel solo abre restaurantes activos y a todos les decía «No
 * pudimos abrir ese restaurante», también al dueño que entraba a pagar.
 *  · dueño    → Mi cuenta › Pagos, donde puede pagarlo;
 *  · personal → Mi cuenta, que le dice que está en pausa sin contarle la
 *    deuda: eso es cosa del dueño.
 * Si lo pausó Leogin a mano no hay nada que pagar: a los dos se les dice que
 * está en pausa, y al dueño, con quién hablar.
 * Null en cualquier otro caso (activo, borrador, ajeno), y entonces decide el
 * candado de siempre.
 */
export async function destinoDelPanelEnPausa(slug: string | null | undefined): Promise<string | null> {
  if (!slug) return null;
  const { data } = await createServiceClient()
    .from('restaurants')
    .select('id, status, restaurant_billing(suspended_for_nonpayment)')
    .eq('slug', slug)
    .maybeSingle();
  if (!data || data.status !== 'suspended') return null;
  const miembro = await getMyMembership(data.id as string);
  if (!miembro) return null;
  if (miembro.role !== 'OWNER') return '/mi-cuenta?acceso=en-pausa';
  // La misma condición con que Pagos elige qué restaurantes enseña.
  return estadoPublico(data) === 'solo-carta' ? '/mi-cuenta/pagos' : '/mi-cuenta?acceso=pausado';
}
