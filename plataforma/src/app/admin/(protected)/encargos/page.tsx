import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { createServiceClient } from '@/lib/supabase/service';
import { getEncargosPanel } from '@/lib/db/encargos';
import { hasPlanFeature } from '@/lib/plans';
import { panelLink } from '@/lib/panel-links-server';
import { subdomainUrl } from '@/lib/tenant';
import EncargosPanel from '@/components/admin/encargos-panel';

export const metadata = { title: 'Encargos – Panel admin' };

export default async function AdminEncargosPage() {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');

  let restaurantId: string | null = null;
  if (ctx.profile.role === 'SUPER_ADMIN') {
    const slug = (await headers()).get('x-tenant-slug');
    if (slug) {
      const tenantData = await getRestaurantBySlug(slug);
      restaurantId = tenantData?.restaurant.id ?? null;
    }
  } else {
    restaurantId = ctx.profile.restaurant_id;
  }

  if (!restaurantId) redirect('/admin/login');

  const db = createServiceClient();
  const [datos, { data: rest }, suscripcionHref] = await Promise.all([
    getEncargosPanel(restaurantId),
    db.from('restaurants').select('name, slug, plan_actual, modules').eq('id', restaurantId).single(),
    panelLink('/admin/suscripcion'),
  ]);

  const tienePedidos = hasPlanFeature(
    rest?.plan_actual as string | null,
    rest?.modules as Record<string, boolean> | null,
    'orders',
  );

  const cartaUrl = rest?.slug ? `${subdomainUrl(String(rest.slug))}/?vista=encargos` : null;

  return (
    <div className="anim-fade-up">
      <EncargosPanel
        restaurantId={restaurantId}
        faltaTabla={datos.faltaTabla}
        ajustes={datos.ajustes}
        trabajos={datos.trabajos}
        solicitudes={datos.solicitudes}
        tienePedidos={tienePedidos}
        suscripcionHref={suscripcionHref}
        cartaUrl={cartaUrl}
      />
    </div>
  );
}
