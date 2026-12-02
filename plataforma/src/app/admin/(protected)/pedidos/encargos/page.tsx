import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { actorEn, tiene } from '@/lib/auth/capacidades';
import { getAdminContext } from '@/lib/db/admin';
import { solicitudesDeEncargo, trabajosDeEncargo } from '@/lib/db/encargos';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { whatsappEncargos } from '@/lib/encargos';
import { panelLink } from '@/lib/panel-links-server';
import { buttonVariants } from '@/components/ui/button';
import { SolicitudesEncargos, TrabajosEncargos } from '@/components/admin/encargos';

export const metadata = { title: 'Encargos – Panel' };

type Props = { searchParams: Promise<{ vista?: string; pagina?: string }> };

export default async function EncargosPanelPage({ searchParams }: Props) {
  const [ctx, params] = await Promise.all([getAdminContext(), searchParams]);
  const slug = (await headers()).get('x-tenant-slug');
  const restaurante = ctx?.restaurant ?? (ctx?.profile.role === 'SUPER_ADMIN' && slug
    ? (await getRestaurantBySlug(slug))?.restaurant : null);
  const actor = await actorEn(restaurante?.id);
  if (!restaurante || !actor || !tiene(actor, 'pedidos')) notFound();

  const editaCatalogo = tiene(actor, 'catalogo');
  const configura = tiene(actor, 'ajustes');
  const puedeVerTrabajos = editaCatalogo || configura;
  const enTrabajos = puedeVerTrabajos && params.vista === 'trabajos';
  const pagina = /^\d{1,5}$/.test(params.pagina ?? '') ? Math.max(1, Number(params.pagina)) : 1;
  const ruta = await panelLink('/admin/pedidos/encargos');
  const resumen = enTrabajos ? null : await solicitudesDeEncargo(restaurante.id, pagina);
  const trabajos = enTrabajos && editaCatalogo ? await trabajosDeEncargo(restaurante.id, false) : [];

  return (
    <div className="grid max-w-3xl gap-4">
      {puedeVerTrabajos && (
        <nav aria-label="Secciones de encargos" className="flex flex-wrap gap-2">
          <Link href={ruta} aria-current={!enTrabajos ? 'page' : undefined} className={buttonVariants({ variant: !enTrabajos ? 'secondary' : 'ghost', size: 'touch' })}>Solicitudes</Link>
          <Link href={`${ruta}?vista=trabajos`} aria-current={enTrabajos ? 'page' : undefined} className={buttonVariants({ variant: enTrabajos ? 'secondary' : 'ghost', size: 'touch' })}>Trabajos publicados</Link>
        </nav>
      )}
      {enTrabajos ? (
        <TrabajosEncargos
          restaurantId={restaurante.id}
          editaCatalogo={editaCatalogo}
          configura={configura}
          trabajos={trabajos}
          activo={restaurante.encargos_activos === true}
          tieneWhatsapp={!!whatsappEncargos(restaurante)}
          ajustesHref={await panelLink('/admin/ajustes/pedidos')}
        />
      ) : resumen ? (
        <>
          <SolicitudesEncargos restaurantId={restaurante.id} solicitudes={resumen.solicitudes} />
          {(pagina > 1 || resumen.hayOtra) && (
            <nav aria-label="Páginas de solicitudes" className="flex flex-wrap gap-2">
              {pagina > 1 && <Link href={`${ruta}?pagina=${pagina - 1}`} className={buttonVariants({ variant: 'secondary', size: 'touch' })}>Anterior</Link>}
              {resumen.hayOtra && <Link href={`${ruta}?pagina=${pagina + 1}`} className={buttonVariants({ variant: 'secondary', size: 'touch' })}>Siguiente</Link>}
            </nav>
          )}
        </>
      ) : <p className="note note-warn" role="alert">No pudimos cargar las solicitudes. Recarga la página para intentarlo otra vez.</p>}
    </div>
  );
}
