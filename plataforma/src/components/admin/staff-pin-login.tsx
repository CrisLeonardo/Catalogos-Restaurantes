'use client';

/* Entrar con PIN. Tres maneras de decir quién eres, según el aparato:
     · en los del local, tocas tu nombre («¿Quién eres?»);
     · en tu teléfono, ya te conoce: «Hola, Carlos» y solo el PIN;
     · en uno nuevo, escribes tu nombre una vez.
   Al 4.º dígito se envía solo. verifyStaffPin deja una sesión REAL de
   Supabase (no una identidad paralela) y devuelve la URL de destino; la
   navegación la hace ESTE componente con `window.location.assign` — no un
   `redirect()` del servidor, que se resuelve por dentro sin pasar por
   proxy.ts cuando el destino comparte host con esta pantalla (ver la nota en
   lib/actions/mi-cuenta.ts).

   Fallback offline (hub local, agente-impresion): si el envío falla por
   conectividad, se valida el PIN directo contra el hub para identificar al
   operador — pero el hub NO puede abrir una sesión de Supabase (imposible
   sin internet). En ese caso solo se avisa y se reintenta solo en cuanto
   vuelva la señal (evento 'online'), completando el login real entonces. */

import { useEffect, useRef, useState, useTransition } from 'react';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { listStaffForPin, verifyStaffPin, modoDePin, type PinStaffMember } from '@/lib/actions/staff-pin';
import { describeThisDevice } from '@/lib/device-id';
import { tryHubPinStaffList, tryHubPinVerify } from '@/lib/hub-fallback';
import { primerNombre } from '@/lib/personal-acceso';
import { PIN_LENGTH } from '@/lib/staff-pin-constants';
import s from './staff-pin-login.module.css';

interface Props {
  restaurantId: string;
  /** ¿Es un aparato del local? Solo en ellos se enseñan los nombres. */
  enElLocal: boolean;
  /** De quién es este teléfono: se salta el «¿Quién eres?». */
  persona?: PinStaffMember | null;
  /** «No soy Carlos»: quien lo dibuja vuelve a enseñar las otras formas de entrar. */
  onOtraPersona?: () => void;
  hubUrl?: string | null;
  hubToken?: string | null;
}

