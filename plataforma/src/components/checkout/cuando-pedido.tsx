'use client';

/* «¿Cuándo lo quieres?» del checkout (migración 209).

   Rediseño aprobado por el dueño el 2026-12-15, versión B3 de
   docs/diseno/MAQUETA_PROGRAMAR_PEDIDO_2026-12-15.html: atajos de un toque,
   la semana en 7 columnas (los días cerrados tachados) y una rueda compacta
   de hora y minutos con el momento del día a la par («🌅 Desayuno»,
   «☀️ Mediodía», «☕ Tarde», «🌙 Noche») que cambia solo al girar.
   Reemplaza las pastillas de día y la cuadrícula de horas sueltas.

   Las horas siguen saliendo del horario del local (lib/programados), de 15
   en 15, hasta 7 días; el servidor las vuelve a calcular al recibir el
   pedido. Con el local cerrado, «Programar» viene elegido y lo inmediato se
   explica, no se esconde. El botón de enviar ya dice «Programar para …». */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  franjasProgramables, minutoCercano, momentoDelDia, semanaProgramable,
  type DiaProgramable, type HoraProgramable,
} from '@/lib/programados';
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

const MINUTOS = [0, 15, 30, 45];
const FILA = 42; // alto de cada fila de la rueda; se ven 3

/** «19:30» (h23, hora local del local) → 19 y 30. */
const hm = (h: HoraProgramable) => {
  const [a, b] = h.etiqueta.split(':');
  return { h: Number(a), m: Number(b) };
};
const h12 = (h: number) => h % 12 || 12;
const sufijo = (h: number) => (h < 12 ? 'a. m.' : 'p. m.');
const doble = (n: number) => String(n).padStart(2, '0');

interface Atajo { titulo: string; iso: string; clave: string; texto: string }

