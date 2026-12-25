import FormularioDePrecios from '@/components/super/control/precios';
import { AvisoDeLectura, Titulo } from '@/components/super/control/piezas';
import { getControl } from '@/lib/db/control';
import { leerPricingSettings } from '@/lib/db/billing';
import { PLANS, PUBLIC_PLANS, type PlanCode } from '@/lib/plans';

export const metadata = { title: 'Planes y precios — Leogin' };
export const dynamic = 'force-dynamic';

export default async function PreciosPage() {
  const [p, { clientes, fallos }] = await Promise.all([leerPricingSettings().catch(() => null), getControl()]);
  const enUso = (codigo: PlanCode) => clientes.filter((c) => c.plan === codigo && c.etapa !== 'muestra' && c.etapa !== 'pausado').length;
  const lista: Record<PlanCode, [number, number]> | null = p && {
    BASICO: [p.basico, p.setupFeeBasico], EN_LINEA: [p.enLinea, p.setupFeeEnLinea], ESTANDAR: [p.estandar, p.setupFeeEstandar],
    PREMIUM: [p.premium, p.setupFeePremium], PRO: [p.pro, p.setupFeePro],
  };
  // Pro no se vende: solo sale si alguien lo tiene.
  const codigos: PlanCode[] = [...PUBLIC_PLANS, ...(enUso('PRO') ? ['PRO' as const] : [])];

  return (
    <>
      <Titulo detalle="Al guardar cambian la web, el registro y los avisos para subir de plan. Quien ya paga conserva su precio.">Planes y precios</Titulo>
      {!lista || !p ? <AvisoDeLectura fallos={['los precios']} /> : (
        <FormularioDePrecios
          grupo={p.groupPanelFee}
          planes={codigos.map((c) => ({ codigo: c, nombre: PLANS[c].name, mes: lista[c][0], instalacion: lista[c][1], clientes: fallos.includes('los locales') ? null : enUso(c) }))}
        />
      )}
    </>
  );
}
