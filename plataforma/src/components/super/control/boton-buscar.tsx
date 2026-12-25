'use client';

import { Icon } from '@/components/icons';
import s from './control.module.css';

export const ABRIR_BUSCADOR = 'leogin:buscar';

/** En el teléfono la barra lateral no se ve: la lupa va en la cabecera. */
export default function BotonBuscar() {
  return (
    <button
      type="button" className={`${s.boton} ${s.icono} ${s.soloTel}`} aria-label="Buscar"
      onClick={() => window.dispatchEvent(new Event(ABRIR_BUSCADOR))}
    >
      <Icon name="search" size={20} strokeWidth={1.5} />
    </button>
  );
}