/** Lo que más se pide, si cabe en el horario: «En 1 hora», «Cena de hoy»… */
function atajosDe(franjas: DiaProgramable[], ahora: number): Atajo[] {
  const out: Atajo[] = [];
  const hoy = franjas.find((d) => d.etiqueta === 'Hoy');
  const manana = franjas.find((d) => d.etiqueta === 'Mañana');
  const texto = (x: HoraProgramable) => { const { h, m } = hm(x); return `${h12(h)}:${doble(m)} ${sufijo(h)}`; };
  const en = (d: DiaProgramable | undefined, h: number, m: number) => d?.horas.find((x) => { const v = hm(x); return v.h === h && v.m === m; });
  if (hoy) {
    const enUna = hoy.horas.find((x) => new Date(x.iso).getTime() >= ahora + 60 * 60_000);
    if (enUna) out.push({ titulo: 'En 1 hora', iso: enUna.iso, clave: hoy.clave, texto: texto(enUna) });
    const cena = en(hoy, 19, 30);
    if (cena && cena.iso !== enUna?.iso) out.push({ titulo: 'Cena de hoy', iso: cena.iso, clave: hoy.clave, texto: texto(cena) });
  }
  const almuerzo = en(manana, 12, 30);
  if (manana && almuerzo) out.push({ titulo: 'Almuerzo mañana', iso: almuerzo.iso, clave: manana.clave, texto: texto(almuerzo) });
  const cenaManana = en(manana, 19, 30);
  if (manana && cenaManana && out.length < 3) out.push({ titulo: 'Cena mañana', iso: cenaManana.iso, clave: manana.clave, texto: texto(cenaManana) });
  return out;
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
  const semana = useMemo(() => semanaProgramable(new Date(ahora), cfg.timezone), [ahora, cfg.timezone]);
  const atajos = useMemo(() => atajosDe(franjas, ahora), [franjas, ahora]);

  /* El día sale de la hora elegida; sin hora, del día tocado o el primero. */
  const [diaTocado, setDiaTocado] = useState<string | null>(null);
  const diaDeValor = valor ? franjas.find((d) => d.horas.some((h) => h.iso === valor))?.clave : undefined;
  const diaVisible = franjas.find((d) => d.clave === (diaDeValor ?? diaTocado)) ?? franjas[0] ?? null;

  /* Si la hora elegida dejó de ofrecerse (pasó el tiempo, cambió el tipo),
     se suelta; con «Programar» elegido, la rueda propone la primera libre
     del día: el botón de enviar dice cuál es antes de mandarlo. */
  useEffect(() => {
    if (valor && !franjas.some((d) => d.horas.some((h) => h.iso === valor))) onCambio(null);
    else if (programar && !valor && diaVisible?.horas[0]) onCambio(diaVisible.horas[0].iso);
  }, [franjas, valor, onCambio, programar, diaVisible]);

  if (franjas.length === 0) return null;

  const opcion = (on: boolean, apagada = false) => ({
    flex: 1, textAlign: 'left' as const, padding: '10px 12px', minHeight: 56, borderRadius: 'var(--m-r-md)', cursor: apagada ? 'default' : 'pointer',
    border: `1px solid ${on ? 'transparent' : 'var(--u-hair-2)'}`, background: on ? activeBg : 'var(--surface-1)',
    color: on ? activeText : 'var(--u-text)', opacity: apagada ? 0.55 : 1, font: 'inherit',
  });

  /* Otro día: la misma hora si existe; si no, la siguiente; si no, la última. */
  const elegirDia = (clave: string) => {
    const d = franjas.find((x) => x.clave === clave);
    if (!d) return;
    setDiaTocado(clave);
    const actual = valor ? franjas.flatMap((x) => x.horas).find((x) => x.iso === valor) : undefined;
    if (!actual) { onCambio(d.horas[0]?.iso ?? null); return; }
    const { h, m } = hm(actual);
    const min = h * 60 + m;
    const igual = d.horas.find((x) => { const v = hm(x); return v.h * 60 + v.m === min; });
    const despues = d.horas.find((x) => { const v = hm(x); return v.h * 60 + v.m >= min; });
    onCambio((igual ?? despues ?? d.horas[d.horas.length - 1]).iso);
  };

  return (
    <div role="group" aria-labelledby="cuando-titulo" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
          <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', opacity: 0.8, marginTop: 2 }}>Tú eliges</span>
        </button>
      </div>

      {programar && diaVisible && (
        <>
          {atajos.length > 0 && (
            <div aria-label="Atajos" style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2 }}>
              {atajos.map((a) => {
                const on = valor === a.iso;
                return (
                  <button key={a.titulo} type="button" className="press" aria-pressed={on}
                    onClick={() => { setDiaTocado(a.clave); onCambio(a.iso); }}
                    style={{
                      flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1, padding: '8px 14px',
                      borderRadius: 'var(--m-r-md)', cursor: 'pointer', font: 'inherit', textAlign: 'left',
                      border: `1px solid ${on ? 'transparent' : 'var(--u-hair-2)'}`, background: on ? activeBg : 'var(--surface-1)', color: on ? activeText : 'var(--u-text)',
                    }}>
                    <span style={{ fontWeight: 600, fontSize: 'var(--m-fs-sm)' }}>{a.titulo}</span>
                    <span style={{ fontSize: 'var(--m-fs-xs)', opacity: 0.7, fontVariantNumeric: 'tabular-nums' }}>{a.texto}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div role="radiogroup" aria-label="Día" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
            {semana.map((s) => {
              const abierto = franjas.some((d) => d.clave === s.clave);
              const on = s.clave === diaVisible.clave;
              return (
                <button key={s.clave} type="button" role="radio" aria-checked={on} disabled={!abierto}
                  aria-label={abierto ? `${s.corto} ${s.num}` : `${s.corto} ${s.num}, cerrado`}
                  className="press" onClick={() => elegirDia(s.clave)}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, height: 56,
                    borderRadius: 'var(--m-r-md)', border: 'none', font: 'inherit', cursor: abierto ? 'pointer' : 'default', padding: 0,
                    background: on ? activeBg : abierto ? 'color-mix(in srgb, var(--u-text) 6%, transparent)' : 'transparent',
                    color: on ? activeText : abierto ? 'var(--u-text)' : 'var(--u-text-3)',
                    opacity: abierto ? 1 : 0.55, textDecoration: abierto ? 'none' : 'line-through',
                  }}>
                  <span style={{ fontSize: 10.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', opacity: on ? 0.75 : 0.65 }}>{s.corto}</span>
                  <span style={{ fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>{s.num}</span>
                </button>
              );
            })}
          </div>

          <Rueda dia={diaVisible} valor={valor} onCambio={onCambio} />

          {error && (
            <p data-campo-error role="alert" style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--c-danger, #ff6b6b)' }}>{error}</p>
          )}
        </>
      )}
    </div>
  );
}

/* ── Rueda de hora y minutos con el momento del día a la par ── */
function Rueda({ dia, valor, onCambio }: { dia: DiaProgramable; valor: string | null; onCambio: (iso: string) => void }) {
  const porMinuto = useMemo(() => {
    const m = new Map<number, string>();
    for (const x of dia.horas) { const v = hm(x); m.set(v.h * 60 + v.m, x.iso); }
    return m;
  }, [dia]);
  const horas = useMemo(() => [...new Set(dia.horas.map((x) => hm(x).h))], [dia]);
  const actual = dia.horas.find((x) => x.iso === valor) ?? dia.horas[0];
  const { h, m } = hm(actual);
  const libres = (hora: number) => MINUTOS.filter((x) => porMinuto.has(hora * 60 + x));

  const elegir = useCallback((hora: number, deseado: number) => {
    const mm = minutoCercano(MINUTOS.filter((x) => porMinuto.has(hora * 60 + x)), deseado);
    const iso = mm === null ? undefined : porMinuto.get(hora * 60 + mm);
    if (iso && iso !== valor) onCambio(iso);
    return mm;
  }, [porMinuto, onCambio, valor]);

  const momento = momentoDelDia(h);
  const momentoRef = useRef<HTMLSpanElement>(null);
  const momentoPrevio = useRef(momento.nombre);
  useEffect(() => {
    if (momentoPrevio.current === momento.nombre) return;
    momentoPrevio.current = momento.nombre;
    momentoRef.current?.animate?.(
      [{ opacity: 0, transform: 'translateY(6px) scale(0.96)' }, { opacity: 1, transform: 'none' }],
      { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }, [momento.nombre]);

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', padding: '0 10px', borderRadius: 'var(--m-r-lg, 18px)', background: 'color-mix(in srgb, var(--u-text) 5%, transparent)' }}>
      <div aria-hidden style={{ position: 'absolute', left: 8, right: 8, top: '50%', height: FILA, marginTop: -FILA / 2, borderRadius: 'var(--m-r-md)', background: 'var(--surface-1)', boxShadow: '0 1px 3px rgb(0 0 0 / 0.08)' }} />
      <Tambor etiqueta="Hora" items={horas.map((x) => ({ valor: x, texto: String(h12(x)), libre: true }))} elegido={h}
        onElegir={(x) => { elegir(x, m); }} />
      <span aria-hidden style={{ position: 'relative', fontSize: 22, fontWeight: 700, color: 'var(--u-text)' }}>:</span>
      <Tambor etiqueta="Minutos" items={MINUTOS.map((x) => ({ valor: x, texto: doble(x), libre: libres(h).includes(x) }))} elegido={m}
        onElegir={(x) => elegir(h, x)} />
      <span style={{ position: 'relative', width: 40, flex: 'none', paddingLeft: 4, fontSize: 'var(--m-fs-sm)', fontWeight: 650, color: 'var(--u-text-2)' }}>{sufijo(h)}</span>
      <span ref={momentoRef} aria-live="polite"
        style={{ position: 'relative', marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 'var(--m-r-pill)', background: 'color-mix(in srgb, var(--u-text) 6%, transparent)', fontSize: 'var(--m-fs-sm)', fontWeight: 650, color: 'var(--u-text)', whiteSpace: 'nowrap' }}>
        <span aria-hidden>{momento.emoji}</span>{momento.nombre}
      </span>
    </div>
  );
}

/* Un tambor: lista con scroll-snap. El dedo lo gira; al soltar se fija en
   la fila del centro. Si cae en un minuto ocupado, `onElegir` devuelve el
   libre más cercano y el tambor vuelve a él. */
function Tambor({ etiqueta, items, elegido, onElegir }: {
  etiqueta: string;
  items: { valor: number; texto: string; libre: boolean }[];
  elegido: number;
  onElegir: (valor: number) => number | null | void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const indice = Math.max(0, items.findIndex((x) => x.valor === elegido));

  /* Cuando la hora cambia por fuera (atajo, otro día, minuto corregido), la
     rueda la alcanza. La primera vez sin animación. */
  const montado = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const destino = indice * FILA;
    if (Math.abs(el.scrollTop - destino) < 2) { montado.current = true; return; }
    if (!montado.current || typeof el.scrollTo !== 'function') { el.scrollTop = destino; montado.current = true; return; }
    el.scrollTo({ top: destino, behavior: 'smooth' });
  }, [indice, items.length]);

  /* El temporizador y `scrollend` pueden llegar después de otro render: leen
     siempre lo último, no lo que había cuando empezó el giro. */
  const ultimo = useRef({ items, elegido, onElegir });
  useLayoutEffect(() => { ultimo.current = { items, elegido, onElegir }; });

  const asentar = useCallback(() => {
    if (espera.current) { clearTimeout(espera.current); espera.current = null; }
    const el = ref.current;
    if (!el) return;
    const { items, elegido, onElegir } = ultimo.current;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / FILA)));
    const item = items[i];
    if (!item || item.valor === elegido) return;
    const final = onElegir(item.valor);
    /* El minuto pedido estaba ocupado: vuelve al libre. */
    if (typeof final === 'number' && final !== item.valor) {
      const j = items.findIndex((x) => x.valor === final);
      if (j >= 0) el.scrollTo({ top: j * FILA, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener('scrollend', asentar);
    return () => {
      el.removeEventListener('scrollend', asentar);
      if (espera.current) clearTimeout(espera.current);
    };
  }, [asentar]);

  const mover = useCallback((paso: number) => {
    const { items, elegido, onElegir } = ultimo.current;
    const libres = items.filter((x) => x.libre);
    const pos = libres.findIndex((x) => x.valor === elegido);
    const sig = libres[pos + paso];
    if (sig) onElegir(sig.valor);
  }, []);

  /* Ratón en PC: cada muesca de la ruedita desplazaba 100 px y la hora
     saltaba de dos en dos. Ahora una muesca es una hora (el touchpad, que
     manda pasitos, se acumula). El dedo no pasa por aquí. */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let acumulado = 0;
    const rueda = (e: WheelEvent) => {
      if (e.ctrlKey) return; // zoom del navegador
      e.preventDefault();
      acumulado += e.deltaMode === 0 ? e.deltaY : e.deltaY * FILA;
      if (Math.abs(acumulado) < FILA) return;
      mover(Math.sign(acumulado));
      acumulado = 0;
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, [mover]);

  return (
    <div ref={ref} role="listbox" aria-label={etiqueta} tabIndex={0}
      aria-activedescendant={`tambor-${etiqueta}-${elegido}`}
      /* Respaldo para navegadores sin `scrollend` (Safari antiguo). */
      onScroll={() => { if (espera.current) clearTimeout(espera.current); espera.current = setTimeout(asentar, 140); }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); mover(1); }
        if (e.key === 'ArrowUp') { e.preventDefault(); mover(-1); }
      }}
      style={{
        position: 'relative', height: FILA * 3, width: 48, flex: 'none', overflowY: 'auto', scrollSnapType: 'y mandatory', padding: `${FILA}px 0`,
        scrollbarWidth: 'none', touchAction: 'pan-y', overscrollBehavior: 'contain', outlineOffset: -2,
        maskImage: 'linear-gradient(transparent, #000 35%, #000 65%, transparent)',
        WebkitMaskImage: 'linear-gradient(transparent, #000 35%, #000 65%, transparent)',
      }}>
      {items.map((x) => {
        const on = x.valor === elegido;
        return (
          <div key={x.valor} id={`tambor-${etiqueta}-${x.valor}`} role="option" aria-selected={on} aria-disabled={!x.libre}
            onClick={() => { if (x.libre) onElegir(x.valor); }}
            style={{
              height: FILA, scrollSnapAlign: 'center', display: 'grid', placeItems: 'center', cursor: x.libre ? 'pointer' : 'default',
              fontSize: 22, fontWeight: 650, fontVariantNumeric: 'tabular-nums', transition: 'color 150ms',
              color: on ? 'var(--u-text)' : x.libre ? 'var(--u-text-3)' : 'color-mix(in srgb, var(--u-text-3) 40%, transparent)',
            }}>
            {x.texto}
          </div>
        );
      })}
    </div>
  );
}
