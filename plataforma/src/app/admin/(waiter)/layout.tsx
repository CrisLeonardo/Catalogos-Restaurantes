import { redirect } from 'next/navigation';
import { headers, cookies } from 'next/headers';
import { getStaffUser } from '@/lib/supabase/server';
import { accesoAlPanel } from '@/lib/auth/panel-destino';
import { createServiceClient } from '@/lib/supabase/service';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { can } from '@/lib/permissions';
import { planPermiteTomarPedido } from '@/lib/plans';
import { esSesionDePin, OPERATOR_COOKIE } from '@/lib/auth/operator-session';
import { isSessionStale, leerActividad } from '@/lib/auth/session-activity';
import { CAMBIO_OBLIGATORIO, debeCambiarContrasena } from '@/lib/auth/password-change-rules';
import BloqueoDePantalla from '@/components/admin/bloqueo/bloqueo-de-pantalla';
import { bloqueoDe } from '@/lib/auth/bloqueo';
import { decideTenantAccess } from '@/lib/auth/tenant-guard';
import { exigirPase } from '@/lib/auth/pase-panel';
import FranjaSoporte from '@/components/admin/franja-soporte';
import { destinoDelPanelEnPausa } from '@/lib/auth/acceso-cobro';
import { resolveEffectiveRole } from '@/lib/db/membership';
import { authPathFor } from '@/lib/tenant';
import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import AdminShell from '@/components/admin/shell';
import SessionHeartbeat from '@/components/admin/session-heartbeat';
import type { Metadata } from 'next';
import { panelLink } from '@/lib/panel-links-server';
import { getEsteAparato } from '@/lib/db/aparato';
import { menuDelPanel, type RestauranteDelMenu } from '@/lib/admin/menu-del-panel';

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Panel de Mesero' };
}

