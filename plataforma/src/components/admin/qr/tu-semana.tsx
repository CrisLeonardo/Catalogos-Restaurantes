'use client';

import { useMemo } from 'react';
import AssetImage from '@/components/asset-image';
import { MiniFormato } from '@/components/formatos/mini-formato';
import { colorDe, textosDePieza, type DatosAtrae, type Edicion } from '@/lib/atrae-clientes';
import { edicionDeIdea, type DiaDeSemana, type Idea } from '@/lib/ideas-atrae';
import { useCartel } from './use-cartel';
import s from './redes.module.css';

/* Los próximos siete días ya pensados, cada uno con su motivo (plan
   2026-12-23, etapa 3). Se desliza; tocar un día abre ese cartel. */
export function TuSemana({ semana, atrae, ediciones, accent, onElegir }: {
  semana: readonly DiaDeSemana[]; atrae: DatosAtrae; ediciones: Record<string, Edicion>; accent: string; onElegir: (i: Idea) => void;
}) {
  return (
    <section className={s.semana} aria-label="Tu semana">
      <h3 className={s.pregunta}>Tu semana, ya pensada</h3>
      <ul className={s.dias}>
        {semana.map((d, i) => (
          <li key={d.fecha.toDateString()}>
            {d.idea
              ? <Dia dia={d} idea={d.idea} nombre={nombreDelDia(d.fecha, i)} atrae={atrae} edicion={ediciones[d.idea.pieza.clave]} accent={accent} onElegir={onElegir} />
              : <span className={s.dia} data-cerrado=""><b>{nombreDelDia(d.fecha, i)}</b><span className={s.diaCartel}>{d.cerrado ? 'Cerrado' : 'Libre'}</span></span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function nombreDelDia(f: Date, i: number): string {
  if (i === 0) return 'Hoy';
  if (i === 1) return 'Mañana';
  const t = new Intl.DateTimeFormat('es-GT', { weekday: 'long' }).format(f);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function Dia({ dia, idea, nombre, atrae, edicion, accent, onElegir }: {
  dia: DiaDeSemana; idea: Idea; nombre: string; atrae: DatosAtrae; edicion: Edicion | undefined; accent: string; onElegir: (i: Idea) => void;
}) {
  const conIdea = useMemo(() => edicionDeIdea(idea, edicion), [edicion, idea]);
  const foto = (edicion?.fotoDe ? atrae.platillos.find((p) => p.id === edicion.fotoDe)?.foto : null) ?? idea.pieza.foto;
  // Sin el dato que falta, el cartel tendría un precio de muestra: se enseña la foto.
  const cartel = useCartel({ pieza: idea.porCompletar ? null : idea.pieza, atrae, edicion: conIdea, respuestas: idea.respuestas, foto, hoy: dia.fecha, chico: true });
  const textos = textosDePieza(idea.pieza, atrae);
  return (
    <button type="button" className={s.dia} onClick={() => onElegir(idea)} aria-label={`${nombre}: ${idea.pieza.nombre}. ${idea.motivo}`}>
      <b>{nombre}</b>
      <span className={s.diaCartel} style={foto ? undefined : { background: colorDe(edicion, accent) }}>
        {cartel.id
          ? <MiniFormato id={cartel.id} datos={cartel.datosDe(cartel.id)} fotos={cartel.fotos} alto={1350} ancho={264} />
          : foto
            ? <AssetImage src={foto} alt="" fill sizes="132px" style={{ objectFit: 'cover' }} />
            : <span className={s.diaTexto}>{textos.titulo}</span>}
        {idea.porCompletar && <em className={s.hoy}>Falta el precio</em>}
      </span>
      <small>{idea.motivo}</small>
    </button>
  );
}
