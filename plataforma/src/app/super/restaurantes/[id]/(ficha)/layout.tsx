import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import CabezaDeFicha from '@/components/super/control/cabeza-ficha';
import { ListaLateral } from '@/components/super/control/lista-lateral';
import Pestanas from '@/components/super/control/pestanas';
import { AvisoDeLectura, dinero, Vista } from '@/components/super/control/piezas';
import s from '@/components/super/control/control.module.css';
import { avisoDeExportacion } from '@/lib/aviso-exportacion';
import { getControl } from '@/lib/db/control';
import { getRestaurantFullById } from '@/lib/db/super-admin';
import { diaMes } from '@/lib/dates';
import { createServiceClient } from '@/lib/supabase/service';
import { estadoDe, type Cliente } from '@/lib/super/clientes';
import { subdomainUrl } from '@/lib/tenant';

function linea(c: Cliente): string {
  const plan = `${c.planNombre}${c.mensualidad > 0 ? `, ${dinero(c.mensualidad, c.moneda)} al mes` : ''}`;
  const etapa = c.etapa === 'muestra' ? 'Carta de muestra'
    : c.etapa === 'pausado' ? 'Pausado'
      : c.etapa === 'prueba' ? ((c.pruebaDias ?? 0) <= 1 ? 'En prueba, último día' : `En prueba, le quedan ${c.pruebaDias} días`)
        : `Desde el ${diaMes(c.desde)}`;
  return [plan, etapa, c.grupo?.nombre].filter(Boolean).join('. ');
}

export default async function FichaLayout({ params, children }: { params: Promise<{ id: string }>; children: ReactNode }) {
  const { id } = await params;
  const [{ clientes, fallos }, row] = await Promise.all([getControl(), getRestaurantFullById(id)]);
  const c = clientes.find((x) => x.id === id);
  if (!c || !row) notFound();
  const fuera = c.vencido > 0 ? await createServiceClient().rpc('leogin_fuera_de_plazo', { p_restaurant_id: id }) : null;
  const vecinos = clientes.filter((x) => x.etapa !== 'muestra' || x.id === id)
    .sort((a, b) => b.pedidos30 - a.pedidos30 || a.nombre.localeCompare(b.nombre, 'es'));

  return (
    <Vista>
      <CabezaDeFicha
        id={id} nombre={c.nombre} linea={linea(c)} whatsapp={c.whatsapp} cartaUrl={subdomainUrl(c.slug)}
        pausado={row.status !== 'active'} fueraDePlazo={fuera?.data === true}
        exportacion={avisoDeExportacion(row.datos_exportados_at, row.timezone || undefined)}
      />
      <div className={s.dos}>
        <ListaLateral aqui={id} filas={vecinos.map((x) => ({ id: x.id, nombre: x.nombre, ...estadoDe(x) }))} />
        <article className={s.ficha}>
          <AvisoDeLectura fallos={fallos} />
          <Pestanas
            base={`/super/restaurantes/${id}`} nombre="Partes de la ficha"
            partes={[{ seg: '', titulo: 'Resumen' }, { seg: 'cobro', titulo: 'Plan y cobro' }, { seg: 'accesos', titulo: 'Personas', cuantos: c.personas }, { seg: 'informacion', titulo: 'Datos y carta' }]}
          />
          {children}
        </article>
      </div>
    </Vista>
  );
}
