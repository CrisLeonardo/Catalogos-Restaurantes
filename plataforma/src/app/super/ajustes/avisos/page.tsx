import { EstaApp } from '@/components/super/control/esta-app';
import s from '@/components/super/control/control.module.css';
import { estaEnControl } from '@/lib/auth/cookie-de-acceso';
import { controlUrl } from '@/lib/tenant';
import { AvisosAqui, QueAvisa } from '@/components/super/control/avisos';
import { AvisoDeLectura, Eti, Titulo } from '@/components/super/control/piezas';
import { getAvisos } from '@/lib/db/control-seguridad';

export const metadata = { title: 'App y avisos — Leogin' };
export const dynamic = 'force-dynamic';

export default async function AvisosPage() {
  const [{ aparatos, apagados, fallos }, enControl] = await Promise.all([getAvisos(), estaEnControl()]);
  return (
    <>
      <Titulo detalle="Lo urgente te llega al celular aunque lo tengas cerrado.">App y avisos</Titulo>
      <AvisoDeLectura fallos={fallos} />
      <section className={s.tarj}>
        {enControl ? <EstaApp /> : (
          <div className={s.lin}>
            <div><b>Leogin Control</b><small>Tu control en su propia app, con su ícono, sus avisos y su sesión. Ábrela una vez en cada aparato; no hay que descargar nada.</small></div>
            <a className={`${s.boton} ${s.principal}`} href={controlUrl('/super/ajustes/avisos')}>Abrirla</a>
          </div>
        )}
      </section>
      <Eti>Avisos</Eti>
      <AvisosAqui aparatos={aparatos} />
      <Eti>Qué te avisa</Eti>
      <QueAvisa apagados={apagados} />
    </>
  );
}
