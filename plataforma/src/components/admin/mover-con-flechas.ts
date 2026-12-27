import type { KeyboardEvent } from 'react';

/** Flechas para moverse dentro de un grupo de opciones (radiogroup). */
export function moverConFlechas(e: KeyboardEvent<HTMLDivElement>) {
  const claves = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
  if (!claves.includes(e.key)) return;
  const opciones = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)')];
  const i = opciones.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const paso = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
  const sig = opciones[(i + paso + opciones.length) % opciones.length];
  sig.focus();
  sig.click();
}
