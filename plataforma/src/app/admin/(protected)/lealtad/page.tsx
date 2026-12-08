import { redirect } from 'next/navigation';
import { resolveModuleContext } from '@/lib/modules-server';
import { getLoyaltySettings, getLoyaltyAccounts, getLoyaltySummary, getCustomersForLoyalty, loyaltySettingsExist, getRewards, getProductsForRewards, leerAjustesExtraLealtad } from '@/lib/db/loyalty';
import { getMasPedidosSemanaCached } from '@/lib/db/menu';
import LoyaltyPanel from '@/components/admin/loyalty-panel';
import { panelLink } from '@/lib/panel-links-server';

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
        masPedidos={masPedidos.map((m) => m.id)}
      />
    </div>
  );
}
