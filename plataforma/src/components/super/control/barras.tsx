'use client';

import { useState } from 'react';
import { diaMes } from '@/lib/dates';
import s from './control.module.css';

/** Treinta días en barras. Pasar el puntero o tocar una dice su cifra. */
export default function Barras({ serie, detalle, alto = 56, hasta }: {
  serie: number[];
  /** Lo que se lee de cada día, en el mismo orden que la serie. */
  detalle: string[];
  alto?: number;
  /** ISO del último día (hoy). Llega del servidor para que no baile al hidratar. */
  hasta: string;
}) {
  const [puesto, setPuesto] = useState<number | null>(null);
  const mayor = Math.max(...serie, 1);
  const dia = (i: number) => diaMes(new Date(new Date(hasta).getTime() - (serie.length - 1 - i) * 86_400_000));
  return (
    <div role="group" aria-label={`Por día, del ${dia(0)} a hoy`}>
      <div className={s.gb} style={{ height: alto }} onPointerLeave={() => setPuesto(null)}>
        {serie.map((n, i) => (
          <span key={i} data-puesto={puesto === i ? '' : undefined} onPointerEnter={() => setPuesto(i)} onPointerDown={() => setPuesto(i)}>
            <i data-cero={n ? undefined : ''} style={{ height: n ? `${(n / mayor) * 100}%` : undefined }} />
          </span>
        ))}
      </div>
      <div className={s.eje}>
        <span>{dia(0)}</span>
        {puesto !== null && <output aria-live="off">{puesto === serie.length - 1 ? 'hoy' : dia(puesto)}: {detalle[puesto]}</output>}
        <span>hoy</span>
      </div>
    </div>
  );
}
