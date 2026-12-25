import TableroDeCobros, { type Lista } from '@/components/super/control/tablero-cobros';
import { AvisoDeLectura, ComandaDelMes, dinero } from '@/components/super/control/piezas';
import { hoyEnGuatemala } from '@/lib/cobro-fechas';
import { mesYAnio } from '@/lib/dates';
import { getControl } from '@/lib/db/control';
import { getCobros } from '@/lib/db/control-cobros';
import { cobradoPorMes, empezaronAPagar, porUrgencia } from '@/lib/super/cobros';

export const metadata = { title: 'Cobros — Leogin' };
export const dynamic = 'force-dynamic';

const LISTAS: Record<string, Lista> = { revisar: 'revisar', pagados: 'pagados' };

export default async function CobrosPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const [{ ver }, { clientes, mes, fallos }, cobros] = await Promise.all([searchParams, getControl(), getCobros()]);
  // Una carta de muestra no debe ni paga: ni una fila suya.
  const reales = clientes.filter((c) => c.etapa !== 'muestra');
  const locales = Object.fromEntries(reales.map((c) => [c.id, { id: c.id, nombre: c.nombre, whatsapp: c.whatsapp }]));
  const suyos = <T extends { restaurantId: string }>(lista: T[]) => lista.filter((c) => c.restaurantId in locales);

  const pagados = suyos(cobros.pagados);
  const hoy = hoyEnGuatemala();
  const elMes = mesYAnio(hoy.slice(0, 7)).split(' ')[0];
  const nuevos = empezaronAPagar(pagados, hoy.slice(0, 7));
  const yaPagaron = new Set(pagados.map((c) => c.restaurantId));
  const seFueron = reales.filter((c) => yaPagaron.has(c.id) && (c.etapa === 'pausado' || c.etapa === 'gratis')).length;
  const frase = [
    `Entran ${dinero(mes.esperado, mes.moneda)} fijos al mes.`,
    nuevos > 0 && `En ${elMes} ${nuevos === 1 ? 'empezó a pagar 1 local' : `empezaron a pagar ${nuevos} locales`}.`,
    seFueron > 0 && `${seFueron === 1 ? '1 local que pagaba ya no paga' : `${seFueron} locales que pagaban ya no pagan`}.`,
  ].filter(Boolean).join(' ');
  const noLeido = [...new Set([...fallos, ...cobros.fallos])];

  return (
    <TableroDeCobros
      comanda={<ComandaDelMes mes={mes} titulo={elMes[0].toUpperCase() + elMes.slice(1)} />}
      aviso={<AvisoDeLectura fallos={noLeido} />}
      meses={cobradoPorMes(pagados, mes.moneda, hoy)} frase={frase} moneda={mes.moneda}
      porCobrar={suyos(cobros.pendientes).filter((c) => c.estado !== 'revisar').sort(porUrgencia)} porRevisar={cobros.porRevisar} pagados={pagados}
      locales={locales} inicial={LISTAS[ver ?? ''] ?? 'cobrar'} completo={noLeido.length === 0}
    />
  );
}
