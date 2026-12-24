'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { CartItem, CartItemOption } from '@/types';

/** Línea única por producto+opciones: "Pizza (grande, extra queso)" ≠ "Pizza (mediana)". */
export function buildLineId(productId: string, options?: CartItemOption[], rewardId?: string, note?: string): string {
  // Las recompensas son una línea propia por recompensa (no se apilan con su
  // versión pagada del mismo producto, ni entre sí más de una vez).
  if (rewardId) return `reward:${rewardId}`;
  // Misma hamburguesa «sin cebolla» y «normal» son dos líneas (MENU-04).
  const conNota = note?.trim() ? `##${note.trim().toLowerCase()}` : '';
  if (!options?.length) return `${productId}${conNota}`;
  const sig = options
    .map((o) => `${o.groupId}:${o.choiceId}${o.variantId ? `:${o.variantId}` : ''}`)
    .sort()
    .join('|');
  return `${productId}__${sig}${conNota}`;
}

/**
 * «Cambiar» una línea del carrito (auditoría 1.11, M04): la reemplaza en su
 * lugar con las opciones nuevas, sin borrarla ni rearmarla. Si con el cambio
 * queda igual a otra línea, se juntan (es el mismo platillo).
 */
export function reemplazarLinea(
  prev: readonly CartItem[], lineId: string, item: Omit<CartItem, 'quantity' | 'lineId'>, quantity: number,
): CartItem[] {
  const nuevo = buildLineId(item.productId, item.options, item.rewardId, item.note);
  const i = prev.findIndex((x) => x.lineId === lineId);
  const q = Math.max(1, Math.trunc(quantity) || 1);
  if (i < 0) return [...prev, { ...item, lineId: nuevo, quantity: q }];
  const igual = prev.findIndex((x, j) => j !== i && x.lineId === nuevo);
  if (igual >= 0) {
    return prev.filter((_, j) => j !== i).map((x) => (x.lineId === nuevo ? { ...x, quantity: x.quantity + q } : x));
  }
  return prev.map((x, j) => (j === i ? { ...item, lineId: nuevo, quantity: q } : x));
}

