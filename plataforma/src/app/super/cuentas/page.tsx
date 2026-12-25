import ListaDePersonas, { type Persona } from '@/components/super/control/lista-personas';
import { AvisoDeLectura, Cabeza, Vista, Zona } from '@/components/super/control/piezas';
import VerPor from '@/components/super/control/ver-por';
import { listAccounts, type AccountRow } from '@/lib/db/accounts';
import { comoEntra, ROL_EN_PALABRAS } from '@/lib/super/personas';

export const metadata = { title: 'Personas — Leogin' };
export const dynamic = 'force-dynamic';

const elMomento = () => Date.now();

function aPersona(r: AccountRow): Persona {
  const deLeogin = r.role === 'SUPER_ADMIN';
  const caso = deLeogin ? null : r.huerfana ? 'huerfana' : r.sinLocal ? 'sin-local' : r.verificado ? null : 'sin-verificar';
  const papeles = r.locales.map((l) => `${ROL_EN_PALABRAS[l.role] ?? l.role} de ${l.name}`).join(' y ');
  return {
    id: r.id, correo: r.email, nombre: r.fullName?.trim() || r.email || 'Sin nombre', ultimoAcceso: r.lastSignInAt, entraCon: comoEntra(r.providers), caso, deLeogin,
    detalle: caso === 'huerfana' ? 'Su restaurante se borró' : caso === 'sin-local' ? 'Se registró y no creó su restaurante'
      : [deLeogin ? 'Control total de Leogin' : null, papeles || null, caso ? 'No ha confirmado su correo' : null].filter(Boolean).join('. '),
  };
}

export default async function PersonasPage() {
  const { rows, migracionPendiente } = await listAccounts();
  return (
    <Vista>
      <Cabeza titulo="Clientes"><VerPor aqui="personas" /></Cabeza>
      <Zona tope>
        <AvisoDeLectura fallos={migracionPendiente ? ['la lista de personas'] : []} />
        <ListaDePersonas personas={rows.filter((r) => !r.esPin).map(aPersona)} ahora={elMomento()} />
      </Zona>
    </Vista>
  );
}
