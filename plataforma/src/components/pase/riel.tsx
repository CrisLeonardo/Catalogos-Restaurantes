'use client';

import { useLayoutEffect, useRef, useState } from 'react';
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
  const pista = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);

  const marcas = pedidos
    .filter((o) => ETAPA[o.status])
    .flatMap((o) => {
      const t = tiempoEnEtapa(o, now, amarilloMin, rojoMin);
      return t ? [{ o, t }] : [];
    })
    .sort((a, b) => b.t.proporcion - a.t.proporcion);

  const hay = marcas.length > 0;
  useLayoutEffect(() => {
    const el = pista.current;
    if (!el) return;
    const medir = () => setAncho(el.clientWidth);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hay]);

  const tarde = marcas.filter((m) => m.t.nivel === 'tarde').length;
  const colocadas = colocar(marcas, ancho);

  if (!hay) return null;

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
      <div className="pase-riel-pista" ref={pista}>
        <div className="pase-riel-zona" style={{ width: '50%' }} />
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

/* Tres carriles. Cada marca va a su punto en el primer carril donde no pise
   a otra; si los tres están ocupados ahí, se corre hacia la derecha (hacia
   «menos pasado») hasta que quepa, sin salir de su zona: una marca pasada de
   tiempo no cruza al lado de las que van bien. Antes iban todas al carril
   menos lleno en el MISMO punto: con nueve pedidos pasados del doble, las
   nueve caían encimadas en el borde y se veían tres. */
const CARRILES = [22, 50, 78];

type Marca = { o: OrderWithItems; t: NonNullable<ReturnType<typeof tiempoEnEtapa>> };

function colocar(marcas: Marca[], ancho: number) {
  // Separación mínima entre centros, en % de la pista. En el teléfono la
  // marca es un punto de 14 px; en PC, una pastilla de hasta 100 px.
  const pc = ancho >= 600;
  const sep = ancho > 0 ? ((pc ? 106 : 18) / ancho) * 100 : 10;
  const usados: number[][] = CARRILES.map(() => []);
  const libre = (c: number, x: number) => !usados[c].some((u) => Math.abs(u - x) < sep);

  return marcas.map(({ o, t }) => {
    // Entre 5 % y 95 %: una marca en el borde quedaría medio fuera.
    const x0 = 5 + (Math.min(t.proporcion, TOPE) / TOPE) * 90;
    const piso = t.nivel === 'tarde' ? 50 + sep / 2 : 5;
    for (let x = x0; x >= piso; x -= sep / 2) {
      const c = CARRILES.findIndex((_, i) => libre(i, x));
      if (c >= 0) { usados[c].push(x); return { o, t, x, carril: c }; }
    }
    // No cabe en ningún lado: al carril menos lleno, en su punto.
    const c = usados.reduce((m, u, i) => (u.length < usados[m].length ? i : m), 0);
    usados[c].push(x0);
    return { o, t, x: x0, carril: c };
  });
}
