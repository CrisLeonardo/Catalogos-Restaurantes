import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { getStaffUser } from '@/lib/supabase/server';
import { accesoAlPanel } from '@/lib/auth/panel-destino';
import { createServiceClient } from '@/lib/supabase/service';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { can } from '@/lib/permissions';
import { authPathFor } from '@/lib/tenant';
import { esSesionDePin, isOperatorSessionStale, OPERATOR_COOKIE } from '@/lib/auth/operator-session';
import { cocinaAbierta } from '@/lib/auth/cocina-abierta';
import { isSessionStale, leerActividad } from '@/lib/auth/session-activity';
import { CAMBIO_OBLIGATORIO, debeCambiarContrasena } from '@/lib/auth/password-change-rules';
import { decideTenantAccess } from '@/lib/auth/tenant-guard';
import { exigirPase } from '@/lib/auth/pase-panel';
import FranjaSoporte from '@/components/admin/franja-soporte';
import { destinoDelPanelEnPausa } from '@/lib/auth/acceso-cobro';
import { resolveEffectiveRole } from '@/lib/db/membership';
import { preferenciasDelAparato } from '@/lib/preferencias-aparato-server';
import AdminShell from '@/components/admin/shell';
import OfflineSupport from '@/components/offline-support';
import SessionHeartbeat from '@/components/admin/session-heartbeat';
import type { Metadata } from 'next';
import { getEsteAparato } from '@/lib/db/aparato';
import { menuDelPanel, type RestauranteDelMenu } from '@/lib/admin/menu-del-panel';
import { PLANS, validPlanCode } from '@/lib/plans';
import { panelLink } from '@/lib/panel-links-server';

export const metadata: Metadata = { title: 'Cocina' };

/**
 * Layout de la pantalla de cocina (KDS). Usa el mismo AdminShell (sidebar +
 * topbar) que el resto del panel — entrar a Cocina se siente igual que
 * entrar a cualquier otra sección. Quien necesite el tablero a pantalla
 * completa lo activa desde el botón "Pantalla completa" del topbar (ver
 * shell.tsx), que sigue siendo la misma vista sin chrome de siempre.
 */
