import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';
import type { SolicitudEncargo, TrabajoEncargo } from '@/lib/encargos';

export const COLUMNAS_TRABAJO = 'id, nombre, descripcion, imagen_url, publicado';
export const COLUMNAS_RESUMEN = 'referencia, trabajo_nombre, fecha, cantidad, detalles';

export async function trabajosDeEncargo(restaurantId: string, soloPublicados: boolean) {
  const consulta = createServiceClient().from('encargo_trabajos').select(COLUMNAS_TRABAJO)
    .eq('restaurant_id', restaurantId).order('creado_at', { ascending: false }).order('id');
  if (soloPublicados) consulta.eq('publicado', true);
  const { data, error } = await consulta;
  return error ? null : data as TrabajoEncargo[];
}

export async function solicitudesDeEncargo(restaurantId: string, pagina: number) {
  const porPagina = 30;
  const desde = (pagina - 1) * porPagina;
  const { data, error } = await createServiceClient().from('encargo_solicitudes')
    .select(`id, nombre, telefono, confirmado_at, ${COLUMNAS_RESUMEN}`)
    .eq('restaurant_id', restaurantId)
    .order('creado_at', { ascending: false }).order('referencia', { ascending: false })
    .range(desde, desde + porPagina);
  if (error) return null;
  return { solicitudes: data.slice(0, porPagina) as SolicitudEncargo[], hayOtra: data.length > porPagina };
}
