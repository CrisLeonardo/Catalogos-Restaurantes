'use client';

import { CodigosQR, type CodigosQRProps } from './codigos-qr';
import s from './qr.module.css';

/** El taller de códigos solo con las mesas, fuera de Atrae clientes. */
export function CodigosMesas(p: Omit<CodigosQRProps, 'soloMesas' | 'onListo'>) {
  return <div className={s.qr}><CodigosQR {...p} soloMesas /></div>;
}
