/* ============================================================
   DEMO POR CASO: MOSTRADOR Y MESAS
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/MAQUETA_DEMO_POR_CASO_Y_CUPO_2026-11-25.html §1.

   En mostrador se quiere ver tomar el pedido, cobrar y cerrar caja.
   Quien atiende mesas quiere ver la mesa: comanda con nota,
   cocina, dividir la cuenta y liberar la mesa. Hasta 2026-11-25 las dos
   demos abrían la misma carta del comensal.

   Todo pasa en la memoria del navegador: no hay base, pedido ni caja.
   Aquí vive solo lo que se puede probar sin pantalla: los pasos, el
   cambio, el reparto en partes iguales y qué platillos se enseñan.
   La pantalla está en `components/pidelo/demo-operativa.tsx`.
   ============================================================ */

import { PLANS, esPlanPublico, planPriceLabel, type PlanPricing } from './plans';
import { planIncluye, planMinimo } from './planes-comparativa';
import type { PlanAlta } from './alta';

export type CasoDemo = 'mostrador' | 'mesas';

export const PASOS: Record<CasoDemo, readonly string[]> = {
  mostrador: ['Tomar el pedido', 'Cobrar y dar cambio', 'Cocina lo prepara', 'Cerrar caja'],
  mesas: ['Abrir la mesa', 'Tomar la comanda', 'Cocina lo prepara', 'Servir', 'Dividir la cuenta', 'Liberar la mesa'],
};

/** Fondo con el que abre la caja de la demo. */
export const FONDO_DEMO = 100;

export function casoDemo(valor: unknown): CasoDemo | null {
  return valor === 'mostrador' || valor === 'mesas' ? valor : null;
}

/**
 * El plan que ofrece la demo operativa (correcciones dic-2026, D12-01): el
 * más barato que trae lo que se acaba de ver —cocina y panel de mesero—, no
 * Premium. Si ya venía con un plan elegido que también lo trae, se respeta.
 */
export function planDeLaDemo(elegido?: unknown): PlanAlta {
  const loTrae = (p: PlanAlta) => planIncluye(p, 'waiter') && planIncluye(p, 'kitchen');
  return esPlanPublico(elegido) && loTrae(elegido) ? elegido : planMinimo('waiter');
}

/** La invitación con que termina la demo. Sin tarifa leída no se inventa nada. */
export function invitacionDemo(plan: PlanAlta, pricing: PlanPricing | null): { boton: string; detalle: string } {
  const nombre = PLANS[plan].name;
  if (!pricing) return { boton: `Empezar con ${nombre}`, detalle: '' };
  const precio = planPriceLabel(pricing, plan);
  return pricing.trialDays > 0
    ? { boton: `Probar ${nombre} ${pricing.trialDays} días gratis`, detalle: `${precio} después. Sin tarjeta.` }
    : { boton: `Empezar con ${nombre}`, detalle: `${precio}.` };
}

const centavos = (n: number) => Math.round(n * 100);

/** El cambio de un pago en efectivo, o null si no alcanza. */
export function cambio(total: number, recibido: number): number | null {
  const c = centavos(recibido) - centavos(total);
  return c < 0 ? null : c / 100;
}

/** Billetes que tiene sentido ofrecer para pagar `total`: el exacto, el
    siguiente múltiplo de 5 y de 10, y Q100/Q200 si alcanzan. */
export function billetesSugeridos(total: number): number[] {
  const t = Math.ceil(total);
  const opciones = [total, Math.ceil(t / 5) * 5, Math.ceil(t / 10) * 10, 50, 100, 200]
    .filter((n) => n >= total);
  return [...new Set(opciones.map((n) => centavos(n) / 100))].sort((a, b) => a - b).slice(0, 4);
}

/** `total` en `n` partes que suman exacto: el centavo que sobra va a las
    primeras. Q70 entre 3 → 23.34, 23.33, 23.33 (el caso de la auditoría). */
