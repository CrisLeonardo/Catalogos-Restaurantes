import { AvisosAqui, QueAvisa } from '@/components/super/control/avisos';
import { AvisoDeLectura, Eti, Titulo } from '@/components/super/control/piezas';
import { getAvisos } from '@/lib/db/control-seguridad';

export const metadata = { title: 'Avisos — Leogin' };
export const dynamic = 'force-dynamic';

export default async function AvisosPage() {
  const { aparatos, apagados, fallos } = await getAvisos();
  return (
    <>
      <Titulo detalle="Lo urgente te llega al celular aunque tengas Leogin cerrado.">Avisos</Titulo>
      <AvisoDeLectura fallos={fallos} />
      <AvisosAqui aparatos={aparatos} />
      <Eti>Qué te avisa</Eti>
      <QueAvisa apagados={apagados} />
    </>
  );
}
