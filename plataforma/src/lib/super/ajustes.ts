/* Los ajustes de Leogin, una sola lista: la usan el índice de Ajustes y
   el buscador. */

export type Ajuste = { seg: string; icono: string; titulo: string; detalle: string };

export const GRUPOS_DE_AJUSTES: { nombre: string; ajustes: Ajuste[] }[] = [
  { nombre: 'Tu acceso', ajustes: [
    { seg: 'seguridad', icono: 'shield', titulo: 'Seguridad', detalle: 'Tus teléfonos, tus sesiones y las cuentas con control' },
    { seg: 'avisos', icono: 'bell', titulo: 'App y avisos', detalle: 'Leogin Control en tus aparatos y qué te llega' },
    { seg: 'bitacora', icono: 'libro', titulo: 'Bitácora', detalle: 'Todo lo que se hace desde aquí' },
  ] },
  { nombre: 'Negocio', ajustes: [
    { seg: 'precios', icono: 'tag', titulo: 'Planes y precios', detalle: 'Lo que se ve en la web' },
    { seg: 'reglas', icono: 'clock', titulo: 'Reglas de cobro', detalle: 'Gracia, prueba y pausas' },
    { seg: 'cobro', icono: 'bank', titulo: 'Cómo te pagan', detalle: 'Tarjeta y transferencia' },
    { seg: 'portada', icono: 'globe', titulo: 'Portada de la web', detalle: 'Restaurante y testimonios' },
    { seg: 'contacto', icono: 'phone', titulo: 'Tu contacto', detalle: 'Lo que ven los clientes' },
  ] },
  { nombre: 'Sistema', ajustes: [
    { seg: 'sistema', icono: 'monitor', titulo: 'Estado del sistema', detalle: 'Tareas, correos y pagos en línea' },
    { seg: 'llaves', icono: 'key', titulo: 'Llaves para conectar', detalle: 'Acceso de otros sistemas' },
  ] },
];

export const AJUSTES: Ajuste[] = GRUPOS_DE_AJUSTES.flatMap((g) => g.ajustes);

export const hrefDeAjuste = (a: Pick<Ajuste, 'seg'>) => `/super/ajustes/${a.seg}`;
