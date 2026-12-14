'use client';

/* Las piezas pequeñas del módulo de servicio.
   ------------------------------------------------------------------
   Viven aquí por el mismo motivo de siempre: el chip de estado de una
   mesa lo pintan el riel, la rejilla, el plano, las pestañas de arriba
   y la paleta de comandos. Cinco copias del mismo chip es cómo se llega
   a que cuatro digan «Por cobrar» y una diga «Listo».

   Nada de esto lleva estilos en línea de color: todo sale de las clases
   `.sv-*` de globals.css, que son las que saben leer los tokens del
   sistema en tema claro y en oscuro. El prototipo del handoff traía los
   colores incrustados y en oscuro dejaba texto negro sobre negro. */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { ESTADO_LABEL, ATENCION_LABEL, type EstadoServicio, type AtencionServicio } from '@/lib/servicio/estado';

/* ── Cifras ────────────────────────────────────────────────────
   Precios, cantidades y atajos van en monoespaciada: es lo que hace
   que una columna de importes se lea como una columna y no como texto
   con números dentro. */
export function Mono({ children, size = 13, weight = 600, color, className }: {
  children: ReactNode; size?: number; weight?: number; color?: string; className?: string;
}) {
  return (
    <span
      className={className}
      style={{ fontFamily: 'var(--ui-font-mono)', fontSize: size, fontWeight: weight, color }}
    >
      {children}
    </span>
  );
}

/** El rótulo de una sección, en versalitas de 11 px. */
export function Kicker({ children, tone, rule = false, aside }: {
  children: ReactNode;
  tone?: 'warn' | 'info' | 'accent';
  /** La línea fina que cierra el rótulo hasta el borde. */
  rule?: boolean;
  aside?: ReactNode;
}) {
  return (
    <div className="sv-kicker" data-tone={tone}>
      <span>{children}</span>
      {rule && <span className="sv-rule" />}
      {aside}
    </div>
  );
}

/** El chip de estado de una mesa. El color ES el dato. */
export function ChipEstado({ estado, big = false, listo = false }: { estado: EstadoServicio; big?: boolean; listo?: boolean }) {
  /* «Listo para llevar» (MES-01): mismo chip, con el tono de «listo». */
  const paraLlevar = listo && estado === 'cocina';
  return (
    <span className="sv-chip" data-st={paraLlevar ? 'listo-pase' : estado} data-big={big ? '1' : '0'}>
      {paraLlevar ? 'Listo para llevar' : ESTADO_LABEL[estado]}
    </span>
  );
}

/**
 * «Alguien levantó la mano».
 *
 * Va ENCIMA del estado y nunca en su lugar: el color de la mesa dice en
 * qué va la comida, y esto dice que hay una persona esperando. Si una
 * cosa tapara a la otra volveríamos al problema que el diseño original
 * tenía —una mesa que pidió la cuenta se veía igual que una que no—.
 */
export function ChipMano({ atencion, corto = false }: { atencion: Exclude<AtencionServicio, null>; corto?: boolean }) {
  return (
    <span className="sv-mano">
      <Icon name={atencion === 'cuenta' ? 'receipt' : 'bellRing'} size={12} />
      {corto ? (atencion === 'cuenta' ? 'Cuenta' : 'Llaman') : ATENCION_LABEL[atencion]}
    </span>
  );
}

/** Una píldora de filtro o de categoría. */
export function Pill({ on, onClick, children, count }: {
  on: boolean; onClick: () => void; children: ReactNode; count?: number;
}) {
  return (
    <button type="button" className="sv-pill" data-on={on ? '1' : '0'} onClick={onClick} aria-pressed={on}>
      {children}
      {count != null && count > 0 && <span className="sv-pill-count">{count}</span>}
    </button>
  );
}

