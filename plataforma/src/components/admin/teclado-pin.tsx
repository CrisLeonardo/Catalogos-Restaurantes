'use client';

/* Los puntos y las teclas del PIN: los mismos al entrar, al desbloquear y al
   elegirlo en Ajustes. */

import { PIN_LENGTH } from '@/lib/staff-pin-constants';
import s from './staff-pin-login.module.css';

export function PuntosPin({ escritos }: { escritos: number }) {
  return (
    <div className={s.puntos} aria-hidden="true">
      {Array.from({ length: PIN_LENGTH }, (_, i) => <i key={i} data-on={i < escritos ? '' : undefined} />)}
    </div>
  );
}

export function TecladoPin({ onDigito, onBorrar, ocupado = false }: {
  onDigito: (d: string) => void;
  onBorrar: () => void;
  ocupado?: boolean;
}) {
  return (
    <div className={s.teclas}>
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} type="button" className={s.tecla} disabled={ocupado} onClick={() => onDigito(d)}>{d}</button>
      ))}
      <span />
      <button type="button" className={s.tecla} disabled={ocupado} onClick={() => onDigito('0')}>0</button>
      <button type="button" className={s.tecla} disabled={ocupado} onClick={onBorrar} aria-label="Borrar">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" />
        </svg>
      </button>
    </div>
  );
}
