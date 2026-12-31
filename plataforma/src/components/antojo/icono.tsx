import { pintarIcono } from '@/components/icons-carta';
import { TRAZOS_CARTA } from '@/lib/iconos/trazos-carta';
import { TRAZO_CAMARA } from '@/lib/iconos/trazos-panel';

/* Los dos íconos de /antojo. Van aparte para que quien llega de un cartel
   no baje los del panel. */
const ICONOS = { camara: TRAZO_CAMARA, cerrar: TRAZOS_CARTA.x };

export function Icono({ name, size }: { name: keyof typeof ICONOS; size: number }) {
  return pintarIcono(ICONOS, { name, size });
}
