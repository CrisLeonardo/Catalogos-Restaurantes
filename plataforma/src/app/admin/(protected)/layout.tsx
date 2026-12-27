import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getStaffUser } from '@/lib/supabase/server';
import { accesoAlPanel } from '@/lib/auth/panel-destino';
import { getAdminContext, myOrganizationId } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import AdminShell from '@/components/admin/shell';
import { PlanPricingProvider } from '@/components/plan-pricing-context';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import GroupOwnerBanner from '@/components/admin/group-owner-banner';
import VerifyEmailBanner from '@/components/admin/verify-email-banner';
import OperatorHeartbeat from '@/components/admin/operator-heartbeat';
import SessionHeartbeat from '@/components/admin/session-heartbeat';
import { can, isMeseroOnly } from '@/lib/permissions';
import { seccionDeRuta } from '@/lib/admin-nav';
import { internalPanelPath } from '@/lib/panel-links';
import { authPathFor } from '@/lib/tenant';
import { esSesionDePin, isOperatorSessionStale, OPERATOR_COOKIE } from '@/lib/auth/operator-session';
import { isSessionStale, leerActividad } from '@/lib/auth/session-activity';
import { CAMBIO_OBLIGATORIO, debeCambiarContrasena } from '@/lib/auth/password-change-rules';
import { decideTenantAccess } from '@/lib/auth/tenant-guard';
import { exigirPase } from '@/lib/auth/pase-panel';
import FranjaSoporte from '@/components/admin/franja-soporte';
import { destinoDelPanelEnPausa } from '@/lib/auth/acceso-cobro';
import { getMyMemberships } from '@/lib/db/membership';
import { emailEnabled } from '@/lib/email';
import type { Restaurant } from '@/types';
import { panelLink } from '@/lib/panel-links-server';
import { getEsteAparato } from '@/lib/db/aparato';
import { menuDelPanel } from '@/lib/admin/menu-del-panel';

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    redirect('/');
  }

  // Se lee ANTES de comprobar la sesión: sin esto, a alguien sin sesión (o con
  // el candado de tenant vencido) que entra a `/panel/<slug>/menu` se le
  // devolvía a un login genérico sin el restaurante puesto — ver authPathFor().
  const headersList = await headers();
  const tenantSlug  = headersList.get('x-tenant-slug');

  const { data: { user } } = await getStaffUser();
  if (!user) redirect(accesoAlPanel(tenantSlug, headersList.get('x-pathname')));
  // ACC-05: contraseña que eligió otro (el dueño, o Leogin en un rescate) →
  // primero la cambia por una suya.
  // Con PIN no hay contraseña de por medio: se pide cuando entre con ella.
  const opCookie = (await cookies()).get(OPERATOR_COOKIE)?.value;
  if (!esSesionDePin(opCookie, user.id) && debeCambiarContrasena(user)) redirect(CAMBIO_OBLIGATORIO);

  // ctx (perfil/permite) y tenantData (datos del restaurante del subdominio)
  // son consultas independientes — tenantSlug sale de headers, no de ctx.
  // Antes se esperaban en serie (2 round-trips a Supabase uno tras otro);
  // se lanzan juntas para que corran en paralelo.
  const [ctx, tenantData] = await Promise.all([
    getAdminContext(),
    tenantSlug ? getRestaurantBySlug(tenantSlug) : Promise.resolve(null),
  ]);
  if (!ctx) redirect(authPathFor('/admin/login', tenantSlug));
  // En pausa por impago: el dueño va a pagar, no a un «no pudimos abrir».
  if (!tenantData) {
    const enPausa = await destinoDelPanelEnPausa(tenantSlug);
    if (enPausa) redirect(enPausa);
  }

  const { profile } = ctx;

  // El "mesero puro" (solo sección mesero) no entra al panel admin.
  if (isMeseroOnly(profile.role, profile.permissions)) {
    redirect(await panelLink('/admin/mesero'));
  }

  const isOperatorSession = !!opCookie;
  const actividad = await leerActividad();
  if (isOperatorSessionStale(opCookie, profile.role, ctx.userId, actividad)) {
    redirect(authPathFor('/admin/logout-operator', tenantSlug));
  }
  // Checklist 2026-08-25 §2: la sesión de correo/Google (dueño, super admin,
  // o staff que entró por ahí en vez de PIN) también vence a los 30 min sin
  // actividad — antes no tenía ningún límite.
  if (isSessionStale(actividad, ctx.userId)) {
    redirect(authPathFor('/admin/logout-operator', tenantSlug));
  }

  // ── Candado de tenant ──────────────────────────────────────────────
  // Estar autenticado no dice nada sobre a qué panel se tiene derecho: la
  // cookie del personal vale en todos los subdominios. La regla vive en
  // lib/auth/tenant-guard.ts, una sola, compartida con el panel de mesero y
  // con el KDS (que antes no tenía ninguna).
  const access = decideTenantAccess({
    role: profile.role,
    // getAdminContext ya resolvió la membresía en este subdominio (y con ella
    // el rol y los permisos de aquí). Se pasa explícito en vez de dejar que
    // el candado lo deduzca del restaurant_id reescrito en memoria: la regla
    // tiene que poder leerse sin conocer ese detalle.
    isMember: ctx.memberRole !== null,
    profileRestaurantId: profile.restaurant_id,
    profileOrganizationId: profile.organization_id,
    tenantSlug,
    tenant: tenantData
      ? { id: tenantData.restaurant.id, organizationId: tenantData.restaurant.organization_id ?? null }
      : null,
  });
  if (!access.allow) redirect(access.redirectTo);
  // El equipo de Leogin entra con pase, que se pide en la ficha del cliente.
  const pase = await exigirPase(profile.role, ctx.userId, tenantData?.restaurant.id ?? null);

  // ── Candado de SECCIÓN (SEC-06) ────────────────────────────────────
  // Los permisos por sección solo escondían enlaces: un mesero que tecleaba
  // /panel/<slug>/finanzas entraba igual. La sección que exige la ruta sale
  // del mismo menú (seccionDeRuta), así se bloquea justo lo que el menú
  // esconde. Desde la 1.7 'personal' es una tarea como las demás (la da el
  // puesto Encargado): se decide con `can`, igual que el menú (canManageStaff)
  // y la propia página. Antes miraba el papel de gerente, y quien tenía la
  // tarea sin ese papel veía Personal en el menú pero, al abrir la dirección
  // directo, rebotaba a Hoy.
  // Sin sección (Hoy, portada de Ajustes, Ayuda) no hay nada que comprobar.
  const seccion = seccionDeRuta(internalPanelPath(headersList.get('x-pathname')));
  if (seccion && !can(profile.role, profile.permissions, seccion)) {
    redirect(await panelLink('/admin'));
  }

  let restaurantName = 'Panel admin';
  let currentRestaurant: Restaurant | null = ctx.restaurant;
  let logoUrl: string | null = null;
  // Fondo del MENÚ del restaurante: el logo se pinta sobre él en el sidebar
  // para que se vea igual que en el menú (un logo claro sobre panel claro
  // desaparecía).
  let logoBg: string | null = null;
  let zone = '';
  // URL del panel del grupo para volver (solo dueño de grupo "entrando" a una sucursal).
  let groupReturnUrl: string | null = null;

  // A partir de aquí solo se arma lo que se PINTA: el candado de arriba ya
  // decidió que esta sesión puede estar en este subdominio.
  if (tenantSlug && tenantData) {
    restaurantName    = tenantData.restaurant.name;
    currentRestaurant = tenantData.restaurant;
    logoUrl = tenantData.resolved.config.logoUrl ?? null;
    logoBg = tenantData.resolved.config.colorBg ?? null;
    zone = tenantData.resolved.config.zone ?? '';
  } else {
    // Sin subdominio de restaurante: quien tiene varios va a Mi cuenta a
    // elegir, el resto se queda con el suyo (Leogin Desktop arranca así).
    if (await myOrganizationId()) redirect('/mi-cuenta');
    if (profile.role !== 'SUPER_ADMIN' && !profile.restaurant_id) redirect('/admin/login');
    restaurantName = ctx.restaurant?.name ?? 'Panel admin';
  }

  // Datos independientes, después del candado de acceso: el aparato no
  // necesita esperar al precio del plan ni a la lista de membresías.
  const [pricing, memberships, aparato] = await Promise.all([
    getEffectivePlanPricing(),
    getMyMemberships(),
    getEsteAparato(currentRestaurant?.id ?? null),
  ]);

  // Enlace "ver el conjunto": quien tiene DOS O MÁS restaurantes propios,
  // estando dentro de uno. Antes esto dependía de que existiera una fila en
  // `organizations` (que solo creaba Leogin) y apuntaba a otro subdominio;
  // hoy el consolidado es una sección de Mi cuenta y lo abre cualquiera que
  // tenga con qué compararlo.
  //
  // El enlace va RELATIVO a propósito: el proxy no reescribe /mi-cuenta bajo
  // el subdominio del panel, así que funciona igual en local y en producción
  // sin saltar a un host donde quizá no haya sesión.
  if (currentRestaurant
      && memberships.filter((m) => m.role === 'OWNER').length > 1) {
    groupReturnUrl = '/mi-cuenta';
  }

  // Aviso de correo sin confirmar: solo al DUEÑO (el personal entra por PIN
  // con correos inventados) y solo si de verdad podemos mandar el correo —
  // un botón "reenviar" que no reenvía nada es peor que no tenerlo.
  const needsEmailVerification =
    profile.role === 'RESTAURANT_OWNER' && !profile.email_verified_at && emailEnabled();


  // El aviso «Tu local no tiene PC principal» ya NO se pinta aquí, en todas
  // las pantallas: ocupaba un cuarto del teléfono en Hoy, Pedidos, Menú… y
  // salía también a quien no tiene pedidos (Básico), que no imprime nada.
  // Vive en «Necesita tu atención» de Hoy y en la lista de primeros pasos
  // (auditoría de experiencia 2026-10-27, EV-14: una voz por vez).

  // El tour de bienvenida espera mientras esté la lista de primeros pasos:
  // abrirlo encima de ella eran dos guías hablando a la vez (EV-14).
  const tourEnEspera =
    profile.role === 'RESTAURANT_OWNER' && currentRestaurant?.onboarding_done === false;

  // Plan, funciones y modos del menú: ver lib/admin/menu-del-panel.ts.

  return (
    <PlanPricingProvider pricing={pricing}>
    <AdminShell
      aparato={aparato}
      preferencias={await preferenciasDelAparato()}
      restaurantName={restaurantName}
      restaurantId={currentRestaurant?.id ?? null}
      {...menuDelPanel(currentRestaurant, tenantData?.resolved.config.orderTypes ?? null, profile.role, tenantData?.resolved.config)}
      logoUrl={logoUrl}
      logoBg={logoBg}
      zone={zone}
      role={profile.role}
      permissions={profile.permissions}
      userName={profile.full_name}
      canManageStaff={can(profile.role, profile.permissions, 'personal')}
      hasMultipleRestaurants={memberships.length > 1}
      tourEnEspera={tourEnEspera}
      isOperatorSession={isOperatorSession}
      franja={pase && <FranjaSoporte local={restaurantName} cambios={pase.modo === 'cambios'} />}
    >
      {needsEmailVerification && <VerifyEmailBanner email={user.email ?? null} />}
      {groupReturnUrl && (
        <GroupOwnerBanner branchName={restaurantName} returnUrl={groupReturnUrl} />
      )}
      {isOperatorSession && <OperatorHeartbeat profileId={ctx.userId} />}
      <SessionHeartbeat />
      {children}
    </AdminShell>
    </PlanPricingProvider>
  );
}
