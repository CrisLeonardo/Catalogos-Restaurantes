import { createServiceClient } from '@/lib/supabase/service';

export interface UnidadesVendidas { id: string; name: string; unidades: number }

/**
 * Unidades vendidas por platillo desde un momento, de más a menos: sin
 * cancelados, sin pedidos de prueba y sin lo anulado (migración 236).
 *
 * Suma la base. Antes cada pantalla leía los renglones y los sumaba aquí, pero
 * PostgREST entrega 1,000 y calla: «lo más pedido» de un local lleno salía de
 * una muestra cualquiera (auditoría 2026-12-29).
 */
export async function leerUnidadesVendidas(restaurantId: string, desde: string): Promise<UnidadesVendidas[] | null> {
  if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return null;
  const { data, error } = await createServiceClient().rpc('leogin_unidades_vendidas', { p_restaurant: restaurantId, p_desde: desde });
  if (error) {
    console.error('[unidades-vendidas]', error.code ?? '', error.message ?? '');
    return null;
  }
  return (data ?? []) as UnidadesVendidas[];
}
