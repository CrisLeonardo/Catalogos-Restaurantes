'use client';

/* REVISAR ANTES DE ENVIAR (auditoría de error humano, EH-01/EH-02)
   ------------------------------------------------------------------
   El botón del pie ya no manda a cocina: abre esto. Era el error que
   vio el dueño en el teléfono —«Enviar a cocina» quedaba 12 px debajo de
   los platos que el mesero va tocando, y un toque de más mandaba la
   ronda a medias, sin otra salida que anularla con motivo y PIN—.

   Lo que se lee antes de mandar, en este orden:
     · el DESTINO en grande («Mesa 7»): si es la mesa equivocada, se ve
       aquí y no cuando el plato llega a otra mesa;
     · la alergia de la mesa, que sale en la comanda;
     · cada plato con sus opciones y su nota, corregible sin salir;
     · lo que suma esta ronda.

   El botón repite el destino («Enviar a cocina · Mesa 7»). Con teclado:
   ⌘/Ctrl ⏎ abre esta hoja y otro ⌘/Ctrl ⏎ (o ⏎ sobre el botón, que es
   donde entra el foco) la manda. */

import { useEffect } from 'react';
import { Icon } from '@/components/icons';
import { Hoja, HojaHead } from '@/components/admin/servicio/pieces';
import { LineaNueva } from '@/components/admin/servicio/comanda';
import type { LineaServicio } from '@/lib/servicio/comanda';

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
      <div className="sv-sheet-pad sv-revisar">
        <HojaHead
          title={<span className="sv-revisar-destino">{destino}</span>}
          sub={`Ronda nueva · ${unidades} ${unidades === 1 ? 'platillo' : 'platillos'}`}
          onClose={onClose}
        />
        {alergia && (
          <div className="sv-alergia" role="note">
            <Icon name="alertCircle" size={18} />
            <span><b>Alergia:</b> {alergia}<small>Sale en la comanda.</small></span>
          </div>
        )}
        <div className="sv-revisar-lista">
          {lineas.map((l) => (
            <LineaNueva key={l.id} linea={l} money={money} onStep={onStep} onEditar={onEditar} />
          ))}
        </div>
        <div className="sv-foot-row">
          <span className="sv-foot-label">Esta ronda</span>
          <span className="sv-foot-total">{money(total)}</span>
        </div>
        <div className="sv-revisar-acciones">
          <button type="button" className="sv-cta" onClick={onEnviar}>
            {`${accion} · ${destino}`}
            {conTeclado && <span className="sv-cta-key">{atajo}</span>}
          </button>
          <button type="button" className="sv-cta" data-tone="quiet" onClick={onClose} data-noautofocus>
            Seguir agregando
          </button>
        </div>
      </div>
    </Hoja>
  );
}
