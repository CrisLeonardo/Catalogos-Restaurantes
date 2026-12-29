import { redirect } from 'next/navigation';
import AjustesBuscador from '@/components/admin/ajustes-buscador';
import { headers } from 'next/headers';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { createServiceClient } from '@/lib/supabase/service';
import { can } from '@/lib/permissions';
import { PLANS, type PlanCode } from '@/lib/plans';
import { Icon } from '@/components/icons';
import { List, ListLink, ListRow, ListText } from '@/components/ui/list';
import { Section } from '@/components/ui/section';
import MenuLanguagesEditor from '@/components/admin/menu-languages-editor';
import BloqueoFila from '@/components/admin/bloqueo/bloqueo-ajuste';
import CerrarOtrasFila from '@/components/admin/cerrar-otras-sesiones';
import { minutosDeBloqueo } from '@/lib/auth/bloqueo';
import { pinDeDesbloqueo } from '@/lib/db/pin-de-desbloqueo';
import { getEsteAparato } from '@/lib/db/aparato';
import { USOS } from '@/lib/aparato';
import type { Restaurant } from '@/types';
import { ACTIVATABLE_MODULES, isModuleActive, type ModulesMap, type ModuleSettings } from '@/lib/modules';
import { whatsappVisiblePara } from '@/lib/whatsapp/visible';
import { leerSaludDelLocal } from '@/lib/db/estado-pc';
import { estadoDeImpresora, estadoDePc } from '@/lib/estado-pc';
import { estadoEntrega, estadoHorario, estadoPedidos } from '@/lib/ajustes-estado';
import { getDeliveryZones } from '@/lib/db/zones';
import type { ThemeConfig } from '@/lib/theme/defaults';

export const metadata = { title: 'Ajustes – Panel admin' };

/* ============================================================
   /admin/ajustes — portada de Ajustes
   ------------------------------------------------------------
   Las entradas que antes colgaban sueltas del menú lateral viven
   aquí, agrupadas por tema, porque nueve pestañas en una fila no
   son una elección: son una lista mal dibujada.

   Cada fila enseña su ESTADO a la derecha. Es la diferencia entre
   un índice y un tablero: se ve qué falta —la PC sin responder, el
   plan que se tiene— sin entrar a mirar una por una.

   Cambios de esta pasada:
   · El título ya no se repite. La barra de arriba dice "Ajustes";
     escribirlo otra vez a diez píxeles no ayudaba a nadie.
   · "Horarios y preferencias" era una pantalla con cinco acordeones
     que mezclaba horario, mapa de entrega, idiomas, moneda y el
     semáforo de cocina. Ahora son tres filas que llevan a tres
     pantallas que hacen una cosa cada una.
   · "Menú en inglés" es un interruptor y se queda como interruptor
     EN la lista. Una pantalla entera para un switch es un viaje de
     ida y vuelta por nada.
   · En el teléfono la descripción de cada fila se calla: diez filas
     de tres renglones son 1.166 px de scroll para una lista que
     cabe en una pantalla. El nombre ya dice a dónde va.
   ============================================================ */

interface Row {
  href: string;
  icon: string;
  label: string;
  desc: string;
  /** Llave de permiso; sin ella la fila no se pinta. */
  key: string;
  value?: string;
  tone?: 'warn';
}

