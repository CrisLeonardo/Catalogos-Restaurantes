import { CONTROL_TOTAL } from '@/lib/permisos-trabajo';
import { stableRootUrl, authPathFor, panelPath } from '@/lib/tenant';

/* ============================================================
   EL ACCESO DE UNA CARTA DE MUESTRA — sin dependencias de servidor
   ------------------------------------------------------------
   Usuario «demo» y una contraseña fácil de dictar. Lo usan la hoja del
   prospecto, el Excel y el alta (lib/super/acceso-muestra.ts).
   ============================================================ */

export const USUARIO_DE_MUESTRA = 'demo';

/** Todo el servicio y la carta. Sin el equipo; el cobro del plan no se delega nunca. */
export const PERMISOS_DE_MUESTRA = CONTROL_TOTAL.filter((k) => k !== 'personal');

/** Con su restaurante detrás vale en cualquier pantalla de entrada. */
export const usuarioCompleto = (slug: string) => `${USUARIO_DE_MUESTRA}@${slug}`;

export const panelDeMuestra = (slug: string) => `${stableRootUrl()}${panelPath(slug)}`;

/** Su pantalla de entrada, con el usuario puesto y directo a sus pedidos. */
export const entradaDeMuestra = (slug: string) =>
  `${stableRootUrl()}${authPathFor('/admin/login', slug)}?usuario=${USUARIO_DE_MUESTRA}&next=${encodeURIComponent(`${panelPath(slug)}/pedidos`)}`;

// Cortas, sin tildes ni eñes: se dictan y se teclean en cualquier teléfono.
const PALABRAS = [
  'mango', 'canela', 'tamal', 'cacao', 'marimba', 'cedro', 'jocote', 'volcan', 'lago', 'ceiba', 'horno', 'comal',
  'molino', 'maple', 'pepita', 'ayote', 'frijol', 'melon', 'papaya', 'coco', 'limon', 'guayaba', 'nance', 'zapote',
  'miel', 'trigo', 'queso', 'salsa', 'brasa', 'olla', 'taza', 'plato', 'mesa', 'fuego', 'sal', 'menta',
];

/** «mango-4827»: ocho caracteres o más. `azar(n)` devuelve un entero de 0 a n-1. */
export function claveDeMuestra(azar: (n: number) => number): string {
  return `${PALABRAS[azar(PALABRAS.length)]}-${String(azar(10_000)).padStart(4, '0')}`;
}
