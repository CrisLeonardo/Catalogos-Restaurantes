import { Suspense } from 'react';
import EstadoDeRecurrente from '@/components/super/control/estado-recurrente';
import FormularioDeCuenta from '@/components/super/control/cuenta-bancaria';
import { Eti, Titulo } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { getPlatformContactSettings } from '@/lib/db/contacto-plataforma';

export const metadata = { title: 'Cómo te pagan — Leogin' };
export const dynamic = 'force-dynamic';

export default async function CobroPage() {
  const cuenta = await getPlatformContactSettings();
  return (
    <>
      <Titulo detalle="Tus clientes pagan desde su panel, en su plan.">Cómo te pagan</Titulo>
      <section className={s.tarj}>
        <div className={s.lin}>
          <div><b>Tarjeta y transferencia en línea</b><Suspense fallback={<small>Comprobando con Recurrente…</small>}><EstadoDeRecurrente /></Suspense></div>
        </div>
      </section>
      <Eti>Transferencia directa a tu cuenta</Eti>
      <FormularioDeCuenta cuenta={cuenta} />
    </>
  );
}
