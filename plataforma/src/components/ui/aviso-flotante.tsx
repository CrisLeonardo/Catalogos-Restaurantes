'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '@/components/icons';
import styles from './aviso-flotante.module.css';

/**
 * Aviso flotante de Leogin: el que sale abajo tras una acción («Mesa 1 ·
 * parte lista · Deshacer»). Maqueta aprobada el 2026-12-14
 * (docs/diseno/MAQUETA_NEUTRO_AVISO_BARRA_2026-12-14.html).
 *
 * - Uno a la vez: quien lo usa guarda UN aviso y lo reemplaza.
 * - Hecho e información se cierran solos (6 s con acción, 4 s sin ella);
 *   el error se queda hasta cerrarlo. Se pausa con el puntero o el foco.
 * - El de «Deshacer» no lleva ×: así el texto cabe en un renglón. Se cierra
 *   solo, con Esc o deslizándolo hacia abajo.
 * - `fijo`: el que espera una respuesta (Cocina, «Recibida»). No lo cierran
 *   ni Esc ni el deslizamiento: callarlo sin querer sería perder el aviso.
 * - Va en un portal a <body>: dentro de una vista con `transform` el
 *   `position: fixed` se medía contra la vista y salía a media pantalla.
 */

export type TonoAviso = 'ok' | 'info' | 'error';

export type AvisoFlotanteProps = {
  tono?: TonoAviso;
  titulo: string;
  detalle?: string;
  accion?: { etiqueta: string; onClick: () => void; deshabilitada?: boolean };
  onCerrar: () => void;
  /** Milisegundos antes de cerrarse solo. `0` = no se cierra solo. */
  duracion?: number;
  /** Solo se cierra con su botón. */
  fijo?: boolean;
};

const ICONO: Record<TonoAviso, string> = { ok: 'check', info: 'bell', error: 'alertCircle' };

export function duracionAviso(tono: TonoAviso, conAccion: boolean): number {
  if (tono === 'error') return 0;
  return conAccion ? 6000 : 4000;
}

/** Presentación pura (sin portal ni temporizador). La comparten este aviso y
 *  el Toaster de Base UI (`components/ui/toast.tsx`), que pasa su propio
 *  título y detalle ya armados (`crudo`). */
export function AvisoFila({
  tono = 'ok',
  titulo,
  detalle,
  accion,
  cerrar,
  crudo = false,
}: {
  tono?: TonoAviso;
  titulo: React.ReactNode;
  detalle?: React.ReactNode;
  accion?: React.ReactNode;
  cerrar?: React.ReactNode;
  /** Título y detalle llegan como piezas propias: no se envuelven. */
  crudo?: boolean;
}) {
  return (
    <div className={styles.fila}>
      <span className={styles.icono} data-tono={tono} aria-hidden>
        <Icon name={ICONO[tono]} size={16} strokeWidth={2.4} />
      </span>
      <span className={styles.texto}>
        {crudo ? titulo : <span className={styles.titulo}>{titulo}</span>}
        {detalle != null && detalle !== '' && (crudo ? detalle : <span className={styles.detalle}>{detalle}</span>)}
      </span>
      {accion}
      {cerrar}
    </div>
  );
}

export const avisoClases = styles;

export function AvisoFlotante({ tono = 'ok', titulo, detalle, accion, onCerrar, duracion, fijo = false }: AvisoFlotanteProps) {
  const [montado, setMontado] = React.useState(false);
  const [pausa, setPausa] = React.useState(false);
  const [arrastre, setArrastre] = React.useState(0);
  const inicio = React.useRef<number | null>(null);
  const restante = React.useRef(0);
  const cerrarRef = React.useRef(onCerrar);
  React.useEffect(() => { cerrarRef.current = onCerrar; }, [onCerrar]);

  const total = duracion ?? duracionAviso(tono, !!accion);
  // Cada aviso nuevo (otro título u otro tono) empieza su cuenta de cero.
  const clave = `${tono}|${titulo}|${detalle ?? ''}`;

  React.useEffect(() => { setMontado(true); }, []);
  React.useEffect(() => { restante.current = total; setPausa(false); }, [clave, total]);

  React.useEffect(() => {
    if (!total || pausa) return;
    inicio.current = Date.now();
    const id = window.setTimeout(() => cerrarRef.current(), restante.current);
    return () => {
      window.clearTimeout(id);
      if (inicio.current != null) restante.current = Math.max(0, restante.current - (Date.now() - inicio.current));
    };
  }, [clave, total, pausa]);

  React.useEffect(() => {
    if (fijo) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrarRef.current(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [fijo]);

  // Deslizar hacia abajo para cerrar (teléfono).
  const desde = React.useRef<number | null>(null);
  const alBajar = (e: React.PointerEvent) => {
    if (fijo || e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button')) return;
    desde.current = e.clientY;
    setPausa(true);
  };
  const alMover = (e: React.PointerEvent) => {
    if (desde.current == null) return;
    setArrastre(Math.max(0, e.clientY - desde.current));
  };
  const alSoltar = () => {
    if (desde.current == null) return;
    desde.current = null;
    if (arrastre > 40) cerrarRef.current();
    else { setArrastre(0); setPausa(false); }
  };

  if (!montado) return null;
  return createPortal(
    <div className={styles.capa}>
      <div
        key={clave}
        className={styles.aviso}
        role={tono === 'error' ? 'alert' : 'status'}
        aria-live={tono === 'error' ? 'assertive' : 'polite'}
        data-pausa={pausa ? '1' : undefined}
        style={arrastre ? { transform: `translateY(${arrastre}px)`, opacity: Math.max(0.3, 1 - arrastre / 120), transition: 'none' } : undefined}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPausa(true); }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPausa(false); }}
        onFocus={() => setPausa(true)}
        onBlur={() => setPausa(false)}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
      >
        <AvisoFila
          tono={tono}
          titulo={titulo}
          detalle={detalle}
          accion={accion && (
            <button type="button" className={styles.accion} disabled={accion.deshabilitada} onClick={accion.onClick}>
              {accion.etiqueta}
            </button>
          )}
          cerrar={!accion && (
            <button type="button" className={styles.cerrar} onClick={() => cerrarRef.current()} aria-label="Cerrar aviso">
              <Icon name="x" size={18} />
            </button>
          )}
        />
        {total > 0 && <div className={styles.barra} style={{ animationDuration: `${total}ms` }} aria-hidden />}
      </div>
    </div>,
    document.body,
  );
}
