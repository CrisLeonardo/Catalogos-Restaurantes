import Link from 'next/link';
import { notFound } from 'next/navigation';
import RestaurantLocationEditor from '@/components/admin/restaurant-location-editor';
import { DatosDelLocal, EsMuestra, FormasDePedir } from '@/components/super/control/datos';
import { Eti } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { Icon } from '@/components/icons';
import { getControl } from '@/lib/db/control';
import { getRestaurantFullById } from '@/lib/db/super-admin';
import { PLANS } from '@/lib/plans';
import { resolveTheme, type ThemeRow } from '@/lib/theme/resolve';
import type { Restaurant } from '@/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Datos y carta — Leogin' };

export default async function FichaDatosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, { clientes }] = await Promise.all([getRestaurantFullById(id), getControl()]);
  const c = clientes.find((x) => x.id === id);
  if (!row || !c) notFound();
  const { config } = resolveTheme((row.restaurant_themes[0] ?? null) as ThemeRow | null, row.slug, { brandName: row.name, tagline: row.tagline });

  return (
    <>
      <Eti>Datos</Eti>
      <DatosDelLocal key={`${id}-${row.slug}`} local={row} dominio={process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? 'distleogin.com'} />
      <Eti>Carta</Eti>
      <section className={s.tarj}>
        <div className={s.lin}>
          <div><b>Diseño de la carta</b><small>Estructura, colores, letra y logo</small></div>
          <Link className={s.boton} href={`/super/restaurantes/${id}/apariencia`}>Abrir el editor</Link>
        </div>
        <FormasDePedir key={id} id={id} inicial={config.orderTypes ?? []} recibe={PLANS[c.plan].hasOrders} />
        <details className={s.mas}>
          <summary><Icon name="chevronRight" size={18} strokeWidth={1.5} />Dónde está y hasta dónde reparte</summary>
          <div className={s.enTarjeta}><RestaurantLocationEditor key={id} restaurant={row as unknown as Restaurant} /></div>
        </details>
      </section>
      <Eti>Qué es para Leogin</Eti>
      <section className={s.tarj}>
        <EsMuestra key={id} id={id} inicial={c.etapa === 'muestra'} />
        {c.grupo && (
          <div className={s.lin}>
            <div><b>{c.grupo.nombre}</b><small>Es una sucursal de este grupo</small></div>
            <Link className={s.boton} href={`/super/grupos/${c.grupo.id}`}>Ver el grupo</Link>
          </div>
        )}
      </section>
    </>
  );
}
