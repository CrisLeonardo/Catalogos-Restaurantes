import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { createServiceClient } from '@/lib/supabase/service';
import { resolveTheme, type ThemeRow } from '@/lib/theme/resolve';
import { listStaff, getActivityLog } from '@/lib/actions/staff';
import { ADMIN_SECTIONS, CAJA_CAPACIDADES, can, type SectionKey } from '@/lib/permissions';
import { isModuleActive, type ModulesMap, type ModuleSettings } from '@/lib/modules';
import { PLANS, type PlanCode } from '@/lib/plans';
import StaffPanel from '@/components/admin/staff-panel';
import AccessLogPanel from '@/components/admin/access-log-panel';
import TrustedDevicesPanel from '@/components/admin/trusted-devices-panel';
import EntryPinCard from '@/components/admin/entry-pin-card';
import InvitationsPanel from '@/components/admin/invitations-panel';
import { listPendingInvitations } from '@/lib/auth/invitations';
import { getPanelAccessLog } from '@/lib/auth/access-log';
import { listTrustedDevices } from '@/lib/auth/trusted-device';
import { panelLink } from '@/lib/panel-links-server';
import { authPathFor, marketingUrl } from '@/lib/tenant';
import { esFallaDeLectura, verificarCupo } from '@/lib/cupo-usuarios';

export const metadata = { title: 'Personal – Panel admin' };

