/* Íconos del panel, el super admin y la web: dibujos propios de Leogin
   (maqueta aprobada 2026-12-30). La firma `<Icon name="x" size={} />` es la
   de siempre. Sirve en server y cliente.

   La parte que usa la carta del comensal vive en icons-carta.tsx (para que
   un teléfono no baje los íconos del panel); aquí se le suman los demás. */

import { ICONOS_CARTA, IconoDieta, pintarIcono, type IconProps } from '@/components/icons-carta';
import type { Trazo } from '@/lib/iconos/trazo';
import { TRAZOS_PANEL } from '@/lib/iconos/trazos-panel';

export { IconoDieta };

export const ICON_PATHS: Record<string, Trazo> = {
  ...ICONOS_CARTA,
  ...TRAZOS_PANEL,
  sol: TRAZOS_PANEL.sun,
};

export type IconName = keyof typeof ICON_PATHS;

export function Icon(props: IconProps) {
  return pintarIcono(ICON_PATHS, props);
}
