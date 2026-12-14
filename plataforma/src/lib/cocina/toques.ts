/* TOQUES DE COCINA QUE NO SE PIERDEN
   ------------------------------------------------------------
   Auditoría de Pedidos (2026-12-12, P0-6 y P0-7). Cocina marcaba un plato y
   bloqueaba la comanda entera hasta que el servidor respondía: el segundo
   toque se perdía sin aviso. Ahora cada plato tocado cambia al instante y
   queda «en camino» hasta que la lectura del servidor lo confirma. */

import type { OrderWithItems } from '@/lib/db/orders';
import { esDeMesaSinConfirmar } from '@/lib/pedido/mesa-qr';
import { etapaDe } from '@/lib/cocina/tablero';

/** Lo que el plato debe mostrar mientras llega la confirmación. */
export type LineaEnCamino = { lista: boolean; desde: number };

/** Tiempo máximo que un plato se muestra «en camino» sin confirmar. */
export const PLAZO_LINEA_MS = 20_000;

/** Cada cuánto se recuerda una comanda nueva que nadie acepta. */
export const RECORDATORIO_MS = 45_000;

/** Desde cuándo una comanda sin aceptar se considera olvidada. */
export const OLVIDADA_MS = 60_000;

/** Quita los platos que el servidor ya confirma o que vencieron. */
export function lineasResueltas(
  enCamino: ReadonlyMap<string, LineaEnCamino>,
  ordenes: readonly OrderWithItems[],
  ahora: number,
): ReadonlyMap<string, LineaEnCamino> {
  if (enCamino.size === 0) return enCamino;
  const real = new Map<string, boolean>();
  for (const o of ordenes) {
    const etapa = etapaDe(o);
    const todoListo = etapa === 'pase' || etapa === 'salida';
    for (const l of o.items) real.set(l.id, todoListo || Boolean(l.cocina_preparada_at));
  }
  let cambio = false;
  const quedan = new Map<string, LineaEnCamino>();
  for (const [id, linea] of enCamino) {
    const confirmada = !real.has(id) || real.get(id) === linea.lista;
    if (confirmada || ahora - linea.desde >= PLAZO_LINEA_MS) { cambio = true; continue; }
    quedan.set(id, linea);
  }
  return cambio ? quedan : enCamino;
}

/** Hay alguna comanda nueva sin aceptar desde hace más de un minuto. */
export function hayComandaOlvidada(ordenes: readonly OrderWithItems[], ahora: number): boolean {
  return ordenes.some((o) =>
    etapaDe(o) === 'espera' && !esDeMesaSinConfirmar(o) && ahora - Date.parse(o.created_at) >= OLVIDADA_MS);
}
