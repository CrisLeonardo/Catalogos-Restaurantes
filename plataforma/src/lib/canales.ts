/* Aparte de lib/channels.ts, que consulta la base: esta lista también la usa la
   pantalla de Canales, en el navegador. */

/** Canales que acepta la ingesta. Coincide con el CHECK de orders.source. */
export const CHANNELS = ['PEDIDOSYA', 'RAPPI', 'UBEREATS', 'OTRO'] as const;
export type Channel = (typeof CHANNELS)[number];
