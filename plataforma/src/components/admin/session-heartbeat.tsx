'use client';

/* Renueva la sesión de correo/Google en cada actividad real de la persona —
   clic, tecla, toque — así la ventana de inactividad (30 min en el local,
   7 días en un aparato personal; ver session-window.ts) es deslizante en vez
   de fija. Corre en TODAS las sesiones
   del panel (no solo las de PIN, a diferencia de OperatorHeartbeat) porque
   es justo la sesión de dueño/gerente la que antes no expiraba nunca.
   Throttled para no llamar en cada evento. Va por una ruta y no por una
   Server Action (auditoría 12-dic, P0-3): ver app/api/sesion/latido.
   Invisible, no renderiza nada. */

import { useEffect, useRef } from 'react';
import { enviarLatido } from '@/components/admin/latido';

const THROTTLE_MS = 60_000;

/** `tipo="cocina"`: en la pantalla de Cocina, que se queda abierta todo el
    turno (lib/auth/cocina-abierta.ts). */
export default function SessionHeartbeat({ tipo }: { tipo?: 'cocina' }) {
  const lastTouch = useRef(0);

  useEffect(() => {
    function touch() {
      const now = Date.now();
      if (now - lastTouch.current < THROTTLE_MS) return;
      lastTouch.current = now;
      // Sin datos a propósito: la ruta deriva el usuario de la sesión del
      // servidor.
      enviarLatido(tipo);
    }

    touch();
    const events = ['click', 'keydown', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, touch));
  }, [tipo]);

  return null;
}
