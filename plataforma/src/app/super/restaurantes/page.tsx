import ListaDeClientes from '@/components/super/control/lista-clientes';
import { AvisoDeLectura, Cabeza, Vista, Zona } from '@/components/super/control/piezas';
import VerPor from '@/components/super/control/ver-por';
import { getControl } from '@/lib/db/control';
import { FILTROS } from '@/lib/super/clientes';

export const metadata = { title: 'Clientes — Leogin' };
export const dynamic = 'force-dynamic';

const elMomento = () => Date.now();

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const [{ ver }, { clientes, fallos }] = await Promise.all([searchParams, getControl()]);
  return (
    <Vista>
      <Cabeza titulo="Clientes"><VerPor aqui="locales" /></Cabeza>
      <Zona tope>
        <AvisoDeLectura fallos={fallos} />
        <ListaDeClientes clientes={clientes} filtroInicial={FILTROS.find((f) => f.filtro === ver)?.filtro ?? 'todos'} ahora={elMomento()} />
      </Zona>
    </Vista>
  );
}
