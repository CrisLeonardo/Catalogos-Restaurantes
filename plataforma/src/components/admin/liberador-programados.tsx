'use client';

/* Pedidos programados (migración 209): mientras el panel esté abierto, en
   cualquier pantalla, cada minuto se pide pasar a cocina los programados
   aceptados que ya llegaron a su hora de preparar. Es la mitad del «reloj»;
   la otra mitad es el agente de la PC del local (api/agent/poll). Con la
   pestaña oculta no pregunta: al volver, pregunta de una vez. No pinta nada. */

import { useEffect } from 'react';
import { liberarProgramadosAhora } from '@/lib/actions/programados';

const CADA_MS = 60_000;

export default function LiberadorProgramados() {
  useEffect(() => {
    let vivo = true;
    const revisar = () => {
      if (document.visibilityState === 'hidden' || !navigator.onLine) return;
      liberarProgramadosAhora().catch(() => { /* la próxima vuelta lo intenta */ });
    };
    const primera = setTimeout(revisar, 3_000);
    const id = setInterval(() => { if (vivo) revisar(); }, CADA_MS);
    const alVolver = () => { if (document.visibilityState === 'visible') revisar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      vivo = false;
      clearTimeout(primera);
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, []);
  return null;
}
