import { Suspense } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import Barras from '@/components/super/control/barras';
import Pendientes from '@/components/super/control/pendientes';
import { AvisoDeLectura, Cabeza, ComandaDelMes, Vista, Zona } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { getControl, pedidosPorDia } from '@/lib/db/control';
import { getSistema } from '@/lib/db/control-sistema';
import { TZ_GT } from '@/lib/dates';
import { caminoDeVenta } from '@/lib/super/prospectos';

export const metadata = { title: 'Hoy — Leogin' };
export const dynamic = 'force-dynamic';

/** La hora de esta petición (fuera del cuerpo: `react-hooks/purity`). */
const elMomento = () => new Date();
const enPalabras = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('es-GT', { ...o, timeZone: TZ_GT });

/** Leogin mismo: una tarea detenida no hace ruido, así que se dice arriba de todo. */
async function AvisoDelSistema() {
  const malas = (await getSistema()).lineas.filter((l) => l.estado === 'mal');
  if (!malas.length) return null;
  const [una] = malas;
  return (
    <div className={s.alerta}>
      <Icon name="alertCircle" size={20} strokeWidth={1.5} />
      <p>{malas.length === 1 ? <><b>{una.nombre}.</b> {una.detalle}.</> : <><b>{malas.length} cosas de Leogin están detenidas.</b> {new Intl.ListFormat('es').format(malas.map((l) => l.nombre))}.</>}</p>
      <Link className={s.boton} href="/super/ajustes/sistema">Ver</Link>
    </div>
  );
}

export default async function HoyPage() {
  const { clientes, prospectos, cola, mes, estadoCola, fallos } = await getControl();
  const ahora = elMomento();
  const dias = pedidosPorDia(clientes);
  const total = dias.reduce((a, b) => a + b, 0);
  const camino = caminoDeVenta(prospectos, clientes);
  const mayor = Math.max(...camino.map((x) => x.n), 1);
  const nombreDelMes = enPalabras(ahora, { month: 'long' });

  return (
    <Vista>
      <Cabeza titulo="Hoy" junto={enPalabras(ahora, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')} />
      <Zona>
        <AvisoDeLectura fallos={fallos} />
        <Suspense fallback={null}><AvisoDelSistema /></Suspense>
        <div className={s.hoy}>
          <Pendientes
            asuntos={cola.asuntos} pospuestos={cola.pospuestos} ahora={ahora.getTime()} guarda={estadoCola === 'ok'} completo={fallos.length === 0}
            contactos={Object.fromEntries(clientes.map((c) => [c.id, { dueno: c.dueno?.nombre ?? c.dueno?.correo ?? null, telefono: c.telefono, whatsapp: c.whatsapp }]))}
          />
          <aside>
            <ComandaDelMes
              mes={mes} titulo={nombreDelMes[0].toUpperCase() + nombreDelMes.slice(1)}
              accion={<Link className={`${s.boton} ${s.suave}`} href="/super/cobros">Ver cobros</Link>}
            />
            {prospectos.length > 0 && (
              <section className={`${s.tarj} ${s.caja}`}>
                <h2 className={s.sub}>De prospecto a cliente</h2>
                <div className={s.camino}>
                  {camino.map((x) => <Link key={x.titulo} href={x.href}><span>{x.titulo}</span><i style={{ width: x.n ? `max(4px, ${(x.n / mayor) * 100}%)` : 0 }} /><b>{x.n}</b></Link>)}
                </div>
              </section>
            )}
            <section className={`${s.tarj} ${s.caja}`}>
              <h2 className={s.sub}>Pedidos por Leogin, 30 días</h2>
              <p className={s.cifra}>{total.toLocaleString('es-GT')}</p>
              <Barras serie={dias} hasta={ahora.toISOString()} detalle={dias.map((n) => (n === 1 ? '1 pedido' : `${n.toLocaleString('es-GT')} pedidos`))} />
            </section>
          </aside>
        </div>
      </Zona>
    </Vista>
  );
}
