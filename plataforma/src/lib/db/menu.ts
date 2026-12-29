import { cache } from 'react';
import { porBloques } from '@/lib/db/por-bloques';
import { unstable_cache } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import type { Category, Product } from '@/types';
import { isOutOfStock } from '@/lib/product-availability';

export type MenuData = {
  categories: Category[];
  products: Product[];
  /**
   * Existencias que quedan, SOLO de los productos con inventario y pocas
   * unidades (≤ STOCK_LEFT_CAP). Viaja aparte de `products` a propósito: quien
   * pasa `products` al navegador (checkout, landing…) no se lleva el
   * inventario sin darse cuenta. Lo pega al producto `withStockLeft`, y solo
   * si el dueño encendió «Quedan pocas».
   */
  stockLeft: Record<string, number>;
};

/** Tope de lo que se guarda en `stockLeft`: el máximo que el editor deja
    elegir como umbral de «Quedan pocas». */
export const STOCK_LEFT_CAP = 50;

// Columnas que el menú PÚBLICO necesita. Excluye datos de negocio sensibles
// (cost/margen) e inventario (stock, track_stock, low_stock_threshold): RLS
// filtra filas pero NO columnas, así que un select('*') los serializaba al
// navegador del comensal (visibles en el payload de red). is_active lo filtra
// la política RLS `products_select_available`, no hace falta pedirlo.
export const PUBLIC_PRODUCT_COLUMNS =
  'id, category_id, name, name_en, description, description_en, price, image_url, icon, tags, dietary_tags, options, loyalty_points, is_available, unavailable_at, vuelve_at, sort_order';

/**
 * Lo que se le PIDE a la base para el menú público: lo de arriba más el
 * inventario, que se usa aquí dentro y NO sale hacia el navegador.
 *
 * Hace falta porque sin existencias manda sobre cualquier hora de vuelta
 * (lib/product-availability.ts). Sin saber del stock, el comensal veía con
 * su «+» algo que el servidor iba a rechazar por falta de existencias
 * (auditoría 2026-10-02, CAT-01).
 */
const MENU_QUERY_COLUMNS = `${PUBLIC_PRODUCT_COLUMNS}, track_stock, stock`;

/** Quita el inventario de cada fila y, si no hay existencias, la deja
 *  «agotada sin vuelta» (sin `vuelve_at` no vuelve sola). */
function toPublicProducts(rows: Record<string, unknown>[] | null): Product[] {
  return (rows ?? []).map((row) => {
    const { track_stock, stock, ...p } = row;
    if (isOutOfStock({ track_stock: track_stock as boolean | null, stock: stock as number | null })) {
      // `sin_existencias` dice sólo eso (no cuántas hay): Servicio no ofrece
      // «Ya hay» en algo que no se arregla sin reponer (auditoría 1.10).
      return { ...p, is_available: false, unavailable_at: null, vuelve_at: null, sin_existencias: true } as unknown as Product;
    }
    return p as unknown as Product;
  });
}

/** Las existencias bajas de cada producto con inventario (ver MenuData.stockLeft). */
function toStockLeft(rows: Record<string, unknown>[] | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows ?? []) {
    const stock = row.stock as number | null;
    if (row.track_stock === true && typeof stock === 'number' && stock > 0 && stock <= STOCK_LEFT_CAP) {
      out[row.id as string] = stock;
    }
  }
  return out;
}

/**
 * Pega a cada producto las unidades que le quedan (`stock_left`), solo si el
 * dueño encendió «Quedan pocas» y solo por debajo de su umbral. Sin eso
 * devuelve los productos tal cual: el inventario no sale del servidor.
 *
 * `all` es para la vista previa del editor: ahí el dueño mueve el umbral en
 * vivo, así que se manda todo lo bajo y el catálogo filtra con la config.
 */
export function withStockLeft<T extends { id: string }>(
  products: T[],
  stockLeft: Record<string, number> | undefined,
  config: { showStockLeft: boolean; stockLeftBelow: number },
  all = false,
): Array<T & { stock_left?: number }> {
  if (!all && !config.showStockLeft) return products;
  return products.map((p) => {
    const left = stockLeft?.[p.id];
    return left !== undefined && (all || left <= config.stockLeftBelow) ? { ...p, stock_left: left } : p;
  });
}

/**
 * Carga categorías y productos activos de un restaurante en una sola request.
 * Cached por request para evitar queries duplicadas.
 */
