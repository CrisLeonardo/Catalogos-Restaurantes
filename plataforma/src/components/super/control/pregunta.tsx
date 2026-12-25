'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import s from './control.module.css';

/** Una pregunta corta encima de la pantalla, con sus respuestas a la vista.
 *  `si` es el botón que la contesta: va junto a «Cancelar». */
export default function Pregunta({ titulo, texto, si, alCerrar, children }: { titulo: string; texto?: ReactNode; si?: ReactNode; alCerrar: () => void; children?: ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titular = useId();
  useEffect(() => {
    const d = dialogo.current;
    const antes = document.activeElement;
    d?.showModal();
    return () => { d?.close(); if (antes instanceof HTMLElement && antes.isConnected) antes.focus({ preventScroll: true }); };
  }, []);
  return (
    <dialog
      ref={dialogo} className={s.pregunta} aria-labelledby={titular}
      onCancel={(e) => { e.preventDefault(); alCerrar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) alCerrar(); }}
    >
      <h2 id={titular} tabIndex={-1} autoFocus>{titulo}</h2>
      {texto && <p>{texto}</p>}
      {children}
      <div className={s.pie}><button type="button" className={s.boton} onClick={alCerrar}>Cancelar</button>{si}</div>
    </dialog>
  );
}
