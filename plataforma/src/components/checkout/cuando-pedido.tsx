'use client';

/* «¿Cuándo lo quieres?» del checkout (migración 209). Maqueta aprobada el
   2026-11-30: docs/diseno/MAQUETA_PEDIDOS_GUARDADOS_Y_PROGRAMADOS_2026-11-30.html §5.

   «Lo antes posible» o «Programar» con día y hora. Las horas salen del
   horario del local (lib/programados), de 15 en 15, hasta 7 días; el
   servidor las vuelve a calcular al recibir el pedido. Con el local
   cerrado, «Programar» viene elegido y lo inmediato se explica, no se
   esconde. */

import { useEffect, useMemo, useState } from 'react';
import { franjasProgramables } from '@/lib/programados';
import type { HourExceptions, WeeklyHours } from '@/lib/hours';

export interface ProgramadosCheckout {
  hours: WeeklyHours | null;
  exceptions: HourExceptions | null;
  timezone: string;
  /** Minutos antes de su hora en que pasa a cocina, por tipo. */
  anticipo: { PICKUP: number; DELIVERY: number };
  /** Cerrado ahora: solo se puede programar. */
  soloProgramar: boolean;
  /** «mañana a las 08:00», para explicar por qué no hay «lo antes posible». */
  abre: string | null;
  /** «25 a 35 min»: el tiempo estimado de la carta, si lo tiene. */
  pronto: { PICKUP: string | null; DELIVERY: string | null };
}

export function CuandoPedido({ cfg, tipo, programar, onProgramar, valor, onCambio, activeBg, activeText, error }: {
  cfg: ProgramadosCheckout;
  tipo: 'PICKUP' | 'DELIVERY';
  /** «Programar» elegido. Vive en el formulario: sin hora no se envía. */
  programar: boolean;
  onProgramar: (programar: boolean) => void;
  valor: string | null;
  onCambio: (iso: string | null) => void;
  activeBg: string;
  activeText: string;
  error?: string | false;
}) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const franjas = useMemo(() => franjasProgramables({
    hours: cfg.hours, exceptions: cfg.exceptions, timezone: cfg.timezone, ahora: new Date(ahora), anticipoMin: cfg.anticipo[tipo],
  }), [cfg, tipo, ahora]);

  const [dia, setDia] = useState<string | null>(null);
  const diaVisible = franjas.find((d) => d.clave === dia) ?? franjas[0] ?? null;

  /* Si la hora elegida dejó de ofrecerse (pasó el tiempo, cambió el tipo),
     se suelta: el botón vuelve a pedir que se elija. */
  useEffect(() => {
    if (valor && !franjas.some((d) => d.horas.some((h) => h.iso === valor))) onCambio(null);
  }, [franjas, valor, onCambio]);

  if (franjas.length === 0) return null;

  const opcion = (on: boolean, apagada = false) => ({
    flex: 1, textAlign: 'left' as const, padding: '10px 12px', minHeight: 56, borderRadius: 'var(--m-r-md)', cursor: apagada ? 'default' : 'pointer',
    border: `1px solid ${on ? 'transparent' : 'var(--u-hair-2)'}`, background: on ? activeBg : 'var(--surface-1)',
    color: on ? activeText : 'var(--u-text)', opacity: apagada ? 0.55 : 1, font: 'inherit',
  });
  const pastilla = (on: boolean) => ({
    flex: 'none' as const, minHeight: 40, padding: '0 12px', borderRadius: 'var(--m-r-pill)', cursor: 'pointer', font: 'inherit',
    fontWeight: 600, fontSize: 'var(--m-fs-sm)', border: `1px solid ${on ? 'transparent' : 'var(--u-hair-2)'}`,
    background: on ? activeBg : 'var(--surface-1)', color: on ? activeText : 'var(--u-text-2)',
  });

  return (
    <div role="group" aria-labelledby="cuando-titulo" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <label id="cuando-titulo" className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>¿Cuándo lo quieres?</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="press" aria-pressed={!programar} disabled={cfg.soloProgramar}
          onClick={() => { onProgramar(false); onCambio(null); }} style={opcion(!programar, cfg.soloProgramar)}>
          <span style={{ display: 'block', fontWeight: 600, fontSize: 'var(--m-fs-sm)' }}>Lo antes posible</span>
          <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', opacity: 0.8, marginTop: 2 }}>
            {cfg.soloProgramar ? (cfg.abre ? `Abre ${cfg.abre}` : 'Cerrado ahora') : (cfg.pronto[tipo] ?? 'En cuanto esté listo')}
          </span>
        </button>
        <button type="button" className="press" aria-pressed={programar}
          onClick={() => onProgramar(true)} style={opcion(programar)}>
          <span style={{ display: 'block', fontWeight: 600, fontSize: 'var(--m-fs-sm)' }}>Programar</span>
          <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', opacity: 0.8, marginTop: 2 }}>Elige día y hora</span>
        </button>
      </div>

      {programar && diaVisible && (
        <>
          <div role="radiogroup" aria-label="Día" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
            {franjas.map((d) => (
              <button key={d.clave} type="button" role="radio" aria-checked={d.clave === diaVisible.clave} className="press"
                onClick={() => { setDia(d.clave); onCambio(null); }} style={pastilla(d.clave === diaVisible.clave)}>
                {d.etiqueta}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Hora" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, maxHeight: 188, overflowY: 'auto' }}>
            {diaVisible.horas.map((h) => (
              <button key={h.iso} type="button" role="radio" aria-checked={valor === h.iso} className="press"
                onClick={() => onCambio(h.iso)} style={{ ...pastilla(valor === h.iso), borderRadius: 'var(--m-r-sm)', fontVariantNumeric: 'tabular-nums' }}>
                {h.etiqueta}
              </button>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', lineHeight: 1.45 }}>
            Solo horas en las que el local está abierto.
          </p>
          {error && (
            <p data-campo-error role="alert" style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger, #ff6b6b)' }}>{error}</p>
          )}
        </>
      )}
    </div>
  );
}
