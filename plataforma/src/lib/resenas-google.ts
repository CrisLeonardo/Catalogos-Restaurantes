/* ============================================================
   RESEÑAS EN GOOGLE DESDE LA ENCUESTA (migración 208)
   ------------------------------------------------------------
   Maqueta aprobada el 2026-11-30:
   docs/diseno/MAQUETA_RESENAS_GOOGLE_2026-11-30.html

   La regla que manda: Google prohíbe pedir reseñas solo a los clientes
   contentos («review gating»). Por eso el botón de Google sale IGUAL
   para cualquier calificación; lo que cambia con una mala calificación
   es lo de adentro: el dueño recibe un aviso al teléfono al momento.

   Aquí vive lo que se puede probar sin pantalla: qué enlace se acepta,
   los textos y cuándo se avisa.
   ============================================================ */

import { waDigits } from '@/lib/reminder';

/** Con 1 o 2 estrellas, aviso al teléfono del dueño. */
export const UMBRAL_AVISO = 2;
const MAX_ENLACE = 500;

/** Dominios de Google desde los que se piden reseñas. */
const DOMINIOS_GOOGLE = [
  /^g\.page$/,
  /^maps\.app\.goo\.gl$/,
  /^goo\.gl$/,
  /^(www\.|search\.|maps\.|business\.)?google\.com(\.[a-z]{2})?$/,
];

export type EnlaceGoogle = { ok: true; url: string } | { ok: false; error: string };

/**
 * El enlace que pegó el dueño, listo para guardar, o por qué no sirve.
 * Vacío significa «quitar el enlace».
 */
export function normalizarEnlaceGoogle(texto: string | null | undefined): EnlaceGoogle | { ok: true; url: null } {
  const limpio = (texto ?? '').trim();
  if (!limpio) return { ok: true, url: null };
  if (limpio.length > MAX_ENLACE) return { ok: false, error: 'Ese enlace es demasiado largo. Copia el de «Pedir reseñas» de tu Perfil de Empresa.' };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(limpio) ? limpio : `https://${limpio}`);
  } catch {
    return { ok: false, error: 'Eso no parece un enlace. Pega el de «Pedir reseñas» de tu Perfil de Empresa en Google.' };
  }
  if (url.protocol === 'http:') url.protocol = 'https:';
  if (url.protocol !== 'https:') return { ok: false, error: 'El enlace tiene que empezar con https://.' };
  const host = url.hostname.toLowerCase();
  if (!DOMINIOS_GOOGLE.some((re) => re.test(host))) {
    return { ok: false, error: 'Tiene que ser un enlace de Google (g.page, maps.app.goo.gl o google.com).' };
  }
  return { ok: true, url: url.toString() };
}

/** El primer nombre del cliente, para agradecerle sin sonar a formulario. */
export function primerNombre(nombre: string | null | undefined): string {
  return (nombre ?? '').trim().split(/\s+/)[0] ?? '';
}

/** Texto del espacio del comentario según la calificación elegida. */
export function invitacionAComentar(calificacion: number, restaurante: string): string {
  if (calificacion > 0 && calificacion <= 3) return `¿Qué salió mal? ${restaurante} lo lee en este momento`;
  return 'Comentario opcional…';
}

/** Lo que se le dice al comensal después de enviar. */
export function agradecimiento(calificacion: number, nombre: string | null | undefined, restaurante: string): { titulo: string; detalle: string } {
  const quien = primerNombre(nombre);
  if (calificacion <= UMBRAL_AVISO) {
    return {
      titulo: quien ? `Gracias por decírnoslo, ${quien}` : 'Gracias por decírnoslo',
      detalle: `${restaurante} ya lo recibió en su teléfono.`,
    };
  }
  return {
    titulo: quien ? `¡Gracias, ${quien}!` : '¡Gracias!',
    detalle: `Le pasamos tu calificación a ${restaurante}.`,
  };
}

/** Pregunta sobre el botón de Google: la misma invitación para todos. */
export function invitacionAGoogle(calificacion: number): string {
  return calificacion <= UMBRAL_AVISO
    ? '¿Quieres contarlo también en Google?'
    : '¿Quieres contarlo también en Google? A otros les ayuda a decidir.';
}

export const avisaAlDueno = (calificacion: number) => calificacion >= 1 && calificacion <= UMBRAL_AVISO;

/** El aviso al teléfono del dueño por una calificación baja. */
export function avisoCalificacionBaja(input: { calificacion: number; nombre?: string | null; numero?: string | null; comentario?: string | null }) {
  const quien = primerNombre(input.nombre) || 'Un cliente';
  const pedido = input.numero ? ` · pedido ${input.numero}` : '';
  const comentario = (input.comentario ?? '').trim();
  return {
    title: `${input.calificacion}★ de ${quien}${pedido}`,
    body: comentario ? `«${comentario.slice(0, 140)}» Toca para verla.` : 'Sin comentario. Toca para verla y escribirle.',
    tag: 'calificacion-baja',
    url: '/admin/encuestas?filtro=bajas',
  };
}

/** WhatsApp para escribirle al cliente, o null si el pedido no dejó teléfono. */
export function whatsappAlCliente(telefono: string | null | undefined, nombre: string | null | undefined, restaurante: string): string | null {
  const numero = waDigits(telefono);
  if (!numero) return null;
  const quien = primerNombre(nombre);
  const texto = `Hola${quien ? ` ${quien}` : ''}, te escribimos de ${restaurante}. Vimos tu calificación y queremos saber qué pasó para arreglarlo.`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
