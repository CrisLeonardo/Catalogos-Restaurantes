import { AvisoDeLectura, Vista } from '@/components/super/control/piezas';
import Ventas from '@/components/super/control/ventas';
import { hoyEnGuatemala } from '@/lib/cobro-fechas';
import { getControl } from '@/lib/db/control';
import { getEffectivePlanPricing, getPricingSettings } from '@/lib/db/billing';
import { caminoDeVenta } from '@/lib/super/prospectos';

export const metadata = { title: 'Ventas — Leogin' };
export const dynamic = 'force-dynamic';

export default async function VentasPage() {
  const [{ prospectos, clientes, fallos }, precios, { trialDays }] = await Promise.all([getControl(), getEffectivePlanPricing(), getPricingSettings()]);
  const ocupadas = new Set(prospectos.flatMap((p) => p.muestra?.id ?? []));
  return (
    <Vista>
      <Ventas
        prospectos={prospectos} pasos={caminoDeVenta(prospectos, clientes)} hoy={hoyEnGuatemala()} precios={precios} diasPrueba={trialDays}
        muestras={clientes.filter((c) => c.etapa === 'muestra' && !ocupadas.has(c.id)).map((c) => ({ id: c.id, nombre: c.nombre }))}
        completo={!fallos.includes('tus prospectos')} aviso={<AvisoDeLectura fallos={fallos} />}
      />
    </Vista>
  );
}
