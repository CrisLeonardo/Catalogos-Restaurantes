import Link from 'next/link';
import AlertaDeFicha from '@/components/super/control/alerta-ficha';
import Barras from '@/components/super/control/barras';
import NotaDeSoporte from '@/components/super/control/nota';
import { dinero, Estado } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { getInvoices, planLabel } from '@/lib/db/billing';
import { getClientHealth } from '@/lib/db/client-health';
import { getControl } from '@/lib/db/control';
import { eventosDelRestaurante, type EventoSuper } from '@/lib/db/super-cola';
import { haceTiempo, TZ_GT } from '@/lib/dates';
import { estadoDePc } from '@/lib/estado-pc';
import { pagoDe } from '@/lib/super/clientes';

export const dynamic = 'force-dynamic';

const elMomento = () => new Date();

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `${(await getControl()).clientes.find((c) => c.id === id)?.nombre ?? 'Cliente'} — Leogin` };
}

const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);
const veces = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-GT')} ${n === 1 ? uno : varios}`;

/** Los últimos 15 días contra los 15 anteriores, solo si hay con qué comparar. */
function tendencia(serie: number[]): string | null {
  const antes = suma(serie.slice(0, 15));
  if (antes < 10) return null;
  const cambio = Math.round((suma(serie.slice(15)) / antes - 1) * 100);
  return `${Math.abs(cambio) <= 5 ? 'Vende parejo' : cambio > 0 ? `Subió ${cambio} %` : `Bajó ${-cambio} %`} en los últimos 15 días.`;
}

function fraseDe(e: EventoSuper): string {
  if (e.tipo === 'nota') return e.texto ?? '';
  if (e.tipo === 'pospuso') return e.texto?.startsWith('hasta') ? `Pospuesto ${e.texto}` : `Pospuesto: ${e.texto ?? ''}`;
  if (e.tipo === 'resolvio') return `Resuelto${e.texto ? `: ${e.texto}` : ''}`;
  return 'Volvió a pendientes';
}

export default async function ResumenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ clientes, cola, estadoCola }, salud, historia, cobros] = await Promise.all([
    getControl(), getClientHealth(), eventosDelRestaurante(id), getInvoices(id),
  ]);
  const c = clientes.find((x) => x.id === id);
  if (!c) return null;
  const ahora = elMomento();
  const suya = salud.restaurantes.find((r) => r.restaurantId === id);
  const pc = estadoDePc(
    suya && (suya.pcActiva !== null || suya.pcVistoEn) ? { existe: true, activa: suya.pcActiva, ultimaSenal: suya.pcVistoEn } : null,
    ahora.getTime(), suya?.zonaHoraria ?? TZ_GT,
  );
  const pasos = [
    ...historia.eventos.map((e) => ({ en: e.creadoEn, texto: fraseDe(e), nota: e.tipo === 'nota' })),
    ...cobros.filter((i) => i.status === 'PAID' && i.paid_at).slice(0, 8).map((i) => ({ en: i.paid_at!, texto: `Pagó ${dinero(i.paid_amount ?? i.amount, i.currency)}${i.payment_method ? `, ${i.payment_method.toLowerCase()}` : ''}`, nota: false })),
    { en: c.desde, texto: `Entró a Leogin. Hoy tiene ${planLabel(c.plan)}`, nota: false },
  ].sort((a, b) => b.en.localeCompare(a.en)).slice(0, 12);
  const contacto = { dueno: c.dueno?.nombre ?? c.dueno?.correo ?? null, telefono: c.telefono, whatsapp: c.whatsapp };

  return (
    <>
      <AlertaDeFicha asuntos={cola.asuntos.filter((a) => a.restaurantId === id)} contacto={contacto} guarda={estadoCola === 'ok'} />
      <div className={s.cols}>
        <div className={s.pila}>
          <section className={`${s.tarj} ${s.caja}`} aria-label="Cómo vende">
            <div className={s.cifras}>
              <div><b>{c.pedidos30.toLocaleString('es-GT')}</b>pedidos en 30 días</div>
              <div><b>{dinero(Math.round(c.venta30), c.moneda)}</b>vendió</div>
              <div><b>{c.visitas30.toLocaleString('es-GT')}</b>visitas a su carta</div>
            </div>
            <Barras
              alto={104} serie={c.serie} hasta={ahora.toISOString()}
              detalle={c.serie.map((n, i) => `${veces(n, 'pedido', 'pedidos')}, ${dinero(Math.round(c.serieVenta[i] ?? 0), c.moneda)}`)}
            />
            {tendencia(c.serie) && <p className={`${s.t2} ${s.chico} ${s.tendencia}`}>{tendencia(c.serie)}</p>}
          </section>
          <dl className={`${s.tarj} ${s.datos}`}>
            <div>
              <dt>Dueño</dt>
              <dd><b>{contacto.dueno ?? 'Nadie tiene acceso de dueño'}</b><small>{[c.telefono, c.dueno?.correo].filter(Boolean).join(', ') || 'Sin teléfono ni correo'}</small></dd>
              {c.dueno && <Link className={`${s.boton} ${s.suave}`} href={`/super/cuentas/${c.dueno.id}`}>Ver</Link>}
            </div>
            <div><dt>Último acceso</dt><dd><b>{c.ultimoAcceso ? haceTiempo(c.ultimoAcceso, ahora.getTime()).replace(/^./, (l) => l.toUpperCase()) : 'Nunca ha entrado'}</b></dd></div>
            <div>
              <dt>PC principal</dt>
              <dd>
                <b><Estado texto={pc.texto} tono={c.pcSinSenal ? 'mal' : pc.tono === 'warn' ? 'ojo' : ''} /></b>
                {!!suya?.impresionesFallidas24h && <small>{veces(suya.impresionesFallidas24h, 'comanda no se imprimió', 'comandas no se imprimieron')} en 24 horas</small>}
              </dd>
            </div>
            <div><dt>Cobro</dt><dd><b><Estado {...pagoDe(c, ahora.getTime())} /></b></dd><Link className={`${s.boton} ${s.suave}`} href={`/super/restaurantes/${id}/cobro`}>Ver</Link></div>
          </dl>
        </div>
        <section className={`${s.tarj} ${s.caja}`}>
          <h2 className={s.sub}>Lo que ha pasado</h2>
          {historia.estado === 'ok' ? <NotaDeSoporte restaurantId={id} /> : <p className={`${s.t3} ${s.chico}`}>No se pudieron leer las notas.</p>}
          <ul className={s.his}>
            {pasos.map((p, i) => <li key={`${p.en}-${i}`} data-nota={p.nota ? '' : undefined}>{p.texto}<small>{haceTiempo(p.en, ahora.getTime())}</small></li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