interface CartContextValue {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity' | 'lineId'>, quantity?: number) => void;
  /** Cambia una línea en su lugar (opciones y cantidad). */
  replaceItem: (lineId: string, item: Omit<CartItem, 'quantity' | 'lineId'>, quantity: number) => void;
  removeItem: (lineId: string) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  /** Pone el precio vigente en las líneas cuyo precio cambió (OP-02). */
  actualizarPrecios: (cambios: { lineId: string; price: number }[]) => void;
  clearCart: () => void;
  total: number;
  count: number;
  /** Unidades totales de un producto sumando todas sus variantes. */
  qtyOfProduct: (productId: string) => number;
  /** Total de puntos que costarán las recompensas en el carrito. */
  pointsToRedeem: number;
  /** ¿Hay alguna recompensa en el carrito? */
  hasRewards: boolean;
  /** Código del pedido entre amigos al que pertenece este carrito (223);
      null = el carrito de siempre. */
  almacen: string | null;
  /**
   * Cambia de carrito: el de un pedido entre amigos o el de siempre (null).
   * Con `llevar`, esas líneas pasan al nuevo y el anterior queda vacío; sin
   * él se abre lo que ese carrito tenía guardado y el anterior se conserva.
   */
  usarAlmacen: (codigo: string | null, llevar?: CartItem[]) => void;
  /** Reemplaza el carrito entero por lo que quedó guardado en el grupo. */
  ponerTodo: (items: CartItem[]) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

/** Carritos guardados antes de las variantes no traen lineId. */
function migrate(stored: unknown): CartItem[] {
  if (!Array.isArray(stored)) return [];
  return (stored as Partial<CartItem>[])
    .filter((i) => i && typeof i.productId === 'string' && typeof i.price === 'number')
    .map((i) => ({
      lineId: i.lineId ?? buildLineId(i.productId!, i.options, i.rewardId, i.note),
      productId: i.productId!,
      name: i.name ?? '',
      price: i.price!,
      quantity: i.rewardId ? 1 : Math.max(1, Number(i.quantity) || 1),
      image_url: i.image_url ?? null,
      options: i.options,
      // Sin esto «sin cebolla» se perdía al recargar la carta.
      ...(typeof i.note === 'string' && i.note.trim() ? { note: i.note } : {}),
      ...(i.rewardId ? { rewardId: i.rewardId, pointsCost: Number(i.pointsCost) || 0 } : {}),
    }));
}

const cartKey = (restaurantId: string, almacen: string | null = null) =>
  `cart-${restaurantId}${almacen ? `-g-${almacen}` : ''}`;

function leerItems(key: string): CartItem[] {
  try {
    return migrate(JSON.parse(localStorage.getItem(key) ?? '[]'));
  } catch {
    return [];
  }
}

/**
 * ¿Quedó algo en el carrito guardado de este restaurante? Lee el almacén
 * directamente, sin esperar a que el proveedor se rehidrate: el menú lo
 * pregunta al montar para decidir si reabre el carrito al volver del pago, y
 * a esa altura `items` todavía es []. Tras pedir, el carrito se vacía y
 * reabrirlo solo enseñaría «tu carrito está vacío».
 */
export function carritoGuardadoTieneAlgo(restaurantId: string): boolean {
  try {
    const stored = JSON.parse(localStorage.getItem(cartKey(restaurantId)) ?? '[]');
    return Array.isArray(stored) && stored.length > 0;
  } catch {
    return false;
  }
}

/** El carrito guardado tal cual (con notas), sin esperar a que el proveedor
    se rehidrate: el pago lo compara al montar con el pedido en espera, y a
    esa altura `items` todavía es [] (H113). */
export function leerCarritoGuardado(restaurantId: string): Array<Record<string, unknown>> {
  try {
    const stored = JSON.parse(localStorage.getItem(cartKey(restaurantId)) ?? '[]');
    return Array.isArray(stored) ? stored.filter((i) => i && typeof i === 'object') : [];
  } catch {
    return [];
  }
}

export function CartProvider({
  children,
  restaurantId,
}: {
  children: React.ReactNode;
  restaurantId: string;
}) {
  const [almacen, setAlmacen] = useState<string | null>(null);
  /* El efecto de quien elige el carrito (GrupoProvider, más adentro) corre
     ANTES que el de aquí abajo: por esta marca se rehidrata el correcto. */
  const almacenRef = useRef<string | null>(null);
  const key = cartKey(restaurantId, almacen);
  const [items, setItems] = useState<CartItem[]>([]);

  // Rehidratar desde localStorage una sola vez al montar.
  // Intencional: el estado inicial debe ser [] en el servidor (SSR) y
  // llenarse solo en el cliente, para evitar mismatch de hidratación.
  useEffect(() => {
    const guardado = leerItems(cartKey(restaurantId, almacenRef.current));
    if (guardado.length) setItems(guardado);
  }, [restaurantId]);

  const usarAlmacen = useCallback((codigo: string | null, llevar?: CartItem[]) => {
    const anterior = cartKey(restaurantId, almacenRef.current);
    const nuevo = cartKey(restaurantId, codigo);
    if (llevar) {
      try {
        localStorage.setItem(nuevo, JSON.stringify(llevar));
        if (anterior !== nuevo) localStorage.removeItem(anterior);
      } catch {}
    }
    almacenRef.current = codigo;
    setAlmacen(codigo);
    setItems(llevar ?? leerItems(nuevo));
  }, [restaurantId]);

  const save = (next: CartItem[]) => {
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
    return next;
  };

  const addItem = useCallback((item: Omit<CartItem, 'quantity' | 'lineId'>, quantity = 1) => {
    const lineId = buildLineId(item.productId, item.options, item.rewardId, item.note);
    setItems((prev) => {
      const existing = prev.find((i) => i.lineId === lineId);
      // Una recompensa solo puede estar una vez (cantidad fija 1): si ya está, no-op.
      if (existing && item.rewardId) return prev;
      return save(
        existing
          ? prev.map((i) =>
              i.lineId === lineId
                ? { ...i, quantity: i.quantity + quantity }
                : i,
            )
          : [...prev, { ...item, lineId, quantity: item.rewardId ? 1 : quantity }],
      );
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const replaceItem = useCallback((lineId: string, item: Omit<CartItem, 'quantity' | 'lineId'>, quantity: number) => {
    setItems((prev) => save(reemplazarLinea(prev, lineId, item, quantity)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const removeItem = useCallback((lineId: string) => {
    setItems((prev) => save(prev.filter((i) => i.lineId !== lineId)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const updateQuantity = useCallback((lineId: string, quantity: number) => {
    setItems((prev) =>
      save(
        quantity <= 0
          ? prev.filter((i) => i.lineId !== lineId)
          : prev.map((i) =>
              i.lineId === lineId ? { ...i, quantity } : i,
            ),
      ),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const actualizarPrecios = useCallback((cambios: { lineId: string; price: number }[]) => {
    const nuevo = new Map(cambios.map((c) => [c.lineId, c.price]));
    setItems((prev) => save(prev.map((i) => (nuevo.has(i.lineId) ? { ...i, price: nuevo.get(i.lineId)! } : i))));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ponerTodo = useCallback((next: CartItem[]) => {
    setItems(save(next));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const clearCart = useCallback(() => {
    setItems([]);
    try { localStorage.removeItem(key); } catch {}
  }, [key]);

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const pointsToRedeem = items.reduce((sum, i) => sum + (i.rewardId ? (i.pointsCost ?? 0) : 0), 0);
  const hasRewards = items.some((i) => i.rewardId);

  const qtyOfProduct = useCallback(
    (productId: string) =>
      items.reduce((sum, i) => (i.productId === productId ? sum + i.quantity : sum), 0),
    [items],
  );

  return (
    <CartContext.Provider
      value={{ items, addItem, replaceItem, removeItem, updateQuantity, actualizarPrecios, clearCart, total, count, qtyOfProduct, pointsToRedeem, hasRewards, almacen, usarAlmacen, ponerTodo }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be inside CartProvider');
  return ctx;
}
