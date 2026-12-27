'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';

/* Ver, grabar y entregar el video de un formato. El navegador graba el mismo
   lienzo que se ve, en lo que dura la animación. En el teléfono son dos
   toques a propósito: al terminar de grabar ya pasó el permiso que da el
   primer toque para abrir la hoja de compartir, así que pide el segundo.
   Lo usan Atrae clientes y /antojo, cada uno con sus botones. */

/** La medida del video, igual que la publicación. En el teléfono, más chica y de 16 en 16, que es como la pide su grabadora. */
export const LIENZO_VIDEO = { pc: { width: 1080, height: 1350 }, telefono: { width: 768, height: 960 } } as const;

export type EstadoVideo = 'quieto' | 'grabando' | 'listo';

export function useVideoFormato({ id, datos, fotos, archivo, texto, soloDescargar = false, onListo }: {
  id: FormatoId;
  datos: DatosFormato;
  fotos: FotosFormato | null;
  archivo: string;
  texto: string;
  /** En la computadora se descarga, aunque el navegador sepa compartir. */
  soloDescargar?: boolean;
  onListo: (nombre: string, compartida: boolean) => void;
}) {
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const parar = useRef<() => void>(() => {});
  /** Sube con cada vista previa, grabación o cierre: la que se quedó cargando ya no arranca. */
  const turno = useRef(0);
  const corte = useRef<AbortController | null>(null);
  const video = useRef<File | null>(null);
  const [estado, setEstado] = useState<EstadoVideo>('quieto');
  const [faltan, setFaltan] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [comparte, setComparte] = useState(false);
  const firma = JSON.stringify(datos);

  // La grabadora arranca lento la primera vez: se deja lista mientras ve cómo se mueve.
  useEffect(() => { void import('@/lib/documents/formatos-video').then((v) => v.prepararGrabadora()).catch(() => {}); }, []);

  useEffect(() => {
    if (soloDescargar) { setComparte(false); return; }
    try {
      const f = new File([new Blob()], 'pieza.mp4', { type: 'video/mp4' });
      setComparte(typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [f] }));
    } catch { setComparte(false); }
  }, [soloDescargar]);

  const detener = useCallback(() => { turno.current++; parar.current(); }, []);

  const ver = useCallback(async (forzar: boolean) => {
    const cv = lienzo.current;
    if (!cv || !fotos) return;
    const yo = ++turno.current;
    const [art, vid] = await Promise.all([import('@/lib/documents/formatos-art'), import('@/lib/documents/formatos-video')]);
    const d = JSON.parse(firma) as DatosFormato;
    await art.prepararFormato(id, d);
    if (yo !== turno.current) return;
    parar.current();
    if (!forzar && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { art.pintarFormato(cv, id, d, fotos); return; }
    parar.current = vid.animarFormato(cv, id, d, fotos);
  }, [firma, fotos, id]);

  // Cada cambio se vuelve a ver, y lo que ya estaba grabado deja de servir.
  useEffect(() => {
    video.current = null;
    setEstado('quieto');
    setError(null);
    ver(false).catch(() => setError('No se pudo armar el video. Usa la imagen.'));
    return () => { detener(); corte.current?.abort(); };
  }, [detener, ver]);

  function entregar(f: File) {
    const href = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = href;
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 4000);
    onListo(f.name, false);
  }

  async function grabar() {
    const cv = lienzo.current;
    if (!cv || !fotos) return;
    const control = new AbortController();
    corte.current = control;
    detener();
    setError(null);
    setEstado('grabando');
    try {
      const vid = await import('@/lib/documents/formatos-video');
      const blob = await vid.grabarFormato(cv, id, datos, fotos, control.signal, setFaltan);
      video.current = new File([blob], archivo, { type: 'video/mp4' });
      setEstado('listo');
      if (!comparte) entregar(video.current);
    } catch (e) {
      if (control.signal.aborted) return;
      setEstado('quieto');
      setError(e instanceof Error && e.message === 'oculta'
        ? 'Se detuvo porque saliste de la pantalla. Vuelve a prepararlo.'
        : 'No se pudo hacer el video. Usa la imagen.');
    }
  }

  async function compartir() {
    if (!video.current) return;
    setError(null);
    try {
      await navigator.share({ files: [video.current], text: texto });
      onListo(archivo, true);
    } catch (e) {
      // Cerrar la hoja de compartir no es un error.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError('No se pudo compartir. Descárgalo y súbelo desde WhatsApp.');
    }
  }

  /** Guarda el que ya se grabó. */
  const descargar = () => { if (video.current) entregar(video.current); };
  const verOtraVez = () => { ver(true).catch(() => setError('No se pudo armar el video. Usa la imagen.')); };

  return { lienzo, estado, faltan, error, comparte, grabar, compartir, descargar, verOtraVez };
}
