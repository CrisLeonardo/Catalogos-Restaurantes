'use client';

import { useEffect, useRef } from 'react';
import { MiniFormato } from '@/components/formatos/mini-formato';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { DatosFormato, FormatoAtrae, FormatoId } from '@/lib/formatos-atrae';
import s from './redes.module.css';

/* La tira de formatos debajo de la vista previa: cada uno ya dibujado con el
   platillo del dueño, para escoger mirando y no leyendo (plan 2026-12-23).
   «Clásico» es el diseño de siempre, con sus tres estilos en «Editar»; los de
   «Pide en línea» no lo tienen. */
export function TiraFormatos({ formatos, elegido, datosDe, fotosDe, onElegir, clasico = true }: {
  formatos: readonly FormatoAtrae[];
  /** null = el clásico. */
  elegido: FormatoId | null;
  datosDe: (id: FormatoId) => DatosFormato;
  fotosDe: (id: FormatoId) => FotosFormato | null;
  onElegir: (id: FormatoId | 'clasico') => void;
  clasico?: boolean;
}) {
  const tira = useRef<HTMLDivElement | null>(null);

  // Al abrir, el elegido queda a la vista (sin mover la página).
  useEffect(() => {
    const caja = tira.current;
    const b = caja?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (caja && b) caja.scrollLeft = b.offsetLeft - (caja.clientWidth - b.clientWidth) / 2;
  }, []);

  return (
    <div className={s.tira} role="radiogroup" aria-label={clasico ? 'Formato del cartel' : 'Diseño del cartel'} ref={tira}>
      {formatos.map((f) => (
        <button key={f.id} type="button" role="radio" aria-checked={elegido === f.id} className={s.formato} onClick={() => onElegir(f.id)}>
          <MiniFormato id={f.id} datos={datosDe(f.id)} fotos={fotosDe(f.id)} ancho={192} className={s.formatoMini} />
          <span>{f.nombre}</span>
        </button>
      ))}
      {clasico && (
        <button type="button" role="radio" aria-checked={elegido === null} className={s.formato} onClick={() => onElegir('clasico')}>
          <span className={s.formatoClasico} aria-hidden="true"><i /><i /><i /></span>
          <span>Clásico</span>
        </button>
      )}
    </div>
  );
}
