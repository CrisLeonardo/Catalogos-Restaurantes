import { createServiceClient } from '@/lib/supabase/service';
import { porBloques } from '@/lib/db/por-bloques';
import { medianocheLocalUtc, sumarDias } from '@/lib/periodo';
import { ORIGENES, esOrigen, type Origen } from '@/lib/atrae-clientes';

export interface PedidosDeOrigen {
  origen: Origen;
  pedidos: number;
  ventas: number;
}

/**
 * Cuántos pedidos trajo cada pieza de «Atrae clientes» entre dos fechas
 * locales (ambas incluidas): fase 4, migración 215. Sin cancelados ni
 * pedidos de prueba. Solo las piezas con al menos un pedido, de la que más
 * trajo a la que menos.
 *
 * Lee pocas filas: el índice parcial de la 215 solo guarda pedidos con
 * origen. Ante cualquier error —por ejemplo, sin la 215 aplicada— devuelve
 * una lista vacía y la pantalla no enseña la cifra. Quien llama ya
 * comprobó el acceso al restaurante.
 */
export async function pedidosPorOrigen(
  restaurantId: string,
  from: string,
  to: string,
  timezone: string,
): Promise<PedidosDeOrigen[]> {
  if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return [];
  const db = createServiceClient();
  const { data, error } = await porBloques<{ origen: unknown; total: number | string | null; status: string; es_prueba: boolean | null }>((a, b) => db
    .from('orders')
    .select('origen, total, status, es_prueba')
    .eq('restaurant_id', restaurantId)
    .not('origen', 'is', null)
    .gte('created_at', medianocheLocalUtc(from, timezone))
    .lt('created_at', medianocheLocalUtc(sumarDias(to, 1), timezone))
    .order('created_at').order('id').range(a, b));
  if (error || !data) return [];

  const suma = new Map<Origen, PedidosDeOrigen>();
  for (const fila of data) {
    if (!esOrigen(fila.origen) || fila.status === 'CANCEL' || fila.es_prueba === true) continue;
    const r = suma.get(fila.origen) ?? { origen: fila.origen, pedidos: 0, ventas: 0 };
    r.pedidos += 1;
    r.ventas += Number(fila.total) || 0;
    suma.set(fila.origen, r);
  }
  return [...suma.values()].sort((a, b) => b.pedidos - a.pedidos || ORIGENES.indexOf(a.origen) - ORIGENES.indexOf(b.origen));
}
