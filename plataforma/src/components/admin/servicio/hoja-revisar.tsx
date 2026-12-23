'use client';

/* REVISAR ANTES DE ENVIAR (auditoría de error humano, EH-01/EH-02)
   ------------------------------------------------------------------
   El botón del pie no manda a cocina: abre esto. «Enviar a cocina» quedaba
   a 12 px de los platillos que el mesero va tocando, y un toque de más
   mandaba la ronda a medias sin otra salida que anularla con motivo y PIN.

   Lo que se lee antes de mandar: el DESTINO en grande (si es la mesa
   equivocada, se ve aquí), la alergia, cada platillo corregible sin salir
   y lo que suma esta ronda. El botón repite el destino.

   Con teclado: ⌘/Ctrl ⏎ abre esta hoja y otro ⌘/Ctrl ⏎ (o ⏎ sobre el
   botón, que es donde entra el foco) la manda. */

import { useEffect } from 'react';
import { Icon } from '@/components/icons';
import { Hoja } from '@/components/admin/servicio/pieces';
import { Alergia, LineaNueva } from '@/components/admin/servicio/comanda';
import type { LineaServicio } from '@/lib/servicio/comanda';
import css from './tomar.module.css';

export interface HojaRevisarProps {
  /** «Mesa 7», «Para llevar · Ana». */
  destino: string;
  lineas: LineaServicio[];
  unidades: number;
  total: number;
  alergia: string | null;
  money: (n: number) => string;
  conTeclado: boolean;
  atajo: string;
  onStep: (l: LineaServicio, delta: number) => void;
  onEditar: (l: LineaServicio) => void;
  onEnviar: () => void;
  onClose: () => void;
  /** Verbo del botón. Un «para llevar» con hora (209) no va a cocina ahora:
      «Programar para las 15:00». Sin él, «Enviar a cocina». */
  accion?: string;
}

export default function HojaRevisar({
  destino, lineas, unidades, total, alergia, money, conTeclado, atajo, onStep, onEditar, onEnviar, onClose,
  accion = 'Enviar a cocina',
}: HojaRevisarProps) {
  /* Quitar el último plato deja el resumen sin nada que enviar: se cierra
     y el mesero vuelve a la carta. */
  const vacia = lineas.length === 0;
  useEffect(() => { if (vacia) onClose(); }, [vacia, onClose]);
  if (vacia) return null;

  return (
    <Hoja onClose={onClose} label={`Revisar el pedido de ${destino}`}>
      <div className={css.cabeza}>
        <div>
          <h2>{destino}</h2>
          <p>{accion === 'Enviar a cocina' ? 'Así sale a cocina' : accion}</p>
        </div>
        <button type="button" className="pase-boton" data-ico data-solo onClick={onClose} aria-label="Cerrar" data-noautofocus>
          <Icon name="x" size={18} />
        </button>
      </div>
      <div className={css.cuerpo}>
        {alergia && <Alergia texto={alergia} />}
        <ul className={css.lineas}>
          {lineas.map((l) => (
            <LineaNueva key={l.id} linea={l} money={money} onStep={onStep} onEditar={onEditar} />
          ))}
        </ul>
      </div>
      <div className={css.pie}>
        <p className={css.total}><span>{unidades} {unidades === 1 ? 'platillo' : 'platillos'}</span><strong>{money(total)}</strong></p>
        <button type="button" className="pase-boton" data-pri data-alto onClick={onEnviar} title={conTeclado ? atajo : undefined}>
          {`${accion} · ${destino}`}
        </button>
        <button type="button" className="pase-boton" data-alto onClick={onClose} data-noautofocus>Seguir apuntando</button>
      </div>
    </Hoja>
  );
}
