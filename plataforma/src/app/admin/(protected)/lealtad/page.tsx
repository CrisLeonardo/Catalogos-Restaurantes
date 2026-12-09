import { redirect } from 'next/navigation';
import { resolveModuleContext } from '@/lib/modules-server';
import { getLoyaltySettings, getLoyaltyAccounts, getLoyaltySummary, getCustomersForLoyalty, loyaltySettingsExist, getRewards, getProductsForRewards, leerAjustesExtraLealtad } from '@/lib/db/loyalty';
import { getMasPedidosSemanaCached } from '@/lib/db/menu';
import LoyaltyPanel from '@/components/admin/loyalty-panel';
import { panelLink } from '@/lib/panel-links-server';
import { createServiceClient } from '@/lib/supabase/service';
import { puntosEnCartaEncendido } from '@/lib/puntos-platillo';
import { regaloEnCartaEncendido } from '@/lib/regalo-carta';

export const metadata = { title: 'Lealtad – Panel admin' };

export default async function LealtadPage() {
  const mc = await resolveModuleContext('loyalty');
  if (!mc.ok) redirect(await panelLink('/admin/modulos'));

  const [settings, accounts, summary, customers, hasSettings, rewards, products, extras, masPedidos] = await Promise.all([
    getLoyaltySettings(mc.restaurantId),
    getLoyaltyAccounts(mc.restaurantId),
    getLoyaltySummary(mc.restaurantId),
    getCustomersForLoyalty(mc.restaurantId),
    loyaltySettingsExist(mc.restaurantId),
    getRewards(mc.restaurantId),
    getProductsForRewards(mc.restaurantId),
    leerAjustesExtraLealtad(mc.restaurantId),
    // Para los premios sugeridos cuando todavía no hay ninguno.
    getMasPedidosSemanaCached(mc.restaurantId).catch(() => []),
  ]);
  const { data: rest } = await createServiceClient().from('restaurants').select('module_settings').eq('id', mc.restaurantId).maybeSingle();

  return (
    <div className="anim-fade-up">
      <LoyaltyPanel
        restaurantId={mc.restaurantId}
        settings={settings}
        accounts={accounts}
        customers={customers}
        summary={summary}
        hasSettings={hasSettings}
        rewards={rewards}
        products={products}
        extras={extras}
        puntosEnCarta={puntosEnCartaEncendido(rest?.module_settings)}
        regaloEnCarta={regaloEnCartaEncendido(rest?.module_settings)}
        masPedidos={masPedidos.map((m) => m.id)}
      />
    </div>
  );
}