export const getMenuData = cache(
  async (restaurantId: string): Promise<MenuData> => {
    /* Con la llave de servicio, como la variante cacheada: la llave pública ya
       no lee las existencias (migración 234). Por eso el filtro de «visible»
       va escrito aquí. */
    const supabase = createServiceClient();

    const [{ data: categories }, { data: products }] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, name_en, icon, sort_order, availability')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .order('sort_order'),
      // Por bloques: PostgREST corta en 1,000 filas sin avisar (CV-09).
      porBloques<Record<string, unknown>>((desde, hasta) => supabase
        .from('products')
        .select(MENU_QUERY_COLUMNS)
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .order('sort_order')
        .order('id')
        .range(desde, hasta)),
    ]);

    return {
      categories: (categories as Category[]) ?? [],
      products: toPublicProducts(products as Record<string, unknown>[] | null),
      stockLeft: toStockLeft(products as Record<string, unknown>[] | null),
    };
  }
);

/**
 * Variante cacheada ENTRE requests de getMenuData, solo para el menú
 * PÚBLICO sin sesión (src/app/page.tsx) — cada escaneo de QR pegaba directo
 * a Supabase. Usa el cliente de servicio (sin cookies(), requisito de
 * unstable_cache) así que replica a mano el filtro que antes ponía RLS
 * (`products_select_available`: is_active = true).
 * Invalidar con revalidateTag(`menu:${restaurantId}`) en toda acción que
 * cree/edite/borre/reordene productos o categorías.
 */
/** La carta pública no se pudo leer (no confundir con «no hay platos»). */
export class LecturaMenuFallida extends Error {
  constructor(restaurantId: string) {
    super(`No se pudo leer la carta del restaurante ${restaurantId}`);
    this.name = 'LecturaMenuFallida';
  }
}

// Metadata (platillo/estrella) y página pueden entrar a la vez, incluso con
// la caché persistente fría. React comparte también esa lectura en curso.
export const getMenuDataCached = cache(function getMenuDataCached(restaurantId: string): Promise<MenuData> {
  return unstable_cache(
    async () => {
      const db = createServiceClient();
      const [cats, prods] = await Promise.all([
        db
          .from('categories')
          .select('id, name, name_en, icon, sort_order, availability')
          .eq('restaurant_id', restaurantId)
          .eq('is_active', true)
          .order('sort_order'),
        // Por bloques: PostgREST corta en 1,000 filas sin avisar (CV-09).
        porBloques<Record<string, unknown>>((desde, hasta) => db
          .from('products')
          .select(MENU_QUERY_COLUMNS)
          .eq('restaurant_id', restaurantId)
          .eq('is_active', true)
          .order('sort_order')
          .order('id')
          .range(desde, hasta)),
      ]);
      // Una lectura fallida NO es una carta vacía (CV-02): si se devolviera
      // el vacío, `unstable_cache` lo guardaría 60 s y todo el que escaneara
      // el QR vería un restaurante «sin nada». Lanzar evita la caché; quien
      // llama decide qué enseñar (la carta pinta «No pudimos cargar»).
      const fallo = cats.error ?? prods.error;
      if (fallo) {
        console.error('[menu] lectura pública fallida:', fallo.code ?? '', fallo.message ?? '');
        throw new LecturaMenuFallida(restaurantId);
      }
      const categories = cats.data;
      const products = prods.data;

      return {
        categories: (categories as Category[]) ?? [],
        products: toPublicProducts(products as Record<string, unknown>[] | null),
        stockLeft: toStockLeft(products as Record<string, unknown>[] | null),
      };
    },
    // v2: la forma cambió (llegó `stockLeft`); una entrada vieja de la caché
    // no lo traería.
    ['public-menu-data-v2', restaurantId],
    { revalidate: 60, tags: [`menu:${restaurantId}`] },
  )();
});

/**
 * EL CATÁLOGO DEL MESERO, CACHEADO ENTRE PETICIONES (M-23)
 * ------------------------------------------------------------
 * `mesero/page.tsx` pedía `categories` y `products` completos en el mismo
 * `Promise.all` que la ocupación de las mesas. Y `useSalonLive` dispara
 * `router.refresh()` ante cualquier cambio en `orders` o `waiter_calls`
 * —hasta cada 2,5 s en hora pico—, así que el menú entero se volvía a
 * consultar en Postgres con cada plato que cocina aceptaba. Medido: 5 de
 * 5 cargas hicieron su `select products.*`, y un solo evento costó 24,2 KB
 * de recarga con un menú de SEIS platos.
 *
 * Los productos cambian una vez al día; la ocupación, cada minuto. Aquí se
 * separan: la ocupación sigue viniendo fresca en cada refresco y el
 * catálogo se sirve de la caché, con la MISMA etiqueta `menu:<id>` que ya
 * invalidan todas las acciones de productos, categorías e inventario. O
 * sea que un cambio de carta se ve al instante, igual que hoy.
 *
 * Se piden las columnas completas a propósito —el panel del mesero es
 * interno y ya las recibía— para que este cambio sea de RENDIMIENTO y no
 * cambie ni un dato de lo que la pantalla enseña.
 *
 * El minuto de `revalidate` es el techo del único caso que la etiqueta no
 * cubre: `place_order` puede agotar un producto desde SQL sin pasar por
 * una acción que invalide. Es el mismo compromiso que ya tenía el menú
 * público.
 */
