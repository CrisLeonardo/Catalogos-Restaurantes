'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { LIENZO_VIDEO, useVideoFormato } from '@/components/formatos/use-video-formato';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';
import { EnColumnas } from './en-columnas';
import s from './redes.module.css';

/* La salida «Video» de una pieza (plan 2026-12-23): el lienzo en movimiento
   en lugar de la imagen, con los mismos lugares para la tira y los datos. */
export function VideoFormato({ id, datos, fotos, pc, falta, archivo, texto, enMedio, editar, onListo }: {
  id: FormatoId;
  datos: DatosFormato;
  fotos: FotosFormato | null;
  /** En la computadora: lo que va bajo el cartel, el editor abierto y lo que sigue a los botones; null en el teléfono. */
  pc: { bajo: ReactNode; editor: ReactNode; abajo: ReactNode } | null;
  falta: string | null;
  archivo: string;
  texto: string;
  /** Lo que va entre el video y los botones (la tira, los datos, la salida). */
  enMedio: ReactNode;
  editar: ReactNode;
  onListo: (nombre: string, compartida: boolean) => void;
}) {
  const { lienzo, estado, faltan, error, comparte, grabar, compartir, descargar, verOtraVez } = useVideoFormato({ id, datos, fotos, archivo, texto, soloDescargar: !!pc, onListo });
  const grabando = estado === 'grabando';
  const etiqueta = grabando ? `Grabando… ${faltan}` : estado === 'listo' ? (comparte ? 'Compartir video' : 'Descargar otra vez') : comparte ? 'Preparar video' : 'Descargar video';

  const previa = (
    <div className={s.previa} aria-busy={grabando || !fotos}>
      <canvas ref={lienzo} {...LIENZO_VIDEO[pc ? 'pc' : 'telefono']} role="img" aria-label="Vista previa del video" />
    </div>
  );
  const botones = (
    <>
      {error && <p className={s.aviso} role="alert">{error}</p>}
      <Button type="button" size="action" className="w-full" disabled={grabando || !fotos || !!falta}
        onClick={() => { if (estado !== 'listo') void grabar(); else if (comparte) void compartir(); else descargar(); }}>
        {etiqueta}
      </Button>
      <div className={s.dos}>
        {editar}
        {estado === 'listo' && comparte
          ? <Button type="button" variant="secondary" size="touch" onClick={descargar}>Descargar</Button>
          : <Button type="button" variant="secondary" size="touch" disabled={grabando || !fotos} onClick={verOtraVez}>Ver otra vez</Button>}
      </div>
      {!falta && <p className={s.ayuda} role="status">
        {grabando ? 'No salgas de esta pantalla mientras se graba.' : 'Unos seis segundos, sin sonido. Para publicarlo o subirlo a tu estado.'}
      </p>}
    </>
  );
  if (pc) return <EnColumnas cartel={previa} bajo={pc.bajo} editor={pc.editor}>{enMedio}{botones}{pc.abajo}</EnColumnas>;
  return <>{previa}{enMedio}{botones}</>;
}
