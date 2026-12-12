import { internalPanelPath } from '@/lib/panel-links';

/* ============================================================
   MUNDO «EL PASE» (rediseño de Pedidos, 2026-12-12)
   ------------------------------------------------------------
   Las pantallas que ya usan el mundo visual nuevo, en UNA sola lista.
   El alcance va en <html data-mundo> y no en un div: los diálogos,
   menús y hojas se montan en <body>, y con el alcance en un div
   saldrían con el sistema viejo. Ver docs/planes/PLAN_REDISENO_EL_PASE.

   - 'pase'         Ahora, Mesas, Tomar pedidos.
   - 'pase-cocina'  el tablero de Cocina, que remapea además sus tokens
                    propios (--k-*).

   La PALETA no la decide el mundo sino el interruptor claro/oscuro del
   panel (data-scheme): papel y tinta en claro, «noche» en oscuro. Si el
   mundo fijara la paleta, las reglas del panel para el otro esquema se
   seguirían aplicando encima y saldría una mezcla de los dos.

   Cada ola del plan suma aquí sus rutas; ninguna otra pieza decide
   en qué mundo está una pantalla.
   ============================================================ */

export type Mundo = 'pase' | 'pase-cocina';

const RUTAS_PASE = ['/admin/pedidos', '/admin/mesas', '/admin/mesero'];
const RUTAS_COCINA = ['/admin/cocina'];

function cae(ruta: string, prefijos: string[]): boolean {
  return prefijos.some((p) => ruta === p || ruta.startsWith(`${p}/`));
}

/** El mundo de una ruta del panel, o null si sigue con el sistema de siempre.
 *  Acepta la ruta tal como la ve el navegador (`/panel/<slug>/pedidos`) o la
 *  interna (`/admin/pedidos`). */
export function mundoDeRuta(pathname: string | null | undefined): Mundo | null {
  const ruta = internalPanelPath(pathname ?? '').replace(/\/+$/, '') || '/';
  if (cae(ruta, RUTAS_COCINA)) return 'pase-cocina';
  if (cae(ruta, RUTAS_PASE)) return 'pase';
  return null;
}
