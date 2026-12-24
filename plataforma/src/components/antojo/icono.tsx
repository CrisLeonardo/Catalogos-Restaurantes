import { Camera01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { pintarIcono } from '@/components/icons-carta';

/* Los dos íconos de /antojo. Van aparte para que quien llega de un cartel
   no baje los del panel. */
const ICONOS = { camara: Camera01Icon, cerrar: Cancel01Icon };

export function Icono({ name, size }: { name: keyof typeof ICONOS; size: number }) {
  return pintarIcono(ICONOS, { name, size });
}
