import NuevoCliente from '@/components/super/control/nuevo-cliente';
import { Cabeza, Vista, Zona } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { getEffectivePlanPricing, getPricingSettings } from '@/lib/db/billing';
import { emailEnabled } from '@/lib/email';

export const metadata = { title: 'Nuevo cliente — Leogin' };
export const dynamic = 'force-dynamic';

export default async function NuevoClientePage() {
  const [precios, ajustes] = await Promise.all([getEffectivePlanPricing(), getPricingSettings()]);
  return (
    <Vista>
      <Cabeza titulo="Nuevo cliente" volver={{ href: '/super/restaurantes', nombre: 'Volver a Clientes' }} />
      <Zona tope><div className={s.angosto}><NuevoCliente precios={precios} diasPrueba={ajustes.trialDays} correoDisponible={emailEnabled()} /></div></Zona>
    </Vista>
  );
}
