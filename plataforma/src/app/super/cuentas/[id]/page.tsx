import Link from 'next/link';
import { notFound } from 'next/navigation';
import AyudaParaEntrar from '@/components/super/control/ayuda';
import CuentaDelicada from '@/components/super/control/cuenta-delicada';
import { AvisoDeLectura, Cabeza, Eti, Iniciales, Vacio, Vista, Zona } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import NotasDeBitacora from '@/components/super/control/notas-bitacora';
import { haceTiempo } from '@/lib/dates';
import { getAccountById, localesQueSeQuedanSinDueño } from '@/lib/db/accounts';
import { getControl } from '@/lib/db/control';
import { listSuperAdminLog } from '@/lib/db/super-admin-log';
import { emailEnabled } from '@/lib/email';
import { estadoDe } from '@/lib/super/clientes';
import { comoEntra, ROL_EN_PALABRAS } from '@/lib/super/personas';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Persona — Leogin' };

const elMomento = () => Date.now();

export default async function PersonaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detalle, bitacora, sinDueno, { clientes }] = await Promise.all([
    getAccountById(id), listSuperAdminLog({ targetUserId: id, limit: 30 }), localesQueSeQuedanSinDueño(id), getControl(),
  ]);
  if (detalle.estado === 'no-existe') notFound();
  const volver = { href: '/super/cuentas', nombre: 'Volver a Personas' };
  if (detalle.estado !== 'ok') {
    return <Vista><Cabeza titulo="Persona" volver={volver} /><Zona tope><AvisoDeLectura fallos={['esta cuenta']} /></Zona></Vista>;
  }

  const c = detalle.cuenta;
  const nombre = c.fullName?.trim() || c.email || 'Sin nombre';
  const cliente = new Map(clientes.map((x) => [x.id, x]));
  const telefonos = [...new Set(c.locales.map((l) => cliente.get(l.restaurantId)?.telefono).filter((t): t is string => !!t))];

  return (
    <Vista>
      <Cabeza titulo={nombre} junto={c.fullName ? c.email : undefined} volver={volver} />
      <Zona tope>
        <Eti>Su cuenta</Eti>
        <dl className={`${s.tarj} ${s.datos}`}>
          <div><dt>Cómo entra</dt><dd><b>{c.esPin ? 'Entra con PIN' : comoEntra(c.providers)}</b><small>{c.lastSignInAt ? `Entró ${haceTiempo(c.lastSignInAt, elMomento())}` : 'Nunca ha entrado'}</small></dd></div>
          {!c.esPin && <div><dt>Correo</dt><dd><b className={s.estado} data-tono={c.verificado ? undefined : 'ojo'}>{c.email ?? 'Sin correo'}</b><small>{c.verificado ? 'Confirmado' : 'No lo ha confirmado'}</small></dd></div>}
          {c.suspendida && <div><dt>Acceso</dt><dd><b className={s.estado} data-tono="mal">Suspendida</b><small>No puede entrar a ningún lado</small></dd></div>}
        </dl>

        <Eti n={c.locales.length || undefined}>Sus locales</Eti>
        {c.role === 'SUPER_ADMIN' && c.locales.length === 0 ? <Vacio titulo="Control total de Leogin.">No tiene locales propios.</Vacio>
          : c.locales.length === 0 ? (
            <Vacio titulo={c.huerfana ? 'Su restaurante se borró.' : 'Todavía no crea su restaurante.'}>
              {c.huerfana ? 'Puede entrar, pero no tiene a dónde ir. Dale acceso desde la ficha de un local o borra su cuenta.' : 'Ayúdale a entrar y lo termina desde Mi cuenta.'}
            </Vacio>
          ) : (
            <ul className={s.tarj}>
              {c.locales.map((l) => {
                const suyo = cliente.get(l.restaurantId);
                return (
                  <li key={l.restaurantId} className={s.lin}>
                    <Iniciales nombre={l.name} />
                    <div><b>{l.name}</b><small>{[ROL_EN_PALABRAS[l.role] ?? l.role, suyo?.planNombre, suyo && estadoDe(suyo).texto].filter(Boolean).join('. ')}</small></div>
                    <Link className={s.boton} href={`/super/restaurantes/${l.restaurantId}`}>Ver su ficha</Link>
                  </li>
                );
              })}
            </ul>
          )}

        {c.role !== 'SUPER_ADMIN' && (
          <>
            <Eti>Ayudarle a entrar</Eti>
            <section className={`${s.tarj} ${s.caja}`}>
              <AyudaParaEntrar
                cuenta={{ id: c.id, correo: c.email, providers: c.providers, esPin: c.esPin, verificado: c.verificado }}
                telefonos={telefonos} correoDisponible={emailEnabled()} restaurantId={c.locales[0]?.restaurantId}
              />
            </section>
            <Eti>Cerrarle el paso</Eti>
            <CuentaDelicada userId={c.id} nombre={nombre} suspendida={c.suspendida} sinDueno={sinDueno.map((l) => ({ id: l.restaurantId, nombre: l.name }))} />
          </>
        )}

        {bitacora.rows.length > 0 && <><Eti>Lo que se ha hecho aquí</Eti><NotasDeBitacora notas={bitacora.rows} suyas /></>}
      </Zona>
    </Vista>
  );
}
