/* ============================================================
   EL VIDEO DE UN FORMATO (SOLO CLIENTE) — plan 2026-12-23, etapa 1
   ------------------------------------------------------------
   El navegador graba el mismo lienzo que se ve: no hay servidor de video
   ni nada que subir. Tarda lo que dura la animación (unos 6 segundos).

   Solo se ofrece donde el navegador sabe hacer MP4: es lo que WhatsApp e
   Instagram aceptan. Un WebM se guardaría y luego no se podría subir, así
   que ahí se queda la imagen. El video va sin sonido.
   ============================================================ */

import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';
import { ALTO_ESTADO, FORMATOS_ART, pintarFormato, prepararFormato, type FotosFormato } from '@/lib/documents/formatos-art';

const TIPOS_MP4 = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4'] as const;

/** Segundos que se queda quieto al final, para que se lea. */
const REMATE = 1.8;

function tipoMp4(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  return TIPOS_MP4.find((x) => MediaRecorder.isTypeSupported(x)) ?? null;
}

/** ¿Este navegador puede entregar un video que WhatsApp acepte? */
export function puedeHacerVideo(): boolean {
  try { return tipoMp4() !== null; } catch { return false; }
}

/**
 * El formato en movimiento sobre `canvas`, de principio a fin. Devuelve cómo
 * pararlo. `alTerminar` se llama solo si llegó al final.
 */
export function animarFormato(canvas: HTMLCanvasElement, id: FormatoId, d: DatosFormato, f: FotosFormato, alTerminar?: () => void, alAvanzar?: (faltan: number) => void): () => void {
  const largo = FORMATOS_ART[id].dura + REMATE;
  const inicio = performance.now();
  let cuadro = 0;
  const paso = (ahora: number) => {
    const t = Math.max(0, (ahora - inicio) / 1000);
    pintarFormato(canvas, id, d, f, ALTO_ESTADO, Math.min(t, largo));
    alAvanzar?.(Math.max(0, Math.ceil(largo - t)));
    if (t < largo) cuadro = requestAnimationFrame(paso);
    else alTerminar?.();
  };
  cuadro = requestAnimationFrame(paso);
  return () => cancelAnimationFrame(cuadro);
}

/**
 * Graba el formato en el lienzo que se ve (así el dueño ve lo que se está
 * guardando). Rechaza si el navegador no entrega nada; con `señal` abortada,
 * lanza `AbortError`.
 */
export async function grabarFormato(canvas: HTMLCanvasElement, id: FormatoId, d: DatosFormato, f: FotosFormato, senal: AbortSignal, alAvanzar: (faltan: number) => void): Promise<Blob> {
  const tipo = tipoMp4();
  if (!tipo) throw new Error('sin-mp4');
  await prepararFormato(id);
  senal.throwIfAborted();
  pintarFormato(canvas, id, d, f, ALTO_ESTADO, 0);

  const pista = canvas.captureStream(30);
  const grabadora = new MediaRecorder(pista, { mimeType: tipo, videoBitsPerSecond: canvas.width >= 1080 ? 8_000_000 : 5_000_000 });
  const partes: Blob[] = [];
  grabadora.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };

  try {
    await new Promise<void>((ok, mal) => {
      let parar = () => {};
      const oculta = () => { if (document.hidden) fuera(new Error('oculta')); };
      const fuera = (e: unknown) => { parar(); document.removeEventListener('visibilitychange', oculta); mal(e); };
      grabadora.onerror = () => fuera(new Error('grabadora'));
      grabadora.onstop = () => { document.removeEventListener('visibilitychange', oculta); ok(); };
      senal.addEventListener('abort', () => fuera(senal.reason), { once: true });
      // Con la pantalla apagada o en otra app el navegador deja de dibujar: saldría congelado.
      document.addEventListener('visibilitychange', oculta);
      grabadora.start();
      parar = animarFormato(canvas, id, d, f, () => grabadora.stop(), alAvanzar);
    });
  } finally {
    if (grabadora.state !== 'inactive') grabadora.stop();
    pista.getTracks().forEach((x) => x.stop());
  }
  const blob = new Blob(partes, { type: 'video/mp4' });
  if (!blob.size) throw new Error('vacio');
  return blob;
}
