/* ============================================================
   «PEDIR DE NUEVO» (correcciones dic-2026, D12-03)
   ------------------------------------------------------------
   Rearma en el carrito un pedido del historial con la carta DE HOY:
   · busca por id del platillo; sin id, solo por nombre exacto (antes
     valía un nombre parecido y podía entrar otro platillo);
   · conserva las opciones elegidas y cobra lo que hoy valen;
   · lo agotado, lo retirado y lo que cambió de opciones no se agrega,
     y se dice cuál fue: nunca desaparece en silencio;
   · los premios canjeados no se repiten: cuestan puntos, no dinero.
   ============================================================ */

import { isUnavailable, type AvailabilityFields } from '@/lib/product-availability';
import { grupoPendiente, seleccionDeLinea } from '@/lib/menu/opciones';
import type { CartItem, CartItemOption, OrderItemOption, ProductOptionGroup } from '@/types';

export interface LineaAnterior {
  productId?: string | null;
  name: string;
  quantity: number;
  options?: OrderItemOption[] | null;
  /** Canje de puntos: se paga con puntos, así que no se repite. */
  premio?: boolean;
}

type ProductoCarta = {
  id: string;
  name: string;
  price: number;
  image_url?: string | null;
  options?: ProductOptionGroup[] | null;
} & AvailabilityFields;

export interface PedidoRepetido {
  lineas: Array<{ item: Omit<CartItem, 'quantity' | 'lineId'>; quantity: number }>;
  /** Nombres de lo que hoy no se pudo agregar, sin repetir. */
  noDisponibles: string[];
  premios: number;
}

const norm = (s: string) => s.trim().toLowerCase();

/** Las opciones guardadas (por nombre) → las de la carta de hoy, o null si
    alguna ya no existe o falta algo obligatorio. */
function opcionesDeHoy(grupos: readonly ProductOptionGroup[], guardadas: readonly OrderItemOption[]): CartItemOption[] | null {
  const salida: CartItemOption[] = [];
  for (const o of guardadas) {
    const grupo = grupos.find((g) => norm(g.name) === norm(o.group));
    const choice = grupo?.choices.find((c) => norm(c.name) === norm(o.choice));
    if (!grupo || !choice) return null;
    const variante = o.variant ? choice.variants?.find((v) => norm(v.name) === norm(o.variant!)) : undefined;
    if (o.variant ? !variante : !!choice.variants?.length) return null;
    salida.push({
      groupId: grupo.id, groupName: grupo.name, choiceId: choice.id, choiceName: choice.name,
      priceDelta: (Number(choice.priceDelta) || 0) + (Number(variante?.priceDelta) || 0),
      ...(variante ? { variantId: variante.id, variantName: variante.name } : {}),
    });
  }
  const sel = seleccionDeLinea(grupos, salida);
  if (grupoPendiente(grupos, sel)) return null;
  const sobran = grupos.some((g) => {
    const n = salida.filter((o) => o.groupId === g.id).length;
    return (g.type === 'single' && n > 1) || (g.type === 'multi' && !!g.max && n > g.max);
  });
  return sobran ? null : salida;
}

export function repetirPedido(
  anteriores: readonly LineaAnterior[], productos: readonly ProductoCarta[], now: number = Date.now(),
): PedidoRepetido {
  const out: PedidoRepetido = { lineas: [], noDisponibles: [], premios: 0 };
  const falta = (nombre: string) => { if (!out.noDisponibles.includes(nombre)) out.noDisponibles.push(nombre); };
  for (const a of anteriores) {
    if (!(a.quantity > 0)) continue;
    if (a.premio) { out.premios++; continue; }
    const p = a.productId
      ? productos.find((x) => x.id === a.productId)
      : productos.find((x) => norm(x.name) === norm(a.name));
    const opciones = p && !isUnavailable(p, now) ? opcionesDeHoy(p.options ?? [], a.options ?? []) : null;
    if (!p || !opciones) { falta(a.name); continue; }
    out.lineas.push({
      item: {
        productId: p.id, name: p.name, image_url: p.image_url ?? null,
        price: Number(p.price) + opciones.reduce((s, o) => s + o.priceDelta, 0),
        ...(opciones.length ? { options: opciones } : {}),
      },
      quantity: a.quantity,
    });
  }
  return out;
}

const enLista = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`);

/** Lo que se le dice al comensal, o null si se agregó todo. */
export function avisoDeRepetir({ lineas, noDisponibles, premios }: PedidoRepetido): string | null {
  const canje = premios > 0 ? 'Los premios se canjean desde Puntos.' : '';
  if (lineas.length === 0) return noDisponibles.length > 0 ? 'Estos platillos ya no están en la carta.' : canje || null;
  const sin = noDisponibles.length === 0 ? ''
    : `${noDisponibles.length === 1 ? 'Ya no está disponible' : 'Ya no están disponibles'}: ${enLista(noDisponibles)}. Agregamos el resto.`;
  return [sin, canje].filter(Boolean).join(' ') || null;
}