export function partesIguales(total: number, n: number): number[] {
  const partes = Math.max(1, Math.trunc(n));
  const c = centavos(total);
  const base = Math.floor(c / partes);
  const sobra = c - base * partes;
  return Array.from({ length: partes }, (_, i) => (base + (i < sobra ? 1 : 0)) / 100);
}

export interface PlatoDemo { id: string; nombre: string; precio: number }

/** El final de la demo de mesas (D12-12): lo que hizo ESTE visitante. La nota
    va en el primer platillo, igual que en la comanda. */
export function resumenDeMesa(
  lineas: Array<PlatoDemo & { cantidad: number }>, sinCebolla: boolean, fmt: (n: number) => string,
): Array<{ titulo: string; detalle: string }> {
  const total = lineas.reduce((c, l) => c + centavos(l.precio) * l.cantidad, 0) / 100;
  return [
    {
      titulo: sinCebolla ? 'Comanda con nota' : 'Comanda',
      detalle: lineas.map((l, i) => `${l.cantidad}× ${l.nombre}${sinCebolla && i === 0 ? ', sin cebolla' : ''}`).join(' · '),
    },
    { titulo: 'Cocina', detalle: `La recibió con la mesa${sinCebolla ? ' y la nota' : ''}` },
    { titulo: 'Cuenta dividida entre tres', detalle: `${partesIguales(total, 3).map(fmt).join(' + ')} = ${fmt(total)}` },
    { titulo: `Mesa ${MESA_DEMO} liberada`, detalle: 'Lista para el siguiente cliente' },
  ];
}

/** Los platillos preferidos de Rincón 502 para la demo (los de la auditoría
    y la maqueta). Si la carta cambia, se completan con los primeros que haya. */
const PREFERIDOS = ['Rincón Clásica', 'Limonada con Menta', 'Doble Bacon', 'Café Americano', 'Papas a la Francesa con Queso', 'Tres Leches'];

export function platosDeDemo(
  productos: { id: string; name: string; price: number; is_available?: boolean | null }[],
  cuantos = 6,
): PlatoDemo[] {
  const disponibles = productos.filter((p) => p.is_available !== false && Number(p.price) > 0);
  const norm = (s: string) => s.trim().toLowerCase();
  const elegidos: typeof disponibles = [];
  for (const nombre of PREFERIDOS) {
    const p = disponibles.find((x) => norm(x.name) === norm(nombre));
    if (p) elegidos.push(p);
  }
  for (const p of disponibles) {
    if (elegidos.length >= cuantos) break;
    if (!elegidos.includes(p)) elegidos.push(p);
  }
  return elegidos.slice(0, cuantos).map((p) => ({ id: p.id, nombre: p.name, precio: Number(p.price) }));
}

/* ============================================================
   DEMO GUIADA (maqueta aprobada el 2026-11-30:
   docs/diseno/MAQUETA_DEMO_GUIADA_2026-11-30.html)
   ------------------------------------------------------------
   · «Toca aquí»: `objetivoDe` dice qué es lo siguiente que se toca.
   · «Hazlo por mí» y «Verla sola» tocan ese mismo objetivo con `tocar`,
     así que la demo sola recorre exactamente el camino que se señala.
   · «Al mismo tiempo»: qué vieron la cocina, la caja, el salón y el
     dueño después de cada acción (`alMismoTiempo`).
   ============================================================ */

/** La mesa que se atiende en la demo de mesas. */
export const MESA_DEMO = 4;
/** Número de la comanda que aparece en la demo. */
export const NUMERO_DEMO = 121;
/** Cuántos platillos sugiere la guía antes de pasar a cobrar. */
const PLATOS_GUIADOS = 2;

export interface EstadoDemo {
  paso: number;
  cuenta: Record<string, number>;
  sinCebolla: boolean;
  recibido: number | null;
  pagadas: boolean[];
}

export const ESTADO_INICIAL: EstadoDemo = { paso: 0, cuenta: {}, sinCebolla: true, recibido: null, pagadas: [false, false, false] };

export function totalDe(platos: PlatoDemo[], cuenta: Record<string, number>): number {
  return platos.reduce((c, p) => c + centavos(p.precio) * (cuenta[p.id] ?? 0), 0) / 100;
}