export function getWaiterCatalogCached(restaurantId: string): Promise<Omit<MenuData, 'stockLeft'>> {
  return unstable_cache(
    async () => {
      const db = createServiceClient();
      const [{ data: categories }, { data: products }] = await Promise.all([
        db.from('categories').select('*')
          .eq('restaurant_id', restaurantId)
          .order('sort_order', { ascending: true }),
        db.from('products').select('*')
          .eq('restaurant_id', restaurantId)
          .order('sort_order', { ascending: true }),
      ]);

      /* El costo (margen del dueño) no viaja al navegador del mesero
         (auditoría 12-dic, P1-6): la pantalla nunca lo usa y la carta
         completa se serializa entera en la página. */
      return {
        categories: (categories as Category[]) ?? [],
        products: ((products as Product[]) ?? []).map((p) => ({ ...p, cost: null })),
      };
    },
    ['waiter-catalog-sin-costo', restaurantId],
    { revalidate: 60, tags: [`menu:${restaurantId}`] },
  )();
}

/**
 * LO MÁS PEDIDO EN 30 DÍAS (auditoría 2026-10-02, CAT-09)
 * ------------------------------------------------------------
 * Ids de producto de más a menos unidades vendidas, para ofrecer «Lo más
 * pedido» en el checkout cuando el carrito está vacío. Solo ids: el nombre
 * y el precio salen de la carta pública (`getMenuDataCached`), así que
 * aquí no viaja nada que el menú no enseñe ya. Una hora de caché: es una
 * sugerencia, no un reporte.
 */
/** Unidades vendidas por platillo en los últimos 7 días, de más a menos. */
export interface MasPedido { id: string; unidades: number }

/**
 * «LO MÁS PEDIDO» CON VENTAS REALES (auditoría «La carta que vende», CV-31)
 * La semana y no el mes: «esta semana» es lo que se puede decir con verdad
 * en la carta. Sin pedidos cancelados. En caché una hora, como la de abajo.
 * Lectura fallida → [] (la tira simplemente no se pinta: es un extra).
 */
export const getMasPedidosSemanaCached = cache(function getMasPedidosSemanaCached(restaurantId: string): Promise<MasPedido[]> {
  return unstable_cache(
    async () => {
      if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return [];
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const db = createServiceClient();
      const { data, error } = await db
        .from('order_items')
        .select('product_id, quantity, order:orders!inner(restaurant_id, created_at, status)')
        .eq('order.restaurant_id', restaurantId)
        .gte('order.created_at', since)
        .neq('order.status', 'CANCEL')
        .not('product_id', 'is', null)
        .limit(2000);
      if (error || !data) return [];
      const unidades = new Map<string, number>();
      for (const row of data as { product_id: string | null; quantity: number }[]) {
        if (!row.product_id) continue;
        unidades.set(row.product_id, (unidades.get(row.product_id) ?? 0) + (Number(row.quantity) || 0));
      }
      return [...unidades.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([id, n]) => ({ id, unidades: n }));
    },
    ['mas-pedidos-semana', restaurantId],
    { revalidate: 3600 },
  )();
});

export function getTopSellingProductIdsCached(restaurantId: string): Promise<string[]> {
  return unstable_cache(
    async () => {
      if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return [];
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const db = createServiceClient();
      const { data, error } = await db
        .from('order_items')
        .select('product_id, quantity, order:orders!inner(restaurant_id, created_at, status)')
        .eq('order.restaurant_id', restaurantId)
        .gte('order.created_at', since)
        .neq('order.status', 'CANCEL')
        .not('product_id', 'is', null)
        .limit(2000);
      if (error || !data) return [];
      const unidades = new Map<string, number>();
      for (const row of data as { product_id: string | null; quantity: number }[]) {
        if (!row.product_id) continue;
        unidades.set(row.product_id, (unidades.get(row.product_id) ?? 0) + (Number(row.quantity) || 0));
      }
      return [...unidades.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    },
    ['top-selling-products', restaurantId],
    { revalidate: 3600 },
  )();
}