/* /admin/personal — gestión de staff (solo el dueño) + bitácora de actividad. */
export default async function AdminPersonalPage() {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');
  // El dueño, el super admin y —desde la migración 113— el GERENTE de esta
  // sucursal, que es quien da de alta a su propio equipo. Lo que el gerente
  // no puede hacer se corta en las acciones (lib/actions/staff.ts), no
  // escondiendo la pantalla.
  // Desde la 1.7 lo decide la capacidad «personal» (la tiene el puesto
  // Encargado), no el rol de gerente ni la forma de entrar.
  const esDueno = ctx.profile.role === 'RESTAURANT_OWNER' || ctx.profile.role === 'SUPER_ADMIN';
  const isManager = !esDueno;
  if (!can(ctx.profile.role, ctx.profile.permissions, 'personal')) {
    redirect(await panelLink('/admin'));
  }

  let restaurantId: string | null = null;
  if (ctx.profile.role === 'SUPER_ADMIN') {
    const slug = (await headers()).get('x-tenant-slug');
    if (slug) restaurantId = (await getRestaurantBySlug(slug))?.restaurant.id ?? null;
  } else {
    restaurantId = ctx.profile.restaurant_id;
  }
  if (!restaurantId) redirect('/admin/login');

  const db = createServiceClient();
  const [staff, activity, accessLog, devices, invitations, { data: restaurant }, { data: themeRow }] = await Promise.all([
    listStaff(restaurantId),
    getActivityLog(restaurantId, 100),
    getPanelAccessLog(restaurantId, 20),
    listTrustedDevices(restaurantId),
    listPendingInvitations(restaurantId),
    // `slug` viene con lo demás: es la segunda mitad de la credencial del
    // administrador (`carlos@rincon-502`), lo que hace que sirva también
    // fuera del subdominio de este local.
    db.from('restaurants').select('name, slug, modules, module_settings, plan_actual, timezone').eq('id', restaurantId).single(),
    db.from('restaurant_themes').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
  ]);

  // Las columnas de los candados van en su PROPIA consulta, aparte y tolerante
  // a fallo: viven en las migraciones 112 y 113. Pedirlas en la consulta de
  // arriba haría que, entre desplegar el código y aplicar las migraciones, esa
  // consulta fallara ENTERA y la pantalla se quedara sin plan, sin módulos y
  // sin zona horaria — una pantalla rota por dos columnas que ni siquiera son
  // el asunto principal. Así, mientras no existan, los candados salen apagados
  // y el resto de Personal funciona igual.
  let requiresTrustedDevice = false;
  let hasEntryPin = false;
  // Arqueo ciego (177), con la misma tolerancia: sin la migración no se ofrece.
  let arqueoCiego: boolean | null = null;
  {
    const { data, error } = await db.from('restaurants').select('arqueo_ciego').eq('id', restaurantId).maybeSingle();
    if (!error) arqueoCiego = data?.arqueo_ciego === true;
  }
  try {
    const { data: locks } = await db
      .from('restaurants')
      .select('pin_requires_trusted_device, entry_pin_hash')
      .eq('id', restaurantId)
      .maybeSingle();
    requiresTrustedDevice = locks?.pin_requires_trusted_device === true;
    hasEntryPin = !!locks?.entry_pin_hash;
  } catch {
    /* migraciones sin aplicar → sin candados, como antes */
  }

  // No confundir al dueño con secciones que ni él mismo tiene activas (ej.
  // Facturación/Proveedores si no los ha prendido) — mismo criterio que
  // filtra el nav en AdminShell.
  const mod = (restaurant?.modules as ModulesMap) ?? null;
  const modSettings = (restaurant?.module_settings as ModuleSettings | null) ?? null;
  const planActual = (restaurant?.plan_actual as string | null) ?? null;
  const ordersEnabled = mod?.['orders'] === true;
  const hasWaiterPanel = PLANS[(planActual ?? 'BASICO') as PlanCode]?.hasWaiterPanel ?? false;
  // Igual que en mesas/page.tsx: "comer en local" activo también da acceso
  // a Mesas, aunque el plan no incluya el panel de mesero completo.
  const dineInEnabled = resolveTheme((themeRow as ThemeRow) ?? null).config.orderTypes.includes('dine_in');
  const mesasAccessible = hasWaiterPanel || dineInEnabled;
  const GATES: Partial<Record<SectionKey, boolean>> = {
    mesero: ordersEnabled && hasWaiterPanel,
    mesas: ordersEnabled && mesasAccessible,
    pedidos: ordersEnabled,
    cocina: ordersEnabled,
    impresion: ordersEnabled,
    clientes: ordersEnabled,
    inventario: mod?.['inventario'] === true,
    ingredientes: isModuleActive(mod, modSettings, 'recetas'),
    proveedores: isModuleActive(mod, modSettings, 'proveedores'),
    fel: isModuleActive(mod, modSettings, 'fel'),
    loyalty: isModuleActive(mod, modSettings, 'loyalty'),
    analitica: mod?.['analitica'] === true,
    finanzas: mod?.['finanzas'] === true,
  };
  const enabledSections: string[] = ADMIN_SECTIONS.map((s) => s.key).filter((k) => GATES[k] ?? true);
  // Las tareas de Caja viven con el módulo de Finanzas; cupones, con el suyo.
  const enabledKeys = [
    ...enabledSections.filter((k) => k !== 'cupones' || isModuleActive(mod, modSettings, 'cupones')),
    ...(GATES.finanzas ? CAJA_CAPACIDADES : []),
  ];
  const deliveryEnabled = resolveTheme((themeRow as ThemeRow) ?? null).config.orderTypes.includes('delivery');
  // Lo que el panel real usa para armar su navegación: «Así verá el panel»
  // pasa por la misma función (`buildNav`) con la lista que se edita.
  const navBase = {
    ordersEnabled,
    analiticaEnabled: mod?.['analitica'] === true,
    inventarioEnabled: mod?.['inventario'] === true,
    ingredientesEnabled: isModuleActive(mod, modSettings, 'recetas'),
    personalEnabled: mod?.['personal'] === true,
    finanzasEnabled: mod?.['finanzas'] === true,
    felActive: isModuleActive(mod, modSettings, 'fel'),
    proveedoresActive: isModuleActive(mod, modSettings, 'proveedores'),
    loyaltyActive: isModuleActive(mod, modSettings, 'loyalty'),
    reservacionesActive: isModuleActive(mod, modSettings, 'reservaciones'),
    listaEsperaActive: isModuleActive(mod, modSettings, 'lista_espera'),
    encuestasActive: isModuleActive(mod, modSettings, 'encuestas'),
    cuponesActive: isModuleActive(mod, modSettings, 'cupones'),
    dineInEnabled,
    deliveryEnabled,
    planActual,
  };

  // A quién pedirle lo que un encargado no puede cambiar: el nombre del
  // dueño, no «el dueño» a secas. Sólo hace falta cuando mira un encargado.
  // Usuarios por plan (LZ-08): el mismo cálculo que aplica el servidor al
  // dar de alta, para avisar ANTES de llenar la ficha. Un encargado no
  // puede subir de plan: se le dice a quién pedirlo.
  const sinLugar = await verificarCupo(db, restaurantId);
  const equipoCompleto = sinLugar && isManager && !esFallaDeLectura(sinLugar)
    ? 'El equipo ya tiene todos los usuarios que incluye el plan. Pídele al dueño que libere un lugar o suba de plan.'
    : sinLugar;
  const tituloCupo = sinLugar && esFallaDeLectura(sinLugar) ? 'No se pudo revisar tu equipo' : 'Tu equipo está completo';

  let ownerName: string | null = null;
  if (isManager) {
    const { data: duenos } = await db
      .from('restaurant_members')
      .select('user_id')
      .eq('restaurant_id', restaurantId)
      .eq('role', 'OWNER')
      .eq('status', 'active')
      .limit(1);
    const duenoId = duenos?.[0]?.user_id as string | undefined;
    if (duenoId) {
      const { data: perfil } = await db.from('profiles').select('full_name').eq('id', duenoId).maybeSingle();
      ownerName = ((perfil?.full_name as string | null) ?? '').trim() || null;
    }
  }

  // La dirección que se le manda al personal y la que se abre en una tablet.
  const slug = (restaurant?.slug as string | null) ?? null;
  const direccion = slug ? marketingUrl(authPathFor('/admin/login', slug)) : null;

  return (
    /* El espaciado entre bloques vive AQUÍ, no en un `marginTop: 16` que cada
       panel se ponía por su cuenta: así el primero no llevaba margen, el
       último sí, y añadir un bloque en medio obligaba a recordarlo. */
    <div className="anim-fade-up flex flex-col gap-6">
      <StaffPanel
        restaurantId={restaurantId}
        slug={slug}
        local={(restaurant?.name as string | null) ?? 'tu restaurante'}
        enlaceAcceso={requiresTrustedDevice ? null : direccion}
        staff={staff}
        activity={activity}
        enabledKeys={enabledKeys}
        isOwner={!isManager}
        techo={isManager ? (ctx.profile.permissions ?? []) : null}
        navBase={navBase}
        arqueoCiego={arqueoCiego}
        currentUserId={ctx.userId}
        ownerName={ownerName}
        equipoCompleto={equipoCompleto}
        tituloCupo={tituloCupo}
        planesHref={isManager ? null : await panelLink('/admin/suscripcion')}
      />
      {/* Invitaciones por correo: se retiraron de la pantalla. El acceso del
          administrador se crea aquí mismo, con usuario y contraseña, que es
          lo que un dueño puede dictar por WhatsApp sin depender de que la
          otra persona tenga correo, lo revise, y de que nuestro proveedor de
          correo esté en pie. Este bloque solo aparece si quedan invitaciones
          vivas de antes, para poder revocarlas — cuando no queda ninguna,
          desaparece solo y para siempre. */}
      {!isManager && invitations.length > 0 && (
        <InvitationsPanel restaurantId={restaurantId} invitations={invitations} />
      )}
      <TrustedDevicesPanel
        restaurantId={restaurantId}
        devices={devices}
        requiresTrusted={requiresTrustedDevice}
        direccion={direccion}
      />
      {/* El candado de Mi cuenta es del dueño: un gerente no le pone a su
          jefe un PIN que su jefe no conoce. */}
      {!isManager && (
        <EntryPinCard restaurantId={restaurantId} hasPin={hasEntryPin} />
      )}
      <AccessLogPanel
        rows={accessLog}
        timezone={(restaurant?.timezone as string) || 'America/Guatemala'}
      />
    </div>
  );
}
