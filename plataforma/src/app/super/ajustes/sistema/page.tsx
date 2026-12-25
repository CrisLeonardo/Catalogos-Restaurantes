import { Icon } from '@/components/icons';
import { AvisoDeLectura, Titulo } from '@/components/super/control/piezas';
import MandoDeRevision from '@/components/super/control/revision';
import s from '@/components/super/control/control.module.css';
import { getSistema } from '@/lib/db/control-sistema';

export const metadata = { title: 'Estado del sistema — Leogin' };
export const dynamic = 'force-dynamic';

const ICONO = { bien: 'check', mal: 'alertCircle', espera: 'clock' } as const;
const EN_VOZ = { bien: 'Bien', mal: 'Por atender', espera: 'En espera' } as const;

export default async function SistemaPage() {
  const { lineas, encendida, fallos } = await getSistema();
  return (
    <>
      <Titulo detalle="Lo que Leogin hace solo. Si algo se detiene, sale en Hoy y te llega al celular.">Estado del sistema</Titulo>
      <AvisoDeLectura fallos={fallos} />
      <ul className={`${s.tarj} ${s.sistema}`}>
        {lineas.map((l) => (
          <li key={l.clave} className={s.lin}>
            <span className={s.senal} data-estado={l.estado} role="img" aria-label={EN_VOZ[l.estado]}><Icon name={ICONO[l.estado]} size={20} strokeWidth={1.5} /></span>
            <div><b>{l.nombre}</b><small>{l.detalle}</small></div>
            {l.clave === 'revision' && <MandoDeRevision encendida={encendida} />}
          </li>
        ))}
      </ul>
    </>
  );
}
