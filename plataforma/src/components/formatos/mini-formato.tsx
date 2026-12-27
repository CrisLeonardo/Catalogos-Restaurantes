'use client';

import { useEffect, useRef } from 'react';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';

/* Un formato en chico: el mismo dibujo del cartel, a menos píxeles. Espera
   sus letras antes de pintar, así no parpadea con la de respaldo. Lo usan la
   tira de Atrae clientes y el muro de /antojo. */
export function MiniFormato({ id, datos, fotos, ancho, alt = '', className }: {
  id: FormatoId;
  datos: DatosFormato;
  /** null mientras carga la foto: queda el hueco. */
  fotos: FotosFormato | null;
  /** Píxeles de ancho del lienzo. */
  ancho: number;
  /** Vacío = decorativo (el botón que lo lleva ya dice el nombre). */
  alt?: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  // Los datos se comparan por contenido: el objeto se arma en cada pintada.
  const firma = JSON.stringify(datos);

  useEffect(() => {
    if (!fotos) return;
    let vivo = true;
    (async () => {
      try {
        const art = await import('@/lib/documents/formatos-art');
        const d = JSON.parse(firma) as DatosFormato;
        await art.prepararFormato(id, d);
        if (vivo && ref.current) art.pintarFormato(ref.current, id, d, fotos);
      } catch { /* sin miniatura: queda el nombre */ }
    })();
    return () => { vivo = false; };
  }, [firma, fotos, id]);

  return (
    <canvas
      ref={ref}
      width={ancho}
      height={(ancho * 5) / 4}
      className={className}
      {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
    />
  );
}