/** El billete con que paga el cliente de la demo: Q100 si alcanza, o el mayor sugerido. */
export function billeteDeDemo(total: number): number {
  const opciones = billetesSugeridos(total);
  return opciones.includes(100) ? 100 : opciones[opciones.length - 1];
}

/** Paso en que termina cada caso: mostrador en su paso 4 (la caja
    cuadrada); mesas, después de liberar la mesa. */
export const ultimoPaso = (caso: CasoDemo) => (caso === 'mostrador' ? 3 : PASOS.mesas.length);

export type Objetivo =
  | { tipo: 'platillo'; id: string }
  | { tipo: 'mesa'; numero: number }
  | { tipo: 'billete'; valor: number }
  | { tipo: 'parte'; indice: number }
  | { tipo: 'boton' };

/** Lo siguiente que hay que tocar, o null cuando la demo ya terminó. */
export function objetivoDe(caso: CasoDemo, platos: PlatoDemo[], e: EstadoDemo): Objetivo | null {
  /* La guía sugiere los dos primeros platillos (Rincón Clásica y Limonada).
     Si la persona eligió otros, con dos basta para pasar a cobrar. */
  const elegirPlatos = (): Objetivo => {
    const elegidos = platos.filter((p) => (e.cuenta[p.id] ?? 0) > 0).length;
    const falta = platos.slice(0, PLATOS_GUIADOS).find((p) => !((e.cuenta[p.id] ?? 0) > 0));
    return falta && elegidos < PLATOS_GUIADOS ? { tipo: 'platillo', id: falta.id } : { tipo: 'boton' };
  };
  if (caso === 'mostrador') {
    if (e.paso === 0) return elegirPlatos();
    if (e.paso === 1) return e.recibido == null ? { tipo: 'billete', valor: billeteDeDemo(totalDe(platos, e.cuenta)) } : { tipo: 'boton' };
    if (e.paso === 2) return { tipo: 'boton' };
    return null;
  }
  if (e.paso === 0) return { tipo: 'mesa', numero: MESA_DEMO };
  if (e.paso === 1) return elegirPlatos();
  if (e.paso === 2 || e.paso === 3 || e.paso === 5) return { tipo: 'boton' };
  if (e.paso === 4) {
    const indice = e.pagadas.findIndex((p) => !p);
    return indice >= 0 ? { tipo: 'parte', indice } : { tipo: 'boton' };
  }
  return null;
}

/** Toca el objetivo del momento: lo mismo que haría la persona. */
export function tocar(caso: CasoDemo, platos: PlatoDemo[], e: EstadoDemo): EstadoDemo {
  const o = objetivoDe(caso, platos, e);
  if (!o) return e;
  switch (o.tipo) {
    case 'platillo': return { ...e, cuenta: { ...e.cuenta, [o.id]: (e.cuenta[o.id] ?? 0) + 1 } };
    case 'mesa': return { ...e, paso: 1 };
    case 'billete': return { ...e, recibido: o.valor };
    case 'parte': return { ...e, pagadas: e.pagadas.map((p, i) => (i === o.indice ? true : p)) };
    case 'boton': return { ...e, paso: e.paso + 1 };
  }
}

/** «Hazlo por mí»: toca lo necesario hasta terminar el paso actual. */
export function hacerPaso(caso: CasoDemo, platos: PlatoDemo[], e: EstadoDemo): EstadoDemo {
  let actual = e;
  for (let i = 0; i < 12 && actual.paso === e.paso; i++) {
    const siguiente = tocar(caso, platos, actual);
    if (siguiente === actual) break;
    actual = siguiente;
  }
  return actual;
}

export type RolEquipo = 'cocina' | 'caja' | 'salon' | 'duenio';
export interface LineaEquipo { rol: RolEquipo; texto: string; nueva: boolean }

export const NOMBRE_ROL: Record<RolEquipo, string> = { cocina: 'Cocina', caja: 'Caja', salon: 'Salón', duenio: 'Dueño' };