export default async function KitchenLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    redirect('/');
  }

  // Se adelanta antes de comprobar sesión/perfil: sin esto, quien llega sin
  // sesión (o con sesión pero sin perfil) a `/panel/<slug>/cocina` se
  // devolvía a un login genérico sin el restaurante puesto — authPathFor().
  const headersList = await headers();
  const tenantSlug = headersList.get('x-tenant-slug');

  const { data: { user } } = await getStaffUser();
  if (!user) redirect(accesoAlPanel(tenantSlug, headersList.get('x-pathname')));

  const db = createServiceClient();
  const { data: profile } = await db
    .from('profiles')
    .select('id, role, permissions, restaurant_id, organization_id, full_name')
    .eq('id', user.id)
    .single();

  if (!profile) redirect(authPathFor('/admin/login', tenantSlug));

  // ── Candado de tenant ──────────────────────────────────────────────
  // El KDS no tenía ninguno: con la cookie del personal (que vale en todo el
  // dominio) se abría en el subdominio de CUALQUIER restaurante y pintaba el
  // nombre de ese otro restaurante en la pantalla de cocina. Los pedidos sí
  // eran los propios —cocina/page.tsx filtra por profile.restaurant_id— pero
  // el panel no tiene por qué abrir donde no le toca. Verificado en local el
  // 2026-08-08: GET /admin/cocina en el subdominio ajeno respondía 200.
  const cookieStore = await cookies();
  const opCookie = cookieStore.get(OPERATOR_COOKIE)?.value;
  const isOperatorSession = !!opCookie;
  // Esta pantalla se lee sin tocarla: con su pase abierto no la cierran los
  // 30 min de siempre (lib/auth/cocina-abierta.ts). El Super Admin sí.
  const enTurno = profile.role !== 'SUPER_ADMIN' && await cocinaAbierta(user.id);
  // Checklist 2026-08-25 §2 — ver (protected)/layout.tsx.
  const actividad = await leerActividad();
  if (!enTurno && (isOperatorSessionStale(opCookie, profile.role as string, user.id, actividad)
      || isSessionStale(actividad, user.id))) {
    redirect(authPathFor('/admin/logout-operator', tenantSlug));
  }
  // ACC-05: contraseña que eligió otro (el dueño, o Leogin en un rescate) →
  // primero la cambia por una suya.
  // Con PIN no hay contraseña de por medio: se pide cuando entre con ella.
  if (!esSesionDePin(opCookie, user.id) && debeCambiarContrasena(user)) redirect(CAMBIO_OBLIGATORIO);

  const tenant = tenantSlug ? await getRestaurantBySlug(tenantSlug) : null;
  // En pausa por impago: el dueño va a pagar, no a un «no pudimos abrir».
  if (!tenant) {
    const enPausa = await destinoDelPanelEnPausa(tenantSlug);
    if (enPausa) redirect(enPausa);
  }

  // Qué es esta persona EN ESTE restaurante (migración 113) — mismo criterio
  // que el panel de mesero: el permiso se comprueba con lo que es AQUÍ.
  const effective = await resolveEffectiveRole(
    { role: profile.role as string, permissions: profile.permissions as string[] | null },
    tenant?.restaurant.id ?? null,
  );
  if (!can(effective.role, effective.permissions, 'cocina')) redirect(authPathFor('/admin/login', tenantSlug));

  const access = decideTenantAccess({
    role: profile.role as string,
    isMember: effective.isMember,
    profileRestaurantId: profile.restaurant_id as string | null,
    profileOrganizationId: profile.organization_id as string | null,
    tenantSlug,
    tenant: tenant
      ? { id: tenant.restaurant.id, organizationId: tenant.restaurant.organization_id ?? null }
      : null,
  });
  if (!access.allow) redirect(access.redirectTo);
  const pase = await exigirPase(profile.role as string, user.id, tenant?.restaurant.id ?? null);

  // SUPER_ADMIN no tiene restaurant_id propio: lo resuelve el subdominio (que
  // el candado de arriba ya validó).
  const restaurantId = tenant?.restaurant.id ?? (profile.restaurant_id as string | null);
  if (!restaurantId) redirect(profile.role === 'SUPER_ADMIN' ? '/super/restaurantes' : '/admin/login');

  let restaurantName = 'Restaurante';
  let logoUrl: string | null = null;
  let logoBg: string | null = null;
  let zone = '';
  // Lo que el menú del panel necesita (ficha 2.11): el mismo que en el resto.
  let menuDe: RestauranteDelMenu | null = null;

  if (tenant) {
    restaurantName = tenant.restaurant.name;
    logoUrl = tenant.resolved.config.logoUrl ?? null;
    logoBg = tenant.resolved.config.colorBg ?? null;
    zone = tenant.resolved.config.zone ?? '';
    menuDe = tenant.restaurant;
  } else {
    const { data: r } = await db.from('restaurants').select('name, modules, module_settings, plan_actual').eq('id', restaurantId).single();
    restaurantName = (r?.name as string | null) ?? 'Restaurante';
    menuDe = r;
  }

  if (profile.role !== 'SUPER_ADMIN' && !PLANS[validPlanCode(menuDe?.plan_actual)].hasKitchen) {
    redirect(await panelLink('/admin/pedidos'));
  }

  return (
    <AdminShell
      aparato={await getEsteAparato(restaurantId)}
      preferencias={await preferenciasDelAparato()}
      restaurantName={restaurantName}
      restaurantId={restaurantId}
      {...menuDelPanel(menuDe, tenant?.resolved.config.orderTypes ?? null, profile.role, tenant?.resolved.config)}
      logoUrl={logoUrl}
      logoBg={logoBg}
      zone={zone}
      role={profile.role}
      permissions={profile.permissions}
      userName={profile.full_name}
      canManageStaff={profile.role === 'SUPER_ADMIN' || can(effective.role, effective.permissions, 'personal')}
      // El recorrido de bienvenida habla de Menú y Ajustes: aquí tapaba las comandas.
      tourEnEspera
      isOperatorSession={isOperatorSession}
      franja={pase && <FranjaSoporte local={restaurantName} cambios={pase.modo === 'cambios'} />}
    >
      <OfflineSupport />
      <SessionHeartbeat tipo="cocina" />
      {children}
    </AdminShell>
  );
}
