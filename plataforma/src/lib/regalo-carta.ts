/* ============================================================
   EL REGALO DE LEALTAD, DICHO ANTES DE PEDIR (plan 2026-12-08)
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08.html
   (pantallas 1 y 2). Lealtad ya daba puntos de bienvenida
   (`loyalty_settings.signup_bonus`, una vez, en el primer pedido con cuenta)
   y «el primer pedido suma el doble» (`primer_pedido_doble`), pero el
   comensal se enteraba en la confirmación, cuando ya había pedido sin cuenta.

     · regaloEnCartaEncendido . el dueño puede apagar la tarjeta (Lealtad ›
                                Reglas); va en `module_settings.loyalty`,
                                sin migración, encendida por omisión;
     · textosDelRegalo ........ lo que dice la tarjeta de la carta, con los
                                números del restaurante;
     · puntosDelCarrito ....... lo que suma este carrito, con la MISMA regla
                                que acredita el servidor (por línea, hacia
                                abajo; los canjes no suman);
     · lineaDePuntos .......... lo que se dice al pagar.

   Funciones puras: la carta y el pago las usan en el navegador.
   ============================================================ */

import type { ReglaPuntos } from '@/lib/puntos-platillo';

/** Lo que el restaurante regala por empezar con cuenta. */
export interface RegaloCarta {
  /** Puntos de bienvenida (0 = no hay). */
  bono: number;
  /** El primer pedido con cuenta suma el doble. */
  doble: boolean;
}

/** «Avisar en la carta del regalo de bienvenida». Encendido por omisión. */
export function regaloEnCartaEncendido(moduleSettings: unknown): boolean {
  const loyalty = (moduleSettings as { loyalty?: { regaloEnCarta?: unknown } } | null | undefined)?.loyalty;
  return loyalty?.regaloEnCarta !== false;
}

const pts = (n: number, es: boolean) => (es ? `${n} ${n === 1 ? 'punto' : 'puntos'}` : `${n} ${n === 1 ? 'point' : 'points'}`);

/** La tarjeta de arriba de la carta: título corto y una línea. */
export function textosDelRegalo(r: RegaloCarta, es = true): { titulo: string; detalle: string } {
  const bono = Math.max(0, Math.floor(r.bono) || 0);
  if (bono > 0 && r.doble) {
    return es
      ? { titulo: `${pts(bono, es)} de regalo`, detalle: 'Entra y tu primer pedido suma el doble' }
      : { titulo: `${pts(bono, es)} as a gift`, detalle: 'Sign in and your first order earns double' };
  }
  if (bono > 0) {
    return es
      ? { titulo: `${pts(bono, es)} de regalo`, detalle: 'Entra y te los damos en tu primer pedido' }
      : { titulo: `${pts(bono, es)} as a gift`, detalle: 'Sign in and get them with your first order' };
  }
  if (r.doble) {
    return es
      ? { titulo: 'Tu primer pedido suma el doble', detalle: 'Entra y junta puntos para tus premios' }
      : { titulo: 'Your first order earns double', detalle: 'Sign in and collect points for rewards' };
  }
  return es
    ? { titulo: 'Gana puntos en cada pedido', detalle: 'Entra y canjéalos por premios' }
    : { titulo: 'Earn points with every order', detalle: 'Sign in and redeem them for rewards' };
}

export interface LineaPuntos {
  productId: string;
  /** Precio unitario final. */
  price: number;
  quantity: number;
  /** Las líneas de canje no suman. */
  rewardId?: string;
}

/**
 * Lo que suma el carrito con la regla del restaurante: por línea, los puntos
 * propios del platillo × cantidad o `rate` por cada `amount` del subtotal,
 * redondeado hacia abajo (igual que `leogin_puntos_compra`).
 */
export function puntosDelCarrito(lineas: readonly LineaPuntos[], regla: ReglaPuntos, propios: Readonly<Record<string, number>> = {}): number {
  const rate = Number(regla.rate);
  const amount = Number(regla.amount);
  let total = 0;
  for (const l of lineas) {
    if (l.rewardId) continue;
    const q = Math.max(0, Math.floor(Number(l.quantity)) || 0);
    const p = propios[l.productId];
    if (p !== undefined && p !== null) { total += Math.max(0, Math.floor(Number(p)) || 0) * q; continue; }
    if (!(rate > 0) || !(amount > 0)) continue;
    total += Math.floor((Number(l.price) * q * rate) / amount);
  }
  return Math.max(0, total);
}

/**
 * Lo que se dice al pagar. `primero`: no tiene puntos todavía en este
 * restaurante (null = no se sabe: quien no ha entrado). Sin cuenta se habla
 * en condicional: el doble y el regalo valen solo si es su primer pedido aquí.
 */
export function lineaDePuntos(
  puntos: number,
  r: RegaloCarta,
  cuenta: { conCuenta: boolean; primero: boolean | null },
): { titulo: string; detalle: string | null } | null {
  const bono = Math.max(0, Math.floor(r.bono) || 0);
  const base = Math.max(0, Math.floor(puntos) || 0);
  const doble = r.doble ? base : 0;
  if (cuenta.conCuenta) {
    if (cuenta.primero) {
      const total = base + doble + bono;
      if (total <= 0) return null;
      const partes = [base > 0 && `${base} por el pedido`, doble > 0 && 'el doble por ser el primero', bono > 0 && `${bono} de regalo`].filter(Boolean) as string[];
      return { titulo: `Este pedido te da ${pts(total, true)}`, detalle: partes.length > 1 ? `${unir(partes)}.` : null };
    }
    return base > 0 ? { titulo: `Este pedido te da ${pts(base, true)}`, detalle: null } : null;
  }
  if (base <= 0 && bono <= 0) return null;
  const extra = [doble > 0 && 'el doble', bono > 0 && `${bono} de regalo`].filter(Boolean) as string[];
  const total = base + doble + bono;
  if (base <= 0) {
    return { titulo: `Con tu cuenta, ${pts(bono, true)} de regalo`, detalle: 'En tu primer pedido aquí.' };
  }
  return {
    titulo: `Con tu cuenta, este pedido suma ${pts(base, true)}`,
    detalle: extra.length ? `Si es tu primer pedido aquí: ${unir(extra)} (${pts(total, true)} en total).` : null,
  };
}

function unir(partes: string[]): string {
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}
