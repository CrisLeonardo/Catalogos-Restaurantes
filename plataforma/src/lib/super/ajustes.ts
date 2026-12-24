/* Los ajustes de Leogin, una sola lista: la usan la pantalla de Ajustes y
   el buscador. */

export type Ajuste = { seg: string; icono: string; titulo: string; detalle: string };

export const AJUSTES: Ajuste[] = [
  { seg: '', icono: 'wallet', titulo: 'Planes y reglas de cobro', detalle: 'Precios, prueba y días de gracia' },
  { seg: 'soporte', icono: 'whatsapp', titulo: 'Contacto y formas de pago', detalle: 'Lo que ven tus clientes para escribirte y pagarte' },
  { seg: 'portada', icono: 'globe', titulo: 'Portada de la web', detalle: 'Carta de ejemplo y testimonios' },
  { seg: 'api', icono: 'key', titulo: 'Llaves', detalle: 'Accesos para programas externos' },
  { seg: 'bitacora', icono: 'libro', titulo: 'Bitácora', detalle: 'Todo lo que se hace desde aquí' },
];

export const hrefDeAjuste = (a: Ajuste) => `/super/configuracion${a.seg ? `/${a.seg}` : ''}`;
