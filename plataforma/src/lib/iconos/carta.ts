/* Tabla de íconos de la carta del comensal.
   ------------------------------------------------------------
   Los íconos se piden por nombre (`<Icon name="plus" />`), así que la
   tabla viaja entera al navegador de quien la importe. La carta baja solo
   la suya, sin los del panel (auditoría de lanzamiento, LZ-12);
   iconos-carta.test.ts lo vigila. */

import type { Trazo } from './trazo';
import { TRAZOS_CARTA } from './trazos-carta';
import { TRAZOS_COMIDA as C } from './trazos-comida';

/* Nombres de la biblioteca anterior. Siguen guardados en categorías y
   platillos de muchos restaurantes: no se quitan, se pintan con el dibujo
   propio que les toca. */
const NOMBRES_ANTERIORES = {
  coffee: C.cafe,
  bagel: C.donas,
  croissant: C.croissants,
  ice: C.helados,
  cookie: C.galletas,
  leaf: C.vegano,
  star: C.favoritos,
  sparkle: C.novedades,
  milk: C.leche,
  wheat: C.trigo,
  utensils: C.general,
  chicken: C.pollo,
  fries: C.papas,
  softDrink: C.bebidas,
  burger: C.hamburguesa,
  taco: C.tacos,
  steak: C.carnes,
  rice: C.arroces,
  noodles: C.pasta,
  shrimp: C.camarones,
  sandwich: C.sandwiches,
  egg: C.huevo,
} satisfies Record<string, Trazo>;

export const ICONOS_CARTA: Record<string, Trazo> = {
  ...TRAZOS_CARTA,
  arrowDown: TRAZOS_CARTA.chevronDown,
  ...C,
  ...NOMBRES_ANTERIORES,
};
