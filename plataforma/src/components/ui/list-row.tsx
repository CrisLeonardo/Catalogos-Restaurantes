'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

const CON_LO_SUYO = 'button, a, input, select, textarea, label, [role="switch"], [role="radio"], [contenteditable]';

/** Fila de una `List`. Si lleva un solo interruptor, tocar en cualquier parte
 *  lo mueve: la fila entera es el botón. Lo que ya responde al toque (otro
 *  botón, un campo) sigue haciendo lo suyo, y el teclado y el lector de
 *  pantalla siguen viendo un único interruptor. */
export function ListRow({ className, onClick, ...props }: React.ComponentProps<'div'>) {
  function tocar(e: React.MouseEvent<HTMLDivElement>) {
    onClick?.(e);
    if (e.defaultPrevented || !(e.target instanceof Element) || !e.currentTarget.contains(e.target)) return;
    if (e.target.closest(CON_LO_SUYO) || window.getSelection()?.toString()) return;
    const interruptores = e.currentTarget.querySelectorAll<HTMLElement>('[role="switch"]');
    if (interruptores.length === 1) interruptores[0].click();
  }
  return (
    <div
      data-slot="list-row"
      className={cn('flex w-full items-center gap-3.5 px-4 py-3.5 text-left min-h-11 has-[[role=switch]:not([data-disabled])]:cursor-pointer', className)}
      onClick={tocar}
      {...props}
    />
  );
}
