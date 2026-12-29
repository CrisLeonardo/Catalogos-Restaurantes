'use client';

/* Ajustes › El equipo › Bloqueo de pantalla. Vale solo para este aparato.
   Maqueta: docs/diseno/MAQUETA_BLOQUEO_CON_PIN_2026-12-28.html */

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/icons';
import { PuntosPin, TecladoPin } from '@/components/admin/teclado-pin';
import { Button } from '@/components/ui/button';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { ListButton, ListText } from '@/components/ui/list';
import { guardarBloqueo } from '@/lib/actions/bloqueo';
import { MINUTOS_DE_BLOQUEO, TIEMPO_DE_BLOQUEO, type MinutosDeBloqueo } from '@/lib/bloqueo-opciones';
import { esPinObvio, PIN_LENGTH } from '@/lib/staff-pin-constants';
import s from './bloqueo.module.css';

interface Props {
  restaurantId: string;
  minutos: MinutosDeBloqueo;
  /** Con qué desbloquea quien mira: su PIN de equipo, uno propio, o ninguno aún. */
  pin: 'equipo' | 'propio' | null;
  /** Cómo se llama este aparato, si se sabe. */
  aparato: string | null;
}

export default function BloqueoFila(props: Props) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <ListButton data-ajuste="Bloqueo de pantalla PIN bloquear seguridad El equipo" onClick={() => setAbierta(true)}>
        <span className="grid size-7 shrink-0 place-items-center rounded-adm-md" style={{ background: 'color-mix(in srgb, var(--u-text) 8%, transparent)', color: 'var(--u-text-2)' }}>
          <Icon name="lock" size={16} />
        </span>
        <ListText title="Bloqueo de pantalla" desc="Pide el PIN si este aparato queda sin usar" />
        <span className="shrink-0 text-[13px]" style={{ color: 'var(--u-text-3)' }}>{TIEMPO_DE_BLOQUEO[props.minutos].fila}</span>
        <Icon name="chevronRight" size={15} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
      </ListButton>
      {abierta && <HojaBloqueo {...props} onClose={() => setAbierta(false)} />}
    </>
  );
}

export function HojaBloqueo({ restaurantId, minutos, pin, aparato, onClose }: Props & { onClose: () => void }) {
  const [elegido, setElegido] = useState<MinutosDeBloqueo>(minutos);
  const [paso, setPaso] = useState<'tiempo' | 'elegir' | 'repetir'>('tiempo');
  const [primero, setPrimero] = useState('');
  const [marcado, setMarcado] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const zona = useRef<HTMLDivElement>(null);
  const creaPin = !pin && elegido > 0;

  useEffect(() => { if (paso !== 'tiempo') zona.current?.focus(); }, [paso]);

  async function guardar(nuevo?: string) {
    setGuardando(true);
    setError(null);
    try {
      const r = await guardarBloqueo({ restaurantId, minutos: elegido, pin: nuevo });
      if ('ok' in r) { onClose(); return; }
      if ('faltaPin' in r) setPaso('elegir');
      else { setError(r.error); if (nuevo) setPaso('elegir'); }
    } catch {
      setError('Sin conexión. Inténtalo de nuevo.');
      if (nuevo) setPaso('elegir');
    }
    setMarcado('');
    setGuardando(false);
  }

  function digito(d: string) {
    if (guardando || marcado.length >= PIN_LENGTH) return;
    const completo = marcado + d;
    setError(null);
    setMarcado(completo);
    if (completo.length < PIN_LENGTH) return;
    if (paso === 'elegir') {
      if (esPinObvio(completo)) { setError('Ese PIN se adivina fácil. Elige otro.'); setMarcado(''); return; }
      setPrimero(completo);
      setPaso('repetir');
      setMarcado('');
    } else if (completo === primero) {
      void guardar(completo);
    } else {
      setError('No coinciden. Elígelo otra vez.');
      setPaso('elegir');
      setMarcado('');
    }
  }
  const borrar = () => { if (!guardando) { setError(null); setMarcado((p) => p.slice(0, -1)); } };

  function tecla(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); digito(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); borrar(); }
  }

  const titulo = paso === 'tiempo' ? 'Bloqueo de pantalla' : paso === 'elegir' ? 'Elige tu PIN' : 'Repite tu PIN';

  return (
    <HojaOperativa
      label={titulo}
      resumen={<span className="text-[13px]" style={{ color: 'var(--u-text-3)' }}>En este aparato{aparato ? ` · ${aparato}` : ''}</span>}
      onClose={onClose}
      footer={paso === 'tiempo' ? (
        <Button size="action" className="w-full" disabled={guardando} onClick={() => (creaPin ? setPaso('elegir') : void guardar())}>
          {guardando ? 'Guardando…' : creaPin ? 'Crear mi PIN y guardar' : 'Guardar'}
        </Button>
      ) : (
        <Button variant="ghost" size="touch" className="w-full" disabled={guardando} onClick={() => { setPaso('tiempo'); setMarcado(''); setError(null); }}>
          Volver
        </Button>
      )}
    >
      {paso === 'tiempo' ? (
        <>
          <fieldset className={s.opciones}>
            <legend className="sr-only">Cuándo se bloquea</legend>
            {MINUTOS_DE_BLOQUEO.map((m) => (
              <label key={m}>
                <input type="radio" name="minutos" checked={elegido === m} onChange={() => { setElegido(m); setError(null); }} />
                {TIEMPO_DE_BLOQUEO[m].opcion}
              </label>
            ))}
          </fieldset>
          <p className={s.nota}><Icon name="lock" size={16} />Los pedidos siguen llegando y sonando con la pantalla bloqueada.</p>
          {pin === 'propio' && (
            <Button variant="link" size="touch" className="px-0" onClick={() => setPaso('elegir')}>Cambiar mi PIN</Button>
          )}
          {error && <p className={s.error} role="alert">{error}</p>}
        </>
      ) : (
        <div className={s.paso} ref={zona} tabIndex={-1} onKeyDown={tecla}>
          <PuntosPin escritos={marcado.length} />
          <p className={s.error} role="status" style={{ minHeight: 42, color: error ? undefined : 'var(--u-text-3)' }}>
            {error ?? (guardando ? 'Guardando…' : paso === 'elegir' ? `${PIN_LENGTH} números que puedas recordar.` : 'Márcalo otra vez.')}
          </p>
          <TecladoPin onDigito={digito} onBorrar={borrar} ocupado={guardando} />
        </div>
      )}
    </HojaOperativa>
  );
}
