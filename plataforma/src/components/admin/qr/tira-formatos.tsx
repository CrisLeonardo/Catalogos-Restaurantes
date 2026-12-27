'use client';

import { useEffect, useRef } from 'react';
import { MiniFormato } from '@/components/formatos/mini-formato';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { DatosFormato, FormatoAtrae, FormatoId } from '@/lib/formatos-atrae';
import { moverConFlechas } from '../mover-con-flechas';
import s from './redes.module.css';

/* La tira de formatos debajo de la vista previa: cada uno ya dibujado con el
   platillo del dueño, para escoger mirando y no leyendo (plan 2026-12-23).
   «Clásico» es el diseño de siempre, con sus tres estilos en «Editar»; los de
   «Pide en línea» no lo tienen. En el teléfono se desliza; en la computadora,
   donde no se nota que hay más, van en cuadrícula: el que llegó puesto,
   primero, y los que no caben, detrás de «+7». */
const A_LA_VISTA = 10;

/** Cómo quedó la cuadrícula: si se abrieron todos y cuál la encabeza (undefined = el puesto). Vive afuera para no reacomodarse al pasar de imagen a video. */
export interface VistaDisenos { todos: boolean; cabeza: FormatoId | null | undefined }

export function TiraFormatos({ formatos, elegido, datosDe, fotosDe, onElegir, vista, setVista, clasico = true }: {
  formatos: readonly FormatoAtrae[];
  /** null = el clásico. */
  elegido: FormatoId | null;
  datosDe: (id: FormatoId) => DatosFormato;
  fotosDe: (id: FormatoId) => FotosFormato | null;
  onElegir: (id: FormatoId | 'clasico') => void;
  /** null = la tira del teléfono. */
  vista: VistaDisenos | null;
  setVista: (v: VistaDisenos) => void;
  clasico?: boolean;
}) {
  const tira = useRef<HTMLDivElement | null>(null);

  // Al abrir, el elegido queda a la vista (sin mover la página).
  useEffect(() => {
    const caja = tira.current;
    const b = caja?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (caja && b) caja.scrollLeft = b.offsetLeft - (caja.clientWidth - b.clientWidth) / 2;
  }, []);

  const opciones: { id: FormatoId | null; nombre: string }[] = [...formatos, ...(clasico ? [{ id: null, nombre: 'Clásico' }] : [])];
  const primero = vista?.cabeza === undefined ? elegido : vista.cabeza;
  const orden = vista ? [...opciones.filter((o) => o.id === primero), ...opciones.filter((o) => o.id !== primero)] : opciones;
  const visibles = vista && !vista.todos && orden.length > A_LA_VISTA ? orden.slice(0, A_LA_VISTA - 1) : orden;

  const cuadros = (
    <div className={s.tira} role="radiogroup" aria-label={clasico ? 'Formato del cartel' : 'Diseño del cartel'} ref={tira} onKeyDown={moverConFlechas}>
      {visibles.map(({ id, nombre }) => (
        <button key={id ?? 'clasico'} type="button" role="radio" aria-checked={elegido === id} className={s.formato} title={vista ? nombre : undefined}
          onClick={() => { if (vista && vista.cabeza === undefined) setVista({ ...vista, cabeza: elegido }); onElegir(id ?? 'clasico'); }}>
          {id
            ? <MiniFormato id={id} datos={datosDe(id)} fotos={fotosDe(id)} ancho={192} className={s.formatoMini} />
            : <span className={s.formatoClasico} aria-hidden="true"><i /><i /><i /></span>}
          <span className={vista ? 'sr-only' : undefined}>{nombre}</span>
        </button>
      ))}
      {vista && visibles.length < orden.length && (
        <button type="button" className={s.masFormatos} aria-label={`Ver los ${orden.length} diseños`}
          onClick={() => { setVista({ todos: true, cabeza: primero }); requestAnimationFrame(() => tira.current?.querySelectorAll<HTMLElement>('[role="radio"]')[A_LA_VISTA - 1]?.focus()); }}>
          +{orden.length - visibles.length}
        </button>
      )}
    </div>
  );
  if (!vista) return cuadros;
  return (
    <div className={s.disenos}>
      <span>Diseño · <b>{opciones.find((o) => o.id === elegido)?.nombre}</b></span>
      {cuadros}
    </div>
  );
}
