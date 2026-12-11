import { redirect } from 'next/navigation';
import { resolveModuleContext } from '@/lib/modules-server';
import { autorizarCompras } from '@/lib/compras/autorizar';
import { leerCompras } from '@/lib/db/compras';
import ComprasPanel from '@/components/admin/compras-panel';
import { EmptyState } from '@/components/ui/empty-state';
import { panelLink } from '@/lib/panel-links-server';

export const metadata = { title: 'Compras – Panel admin' };

/* ============================================================
   /admin/compras — la lista de compras (plan 2026-12-07, fase 1)
   Vive con los insumos: la abre «Recetas e ingredientes» (Premium y
   Pro) y la tarea «Proveedores y compras».
   ============================================================ */

export default async function ComprasPage() {
  const mc = await resolveModuleContext('recetas');
  if (!mc.ok) redirect(await panelLink('/admin/modulos'));
  const auth = await autorizarCompras(mc.restaurantId);
  if ('error' in auth) redirect(await panelLink('/admin'));

  const [datos, ordenes] = await Promise.all([
    leerCompras(mc.restaurantId, auth.userId),
    resolveModuleContext('proveedores'),
  ]);

  if (!datos.ok) {
    return (
      <EmptyState
        icon="alertCircle"
        title={datos.motivo === 'sin-migracion' ? 'Compras todavía no está lista' : 'No se pudo abrir la lista'}
        desc={datos.motivo === 'sin-migracion'
          ? 'Falta preparar la base de datos para la lista de compras. Avísale a Leogin.'
          : 'Revisa la conexión y vuelve a intentarlo.'}
        action={{ label: 'Volver a intentar', href: '/admin/compras', icon: null }}
      />
    );
  }

  return (
    <div className="anim-fade-up">
      <ComprasPanel
        restaurantId={mc.restaurantId}
        restaurante={mc.restaurantName}
        listaId={datos.listaId}
        renglones={datos.renglones}
        articulos={datos.articulos}
        proveedores={datos.proveedores}
        sinTener={datos.sinTener}
        conOrdenes={ordenes.ok}
      />
    </div>
  );
}