/** Botón fantasma de barra: buscar, modo aprendiz, cambiar de vista. */
export function Ghost({ onClick, children, icon, on, title, soloIcono = false, disabled }: {
  onClick: () => void; children?: ReactNode; icon?: IconName; on?: boolean;
  title?: string; soloIcono?: boolean; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="sv-ghost"
      data-on={on ? '1' : '0'}
      data-icon={soloIcono ? '1' : '0'}
      onClick={onClick}
      title={title}
      aria-label={soloIcono ? title : undefined}
      aria-pressed={on}
      disabled={disabled}
    >
      {icon && <Icon name={icon} size={17} />}
      {children}
    </button>
  );
}

/** La tecla de un atajo, dicha en el propio botón. */
export function Key({ children }: { children: ReactNode }) {
  return <span className="sv-kbd">{children}</span>;
}

/**
 * Cómo se llama la tecla modificadora en ESTE teclado: «⌘» en un Mac y
 * «Ctrl» en todo lo demás.
 *
 * Las pistas decían «⌘K» y «⌘⏎» en todas partes, y los locales trabajan
 * con PCs Windows: una tecla que no existe en el teclado que se tiene
 * delante no es una pista. El propio buscador del panel ya decía «Ctrl K»
 * en la misma pantalla. El servidor la deduce del navegador
 * (`teclaModPorAgente`) para que la pista salga ya escrita, y al montar se
 * confirma con la plataforma real (auditoría 12-dic, P0-5).
 */
export function useTeclaMod(inicial = 'Ctrl'): string {
  const [mod, setMod] = useState(inicial);
  useEffect(() => {
    const plataforma = (navigator as Navigator & { userAgentData?: { platform?: string } })
      .userAgentData?.platform ?? navigator.platform ?? '';
    setMod(/mac|iphone|ipad|ipod/i.test(plataforma) ? '⌘' : 'Ctrl');
  }, []);
  return mod;
}

/** «Ctrl K» / «⌘K»: con Ctrl va separado, con el símbolo va pegado. */
export function atajo(mod: string, tecla: string): string {
  return mod === '⌘' ? `⌘${tecla}` : `${mod} ${tecla}`;
}

/* ── Hojas ────────────────────────────────────────────────────── */

/**
 * El armazón de toda hoja del módulo.
 *
 * Se encarga de las tres cosas que ninguna hoja debería tener que volver
 * a escribir: Escape cierra, el toque en el velo cierra, y el foco se
 * queda dentro mientras esté abierta. La animación sube desde abajo en el
 * teléfono y aparece centrada en pantalla grande, que es lo que el
 * handoff pide.
 */
export function Hoja({ onClose, children, label }: {
  onClose: () => void; children: ReactNode; label: string;
}) {
  const panel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      /* En captura, y parando la propagación: si no, el mismo Escape lo
         atiende además el buscador de la carta (que se vacía) y la
         paleta. Una tecla, una consecuencia. */
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  /* El foco entra en la hoja al abrirse. Sin esto, quien navega con
     teclado sigue en el botón de detrás y el tabulador recorre la
     pantalla tapada. */
  useEffect(() => {
    const primero = panel.current?.querySelector<HTMLElement>(
      'input, textarea, button:not([data-noautofocus])',
    );
    // En táctil NO se enfoca un campo de texto: levantaría el teclado y
    // taparía media hoja antes de que nadie pidiera escribir nada.
    const tactil = window.matchMedia('(pointer: coarse)').matches;
    if (primero && !(tactil && /INPUT|TEXTAREA/.test(primero.tagName))) primero.focus();
  }, []);

  return (
    <div className="sv-scrim" onClick={onClose}>
      <div
        ref={panel}
        className="sv-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/** La cabecera de una hoja: título, subtítulo y la ✕. */
export function HojaHead({ title, sub, total, onClose }: {
  title: ReactNode; sub?: ReactNode; total?: ReactNode; onClose: () => void;
}) {
  return (
    <div className="sv-sheet-head">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="sv-sheet-title">{title}</div>
        {sub && <div className="sv-sheet-sub">{sub}</div>}
        {total && <div className="sv-sheet-total">{total}</div>}
      </div>
      <button type="button" className="sv-x" onClick={onClose} aria-label="Cerrar" data-noautofocus>
        <Icon name="x" size={17} />
      </button>
    </div>
  );
}

/** Un grupo de la hoja: rótulo arriba, contenido debajo. */
export function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Kicker>{label}</Kicker>
      {children}
    </div>
  );
}

