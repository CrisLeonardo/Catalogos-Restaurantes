/* ============================================================
   PREMIOS DE PUNTOS: SUGERENCIAS Y FOTO (plan 2026-12-08)
   ------------------------------------------------------------
   Reglas puras, sin base de datos:
     · puntosSugeridos ... cuántos puntos cobrar por un platillo;
     · premiosSugeridos .. los tres para empezar cuando no hay ninguno;
     · fotoDelPremio ..... la foto que se ve (la propia o la del platillo);
     · fotoParaGuardar ... qué se guarda en `image_url`: nada si es la del
                           platillo, para que siga la foto de la carta;
     · canjesPorPremio ... canjes que valen (sin los pedidos anulados).
   Plan: docs/planes/PLAN_ATRAE_Y_PUNTOS_2026-12-08.md
   ============================================================ */

/**
 * Lo que vuelve al cliente en premios por cada quetzal que gasta (8 %).
 * Un platillo de Q18 se gana gastando unos Q225.
 */
export const REGRESO = 0.08;

/** Redondeo amable: de 5 en 5 hasta 100, de 10 en 10 hasta 500 y de 50 en 50 después. */
export function redondearPuntos(n: number): number {
  if (!(n > 0)) return 0;
  const paso = n <= 100 ? 5 : n <= 500 ? 10 : 50;
  return Math.max(paso, Math.round(n / paso) * paso);
}

/**
 * Puntos que conviene cobrar por un premio que vale `precio`, con la regla
 * del restaurante (`tasa` puntos por cada `monto`). null si la regla no da
 * puntos o el precio no sirve.
 */
export function puntosSugeridos(precio: number, tasa: number, monto: number): number | null {
  if (!(precio > 0) || !(tasa > 0) || !(monto > 0)) return null;
  const gasto = precio / REGRESO;
  return redondearPuntos((gasto * tasa) / monto) || null;
}

export interface PlatilloParaPremio {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
}

export interface PremioSugerido {
  product_id: string;
  title: string;
  points_cost: number;
  image_url: string | null;
  precio: number;
}

/**
 * Los tres premios para empezar: platillos baratos entre los más pedidos de
 * la semana; si no alcanzan, los más baratos con foto y después los demás.
 * Nunca uno que ya es premio ni uno sin precio.
 */
export function premiosSugeridos(
  platillos: readonly PlatilloParaPremio[],
  masPedidos: readonly { id: string }[],
  tasa: number,
  monto: number,
  yaSonPremio: ReadonlySet<string> = new Set(),
  cuantos = 3,
): PremioSugerido[] {
  const libres = platillos.filter((p) => Number(p.price) > 0 && !yaSonPremio.has(p.id));
  const porId = new Map(libres.map((p) => [p.id, p]));
  const baratos = (xs: PlatilloParaPremio[]) => [...xs].sort((a, b) => Number(a.price) - Number(b.price));

  const top = baratos(masPedidos.slice(0, 10).map((m) => porId.get(m.id)).filter((p): p is PlatilloParaPremio => !!p));
  const conFoto = baratos(libres.filter((p) => p.image_url));
  const resto = baratos(libres);

  const elegidos: PlatilloParaPremio[] = [];
  for (const p of [...top, ...conFoto, ...resto]) {
    if (elegidos.length >= cuantos) break;
    if (!elegidos.some((e) => e.id === p.id)) elegidos.push(p);
  }
  return elegidos
    .map((p) => ({ p, pts: puntosSugeridos(Number(p.price), tasa, monto) }))
    .filter((x): x is { p: PlatilloParaPremio; pts: number } => x.pts !== null)
    .map(({ p, pts }) => ({ product_id: p.id, title: p.name, points_cost: pts, image_url: p.image_url, precio: Number(p.price) }));
}

/** La foto que se ve: la propia del premio o, si no tiene, la del platillo. */
export function fotoDelPremio(propia: string | null | undefined, delPlatillo: string | null | undefined): string | null {
  return (propia && propia.trim()) || (delPlatillo && delPlatillo.trim()) || null;
}

/**
 * Lo que se guarda en `image_url`. Si es la misma que la del platillo, no se
 * guarda: así el premio sigue a la foto de la carta cuando esta cambia. La
 * carta del comensal ya cae a la foto del platillo (`getPublicRewards`).
 */
export function fotoParaGuardar(elegida: string | null | undefined, delPlatillo: string | null | undefined): string | null {
  const f = (elegida ?? '').trim();
  if (!f) return null;
  if (delPlatillo && f === delPlatillo.trim()) return null;
  return f;
}

/** Ventana de los canjes que se cuentan en Puntos › Premios. */
export const DIAS_CANJES = 30;

export interface MovimientoCanje { reward_id: string | null; order_id: string | null; tipo: string }

/** Canjes por premio que siguen valiendo: los de un pedido anulado (con su `REFUND`) no cuentan. */
export function canjesPorPremio(movs: readonly MovimientoCanje[]): Map<string, number> {
  const anulados = new Set(movs.filter((m) => m.tipo === 'REFUND' && m.order_id).map((m) => m.order_id as string));
  const out = new Map<string, number>();
  for (const m of movs) {
    if (m.tipo !== 'REDEEM_REWARD' || !m.reward_id) continue;
    if (m.order_id && anulados.has(m.order_id)) continue;
    out.set(m.reward_id, (out.get(m.reward_id) ?? 0) + 1);
  }
  return out;
}
