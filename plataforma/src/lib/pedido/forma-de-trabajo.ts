/* ============================================================
   CÓMO TRABAJA EL EQUIPO — Pedidos en dos formas (2026-12-12)
   ------------------------------------------------------------
   Antes había una docena de interruptores sueltos en Ajustes y nadie
   sabía qué combinación le convenía. Ahora hay cuatro preguntas sobre
   cómo trabaja el local, y dos respuestas ya puestas:

     · Directo     tomas el pedido, cocina lo prepara y cobras.
     · Por etapas  cada avance queda registrado.

   El modo NO se guarda: se deduce de las respuestas. Si alguien cambia
   una a mano, el restaurante queda en «Personalizado» sin perder nada.
   «¿Hay pantalla en la cocina?» no entra en el modo: es un dato del
   local, no una forma de trabajar.
   ============================================================ */

export type FormaDeTrabajo = 'directo' | 'etapas' | 'personalizado';

/** Las respuestas que mueve cada forma de trabajar. */
export interface AjustesDeFlujo {
  /** Los pedidos en línea pasan solos a cocina si nadie los confirma. */
  autoConfirmEnabled: boolean;
  /** Cocina solo ve lo ya confirmado: aceptar se hace en un solo sitio. */
  kdsConfirmFirst: boolean;
  /** Quien prepara también entrega: no hace falta marcar «Listo». */
  entregaQuienPrepara: boolean;
  /** La mesa pagada pasa por «limpiando» antes de quedar libre. */
  pasoLimpieza: boolean;
}

export const FORMAS: Record<Exclude<FormaDeTrabajo, 'personalizado'>, AjustesDeFlujo> = {
  directo: { autoConfirmEnabled: true, kdsConfirmFirst: true, entregaQuienPrepara: true, pasoLimpieza: false },
  etapas: { autoConfirmEnabled: false, kdsConfirmFirst: true, entregaQuienPrepara: false, pasoLimpieza: true },
};

/** Lee las respuestas de una configuración guardada, con sus valores por omisión. */
export function ajustesDeFlujo(c: {
  autoConfirmEnabled?: boolean; kdsConfirmFirst?: boolean;
  entregaQuienPrepara?: boolean; pasoLimpieza?: boolean;
}): AjustesDeFlujo {
  return {
    autoConfirmEnabled: c.autoConfirmEnabled === true,
    kdsConfirmFirst: c.kdsConfirmFirst === true,
    entregaQuienPrepara: c.entregaQuienPrepara === true,
    pasoLimpieza: c.pasoLimpieza !== false,
  };
}

/** Qué forma de trabajar describen estas respuestas. */
export function formaDeTrabajo(c: Parameters<typeof ajustesDeFlujo>[0]): FormaDeTrabajo {
  const a = ajustesDeFlujo(c);
  for (const [forma, f] of Object.entries(FORMAS) as [Exclude<FormaDeTrabajo, 'personalizado'>, AjustesDeFlujo][]) {
    if ((Object.keys(f) as (keyof AjustesDeFlujo)[]).every((k) => a[k] === f[k])) return forma;
  }
  return 'personalizado';
}

/** Hay pantalla en la cocina (ausente = sí, como siempre). */
export function hayPantallaDeCocina(c: { cocinaConPantalla?: boolean }): boolean {
  return c.cocinaConPantalla !== false;
}
