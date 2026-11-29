'use client';

/* FAB compacto "Llamar al mesero". Solo se renderiza (lo decide menu-client)
   cuando el módulo está activo Y el comensal escaneó el QR de su mesa.
   Lee la mesa desde el helper table-session y envía la llamada. */

import { useEffect, useState, useTransition } from 'react';
import { Icon } from '@/components/icons-carta';
import { callWaiter, estadoDeLlamada, type CallReason } from '@/lib/actions/waiter-call';
import { getScannedTable, watchScannedTable } from '@/lib/table-session';
import navStyles from './bottom-nav.module.css';

/* 'sent' = avisamos, nadie la atendió todavía; 'coming' = el mesero tocó
   «Atender» (auditoría 28-nov, P0-04: antes decía «Ya viene» al instante). */
type Status = 'idle' | 'sending' | 'sent' | 'coming' | 'error';

/** Cada cuánto pregunta si ya la atendieron. */
const SONDEO_MS = 5_000;
/** Sin respuesta en este tiempo, se puede volver a avisar. */
const REAVISAR_MS = 3 * 60_000;

export default function WaiterCallButton({
  restaurantId,
  raised = false,
  enBarra = false,
}: {
  restaurantId: string;
  /** Elevar el FAB por encima de la barra del carrito cuando hay pedidos. */
  raised?: boolean;
  /** Como una sección más de la barra de abajo, no flotando (CV-14). */
  enBarra?: boolean;
}) {
  const [tableNumber, setTableNumber] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [isPending, startTransition] = useTransition();
  /* Un solo botón que ofrece las dos cosas. Llamar al mesero y pedir la
     cuenta son necesidades distintas —la segunda es la que libera la mesa,
     y por eso el salón la trata aparte— pero no merecen dos botones
     flotantes peleando por la misma esquina. */
  const [open, setOpen] = useState(false);
  const [sentReason, setSentReason] = useState<CallReason>('call');
  const [callId, setCallId] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [puedeReavisar, setPuedeReavisar] = useState(false);

  useEffect(() => {
    setTableNumber(getScannedTable(restaurantId));
    // Re-valida el TTL al volver a primer plano / al vencer: el número de
    // mesa no debe quedarse pegado en una PWA que estuvo dormida horas.
    return watchScannedTable(restaurantId, setTableNumber);
  }, [restaurantId]);

  // El error y el «Ya viene» se ven un momento y vuelven a 'idle'.
  useEffect(() => {
    if (status === 'coming' || status === 'error') {
      const t = setTimeout(() => setStatus('idle'), status === 'coming' ? 8000 : 3500);
      return () => clearTimeout(t);
    }
  }, [status]);

  /* Mientras nadie la atiende: preguntar cada pocos segundos. Si pasa mucho
     tiempo sin respuesta, el botón deja volver a avisar. */
  useEffect(() => {
    if (status !== 'sent') return;
    if (!callId) {
      // Sin id (versión vieja del servidor): no hay a quién preguntar.
      const t = setTimeout(() => setStatus('idle'), 6000);
      return () => clearTimeout(t);
    }
    let vivo = true;
    const tick = async () => {
      if (document.visibilityState === 'hidden') return;
      const e = await estadoDeLlamada(restaurantId, callId).catch(() => 'pendiente' as const);
      if (!vivo) return;
      if (e === 'atendida') { setStatus('coming'); setCallId(null); }
      else if (e === 'vencida') { setStatus('idle'); setCallId(null); }
      else if (Date.now() - sentAt > REAVISAR_MS) setPuedeReavisar(true);
    };
    const id = setInterval(tick, SONDEO_MS);
    return () => { vivo = false; clearInterval(id); };
  }, [status, callId, restaurantId, sentAt]);

  function handleCall(reason: CallReason) {
    if (status === 'sending' || isPending) return;
    if (status === 'sent' && !puedeReavisar) return;
    setOpen(false);
    setSentReason(reason);
    setStatus('sending');
    setPuedeReavisar(false);
    startTransition(async () => {
      const res = await callWaiter(restaurantId, tableNumber, reason);
      if (!res.ok) { setStatus('error'); return; }
      setCallId(res.callId ?? null);
      setSentAt(Date.now());
      setStatus('sent');
    });
  }

  const sending = status === 'sending' || isPending;
  const coming = status === 'coming';
  const reavisar = status === 'sent' && puedeReavisar;
  /* Avisado y esperando: no se vuelve a tocar hasta que lo atiendan (o hasta
     que pase un buen rato sin respuesta). */
  const done = coming || (status === 'sent' && !puedeReavisar);
  const failed = status === 'error';

  const label =
    sending ? 'Avisando…' :
    coming  ? (sentReason === 'bill' ? '¡Ya viene con la cuenta!' : '¡El mesero ya viene!') :
    reavisar ? 'Volver a avisar' :
    status === 'sent' ? (sentReason === 'bill' ? 'Avisamos: pediste la cuenta' : 'Avisamos al mesero') :
    failed  ? 'Reintentar' :
              'Llamar al mesero';

  const bg =
    coming ? 'var(--c-ok-bg)' :
    failed ? 'var(--c-danger-bg)' :
             'var(--surface-2, rgba(22,22,24,0.94))';
  const borderColor =
    coming ? 'var(--c-ok-line)' :
    failed ? 'var(--c-danger-line)' :
             'var(--u-hair-2)';
  const color =
    coming ? 'var(--c-ok)' :
    failed ? 'var(--c-danger)' :
             'var(--u-text)';
  const iconName = coming ? 'check' : failed ? 'x' : 'bell';

  /* Ancla común del FAB y de las dos opciones: el canto derecho de la
     CARTA, no el de la ventana (mismo criterio que active-order-chip.tsx). */
  const right = 'max(16px, calc(50% - var(--menu-max, 460px) / 2 + var(--menu-pad, 16px)))';
  const base = raised ? 160 : 92;
  /* En la barra, las opciones salen justo encima de ella. */
  const baseOpciones = enBarra ? 'calc(var(--m-nav-h) + env(safe-area-inset-bottom, 0px) + 4px)' : `${base}px`;

  function choice(reason: CallReason, icon: string, text: string, sobre: number) {
    const bottom = `calc(${baseOpciones} + ${sobre}px)`;
    return (
      <button
        type="button"
        onClick={() => handleCall(reason)}
        className="press glass-solid anim-slide-up"
        style={{
          position: 'fixed', right, bottom, zIndex: 61,
          display: 'inline-flex', alignItems: 'center', gap: 8,
          height: 46, padding: '0 16px',
          borderRadius: 'var(--m-r-pill)',
          border: '1px solid var(--u-hair-2)',
          background: 'var(--surface-2, rgba(22,22,24,0.94))',
          color: 'var(--u-text)',
          fontSize: 'var(--m-fs-sm)', fontWeight: 600, cursor: 'pointer',
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          maxWidth: 'calc(100vw - 32px)',
        }}
      >
        <Icon name={icon} size={18} />
        <span style={{ whiteSpace: 'nowrap' }}>{text}</span>
      </button>
    );
  }

  return (
    <>
      {/* Al tocar el botón se abren las dos opciones; tocar fuera las cierra. */}
      {open && !sending && !done && (
        <>
          <div
            onClick={() => setOpen(false)}
            style={{ position: 'fixed', inset: 0, zIndex: 59 }}
            aria-hidden="true"
          />
          {choice('bill', 'wallet', 'La cuenta, por favor', enBarra ? 56 : 112)}
          {choice('call', 'bell', 'Necesito algo', enBarra ? 0 : 56)}
        </>
      )}
      {enBarra ? (
        <button
          type="button"
          className={navStyles.item}
          onClick={() => {
            if (sending || done) return;
            if (failed || reavisar) { handleCall(sentReason); return; }
            setOpen((v) => !v);
          }}
          aria-disabled={sending || done}
          aria-expanded={open}
          aria-label={tableNumber ? `${label} · mesa ${tableNumber}` : label}
          style={{ color: coming ? 'var(--c-ok)' : failed ? 'var(--c-danger)' : undefined }}
        >
          <span className={navStyles.mark}><Icon name={open && !sending && !done ? 'x' : iconName} size={20} /></span>
          <span className={navStyles.label}>{sending ? 'Avisando…' : coming ? 'Ya viene' : reavisar ? 'Otra vez' : status === 'sent' ? 'Avisado' : failed ? 'Reintentar' : 'Mesero'}</span>
          <span className="sr-only" role="status">{done ? label : ''}</span>
        </button>
      ) : (
      <button
        type="button"
        onClick={() => {
          if (sending || done) return;
          if (failed || reavisar) { handleCall(sentReason); return; }
          setOpen((v) => !v);
        }}
        disabled={sending || done}
        aria-expanded={open}
        // El nombre sigue al estado, como en la barra: antes se anunciaba siempre
        // «Llamar al mesero» aunque dijera «Avisamos al mesero» (P0-04).
        aria-label={tableNumber ? `${label} · mesa ${tableNumber}` : label}
        className="press glass-solid"
        style={{
          position: 'fixed',
          right,
          bottom: base,
          zIndex: 60,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          height: 46,
          padding: '0 16px',
          borderRadius: 'var(--m-r-pill)',
          border: `1px solid ${borderColor}`,
          background: bg,
          color,
          fontSize: 'var(--m-fs-sm)',
          fontWeight: 600,
          cursor: sending || done ? 'default' : 'pointer',
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          transition: 'background 220ms, border-color 220ms, color 220ms, bottom 220ms',
          opacity: sending ? 0.85 : 1,
          maxWidth: 'calc(100vw - 32px)',
        }}
      >
        <Icon name={open && !sending && !done ? 'x' : iconName} size={18} />
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {open && !sending && !done ? 'Cerrar' : label}
        </span>
      </button>
      )}
    </>
  );
}
