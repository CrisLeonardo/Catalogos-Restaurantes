/** Contacto oficial de Leogin en la web pública y en recuperación de acceso. */
export const CONTACT_EMAIL = 'leogin.gt@gmail.com';
export const CONTACT_WHATSAPP = '50244922337';
export const CONTACT_ICON = 'whatsapp';
export const CONTACT_VIA = 'por WhatsApp';

/** El primer mensaje de quien tiene un restaurante y quiere probar. */
export const MENSAJE_PROBAR = 'Hola, tengo un restaurante y quiero probar Leogin';

export function contactoHref(mensaje = MENSAJE_PROBAR): string {
  return `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
}
