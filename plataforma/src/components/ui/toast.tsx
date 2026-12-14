'use client';

import * as React from 'react';
import { Toast as BaseToast } from '@base-ui/react/toast';

import { cn } from '@/lib/utils';
import { Icon } from '@/components/icons';
import { AvisoFila, avisoClases, type TonoAviso } from '@/components/ui/aviso-flotante';

/* `useToastManager` solo se re-exporta como tipo en el índice del paquete
   (bug/particularidad de sus .d.ts) — el valor en runtime sí vive en el
   namespace `Toast`, así que se toma de ahí en vez de un named import. */
const useToastManager = BaseToast.useToastManager;

/**
 * Sistema de notificaciones (Base UI Toast) — reemplaza los toasts locales
 * ad-hoc (useState + setTimeout, reimplementados por componente, ej.
 * orders-panel.tsx) por uno solo, reutilizable en todo el panel.
 *
 * Uso:
 *   <ToastProvider><...admin shell...><Toaster /></ToastProvider>
 *   const { add } = useToastManager();
 *   add({ title: 'Guardado', type: 'success' });
 */
const ToastProvider = BaseToast.Provider;

/* Mismo aviso que `components/ui/aviso-flotante.tsx` (maqueta aprobada
   2026-12-14): superficie invertida y sólida, abajo al centro, ícono que
   dice el tipo y «Deshacer» con borde. Los tipos de Base UI se traducen
   a los tres tonos del aviso. */
const TONO: Record<string, TonoAviso> = { success: 'ok', error: 'error', warning: 'error', info: 'info' };

function ToastList() {
  const { toasts } = useToastManager();
  return toasts.map((toast) => {
    const tono = TONO[toast.type ?? 'info'] ?? 'info';
    return (
      <BaseToast.Root
        key={toast.id}
        toast={toast}
        data-slot="toast"
        className={cn(
          avisoClases.aviso,
          /* La entrada la lleva Base UI (data-starting-style); la animación
             propia del aviso se apaga aquí o se quedaba en su primer cuadro. */
          '[animation-name:none] transition-all',
          'data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0',
          'data-[ending-style]:opacity-0',
          'data-[swipe-direction=down]:data-[ending-style]:translate-y-full',
          'data-[swipe-direction=right]:data-[ending-style]:translate-x-full',
          'data-[swipe-direction=left]:data-[ending-style]:-translate-x-full'
        )}
      >
        <AvisoFila
          tono={tono}
          crudo
          titulo={<BaseToast.Title className={avisoClases.titulo} />}
          detalle={toast.description ? <BaseToast.Description className={avisoClases.detalle} /> : undefined}
          /* Acción del aviso — hoy siempre "Deshacer". Es la pieza que permite
             dejar de preguntar "¿estás seguro?" antes de cada cosa: la acción
             se hace y se puede revertir mientras el aviso sigue en pantalla.
             Solo se pinta si quien lanzó el toast pasó `actionProps`. */
          accion={toast.actionProps ? <BaseToast.Action className={avisoClases.accion} /> : undefined}
          cerrar={toast.actionProps ? undefined : (
            <BaseToast.Close className={avisoClases.cerrar} aria-label="Cerrar notificación">
              <Icon name="x" size={18} />
            </BaseToast.Close>
          )}
        />
      </BaseToast.Root>
    );
  });
}

/** Monta esto una sola vez dentro del `<ToastProvider>` (p. ej. en el shell del admin). */
function Toaster() {
  return (
    <BaseToast.Portal>
      {/* Por encima de la barra de abajo del panel (auditoría 28-nov, AGOT-01)
          y, en el teléfono, del círculo de «Tomar pedido». */}
      <BaseToast.Viewport className={cn(avisoClases.capa, 'outline-none')}>
        <ToastList />
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
}

export { ToastProvider, Toaster, useToastManager };
