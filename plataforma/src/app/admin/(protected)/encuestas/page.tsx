import { redirect } from 'next/navigation';
import { resolveModuleContext } from '@/lib/modules-server';
import { getRatings, getRatingsSummary, getResenasGoogle } from '@/lib/db/encuestas';
import EncuestasPanel from '@/components/admin/encuestas-panel';
import { panelLink } from '@/lib/panel-links-server';
import { peorEstado } from '@/lib/db/lectura';

export const metadata = { title: 'Encuestas – Panel admin' };

export default async function EncuestasPage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const mc = await resolveModuleContext('encuestas');
  if (!mc.ok) redirect(await panelLink('/admin/modulos'));

  const [ratings, summary, google, params] = await Promise.all([
    getRatings(mc.restaurantId),
    getRatingsSummary(mc.restaurantId),
    getResenasGoogle(mc.restaurantId),
    searchParams,
  ]);

  return (
    <div className="anim-fade-up">
      <EncuestasPanel
        ratings={ratings.datos}
        summary={summary.datos}
        estado={peorEstado(ratings.estado, summary.estado)}
        leidoEn={summary.leidoEn}
        google={google}
        restaurantName={mc.restaurantName}
        /* El aviso al teléfono de una calificación baja abre aquí con «3 o menos». */
        filtroInicial={params.filtro === 'bajas' ? 'bajas' : 'todas'}
      />
    </div>
  );
}
