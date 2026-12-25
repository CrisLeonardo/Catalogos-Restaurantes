import { notFound } from 'next/navigation';
import Grupo from '@/components/super/control/grupo';
import { Cabeza, Eti, Vista, Zona } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { getControl } from '@/lib/db/control';
import { getOrganizationDetail } from '@/lib/db/super-admin';
import { estadoDe } from '@/lib/super/clientes';
import { subdomainUrl } from '@/lib/tenant';

export const metadata = { title: 'Grupo — Leogin' };
export const dynamic = 'force-dynamic';

export default async function GrupoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ org, branches, available, owners }, { clientes }] = await Promise.all([getOrganizationDetail(id), getControl()]);
  if (!org) notFound();
  const cliente = new Map(clientes.map((c) => [c.id, c]));

  return (
    <Vista>
      <Cabeza titulo={org.name} junto="Grupo" volver={{ href: '/super/restaurantes', nombre: 'Volver a Clientes' }}>
        <a className={s.boton} href={subdomainUrl(org.slug)} target="_blank" rel="noopener noreferrer">Ver su página</a>
      </Cabeza>
      <Zona tope>
        {owners.length > 0 && (
          <>
            <Eti>Quién lo administra</Eti>
            <ul className={s.tarj}>{owners.map((o) => <li key={o.id} className={s.lin}><div><b>{o.full_name || o.email || 'Sin nombre'}</b>{o.full_name && <small>{o.email}</small>}</div></li>)}</ul>
          </>
        )}
        <Grupo
          grupo={{ id, nombre: org.name }} disponibles={available.map((r) => ({ id: r.id, nombre: r.name }))}
          sucursales={branches.map((b) => { const c = cliente.get(b.id); return { id: b.id, nombre: b.name, detalle: c ? `${c.planNombre}. ${estadoDe(c).texto}` : b.slug }; })}
        />
      </Zona>
    </Vista>
  );
}
