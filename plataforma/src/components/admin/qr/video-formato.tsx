'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useVideoFormato } from '@/components/formatos/use-video-formato';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';
import s from './redes.module.css';

/* La salida «Video» de una pieza (plan 2026-12-23): el lienzo en movimiento
   en lugar de la imagen, con los mismos lugares para la tira y los datos. */
export function VideoFormato({ id, datos, fotos, esPc, falta, archivo, texto, enMedio, editar, onListo }: {
  id: FormatoId;
  datos: DatosFormato;
  fotos: FotosFormato | null;
  esPc: boolean;
  falta: string | null;
  archivo: string;
  texto: string;
  /** Lo que va entre el video y los botones (la tira, los datos, la salida). */
  enMedio: ReactNode;
  editar: ReactNode;
  onListo: (nombre: string, compartida: boolean) => void;
}) {
  const { lienzo, estado, faltan, error, comparte, grabar, compartir, descargar, verOtraVez } = useVideoFormato({ id, datos, fotos, archivo, texto, onListo });
  const grabando = estado === 'grabando';
  const etiqueta = grabando ? `Grabando… ${faltan}` : estado === 'listo' ? (comparte ? 'Compartir video' : 'Descargar otra vez') : comparte ? 'Preparar video' : 'Descargar video';

  return (
    <>
      <div className={s.previa} data-formato="estado" aria-busy={grabando || !fotos}>
        <canvas ref={lienzo} width={esPc ? 1080 : 720} height={esPc ? 1920 : 1280} role="img" aria-label="Vista previa del video" />
      </div>
      {enMedio}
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
        {grabando ? 'No salgas de esta pantalla mientras se graba.' : 'Unos seis segundos, sin sonido. Para tu estado, tus historias o un reel.'}
      </p>}
    </>
  );
}