export default function StaffPinLogin({ restaurantId, enElLocal, persona = null, onOtraPersona, hubUrl = null, hubToken = null }: Props) {
  const [members, setMembers] = useState<PinStaffMember[] | null>(enElLocal ? null : []);
  /** Lista vacía porque este aparato no está autorizado, no porque falte personal. */
  const [deviceBlocked, setDeviceBlocked] = useState(false);
  /* Fuera de los aparatos del local no se enseña la lista (auditoría
     26-nov, hallazgo 6): se escribe el nombre. */
  const [porNombre, setPorNombre] = useState(!enElLocal);
  const [nombre, setNombre] = useState('');
  const [delLocal, setDelLocal] = useState(false);
  const [verTodos, setVerTodos] = useState(false);
  const [selected, setSelected] = useState<PinStaffMember | null>(persona);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [waitingForReconnect, setWaitingForReconnect] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [entrando, setEntrando] = useState(false);
  const pendingPinRef = useRef<string | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const ocupado = isPending || entrando;

  useEffect(() => {
    if (!enElLocal) return;
    let cancelled = false;
    listStaffForPin(restaurantId)
      .then(async (m) => {
        // Una lista vacía tiene dos causas muy distintas y el mensaje cambia:
        // no hay nadie con PIN, o este aparato no enseña los nombres.
        if (m.length === 0) {
          try {
            const modo = await modoDePin(restaurantId);
            if (!cancelled) { setDeviceBlocked(modo === 'bloqueado'); setPorNombre(modo === 'nombre'); }
          } catch {
            /* sin respuesta → se deja el mensaje genérico */
          }
        }
        if (!cancelled) setMembers(m);
      })
      .catch(async () => {
        if (cancelled) return;
        if (hubUrl) {
          const staff = await tryHubPinStaffList(hubUrl, hubToken);
          if (!cancelled) setMembers((staff ?? []).map((p) => ({ id: p.profileId, full_name: p.fullName })));
        } else if (!cancelled) {
          setMembers([]);
        }
      });
    return () => { cancelled = true; };
  }, [restaurantId, enElLocal, hubUrl, hubToken]);

  // Se identificó al operador vía hub mientras no había señal: en cuanto
  // vuelva, se reintenta el mismo PIN por el camino real (abre la sesión).
  useEffect(() => {
    if (!waitingForReconnect) return;
    function onOnline() {
      const p = pendingPinRef.current;
      if (p) submit(p);
    }
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingForReconnect]);

  // En la PC de caja el PIN también se teclea.
  useEffect(() => {
    if (!selected || waitingForReconnect) return;
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (/^\d$/.test(e.key)) { e.preventDefault(); pressDigit(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); backspace(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // El nombre que se tocó desaparece: el foco sigue a la pantalla nueva.
  const quien = selected ? `${selected.id}|${selected.full_name}` : null;
  const antes = useRef(quien);
  useEffect(() => {
    if (antes.current === quien) return;
    antes.current = quien;
    tituloRef.current?.focus();
  }, [quien]);

  function submit(fullPin: string) {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.set('restaurantId', restaurantId);
        if (selected.id) fd.set('profileId', selected.id);
        else fd.set('nombre', selected.full_name ?? '');
        fd.set('pin', fullPin);
        if (delLocal && !selected.id) {
          fd.set('delLocal', '1');
          fd.set('aparato', describeThisDevice());
        }
        const result = await verifyStaffPin(null, fd);
        if (result && 'error' in result) {
          setError(result.error);
          setPin('');
        } else if (result && 'url' in result) {
          // Navegación de DOCUMENTO, no un `redirect()` del servidor: mismo
          // motivo que `enterRestaurant` (lib/actions/mi-cuenta.ts) — el
          // destino comparte host con esta pantalla.
          setEntrando(true);
          window.location.assign(result.url);
          return;
        }
        setWaitingForReconnect(false);
        pendingPinRef.current = null;
      } catch {
        // Fallo de red de verdad (no un PIN incorrecto): intentar identificar
        // contra el hub local, si hay uno vinculado a este restaurante.
        if (!hubUrl || !selected.id) {
          setError('Sin conexión. Inténtalo de nuevo.');
          setPin('');
          return;
        }
        const hubResult = await tryHubPinVerify(hubUrl, hubToken, selected.id, fullPin);
        if (!hubResult.ok) {
          setError(hubResult.error);
          setPin('');
          return;
        }
        pendingPinRef.current = fullPin;
        setWaitingForReconnect(true);
      }
    });
  }

  function pressDigit(d: string) {
    if (ocupado || pin.length >= PIN_LENGTH) return;
    const next = pin + d;
    setError(null);
    setPin(next);
    if (next.length === PIN_LENGTH) submit(next);
  }

  function backspace() {
    if (ocupado) return;
    setError(null);
    setPin((p) => p.slice(0, -1));
  }

  function otraPersona() {
    setSelected(null);
    setPin('');
    setError(null);
    setWaitingForReconnect(false);
    pendingPinRef.current = null;
    onOtraPersona?.();
  }

  if (!selected) {
    if (members === null) return <p className={s.texto} role="status">Cargando…</p>;

    if (members.length === 0 && porNombre) {
      return (
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault();
            const limpio = nombre.trim();
            if (limpio.length >= 2) { setError(null); setSelected({ id: '', full_name: limpio }); }
          }}
        >
          <label className={s.campo}>
            Tu nombre
            <input
              className="adm-field adm-field-lg" value={nombre} onChange={(e) => setNombre(e.target.value)}
              autoComplete="name" autoCapitalize="words" maxLength={80} placeholder="Ej. Carlos Méndez" enterKeyHint="next"
            />
          </label>
          <label className={s.casilla}>
            <input type="checkbox" checked={delLocal} onChange={(e) => setDelLocal(e.target.checked)} />
            <span>
              Es la tablet o la PC del local
              <small>Desde ahora enseñará los nombres del equipo. En tu teléfono, déjalo sin marcar.</small>
            </span>
          </label>
          <Button type="submit" size="action" className="w-full" disabled={nombre.trim().length < 2}>
            Seguir con mi PIN
          </Button>
        </form>
      );
    }

    if (members.length === 0) {
      return (
        <p className={s.texto}>
          {deviceBlocked
            ? 'En este restaurante el PIN solo funciona en los aparatos del local. Entra con tu correo, o pídele al dueño que autorice este en Personal › Dispositivos del local.'
            : 'Todavía no hay nadie con PIN. El dueño lo crea en Personal al agregar a cada quien.'}
        </p>
      );
    }

    // En la tablet de Cocina, primero los de cocina; los demás, a un toque.
    const deAqui = members.filter((m) => m.aqui !== false);
    const hayMas = deAqui.length > 0 && deAqui.length < members.length;
    const visibles = hayMas && !verTodos ? deAqui : members;
    return (
      <div role="group" aria-labelledby="quien-eres" data-nombres="">
        <h2 id="quien-eres" className={s.titulo} ref={tituloRef} tabIndex={-1}>¿Quién eres?</h2>
        <div className={s.nombres}>
          {visibles.map((m) => (
            <button key={m.id} type="button" className={s.nombre} onClick={() => setSelected(m)}>
              <b>{m.full_name || 'Sin nombre'}</b>
              {m.puesto && <span>{m.puesto}</span>}
            </button>
          ))}
        </div>
        {hayMas && (
          <button type="button" className={s.enlace} aria-expanded={verTodos} onClick={() => setVerTodos((v) => !v)}>
            {verTodos ? 'Ver menos' : `No estoy aquí: ver a todo el equipo (${members.length})`}
          </button>
        )}
      </div>
    );
  }

  const corto = primerNombre(selected.full_name);

  if (waitingForReconnect) {
    return (
      <div className={s.pin}>
        <Icon name="alertCircle" size={24} style={{ color: 'var(--c-warn)', marginBottom: 10 }} />
        <h2 className={s.titulo} ref={tituloRef} tabIndex={-1}>{corto || 'Identificado'}, estamos sin conexión</h2>
        <p className={s.texto} style={{ marginTop: 6 }} role="status">
          Tu PIN es correcto, pero hace falta señal para entrar. Se completará solo en cuanto vuelva la conexión.
        </p>
        <button type="button" className={s.enlace} onClick={otraPersona}>Volver</button>
      </div>
    );
  }

  return (
    <div className={s.pin}>
      <h2 className={s.titulo} ref={tituloRef} tabIndex={-1}>{corto ? `Hola, ${corto}` : 'Hola'}</h2>
      <div className={s.puntos} aria-hidden="true">
        {Array.from({ length: PIN_LENGTH }, (_, i) => <i key={i} data-on={i < pin.length ? '' : undefined} />)}
      </div>
      <p className={s.aviso} role="status" data-error={error ? '' : undefined}>
        {error
          ? <>{error}{/incorrecto/.test(error) && <><br />Si lo olvidaste, pide uno nuevo a tu encargado.</>}</>
          : ocupado ? 'Entrando…' : `Marca tu PIN de ${PIN_LENGTH} dígitos.`}
      </p>

      <div className={s.teclas}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className={s.tecla} disabled={ocupado} onClick={() => pressDigit(d)}>{d}</button>
        ))}
        <span />
        <button type="button" className={s.tecla} disabled={ocupado} onClick={() => pressDigit('0')}>0</button>
        <button type="button" className={s.tecla} disabled={ocupado} onClick={backspace} aria-label="Borrar">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" />
          </svg>
        </button>
      </div>

      <button type="button" className={s.enlace} onClick={otraPersona} disabled={ocupado}>
        {corto ? `No soy ${corto}` : 'Volver'}
      </button>
    </div>
  );
}
