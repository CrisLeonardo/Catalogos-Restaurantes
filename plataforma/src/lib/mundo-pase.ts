import { internalPanelPath } from '@/lib/panel-links';

/* ============================================================
   MUNDO «EL PASE» (rediseño de Pedidos, 2026-12-12)
   ------------------------------------------------------------
   Las pantallas que ya usan el mundo visual nuevo, en UNA sola lista.
   El alcance va en <html data-mundo> y no en un div: los diálogos,
   menús y hojas se montan en <body>, y con el alcance en un div
   saldrían con el sistema viejo. Ver docs/planes/PLAN_REDISENO_EL_PASE.

   - 'pase'        papel y tinta (Ahora, Mesas, Tomar pedidos).
   - 'pase-noche'  la misma gramática en oscuro: la cocina es caliente
                   y la pantalla se mira de lejos (regla R7).

   Cada ola del plan suma aquí sus rutas; ninguna otra pieza decide
   en qué mundo está una pantalla.
   ============================================================ */

export type Mundo = 'pase' | 'pase-noche';

const RUTAS_PASE = ['/admin/pedidos', '/admin/mesas', '/admin/mesero'];
const RUTAS_NOCHE = ['/admin/cocina'];

function cae(ruta: string, prefijos: string[]): boolean {
  return prefijos.some((p) => ruta === p || ruta.startsWith(`${p}/`));
}

/** El mundo de una ruta del panel, o null si sigue con el sistema de siempre.
 *  Acepta la ruta tal como la ve el navegador (`/panel/<slug>/pedidos`) o la
 *  interna (`/admin/pedidos`). */
export function mundoDeRuta(pathname: string | null | undefined): Mundo | null {
  const ruta = internalPanelPath(pathname ?? '').replace(/\/+$/, '') || '/';
  if (cae(ruta, RUTAS_NOCHE)) return 'pase-noche';
  if (cae(ruta, RUTAS_PASE)) return 'pase';
  return null;
}
