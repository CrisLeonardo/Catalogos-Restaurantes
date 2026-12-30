'use client';

/* ============================================================
   EL SALÓN, EN VIVO
   ------------------------------------------------------------
   Las dos pantallas del salón miran el mismo local, pero no se
   enteraban igual de lo que pasaba en él:

     · «Tomar pedidos» estaba suscrito a Realtime y reaccionaba al
       momento;
     · «Pedidos › Mesas» se refrescaba con un temporizador de 60 s y
       nada más — el encargado, que es quien reparte el trabajo,
       podía estar un minuto entero mirando un salón que ya no era.

   Y encima cada una traía su propia copia del mismo montaje: canal,
   freno de ráfagas y (solo en una) reconexión. Aquí vive una sola
   vez.

   Tres cosas que hacen falta y que se aprendieron a golpes:

     1. FRENO DE RÁFAGAS. La cola del hub sincronizando veinte
        pedidos de golpe disparaba un re-render completo POR EVENTO
        y congelaba la tablet. Máximo un refresco cada 2,5 s.
     2. RECONEXIÓN CON ESPERA CRECIENTE. Sin ella el canal se muere
        en silencio (red inestable, portátil suspendido) y la
        pantalla se queda congelada hasta que alguien recarga.
     3. RED DE SEGURIDAD. Un temporizador lento por si el canal
        nunca llegó a conectarse.
   ============================================================ */

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { syncRealtimeAuth } from '@/lib/supabase/realtime-auth';
import { vigilarEntrega } from '@/lib/supabase/canal-rechazado';

/** Un pedido nuevo o cambiado, o una llamada de mesa: las dos cosas
    cambian el salón exactamente igual. */
const TABLAS = ['orders', 'waiter_calls', 'table_sessions', 'order_payments'] as const;

const COALESCE_MS = 2500;
/** Por si el canal nunca conectó. Lento a propósito: es una red, no el
    mecanismo (antes ESTE temporizador era el único que había, a 60 s). */
const FALLBACK_MS = 5 * 60_000;

/**
 * `ocupado`: hay una acción de esta pantalla en curso (su transición).
 * Las acciones del salón llaman a `revalidarSalon()`, así que su respuesta
 * ya trae la pantalla al día; el eco en vivo de ese mismo cambio llega
 * mientras tanto y pedía OTRA lectura completa, con su ronda de precargas
 * del menú (auditoría 12-dic, P0-2). Lo que llega con una acción en curso
 * lo cubre la respuesta de esa acción.
 */
export function useSalonLive(canal: string, restaurantId: string, ocupado = false) {
  const router = useRouter();
  const ocupadoRef = useRef(ocupado);
  useEffect(() => { ocupadoRef.current = ocupado; }, [ocupado]);

  /* Freno de ráfagas: el primer evento programa el refresco y los
     siguientes caen dentro de la misma ventana. El último evento de una
     ráfaga siempre queda cubierto. */
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(0);
  const refreshSoon = useCallback(() => {
    if (timer.current) return;
    if (ocupadoRef.current) return;
    const wait = Math.max(0, COALESCE_MS - (Date.now() - last.current));
    timer.current = setTimeout(() => {
      timer.current = null;
      last.current = Date.now();
      router.refresh();
    }, wait);
  }, [router]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;

    const supabase = createClient();
    const { ready, stop: stopAuthSync } = syncRealtimeAuth(supabase);

    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let espera = 2000;

    function connect() {
      if (cancelled) return;
      let cerrando = false;

      /* El sufijo aleatorio evita que dos pestañas del mismo panel
         peleen por el mismo nombre de canal. */
      let ch = supabase.channel(`${canal}-${crypto.randomUUID().slice(0, 8)}`);
      for (const table of TABLAS) {
        ch = ch
          /* Filtrado por restaurante en el servidor (auditoría 12-dic,
             P1-4): sin filtro, cada aparato recibía y descartaba los
             eventos de todos los locales que su sesión podía ver. */
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `restaurant_id=eq.${restaurantId}` }, refreshSoon)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `restaurant_id=eq.${restaurantId}` }, refreshSoon);
      }

      const caido = () => {
        if (cancelled || cerrando) return;
        cerrando = true;
        supabase.removeChannel(ch);
        retry = setTimeout(connect, espera);
        espera = Math.min(espera * 2, 30_000);
      };

      /* La espera vuelve al principio cuando los cambios se entregan de
         verdad, no al abrirse el canal: si el servidor rechaza lo pedido, el
         salón se pone al día en cada intento en vez de quedarse quieto. */
      vigilarEntrega(ch, {
        entrega: () => { espera = 2000; },
        rechazo: () => { refreshSoon(); caido(); },
      }).subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') caido();
      });

      channel = ch;
    }

    (async () => {
      await ready;
      connect();
    })();

    const red = setInterval(() => router.refresh(), FALLBACK_MS);

    /* Volver a la pestaña (o despertar el portátil) también pide datos:
       mientras estuvo oculta el canal pudo perder eventos (CAJA-01). */
    const alVolver = () => { if (document.visibilityState === 'visible') refreshSoon(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alVolver);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alVolver);
      clearInterval(red);
      if (retry) clearTimeout(retry);
      if (channel) supabase.removeChannel(channel);
      stopAuthSync();
    };
  }, [canal, restaurantId, refreshSoon, router]);
}