/** «Q23.34, Q23.33 y Q23.33». */
const enLista = (textos: string[]) => (textos.length < 2 ? textos.join('') : `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1]}`);

/** Qué pasó en las otras pantallas al llegar a este paso. `nueva` marca lo
    que cambió con la última acción. Como máximo tres líneas. */
export function alMismoTiempo(caso: CasoDemo, platos: PlatoDemo[], e: EstadoDemo, fmt: (n: number) => string): LineaEquipo[] {
  const total = totalDe(platos, e.cuenta);
  const cocinaEspera: LineaEquipo = { rol: 'cocina', texto: caso === 'mostrador' ? 'Espera el primer pedido.' : 'Espera la primera comanda.', nueva: false };
  const ventasCero: LineaEquipo = { rol: 'duenio', texto: `Ventas de hoy: ${fmt(0)}.`, nueva: false };
  const inicio: LineaEquipo[] = [cocinaEspera, { rol: 'caja', texto: `Abierta con un fondo de ${fmt(FONDO_DEMO)}.`, nueva: false }, ventasCero];

  if (caso === 'mostrador') {
    if (e.paso <= 1) return inicio;
    if (e.paso === 2) {
      const vuelto = e.recibido != null ? cambio(total, e.recibido) : null;
      return [
        { rol: 'cocina', texto: `Le sonó la comanda #${NUMERO_DEMO}; si tienes impresora, sale impresa.`, nueva: true },
        { rol: 'caja', texto: vuelto ? `Entraron ${fmt(total)} en efectivo; diste ${fmt(vuelto)} de cambio.` : `Entraron ${fmt(total)} en efectivo, sin cambio.`, nueva: true },
        { rol: 'duenio', texto: `Ventas de hoy: ${fmt(total)}, en su teléfono.`, nueva: true },
      ];
    }
    return [
      { rol: 'caja', texto: 'El corte queda guardado con quién lo hizo.', nueva: true },
      { rol: 'duenio', texto: 'Recibe el corte: cuadró, sobró o faltó.', nueva: true },
    ];
  }

  switch (e.paso) {
    case 0: return inicio;
    case 1: return [{ rol: 'salon', texto: `Mesa ${MESA_DEMO} ocupada, con su tiempo corriendo.`, nueva: true }, cocinaEspera, ventasCero];
    case 2: return [
      { rol: 'cocina', texto: `Le sonó la comanda de la Mesa ${MESA_DEMO}${e.sinCebolla ? ', con «sin cebolla»' : ''}.`, nueva: true },
      { rol: 'salon', texto: `Mesa ${MESA_DEMO} «En cocina».`, nueva: true },
      ventasCero,
    ];
    case 3: return [{ rol: 'salon', texto: `Al mesero le avisa «Mesa ${MESA_DEMO}: listo para servir».`, nueva: true }, ventasCero];
    case 4: return [{ rol: 'salon', texto: `Mesa ${MESA_DEMO} servida; la cuenta sigue abierta.`, nueva: true }, ventasCero];
    case 5: return [
      { rol: 'caja', texto: `Tres cobros de ${enLista(partesIguales(total, 3).map(fmt))} en el turno.`, nueva: true },
      { rol: 'duenio', texto: `Ventas de hoy: ${fmt(total)}.`, nueva: true },
    ];
    default: return [
      { rol: 'salon', texto: `Mesa ${MESA_DEMO} libre para el siguiente cliente.`, nueva: true },
      { rol: 'duenio', texto: `Ventas de hoy: ${fmt(total)}.`, nueva: false },
    ];
  }
}

/** Lo que ya se ve en la pantalla principal de ese paso. En el teléfono no
    se repite en «Al mismo tiempo». */
export function rolesEnPantalla(caso: CasoDemo, paso: number): RolEquipo[] {
  if (caso === 'mostrador') return paso === 2 ? ['cocina'] : paso === 3 ? ['caja'] : [];
  if (paso === 2 || paso === 3) return ['cocina'];
  if (paso === 5) return ['caja'];
  if (paso >= 6) return ['salon'];
  return [];
}