/* ── El acuse de recibo ───────────────────────────────────────── */

export interface Aviso {
  text: string;
  bad?: boolean;
  /** Lo que se acaba de hacer se puede deshacer: el botón vive AQUÍ. */
  undo?: () => void;
  undoLabel?: string;
}

/**
 * El acuse de recibo de lo que se acaba de hacer.
 *
 * Reglas (auditoría de error humano, EH-03; el dueño vio en el teléfono
 * avisos a media pantalla, encima del siguiente «Servido», que no se
 * podían quitar y duraban mucho):
 *
 *   · ARRIBA en el teléfono (`arriba`), en una línea. Abajo están el pie y
 *     los botones que se usan; antes se posaba encima del pie de la
 *     comanda, que es alto, y quedaba en mitad de la pantalla.
 *   · Se QUITA tocándolo, con la × o deslizándolo hacia arriba.
 *   · 2 s si no trae nada que hacer, 4 s con «Deshacer». Los ERRORES no se
 *     van solos: son lo único que hay que leer y se quedan hasta tocarlos.
 *   · El temporizador depende SOLO del aviso. Dependía también de
 *     `onClose`, una función nueva en cada pintura del panel —y el panel se
 *     repinta con el reloj, con cada lectura de la mesa y con el tiempo
 *     real—: cada repintado volvía a empezar la cuenta y el aviso duraba
 *     lo que quisiera.
 */
export function Toast({ aviso, onClose, arriba = false }: { aviso: Aviso; onClose: () => void; arriba?: boolean }) {
  const cerrar = useRef(onClose);
  useEffect(() => { cerrar.current = onClose; }, [onClose]);

  useEffect(() => {
    if (aviso.bad) return;
    const t = setTimeout(() => cerrar.current(), aviso.undo ? 4000 : 2000);
    return () => clearTimeout(t);
  }, [aviso]);

  /* Deslizar hacia arriba (o hacia abajo, en PC) lo despide. */
  const inicio = useRef<number | null>(null);

  return (
    <div
      className="sv-toast"
      data-bad={aviso.bad ? '1' : '0'}
      data-pos={arriba ? 'arriba' : undefined}
      role={aviso.bad ? 'alert' : 'status'}
      aria-live={aviso.bad ? 'assertive' : 'polite'}
      onClick={() => cerrar.current()}
      onPointerDown={(e) => { inicio.current = e.clientY; }}
      onPointerMove={(e) => {
        if (inicio.current == null) return;
        const dy = e.clientY - inicio.current;
        if ((arriba && dy < -24) || (!arriba && dy > 24)) { inicio.current = null; cerrar.current(); }
      }}
      onPointerUp={() => { inicio.current = null; }}
    >
      <span className="sv-toast-text">{aviso.text}</span>
      {aviso.undo && (
        <button
          type="button"
          className="sv-toast-undo"
          onClick={(e) => { e.stopPropagation(); aviso.undo?.(); cerrar.current(); }}
        >
          {aviso.undoLabel ?? 'Deshacer'}
        </button>
      )}
      <button type="button" className="sv-toast-x" aria-label="Cerrar aviso"
        onClick={(e) => { e.stopPropagation(); cerrar.current(); }}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}

/* ── El reloj del salón ───────────────────────────────────────── */

/**
 * `Date.now()` que empieza en `null`.
 *
 * Los minutos de una mesa dependen de la hora del cliente. Si el primer
 * render los pintara, el HTML del servidor y el del navegador no
 * coincidirían y React se quejaría. Arranca en null —sin relojes— y
 * entra en cuanto el componente vive.
 */
export function useReloj(cadaMs = 30_000, inicial: number | null = null): number | null {
  /* Con `inicial` (la hora del servidor) los tiempos ya salen en el primer
     pintado en vez de aparecer después (auditoría 12-dic, P0-5). */
  const [now, setNow] = useState<number | null>(inicial);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), cadaMs);
    return () => clearInterval(id);
  }, [cadaMs]);
  return now;
}
