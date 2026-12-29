'use client';

/* Marca cada actividad real de la persona — clic, tecla, toque —. La usa el
   cierre por inactividad del Super Admin (session-window.ts) y mantiene viva
   la marca de PIN. Throttled para no llamar en cada evento. Va por una ruta y
   no por una Server Action (auditoría 12-dic, P0-3): ver app/api/sesion/latido.
   Invisible, no renderiza nada. */

import { useEffect, useRef } from 'react';
import { enviarLatido } from '@/components/admin/latido';

const THROTTLE_MS = 60_000;

export default function SessionHeartbeat() {
  const lastTouch = useRef(0);

  useEffect(() => {
    function touch() {
      const now = Date.now();
      if (now - lastTouch.current < THROTTLE_MS) return;
      lastTouch.current = now;
      // Sin datos a propósito: la ruta deriva el usuario de la sesión del
      // servidor.
      enviarLatido();
    }

    touch();
    const events = ['click', 'keydown', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, touch));
  }, []);

  return null;
}
