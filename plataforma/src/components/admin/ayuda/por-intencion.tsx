'use client';

/* ============================================================
   AYUDA POR LO QUE NECESITAS (ficha 2.9)
   ------------------------------------------------------------
     · CasosComunes ... los cinco casos de todos los días, a un toque.
     · Respuestas ..... la primera resuelve: un botón a la pantalla
                        exacta, o el diagnóstico en vivo de «No me
                        entran pedidos». Si la persona no puede abrir
                        esa pantalla, se dice a quién pedírselo.
   El índice está en `lib/ayuda/intenciones.ts`.
   ============================================================ */

import { useState, useTransition } from 'react';
import Link from '@/components/admin/panel-link';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { diagnosticoDePedidos } from '@/lib/actions/ayuda';
import { INTENCIONES, type IdIntencion, type Intencion } from '@/lib/ayuda/intenciones';
import type { PuntoDiagnostico } from '@/lib/ayuda/diagnostico';
import s from './ayuda.module.css';

export function CasosComunes({ onElegir }: { onElegir: (titulo: string) => void }) {
  return (
    <div className={s.chips}>
      {INTENCIONES.filter((i) => i.comun).map((i) => (
        <button key={i.id} type="button" className={s.chip} onClick={() => onElegir(i.titulo)}>{i.titulo}</button>
      ))}
    </div>
  );
}

export function Respuestas({ intenciones, abribles, puedeDiagnosticar, onGuia, onElegir }: {
  intenciones: Intencion[];
  abribles: ReadonlySet<IdIntencion>;
  puedeDiagnosticar: boolean;
  /** Abre y lleva a la guía del centro de ayuda. */
  onGuia: (id: string) => void;
  onElegir: (titulo: string) => void;
}) {
  if (intenciones.length === 0) return null;
  const [primera, ...otras] = intenciones;
  return (
    <div className={s.respuestas}>
      {primera.diagnostico
        ? <Diagnostico puedeDiagnosticar={puedeDiagnosticar} />
        : <Respuesta it={primera} abrible={abribles.has(primera.id)} onGuia={onGuia} />}
      {otras.length > 0 && (
        <div className={s.tambien}>
          <span className={s.rotulo}>También</span>
          {otras.slice(0, 3).map((it) => (
            <button key={it.id} type="button" className={s.otra} onClick={() => onElegir(it.titulo)}>
              <span>{it.titulo}</span><Icon name="chevronRight" size={15} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Respuesta({ it, abrible, onGuia }: { it: Intencion; abrible: boolean; onGuia: (id: string) => void }) {
  return (
    <section className={s.respuesta} aria-label={it.titulo}>
      <h2>{it.titulo}</h2>
      <p>{abrible || !it.sinPermiso ? it.respuesta : it.sinPermiso}</p>
      {abrible && it.ruta && it.accion && (
        <Button render={<Link href={it.ruta} />} size="touch" className="w-full">{it.accion}</Button>
      )}
      {it.guia && (
        <Button type="button" variant="outline" size="touch" className="w-full" onClick={() => onGuia(it.guia!)}>
          Ver la guía paso a paso
        </Button>
      )}
    </section>
  );
}

function Diagnostico({ puedeDiagnosticar }: { puedeDiagnosticar: boolean }) {
  const [puntos, setPuntos] = useState<PuntoDiagnostico[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  function revisar() {
    start(async () => {
      try {
        const r = await diagnosticoDePedidos();
        if ('error' in r) { setError(r.error); return; }
        setError(null);
        setPuntos(r.puntos);
      } catch {
        setError('No pude revisar los pedidos. Revisa la conexión e inténtalo de nuevo.');
      }
    });
  }

  const todoBien = puntos?.every((p) => p.ok);
  return (
    <section className={s.respuesta} aria-label="No me entran pedidos" aria-busy={pendiente}>
      <h2>No me entran pedidos</h2>
      {error && <p className={s.error} role="alert">{error}</p>}
      {!puntos && <p>Puedo revisar si tus pedidos están pausados, si el horario indica que estás abierto y si la PC del local responde.</p>}
      {puntos && (
        <ul className={s.puntos} role="list">
          {puntos.map((p) => (
            <li key={p.key}>
              <span className={s.ico} data-ok={p.ok ? '1' : undefined} aria-hidden>
                <Icon name={p.ok ? 'check' : 'alertCircle'} size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <b>{p.titulo}</b>
                {p.detalle && <small>{p.detalle}</small>}
              </span>
              {p.accion?.tipo === 'ir' && (
                <Button render={<Link href={p.accion.ruta} />} variant="outline" size="md">{p.accion.label}</Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {todoBien && (
        <p>Todo está en orden de nuestro lado. Si un cliente dice que no puede pedir, pídele una captura y escríbenos abajo.</p>
      )}
      {puedeDiagnosticar && (
        <Button type="button" variant="outline" size="touch" className="w-full" disabled={pendiente} onClick={revisar}>
          {pendiente ? 'Revisando…' : puntos ? 'Revisar de nuevo' : 'Revisar pedidos'}
        </Button>
      )}
      {!puedeDiagnosticar && <p>Para revisar los pedidos, entra al panel de un restaurante.</p>}
    </section>
  );
}
