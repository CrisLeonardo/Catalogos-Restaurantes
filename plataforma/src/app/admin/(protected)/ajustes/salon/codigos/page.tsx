/* Los códigos de las mesas, para quien lleva el salón.
   ------------------------------------------------------------------
   Todos los códigos viven en Atrae clientes › Códigos QR. Quien puede entrar
   ahí, va ahí, con las mesas que traía escogidas. Quien solo tiene permiso
   de Mesas los imprimía desde Ajustes › Salón y no debe perderlos: aquí ve
   el mismo taller, solo con las mesas. Así los enlaces del salón y del plano
   no tienen que saber quién los toca. */

import { redirect } from 'next/navigation';
import { CodigosMesas } from '@/components/admin/qr/codigos-mesas';
import PlanLockedScreen from '@/components/admin/plan-locked-screen';
import { PLAN_MINIMO_CON_MESAS } from '@/lib/planes-comparativa';
import { getAdminContext } from '@/lib/db/admin';
import { leerDatosAtrae } from '@/lib/db/atrae';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { mesasDeLaUrl } from '@/lib/impresos';
import { panelLink } from '@/lib/panel-links-server';
import { can } from '@/lib/permissions';
import { pidenEnLinea } from '@/lib/qr-material';
import { getSalonData } from '../../../mesas/salon-data';

export const metadata = { title: 'Códigos QR – Panel admin' };

export default async function CodigosDeMesasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ mesas: pedidas }, ctx, { slug, hasWaiterPanel, hasDineIn, isSuperAdmin }] = await Promise.all([searchParams, getAdminContext(), getSalonData()]);
  if (!isSuperAdmin && !hasWaiterPanel && !hasDineIn) {
    return <PlanLockedScreen feature="Códigos QR de tus mesas" description="Cada mesa tiene el suyo: el cliente lo escanea y pide desde su lugar." plan={PLAN_MINIMO_CON_MESAS} icon="grid" />;
  }
  const data = slug ? await getRestaurantBySlug(slug) : null;
  if (!data || !hasDineIn) redirect(await panelLink('/admin/ajustes/salon'));

  const { restaurant, resolved: { config } } = data;
  const total = Math.max(1, config.dineInTableCount ?? 1), escogidas = mesasDeLaUrl(pedidas, total);
  if (ctx && can(ctx.profile.role, ctx.profile.permissions, 'qr')) redirect(await panelLink(`/admin/qr?ver=codigos${escogidas ? `&mesas=${escogidas.join(',')}` : ''}`));

  const fuente = ctx?.restaurant?.id === restaurant.id ? ctx.restaurant : restaurant;
  const conPedidos = (fuente.modules as Record<string, boolean> | null)?.orders === true;
  return (
    <CodigosMesas
      restaurantId={restaurant.id}
      restaurantName={restaurant.name}
      slug={restaurant.slug}
      accent={config.colorAccent || '#D97757'}
      atrae={await leerDatosAtrae(restaurant, config, pidenEnLinea({ pedidos: conPedidos, orderTypes: config.orderTypes ?? [] }))}
      mesas={total}
      pideEnMesa={conPedidos}
      mesasIniciales={escogidas}
    />
  );
}
