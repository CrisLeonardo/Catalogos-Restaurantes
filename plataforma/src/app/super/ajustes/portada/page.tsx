import FormularioDePortada from '@/components/super/control/portada';
import { AvisoDeLectura, Titulo } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { getLandingSettingsFresh, getShowcaseOptions } from '@/lib/db/landing';
import { marketingUrl } from '@/lib/tenant';

export const metadata = { title: 'Portada de la web — Leogin' };
export const dynamic = 'force-dynamic';

export default async function PortadaPage() {
  const [guardado, locales] = await Promise.all([getLandingSettingsFresh().catch(() => null), getShowcaseOptions()]);
  return (
    <>
      <Titulo detalle={<>Lo que ve quien todavía no es cliente. <a className={s.enlace} href={marketingUrl('/')} target="_blank" rel="noreferrer">Abrir la portada</a></>}>Portada de la web</Titulo>
      {guardado ? <FormularioDePortada guardado={guardado} locales={locales} /> : <AvisoDeLectura fallos={['la portada']} />}
    </>
  );
}
