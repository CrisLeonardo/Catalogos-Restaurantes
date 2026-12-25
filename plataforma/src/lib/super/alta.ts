import 'server-only';

import { randomBytes } from 'node:crypto';
import type { SuperAdminSession } from '@/lib/auth/super-admin-guard';
import { newRestaurantBilling } from '@/lib/billing-signup';
import { findAccountIdByEmail } from '@/lib/db/accounts';
import { getPricingSettings } from '@/lib/db/billing';
import { motivoSinPrueba } from '@/lib/db/prueba-del-dueno';
import { mesasHabilitadas, withPlanFloor, type PlanCode } from '@/lib/plans';
import { slugify, uniqueSlug, validateSlug } from '@/lib/slug';
import { DEFAULT_CONFIG, type OrderType } from '@/lib/theme/defaults';
import { findTemplate } from '@/lib/theme/templates';

/* ============================================================
   DAR DE ALTA UN LOCAL DESDE EL CONTROL
   ------------------------------------------------------------
   Tres casos con los mismos pasos: un cliente nuevo, una carta de muestra
   (sin dueño ni cobro) y una carta de muestra que se vuelve cliente cuando
   el prospecto empieza su prueba: conserva su menú, su dirección y su QR.
   ============================================================ */

type Db = SuperAdminSession['db'];
type Fila = Record<string, unknown>;

export type Alta = { id: string; slug: string; dueno: string | null; duenoNuevo: boolean };

export async function darDeAlta(db: Db, { nombre, correo, whatsapp, plan, muestra = false, desde }: {
  nombre: string;
  /** Del dueño. Vacío solo en una muestra. */
  correo: string;
  whatsapp: string | null;
  plan: PlanCode;
  muestra?: boolean;
  /** La carta de muestra que se vuelve cliente. */
  desde?: string;
}): Promise<Alta | { error: string }> {
  // Cada paso deja cómo deshacerlo: nunca queda un alta a medias.
  const vuelta: (() => PromiseLike<unknown>)[] = [];
  const deshacer = async (error: string) => {
    for (const paso of vuelta.reverse()) await paso();
    return { error };
  };

  let antes: Fila | null = null;
  let slug: string;
  if (desde) {
    const { data } = await db.from('restaurants')
      .select('slug, es_muestra, plan_actual, modules, status, contact_email, whatsapp_number, orders_whatsapp').eq('id', desde).maybeSingle();
    if (!data) return { error: 'Su carta de muestra ya no existe.' };
    if (!data.es_muestra) return { error: 'Esa carta ya es de un cliente. Dale su acceso desde su ficha.' };
    antes = data;
    slug = data.slug as string;
  } else {
    const base = slugify(nombre);
    if (!base || validateSlug(base)) return { error: 'Con ese nombre no se puede armar la dirección de su carta. Prueba con otro.' };
    slug = await uniqueSlug(db, base);
  }

  let dueno = correo ? await findAccountIdByEmail(correo) : null;
  const duenoNuevo = !!correo && !dueno;
  if (duenoNuevo) {
    // La contraseña la elige con el enlace que le llega: esta no la sabe nadie.
    const { data, error } = await db.auth.admin.createUser({ email: correo, password: randomBytes(24).toString('base64url'), email_confirm: true });
    if (error || !data?.user) return { error: 'No se pudo crear su cuenta. Revisa el correo: puede que ya lo use como cliente de otro restaurante.' };
    dueno = data.user.id;
    vuelta.push(() => db.auth.admin.deleteUser(data.user.id));
  }

  let id: string;
  if (antes) {
    id = desde!;
    const { es_muestra: _, slug: __, ...datos } = antes;
    vuelta.push(() => db.from('restaurants').update({ ...datos, es_muestra: true }).eq('id', id));
    const { error } = await db.from('restaurants').update({
      es_muestra: false, plan_actual: plan, modules: withPlanFloor(plan, antes.modules as Parameters<typeof withPlanFloor>[1]), status: 'active', contact_email: correo,
      ...(whatsapp ? { whatsapp_number: whatsapp, orders_whatsapp: whatsapp } : {}),
    }).eq('id', id);
    if (error) return deshacer('No se pudo pasar su carta a cliente. Inténtalo de nuevo.');
  } else {
    const { data, error } = await db.from('restaurants').insert({
      name: nombre, slug, plan_actual: plan, modules: withPlanFloor(plan, { multi_branch: false }), status: 'active', onboarding_done: false,
      contact_email: correo || null, whatsapp_number: whatsapp, orders_whatsapp: whatsapp, es_muestra: muestra,
    }).select('id').single();
    if (error || !data) return deshacer('No se pudo crear el local. Inténtalo de nuevo.');
    id = data.id as string;
    vuelta.push(() => db.from('restaurants').delete().eq('id', id));

    const plantilla = findTemplate('leogin');
    const tipos: OrderType[] = plan === 'BASICO' ? ['pickup'] : plan === 'PREMIUM' ? ['dine_in', 'delivery', 'pickup'] : ['pickup', 'dine_in'];
    const { error: errTema } = await db.from('restaurant_themes').insert({
      restaurant_id: id, brand_name: nombre,
      config: {
        ...(plantilla ? structuredClone(plantilla.config) : {}), orderTypes: tipos, pasoLimpieza: false,
        ...(plan !== 'BASICO' ? { dineInTableCount: mesasHabilitadas(plan, DEFAULT_CONFIG.dineInTableCount) } : {}),
      },
    });
    if (errTema) return deshacer('No se pudo preparar su carta. Inténtalo de nuevo.');
  }

  const [precios, sinPrueba, { data: cobroAntes }] = await Promise.all([
    getPricingSettings(), dueno ? motivoSinPrueba(dueno) : null,
    db.from('restaurant_billing').select('*').eq('restaurant_id', id).maybeSingle(),
  ]);
  const { error: errCobro } = await db.from('restaurant_billing').upsert({
    restaurant_id: id,
    ...newRestaurantBilling({ planCode: plan, trialDays: muestra || sinPrueba ? 0 : precios.trialDays, ownerId: dueno ?? undefined }),
  }, { onConflict: 'restaurant_id' });
  if (errCobro) return deshacer(errCobro.code === 'LGP01' ? errCobro.message : 'No se pudo preparar su plan. Inténtalo de nuevo.');
  if (desde) {
    vuelta.push(() => (cobroAntes
      ? db.from('restaurant_billing').update(cobroAntes).eq('restaurant_id', id)
      : db.from('restaurant_billing').delete().eq('restaurant_id', id)));
  }
  await db.rpc('leogin_apply_auto_price', { p_restaurant_id: id });

  if (dueno) {
    // El perfil ya existe si tiene otro local: su restaurante de casa no se toca.
    const { error: errPerfil } = duenoNuevo
      ? await db.from('profiles').insert({ id: dueno, restaurant_id: id, role: 'RESTAURANT_OWNER' })
      : { error: null };
    const { error: errAcceso } = errPerfil ? { error: errPerfil } : await db.from('restaurant_members')
      .upsert({ user_id: dueno, restaurant_id: id, role: 'OWNER', status: 'active' }, { onConflict: 'user_id,restaurant_id' });
    if (errAcceso) return deshacer('No se pudo darle acceso al dueño. Inténtalo de nuevo.');
    await db.rpc('leogin_abrir_cobro_al_contratar', { p_restaurante: id, p_antes: 0 });
  }
  return { id, slug, dueno, duenoNuevo };
}