export default async function AdminAjustesPage() {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');
  const { profile } = ctx;

  const slug = (await headers()).get('x-tenant-slug');
  let restaurant: Restaurant | null = ctx.restaurant ?? null;
  let dineInEnabled = false;
  let deliveryEnabled = false;
  let config: ThemeConfig | null = null;
  /* Con el slug del perfil también: sin el subdominio, la configuración
     (mesas, confirmación automática) quedaba sin leer. */
  const slugTema = slug ?? (restaurant?.slug as string | undefined) ?? null;
  if (slugTema) {
    const data = await getRestaurantBySlug(slugTema);
    if (data) {
      restaurant = data.restaurant;
      config = data.resolved.config;
      dineInEnabled = data.resolved.config.orderTypes.includes('dine_in');
      deliveryEnabled = data.resolved.config.orderTypes.includes('delivery');
    }
  }

  const restaurantId = restaurant?.id ?? profile.restaurant_id ?? null;
  const modules = restaurant?.modules as Record<string, boolean> | null;
  const ordersEnabled = modules?.orders === true;
  const allow = (key: string) => can(profile.role, profile.permissions, key);
  const showStaff = profile.role !== 'RESTAURANT_STAFF';
  /* Personal se enseña con la MISMA regla que el menú del panel
     (layout → canManageStaff) y que la propia página: la capacidad
     «personal». Con el rol, el encargado la veía en el menú y no aquí. */
  const showPersonal = allow('personal');

  // Estado de la PC del local: la fila lo dice sin tener que entrar.
  let pcValue = 'Sin configurar';
  let pcTone: 'warn' | undefined;
  if (ordersEnabled && restaurantId && allow('impresion')) {
    /* El mismo reloj que Hoy, Mi PC y el superadmin (ficha 2.6). */
    const zona = (restaurant as { timezone?: string | null } | null)?.timezone || 'America/Guatemala';
    const salud = await leerSaludDelLocal(restaurantId);
    // Frescura evaluada al momento del request a propósito (server component).
    // eslint-disable-next-line react-hooks/purity
    const pc = estadoDePc(salud.pc, Date.now(), zona);
    if (pc.estado !== 'sin_pc') {
      const falla = pc.estado === 'conectada'
        && [estadoDeImpresora(salud.cocina, 'comanda', zona), estadoDeImpresora(salud.caja, 'recibo', zona)]
          .some((d) => d.estado === 'fallando');
      pcValue = falla ? 'Revisa la impresora' : pc.texto;
      pcTone = falla || pc.tono === 'warn' || pc.tono === 'danger' ? 'warn' : undefined;
    }
  }

  /* Mismo criterio que `admin-nav.ts`: el plano del salón se configura si el
     plan trae panel de mesero, o si el restaurante encendió "comer en local"
     (un ESTÁNDAR puede elegirlo). Los dos sitios tienen que decir lo mismo o
     el menú vuelve a prometer una pantalla que la portada no enseña. */
  const plan = (restaurant?.plan_actual ?? 'BASICO') as PlanCode;
  const mesasAccesible = (PLANS[plan]?.hasWaiterPanel ?? false) || dineInEnabled;

  /* La MISMA cuenta que la pantalla Funciones (modules-panel.tsx). Antes se
     contaban todas las banderas encendidas del jsonb —pedidos, catálogo,
     analítica…— y esta fila decía «15 activas» mientras Funciones, un toque
     más allá, decía «8 funciones activas» (auditoría 2026-10-02, N-05). */
  const activeModules = ACTIVATABLE_MODULES.filter((m) =>
    isModuleActive((modules ?? {}) as ModulesMap, (restaurant?.module_settings ?? null) as ModuleSettings | null, m.key),
  ).length;
  const planLabel = restaurant?.plan_actual ? (PLANS[restaurant.plan_actual as PlanCode]?.name ?? restaurant.plan_actual) : undefined;

  /* Ficha 2.8 (R24.2): cada fila dice cómo está. Lo que falta, en ámbar. */
  const zona = restaurant?.timezone || 'America/Guatemala';
  // Frescura evaluada al momento del request a propósito (server component).
  const horario = estadoHorario(restaurant?.hours ?? null, restaurant?.hour_exceptions ?? null, zona, new Date());
  const zonas = ordersEnabled && restaurantId ? (await getDeliveryZones(restaurantId)).length : 0;
  const entrega = estadoEntrega(zonas, restaurant?.delivery_radius_km ?? null,
    restaurant?.location_lat != null && restaurant?.location_lng != null);
  const pedidos = config ? estadoPedidos(config.autoConfirmEnabled, config.autoConfirmMinutes) : null;
  const mesas = config ? config.dineInTableCount : null;
  const enPlano = config?.floorPlan?.enabled ? (config.floorPlan.tables?.length ?? 0) : 0;
  const salon = mesas != null ? `${mesas} ${mesas === 1 ? 'mesa' : 'mesas'}${enPlano ? ` · ${enPlano} en el plano` : ''}` : undefined;

  const negocio: Row[] = [
    { href: '/admin/perfil', icon: 'user', label: 'Perfil del negocio', desc: 'Nombre, contacto y datos de tu cuenta', key: 'perfil', value: restaurant?.name ?? undefined },
    { href: '/admin/ajustes/restaurante', icon: 'clock', label: 'Horarios', desc: 'A qué hora abres cada día y la pausa de pedidos', key: 'ajustes', value: horario.texto, tone: horario.tono },
    /* Salón. ESTABA EN EL MENÚ Y NO EN ESTA LISTA (corregido el 2026-09-07):
       `admin-nav.ts` lo cuenta como pestaña del grupo Ajustes, pero el grupo
       tiene `index: true` —no dibuja fila de pestañas, dibuja esta portada—
       así que la única forma de llegar al plano del salón, a los QR de mesa
       y a la propina era el enlace de Pedidos › Mesas. Desde Ajustes, la
       pantalla sencillamente no existía. Ver la prueba de admin-nav.test.ts,
       que ahora compara las dos listas. */
    ...(mesasAccesible
      ? [{ href: '/admin/ajustes/salon', icon: 'grid', label: 'Salón', desc: 'Cuántas mesas hay, el plano del local y sus códigos QR', key: 'mesas', value: salon } as Row]
      : []),
    ...(ordersEnabled
      ? [{ href: '/admin/ajustes/entrega', icon: 'mapPin', label: 'Zona de entrega', desc: 'Dónde estás y hasta dónde repartes a domicilio', key: 'ajustes', ...(deliveryEnabled ? { value: entrega.texto, tone: entrega.tono } : {}) } as Row]
      : []),
    { href: '/admin/personalizacion', icon: 'sparkle', label: 'Personalizar el sitio', desc: 'Colores, tipografía y plantilla de tu menú', key: 'personalizar' },
  ];

  const servicio: Row[] = [
    ...(ordersEnabled
      ? [{ href: '/admin/ajustes/pedidos', icon: 'wallet', label: 'Pedidos y cobro', desc: 'Propina, moneda, confirmación automática y semáforo de cocina', key: 'ajustes', value: pedidos?.texto } as Row]
      : []),
    ...(ordersEnabled
      ? [{ href: '/admin/mi-pc', icon: 'monitor', label: 'La PC del local', desc: 'Imprime comandas sola y te cubre si se cae el internet', key: 'impresion', value: pcValue, tone: pcTone } as Row]
      : []),
    /* Mismo criterio que admin-nav.ts (N-02): Repartidores si se entrega a
       domicilio; WhatsApp solo para quien puede conectarlo (D-6, ver
       lib/whatsapp/visible.ts). */
    ...(ordersEnabled && deliveryEnabled
      ? [{ href: '/admin/repartidores', icon: 'truck', label: 'Repartidores', desc: 'Quién lleva los pedidos a domicilio', key: 'repartidores' } as Row]
      : []),
    ...(ordersEnabled && whatsappVisiblePara(profile.role)
      ? [{ href: '/admin/whatsapp', icon: 'whatsapp', label: 'WhatsApp', desc: 'Avisos a tus clientes de cómo va su pedido', key: 'whatsapp' } as Row]
      : []),
  ];

  const equipo: Row[] = showPersonal
    ? [{ href: '/admin/personal', icon: 'users', label: 'Personal y permisos', desc: 'Quién entra al panel y qué puede ver cada quien', key: 'personal' }]
    : [];

  const cuenta: Row[] = [
    { href: '/admin/suscripcion', icon: 'wallet', label: 'Mi suscripción', desc: 'Tu plan, lo que incluye y cómo cambiarlo', key: 'suscripcion', value: planLabel },
    ...(showStaff
      ? [{ href: '/admin/modulos', icon: 'grid', label: 'Funciones', desc: 'Enciende y apaga lo que usa tu restaurante', key: 'modulos', value: activeModules ? `${activeModules} encendidas` : undefined } as Row]
      : []),
    { href: '/admin/respaldo', icon: 'download', label: 'Exportar tus datos', desc: 'Tu catálogo, clientes y pedidos en un Excel', key: 'respaldo' },
    { href: '/admin/ayuda', icon: 'helpCircle', label: 'Ayuda y tutoriales', desc: 'Guías paso a paso de cada pantalla', key: 'ayuda' },
  ];

  /* Bloqueo de pantalla: es de este aparato, y lo enciende quien lleva al equipo. */
  const bloqueo = showPersonal && restaurantId
    ? await Promise.all([
        minutosDeBloqueo(),
        pinDeDesbloqueo(createServiceClient(), ctx.userId),
        getEsteAparato(restaurantId),
      ])
    : null;

  type Group = { title: string; rows: Row[]; extra?: 'idiomas' | 'bloqueo' | 'sesiones' };
  const groups: Group[] = ([
    { title: 'Tu restaurante', rows: negocio, extra: 'idiomas' },
    { title: 'Servicio', rows: servicio },
    { title: 'El equipo', rows: equipo, extra: 'bloqueo' },
    { title: 'Tu cuenta', rows: cuenta, extra: 'sesiones' },
  ] as Group[])
    // 'personal' no es delegable: su llave es el rol, y ya se aplicó arriba.
    .map((g) => ({ ...g, rows: g.rows.filter((r) => r.key === 'personal' || allow(r.key)) }))
    .filter((g) => g.rows.length > 0);

  const canEditIdiomas = allow('ajustes') && !!restaurant;

  /* Cuántos platillos a la vista ya tienen su nombre en inglés, para la fila
     «Menú también en inglés» (auditoría 2026-10-02, AJU-18). */
  let translated: { done: number; total: number } | undefined;
  if (canEditIdiomas && restaurantId) {
    const db = createServiceClient();
    const { data: prods } = await db
      .from('products')
      .select('name_en')
      .eq('restaurant_id', restaurantId)
      .eq('is_active', true);
    const list = prods ?? [];
    translated = { done: list.filter((p) => ((p.name_en as string | null) ?? '').trim() !== '').length, total: list.length };
  }

  /* Sin una sola fila que enseñar. Pasa de verdad: a alguien del personal se
     le reparten permisos de operación (pedidos, mesas, cocina) y ninguno de
     ellos abre una pantalla de esta portada — y aun así el menú sigue
     enseñando "Ajustes", porque el grupo tiene otras pestañas que esa persona
     SÍ puede ver. Lo que salía era el título, una frase suelta y nada más:
     una pantalla que parece rota. Decirlo es más barato que esconder el
     destino, que dejaría al menú cambiando de forma según quién entre. */
  if (groups.length === 0) {
    return (
      <div className="anim-fade-up flex flex-col items-center gap-2.5 rounded-adm-xl border border-adm-border bg-adm-card px-6 py-9 text-center shadow-adm-sm">
        <span className="mb-1 grid size-11 place-items-center rounded-adm-lg bg-adm-bg-2 text-adm-text-3">
          <Icon name="settings" size={20} />
        </span>
        <div className="text-[15px] font-semibold text-adm-text">Aquí no hay nada para ti</div>
        <p className="max-w-[46ch] text-[13px] leading-snug text-adm-text-3">
          Los ajustes del restaurante los lleva quien tenga el permiso. Si necesitas
          cambiar algo de esta pantalla, pídeselo a la persona dueña de la cuenta.
        </p>
      </div>
    );
  }

  return (
    <div className="anim-fade-up adm-w-overview flex flex-col gap-6">
      {/* Sobraba la frase que explicaba la pantalla; con más de quince
          destinos, lo que falta es poder buscar uno (nada saturado, 2026-11-11). */}
      <AjustesBuscador alcance="ajustes-indice" />

      {/* Columnas CSS, no rejilla: las secciones tienen alturas muy distintas
          (7 filas, 4, 1, 4) y en tres columnas de rejilla quedaban dos
          tercios de pantalla vacíos abajo. Con `columns` se reparten por
          altura en dos (auditoría 2026-10-02, N-06). */}
      <div id="ajustes-indice" className="adm-settings-index">
        {groups.map((g) => (
          <Section key={g.title} title={g.title} data-ajuste-grupo="">
            <List>
              {g.rows.map((r) => (
                <ListLink key={r.href} href={r.href} data-ajuste={`${r.label} ${r.desc ?? ''} ${g.title}`}>
                  <span className="grid size-7 shrink-0 place-items-center rounded-adm-md" style={{ background: 'color-mix(in srgb, var(--u-text) 8%, transparent)', color: 'var(--u-text-2)' }}>
                    <Icon name={r.icon} size={16} />
                  </span>
                  <ListText title={r.label} desc={r.desc} />
                  {r.value && (
                    <span
                      className="shrink-0 text-[13px]"
                      style={{ color: r.tone === 'warn' ? 'var(--c-warn)' : 'var(--u-text-3)' }}
                    >
                      {r.value}
                    </span>
                  )}
                  <Icon name="chevronRight" size={15} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
                </ListLink>
              ))}
              {/* Un interruptor no merece su propia pantalla. */}
              {g.extra === 'idiomas' && restaurant && canEditIdiomas && (
                <ListRow data-ajuste="Menú también en inglés idiomas traducción">
                  <span className="grid size-7 shrink-0 place-items-center rounded-adm-md" style={{ background: 'color-mix(in srgb, var(--u-text) 8%, transparent)', color: 'var(--u-text-2)' }}>
                    <Icon name="globe" size={16} />
                  </span>
                  <MenuLanguagesEditor restaurant={restaurant} translated={translated} />
                </ListRow>
              )}
              {g.extra === 'bloqueo' && bloqueo && restaurantId && (
                <BloqueoFila
                  restaurantId={restaurantId}
                  minutos={bloqueo[0]}
                  pin={bloqueo[1] ? (bloqueo[1].tabla === 'staff_pins' ? 'equipo' : 'propio') : null}
                  aparato={bloqueo[2].nombre || (bloqueo[2].uso ? USOS[bloqueo[2].uso].label : null)}
                />
              )}
              {g.extra === 'sesiones' && <CerrarOtrasFila />}
            </List>
          </Section>
        ))}
      </div>
    </div>
  );
}