export default async function WaiterLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    redirect('/');
  }

  // Se adelanta antes de comprobar sesión/perfil: sin esto, quien llega sin
  // sesión (o con sesión pero sin perfil) a `/panel/<slug>/mesero` se
  // devolvía a un login genérico sin el restaurante puesto — authPathFor().
  const headersList = await headers();
  const tenantSlug = headersList.get('x-tenant-slug');

  const { data: { user } } = await getStaffUser();
  if (!user) redirect(accesoAlPanel(tenantSlug, headersList.get('x-pathname')));

  const db = createServiceClient();
  const { data: profile } = await db
    .from('profiles')
    .select('id, role, restaurant_id, organization_id, full_name, permissions')
    .eq('id', user.id)
    .single();

  if (!profile) redirect(authPathFor('/admin/login', tenantSlug));

  const cookieStore = await cookies();
  const opCookie = cookieStore.get(OPERATOR_COOKIE)?.value;
  const isOperatorSession = !!opCookie;
  const bloqueo = await bloqueoDe(user.id);
  // Solo el Super Admin se cierra por inactividad (session-window.ts).
  if (isSessionStale(await leerActividad(), user.id, profile.role as string)) {
    redirect(authPathFor('/admin/logout-operator', tenantSlug));
  }
  // ACC-05: contraseña que eligió otro (el dueño, o Leogin en un rescate) →
  // primero la cambia por una suya.
  // Con PIN no hay contraseña de por medio: se pide cuando entre con ella.
  if (!esSesionDePin(opCookie, user.id) && debeCambiarContrasena(user)) redirect(CAMBIO_OBLIGATORIO);

  const tenantData = tenantSlug ? await getRestaurantBySlug(tenantSlug) : null;
  // En pausa por impago: el dueño va a pagar, no a un «no pudimos abrir».
  if (!tenantData) {
    const enPausa = await destinoDelPanelEnPausa(tenantSlug);
    if (enPausa) redirect(enPausa);
  }

  // Qué es esta persona EN ESTE restaurante (migración 113). Se resuelve
  // ANTES de comprobar el permiso 'mesero': quien es mesero en la sucursal B
  // pero cajero en su propio local A tiene que entrar aquí con lo de B.
  const effective = await resolveEffectiveRole(
    { role: profile.role as string, permissions: profile.permissions as string[] | null },
    tenantData?.restaurant.id ?? null,
  );
  // Entra quien toma pedidos y quien cobra (el puesto Caja, auditoría 1.7).
  if (!can(effective.role, effective.permissions, 'mesero') && !can(effective.role, effective.permissions, 'caja.cobrar')) {
    redirect(authPathFor('/admin/login', tenantSlug));
  }

  // ── Candado de tenant ──────────────────────────────────────────────
  // Misma regla que el resto del panel (lib/auth/tenant-guard.ts). Antes esta
  // comprobación estaba escrita a mano aquí y mandaba al menú PÚBLICO del
  // restaurante ajeno; ahora Mi cuenta explica el rechazo, como en /admin.
  const access = decideTenantAccess({
    role: profile.role as string,
    isMember: effective.isMember,
    profileRestaurantId: profile.restaurant_id as string | null,
    profileOrganizationId: profile.organization_id as string | null,
    tenantSlug,
    tenant: tenantData
      ? { id: tenantData.restaurant.id, organizationId: tenantData.restaurant.organization_id ?? null }
      : null,
  });
  if (!access.allow) redirect(access.redirectTo);
  const pase = await exigirPase(profile.role as string, user.id, tenantData?.restaurant.id ?? null);

  // SUPER_ADMIN no tiene restaurant_id propio: lo resuelve el subdominio (que
  // el candado de arriba ya validó).
  const restaurantId = tenantData?.restaurant.id ?? (profile.restaurant_id as string | null);
  if (!restaurantId) redirect(profile.role === 'SUPER_ADMIN' ? '/super/restaurantes' : '/admin/login');

  let restaurantName = 'Restaurante';
  let logoUrl: string | null = null;
  // Fondo del MENÚ del restaurante — el sidebar pinta el logo sobre él (ver AdminShell.logoBg).
  let logoBg: string | null = null;
  let zone = '';

  let planActual: string | null = null;
  // Lo que el menú del panel necesita (ficha 2.11): el mismo que en el resto.
  let menuDe: RestauranteDelMenu | null = null;

  if (tenantData) {
    restaurantName = tenantData.restaurant.name;
    logoUrl = tenantData.resolved.config.logoUrl ?? null;
    logoBg = tenantData.resolved.config.colorBg ?? null;
    zone = tenantData.resolved.config.zone ?? '';
    planActual = tenantData.restaurant.plan_actual ?? null;
    menuDe = tenantData.restaurant;
  } else {
    const { data: r } = await db.from('restaurants').select('name, modules, module_settings, plan_actual').eq('id', restaurantId).single();
    restaurantName = (r?.name as string | null) ?? 'Restaurante';
    planActual = (r?.plan_actual as string | null) ?? null;
    menuDe = r;
  }

  if (profile.role !== 'SUPER_ADMIN' && !planPermiteTomarPedido(planActual, effective.role)) {
    redirect(await panelLink('/admin/suscripcion'));
  }

  return (
    <>
    <AdminShell
      aparato={await getEsteAparato(restaurantId)}
      preferencias={await preferenciasDelAparato()}
      restaurantName={restaurantName}
      restaurantId={restaurantId}
      {...menuDelPanel(menuDe, tenantData?.resolved.config.orderTypes ?? null, profile.role, tenantData?.resolved.config)}
      logoUrl={logoUrl}
      logoBg={logoBg}
      zone={zone}
      role={profile.role}
      permissions={profile.permissions}
      userName={profile.full_name}
      canManageStaff={profile.role === 'SUPER_ADMIN' || can(effective.role, effective.permissions, 'personal')}
      // El recorrido de bienvenida habla de Menú y Ajustes: aquí tapaba las mesas.
      tourEnEspera
      isOperatorSession={isOperatorSession}
      bloqueoActivo={bloqueo.minutos > 0}
      franja={pase && <FranjaSoporte local={restaurantName} cambios={pase.modo === 'cambios'} />}
    >
      <SessionHeartbeat />
      {children}
    </AdminShell>
    <BloqueoDePantalla {...bloqueo} userId={user.id} local={restaurantName} restaurantId={restaurantId} />
    </>
  );
}
