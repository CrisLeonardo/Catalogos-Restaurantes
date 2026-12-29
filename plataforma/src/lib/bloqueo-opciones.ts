/* Bloqueo de pantalla (2026-12-29). Sirve en el navegador y en el servidor.
   Maqueta: docs/diseno/MAQUETA_BLOQUEO_CON_PIN_2026-12-28.html */

/** Minutos sin usar antes de pedir el PIN. 0 = nunca, que es como viene. */
export const MINUTOS_DE_BLOQUEO = [0, 1, 5, 15, 30] as const;
export type MinutosDeBloqueo = (typeof MINUTOS_DE_BLOQUEO)[number];

export const TIEMPO_DE_BLOQUEO: Record<MinutosDeBloqueo, { opcion: string; fila: string }> = {
  0: { opcion: 'Nunca', fila: 'No se bloquea' },
  1: { opcion: 'Al minuto', fila: 'Al minuto' },
  5: { opcion: 'A los 5 minutos', fila: 'A los 5 min' },
  15: { opcion: 'A los 15 minutos', fila: 'A los 15 min' },
  30: { opcion: 'A los 30 minutos', fila: 'A los 30 min' },
};

export function minutosValidos(valor: unknown): MinutosDeBloqueo {
  const n = Number(valor);
  return MINUTOS_DE_BLOQUEO.find((m) => m === n) ?? 0;
}

/** El servidor da este margen de más: manda el reloj del aparato. */
export const GRACIA_MS = 60_000;
/** Cada cuánto, como mucho, el aparato avisa que lo siguen usando. */
export const AVISO_DE_USO_MS = 20_000;
