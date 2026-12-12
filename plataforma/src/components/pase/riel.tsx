'use client';

import { fmtElapsed } from '@/lib/order-status';
import type { OrderWithItems } from '@/lib/db/orders';
import { quienDePedido, tiempoEnEtapa } from './quien';

/* ============================================================
   EL RIEL DEL TIEMPO (regla R6: el tiempo se ve, no se calcula)
   ------------------------------------------------------------
   Todos los pedidos vivos en una sola línea. A la derecha, lo que acaba de
   entrar a su etapa; en el centro, lo que está justo en su límite; a la
   izquierda, sobre rojo, lo que ya se pasó. Se mide contra el límite de
   CADA etapa —un pedido nuevo se pasa a los 5 min, uno en cocina al
   límite del local—, así que el más a la izquierda es el más urgente
   aunque lleve menos minutos.

   Tocar una marca lleva a su comanda.
   ============================================================ */

const ETAPA: Record<string, 'nuevo' | 'cocina' | 'listo'> = {
  NEW: 'nuevo', PREP: 'cocina', READY: 'listo', TRANSIT: 'listo',
};

/** Tope de la escala: dos veces el límite. Más allá se queda en el borde. */
const TOPE = 2;

interface Props {
  pedidos: OrderWithItems[];
  now: number | null;
  amarilloMin: number;
  rojoMin: number;
}

export default function Riel({ pedidos, now, amarilloMin, rojoMin }: Props) {
  const marcas = pedidos
    .filter((o) => ETAPA[o.status])
    .flatMap((o) => {
      const t = tiempoEnEtapa(o, now, amarilloMin, rojoMin);
      return t ? [{ o, t }] : [];
    })
    .sort((a, b) => b.t.proporcion - a.t.proporcion);

  if (marcas.length === 0) return null;

  const tarde = marcas.filter((m) => m.t.nivel === 'tarde').length;

  /* Tres carriles para que las marcas cercanas no se encimen; si los tres
     están ocupados en ese punto, va al carril menos lleno. */
  const CARRILES = [22, 50, 78];
  const usados: number[][] = CARRILES.map(() => []);
  const colocadas = marcas.map(({ o, t }) => {
    // Entre 5 % y 95 %: una marca en el borde quedaría medio fuera.
    const x = 5 + (Math.min(t.proporcion, TOPE) / TOPE) * 90;
    const libre = usados.findIndex((c) => !c.some((u) => Math.abs(u - x) < 10));
    const carril = libre >= 0 ? libre : usados.reduce((m, c, i) => (c.length < usados[m].length ? i : m), 0);
    usados[carril].push(x);
    return { o, t, x, carril };
  });

  function irA(id: string) {
    const el = document.getElementById(`pedido-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (el.querySelector<HTMLElement>('button, a') ?? el).focus({ preventScroll: true });
  }

  return (
    <section className="pase-riel" aria-label="Quién espera más">
      <div className="pase-riel-cabeza">
        <b>Quién espera más</b>
        <span>Más a la izquierda, más pasado de su tiempo</span>
        {tarde > 0 && <span data-tarde="1">{tarde} {tarde === 1 ? 'pasado de tiempo' : 'pasados de tiempo'}</span>}
      </div>
      <div className="pase-riel-pista">
        <div className="pase-riel-zona" style={{ width: '50%' }}><span>Pasados de su tiempo</span></div>
        {colocadas.map(({ o, t, x, carril }) => {
          const quien = quienDePedido(o);
          return (
            <button
              key={o.id}
              type="button"
              className="pase-pin"
              data-etapa={ETAPA[o.status]}
              data-tarde={t.nivel === 'tarde' ? '1' : undefined}
              style={{ right: `${x}%`, top: `${CARRILES[carril]}%` }}
              title={`${quien.titulo} · ${fmtElapsed(t.ms)}`}
              aria-label={`${quien.titulo}, ${fmtElapsed(t.ms)}${t.nivel === 'tarde' ? ', pasado de tiempo' : ''}`}
              onClick={() => irA(o.id)}
            >
              {quien.corto}
            </button>
          );
        })}
      </div>
      <div className="pase-riel-marcas" aria-hidden>
        <span>El doble</span><span>En su límite</span><span>Recién llegado</span>
      </div>
    </section>
  );
}
