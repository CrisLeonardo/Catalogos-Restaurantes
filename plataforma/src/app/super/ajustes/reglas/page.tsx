import { AvisoDeLectura, Titulo } from '@/components/super/control/piezas';
import FormularioDeReglas from '@/components/super/control/reglas';
import { leerPricingSettings } from '@/lib/db/billing';

export const metadata = { title: 'Reglas de cobro — Leogin' };
export const dynamic = 'force-dynamic';

export default async function ReglasPage() {
  const p = await leerPricingSettings().catch(() => null);
  return (
    <>
      <Titulo detalle="Valen para todos, salvo quien tenga un acuerdo propio en su ficha.">Reglas de cobro</Titulo>
      {p ? <FormularioDeReglas gracia={p.graceDays} prueba={p.trialDays > 0} generar={p.autoGenerate} pausar={p.autoSuspend} correos={p.avisosCorreo} /> : <AvisoDeLectura fallos={['las reglas']} />}
    </>
  );
}
