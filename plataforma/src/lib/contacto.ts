/* ============================================================
   CONTACTO DE LEOGIN — una sola fuente (auditoría 28-nov, P0-06)
   ------------------------------------------------------------
   Antes cada pantalla (landing, /planes, /descargas, recuperar,
   suscripción, legales, la tarjeta de función bloqueada) traía su
   propia copia del correo y del número. Ahora todas leen de aquí.

   · `NEXT_PUBLIC_CONTACT_WHATSAPP`: solo dígitos, con código de país
     (502…). Con número, los botones abren WhatsApp con el mensaje
     ya escrito; sin número, abren el correo.
   · `NEXT_PUBLIC_CONTACT_EMAIL`: el correo de contacto.

   TODO(leonardo): poner el correo de dominio y el número de WhatsApp
   Business en Render. Mientras no estén, el correo de respaldo es el
   de abajo (el único sitio del código donde aparece).
   ============================================================ */

const CORREO_DE_RESPALDO = 'crisleonardo100@gmail.com';

export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || CORREO_DE_RESPALDO;
export const CONTACT_WHATSAPP = (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP ?? '').replace(/\D/g, '') || null;

/** El primer mensaje de quien tiene un restaurante y quiere probar. */
export const MENSAJE_PROBAR = 'Hola, tengo un restaurante y quiero probar Leogin';

/** El ícono y la forma de decirlo siguen al canal REAL del enlace. Antes los
 *  botones decían «WhatsApp» con su ícono aunque abrieran un correo
 *  (auditoría 2026-11-03, F02). */
export const CONTACT_ICON: 'whatsapp' | 'mail' = CONTACT_WHATSAPP ? 'whatsapp' : 'mail';
export const CONTACT_VIA = CONTACT_WHATSAPP ? 'por WhatsApp' : 'por correo';

/** Enlace de contacto: WhatsApp si hay número configurado, si no correo. */
export function contactoHref(mensaje = MENSAJE_PROBAR, asunto = mensaje): string {
  return CONTACT_WHATSAPP
    ? `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(mensaje)}`
    : `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`;
}

/** Solo WhatsApp (null sin número): para el botón verde de la cabecera. */
export function whatsappHref(mensaje = MENSAJE_PROBAR): string | null {
  return CONTACT_WHATSAPP ? `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(mensaje)}` : null;
}
