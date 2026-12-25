import { AvisoDeLectura, Titulo } from '@/components/super/control/piezas';
import Llaves from '@/components/super/control/llaves';
import { getApiKeys } from '@/lib/actions/api-keys';
import { getControl } from '@/lib/db/control';

export const metadata = { title: 'Llaves — Leogin' };
export const dynamic = 'force-dynamic';

export default async function LlavesPage() {
  const [llaves, { clientes }] = await Promise.all([getApiKeys().catch(() => null), getControl()]);
  return (
    <>
      <Titulo detalle="Para que otro sistema mande pedidos a un local. Cada llave se enseña una sola vez.">Llaves para conectar</Titulo>
      {llaves ? <Llaves llaves={llaves} locales={clientes.map(({ id, nombre }) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))} /> : <AvisoDeLectura fallos={['las llaves']} />}
    </>
  );
}
