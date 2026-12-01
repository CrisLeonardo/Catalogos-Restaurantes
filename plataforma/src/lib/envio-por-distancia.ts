/* ============================================================
   ENVÍO POR DISTANCIA — tramos de costo en el modo «Por distancia»
   ------------------------------------------------------------
   Auditoría QA/UX 28-nov, ENTREGA-01; maqueta aprobada el 2026-11-29
   (docs/diseno/MAQUETA_PENDIENTES_QA_2026-11-29.html). Quien reparte
   «hasta 5 km» cobraba lo mismo a la casa de al lado que a la de 5 km.
   Ahora puede poner hasta cuatro tramos («hasta 2 km, Q10»…). Se guardan
   en la configuración del restaurante (`deliveryFeeTiers`), sin migración.

   El precio lo decide SIEMPRE el servidor con la distancia que ya mide la
   cobertura (RPC Haversine); el checkout usa la misma regla solo para
   enseñarlo. Sin dependencias: sirve en el servidor y en el navegador.
   ============================================================ */

export interface TramoEnvio {
  /** Hasta cuántos km llega este tramo (incluido). */
  hastaKm: number;
  /** Lo que cuesta el envío dentro del tramo. */
  costo: number;
}

export const MAX_TRAMOS = 4;

/** El costo para una distancia, o null si no hay tramos o queda fuera de
 *  todos (entonces manda la tarifa única). */
export function costoPorDistancia(tramos: TramoEnvio[] | null | undefined, km: number | null | undefined): number | null {
  if (!tramos?.length || km == null || !Number.isFinite(km)) return null;
  const ordenados = [...tramos].sort((a, b) => a.hastaKm - b.hastaKm);
  // Un decimal, como lo dice la cobertura («estás a 3.2 km»): el borde no
  // depende de un redondeo distinto entre el servidor y el teléfono.
  const d = Math.round(km * 10) / 10;
  for (const t of ordenados) if (d <= t.hastaKm) return t.costo;
  return null;
}

/** Lo que manda el formulario → tramos válidos, `null` (tarifa única) o el
 *  motivo del error. `radioKm` es hasta dónde reparte: el último tramo lo
 *  tiene que cubrir. */
export function leerTramosEnvio(raw: unknown, radioKm: number | null): { tramos: TramoEnvio[] | null } | { error: string } {
  if (raw == null || raw === '') return { tramos: null };
  let lista: unknown;
  try { lista = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return { error: 'Tramos de envío inválidos.' }; }
  if (!Array.isArray(lista)) return { error: 'Tramos de envío inválidos.' };
  if (lista.length === 0) return { tramos: null };
  if (lista.length > MAX_TRAMOS) return { error: `Hasta ${MAX_TRAMOS} tramos de envío.` };
  const tramos: TramoEnvio[] = [];
  for (const t of lista) {
    const hastaKm = Math.round(Number((t as TramoEnvio)?.hastaKm) * 10) / 10;
    const costo = Math.round(Number((t as TramoEnvio)?.costo) * 100) / 100;
    if (!Number.isFinite(hastaKm) || hastaKm <= 0 || hastaKm > 500) return { error: 'Cada tramo necesita sus kilómetros, mayores a 0.' };
    if (!Number.isFinite(costo) || costo < 0 || costo > 10000) return { error: 'El costo de cada tramo va de Q0 a Q10,000.' };
    tramos.push({ hastaKm, costo });
  }
  for (let i = 1; i < tramos.length; i++) {
    if (tramos[i].hastaKm <= tramos[i - 1].hastaKm) return { error: 'Los kilómetros de los tramos tienen que ir subiendo.' };
  }
  if (radioKm != null && tramos[tramos.length - 1].hastaKm < radioKm) {
    return { error: `El último tramo tiene que llegar hasta tu radio (${radioKm % 1 === 0 ? radioKm : radioKm.toFixed(1)} km).` };
  }
  return { tramos };
}
