/* Ajustes › Salón — CÓMO ESTÁ ARMADO el salón.
   ------------------------------------------------------------------
   La otra mitad de la vieja pantalla «Mesas»: cuántas mesas hay. Sus
   códigos se imprimen en Atrae clientes › Códigos QR (2026-12-28). Se toca una vez al montar el local y casi nunca más,
   así que su sitio es Ajustes.

   Lo que está pasando en el salón vive en Pedidos › Mesas, y ahí mismo se
   acomoda el plano: aquí solo se enseña cómo quedó (2026-12-22). */

import { redirect } from 'next/navigation';
import TablesPanel from '@/components/admin/tables-panel';
import PlanLockedScreen from '@/components/admin/plan-locked-screen';
import { PLAN_MINIMO_CON_MESAS } from '@/lib/planes-comparativa';
import { getSalonData } from '../../mesas/salon-data';
import { panelLink } from '@/lib/panel-links-server';
import { getActiveTableNumbers } from '@/lib/db/orders';

export const metadata = { title: 'Salón – Panel admin' };

export default async function AjustesSalonPage() {
  const { restaurantId, slug, config, hasWaiterPanel, hasDineIn, cupoMesas, isSuperAdmin } = await getSalonData();

  // Mismo candado que la pantalla de operación, para que no haya una
  // puerta de atrás a la configuración.
  if (!isSuperAdmin && !hasWaiterPanel && !hasDineIn) {
    return (
      <PlanLockedScreen
        feature="Configuración del salón"
        description="Configura tus mesas y sus códigos QR."
        plan={PLAN_MINIMO_CON_MESAS}
        icon="grid"
      />
    );
  }

  if (!restaurantId || !slug || !config) redirect(await panelLink('/admin/mesas'));

  /* Ficha 2.8 (R27.2): las mesas con cuenta abierta, para no quitarlas sin
     resolverlas al bajar el número de mesas. */
  const ocupacion = await getActiveTableNumbers(restaurantId);
  const ocupadas = Object.entries(ocupacion).map(([n, o]) => ({ n: Number(n), total: Math.max(0, o.total - (o.paid ?? 0)) }));

  return (
    <TablesPanel
      restaurantId={restaurantId}
      cupoMesas={cupoMesas}
      ocupadas={ocupadas}
      config={{
        orderTypes: config.orderTypes,
        dineInTableCount: config.dineInTableCount,
        dineInCourseOptions: config.dineInCourseOptions,
        pedidoDeMesa: config.pedidoDeMesa === true,
        tipEnabled: config.tipEnabled,
        tipPercent: config.tipPercent,
        acceptsCard: config.acceptsCard,
        currencySymbol: config.currencySymbol,
        currencyPosition: config.currencyPosition,
        locale: config.locale,
        animations: config.animations,
      }}
      floorPlan={config.floorPlan}
    />
  );
}
