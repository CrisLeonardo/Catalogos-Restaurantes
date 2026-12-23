/* Qué hay en el plano del salón: lo preguntan Mesas y Tomar pedido. */

import type { FloorPlan } from '@/lib/theme/defaults';
import type { MesaServicio } from './estado';

/** ¿El dueño acomodó su local? Si no, sale el plano automático. */
export function hayPlano(plano: FloorPlan | null): boolean {
  return !!plano?.enabled && plano.tables.length > 0;
}

/** Los niveles que de verdad tienen mesas. */
export function nivelesConMesas(plano: FloorPlan): { id: string; name: string }[] {
  const usados = new Set(plano.tables.map((t) => t.level));
  return plano.levels.filter((l) => usados.has(l.id));
}

export function mesasDelNivel(plano: FloorPlan, nivel: string, mesas: MesaServicio[]): MesaServicio[] {
  const suyas = new Set(plano.tables.filter((t) => t.level === nivel).map((t) => t.n));
  return mesas.filter((m) => suyas.has(m.n));
}
