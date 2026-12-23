'use client';

/* Lo que la barra de Pedidos necesita saber de la pantalla abierta.
   ------------------------------------------------------------------
   Las pestañas Ahora · Mesas · Cocina viven en el armazón (shell.tsx) y
   los pedidos en cada pantalla. Cada pantalla publica aquí cuántos hay y
   la barra los enseña: así no hay una segunda lectura de los mismos
   datos ni otro canal en vivo solo para tres números. */

import { useEffect, useSyncExternalStore } from 'react';

export interface BarraPedidos {
  /** Pedidos en curso. */
  ahora?: number;
  /** Mesas que esperan a alguien. */
  mesas?: number;
  /** Pedidos en cocina. */
  cocina?: number;
  /** La mesa elegida en Mesas: «Tomar pedido» empieza con ella. */
  mesa?: number | null;
}

let actual: BarraPedidos = {};
const NADA: BarraPedidos = {};
const oyentes = new Set<() => void>();

function publicar(parte: BarraPedidos) {
  const claves = Object.keys(parte) as (keyof BarraPedidos)[];
  if (claves.every((k) => actual[k] === parte[k])) return;
  actual = { ...actual, ...parte };
  oyentes.forEach((f) => f());
}

/** Publica lo que esta pantalla sabe. Lo que no sabe, no lo toca. */
export function usePublicarBarra({ ahora, mesas, cocina, mesa }: BarraPedidos) {
  useEffect(() => {
    const parte: BarraPedidos = {};
    if (mesa !== undefined) parte.mesa = mesa;
    if (ahora != null) parte.ahora = ahora;
    if (mesas != null) parte.mesas = mesas;
    if (cocina != null) parte.cocina = cocina;
    publicar(parte);
  }, [ahora, mesas, cocina, mesa]);
  // La mesa elegida es de esta pantalla: al salir ya no vale.
  useEffect(() => () => publicar({ mesa: null }), []);
}

/** Los números que contó el servidor para las otras pestañas. */
export function ConteosDePedidos(conteos: Pick<BarraPedidos, 'ahora' | 'mesas' | 'cocina'>) {
  usePublicarBarra(conteos);
  return null;
}

export function useBarraPedidos(): BarraPedidos {
  return useSyncExternalStore(
    (f) => { oyentes.add(f); return () => { oyentes.delete(f); }; },
    () => actual,
    () => NADA,
  );
}
