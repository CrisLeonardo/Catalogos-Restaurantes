import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { porBloques } from '@/lib/db/por-bloques';
import { esCodigo, type OfertaCartel, type ResultadoCartel } from '@/lib/cartel';
import { leerSenales, type SenalesAtrae } from '@/lib/ideas-atrae';

/* Los carteles compartidos de «Atrae clientes» (migración 221). Quien llama
   ya comprobó el acceso al restaurante. Sin la 221, o ante cualquier error,
   todo devuelve vacío: la carta y los pedidos siguen igual. */

type Db = ReturnType<typeof createServiceClient>;

export interface CartelPublicado {
  id: string;
  oferta: OfertaCartel | null;
}

/** El cartel de un código, con su oferta si la tiene (vigente o no: decide quien llama). */
export async function leerCartel(restaurantId: string, codigo: unknown, db: Db = createServiceClient()): Promise<CartelPublicado | null> {
  if (!esCodigo(codigo)) return null;
  const { data, error } = await db
    .from('atrae_carteles')
    .select('id, product_id, oferta_precio, oferta_desde, oferta_hasta')
    .eq('restaurant_id', restaurantId)
    .eq('codigo', codigo)
    .maybeSingle();
  if (error || !data) return null;
  const f = data as { id: string; product_id: string | null; oferta_precio: number | string | null; oferta_desde: string | null; oferta_hasta: string | null };
  const oferta = f.product_id && f.oferta_precio != null && f.oferta_desde && f.oferta_hasta
    ? { productId: f.product_id, precio: Number(f.oferta_precio), desde: f.oferta_desde, hasta: f.oferta_hasta }
    : null;
  return { id: f.id, oferta };
}

/**
 * Lo que trajo cada cartel de los últimos días, del más nuevo al más viejo:
 * cuántos lo abrieron y sus pedidos, sin cancelados ni de prueba. El dinero
 * solo se lee si esta persona lo puede ver.
 */
export async function resultadosDeCarteles(restaurantId: string, dias: number, conVentas: boolean): Promise<ResultadoCartel[]> {
  try {
    const db = createServiceClient();
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
    const { data, error } = await db
      .from('atrae_carteles')
      .select('id, codigo, tipo, formato, product_id, nombre, visitas, created_at, oferta_desde, oferta_hasta')
      .eq('restaurant_id', restaurantId)
      .gte('created_at', desde)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error || !data?.length) return [];
    const filas = data as { id: string; codigo: string; tipo: string; formato: string; product_id: string | null; nombre: string; visitas: number; created_at: string; oferta_desde: string | null; oferta_hasta: string | null }[];
    const { data: pedidos } = await porBloques<{ cartel_id: string; total: number | string | null; status: string; es_prueba: boolean | null }>((a, b) => db
      .from('orders')
      .select('cartel_id, total, status, es_prueba')
      .eq('restaurant_id', restaurantId)
      .in('cartel_id', filas.map((f) => f.id))
      .order('id').range(a, b));
    const suma = new Map<string, { n: number; q: number }>();
    for (const p of pedidos ?? []) {
      if (p.status === 'CANCEL' || p.es_prueba === true) continue;
      const r = suma.get(p.cartel_id) ?? { n: 0, q: 0 };
      r.n += 1;
      r.q += Number(p.total) || 0;
      suma.set(p.cartel_id, r);
    }
    return filas.map((f) => ({
      codigo: f.codigo,
      tipo: f.tipo,
      formato: f.formato,
      productId: f.product_id,
      nombre: f.nombre,
      creado: f.created_at,
      visitas: f.visitas,
      pedidos: suma.get(f.id)?.n ?? 0,
      ventas: conVentas ? suma.get(f.id)?.q ?? 0 : null,
      oferta: f.oferta_desde && f.oferta_hasta ? { desde: f.oferta_desde, hasta: f.oferta_hasta } : null,
    }));
  } catch {
    return [];
  }
}

/** A qué hora y qué día se vende cada platillo (cuatro semanas); null si no se pudo leer. */
export async function senalesDeAtrae(restaurantId: string, zona: string): Promise<SenalesAtrae | null> {
  try {
    const { data, error } = await createServiceClient().rpc('leogin_atrae_senales', { p_restaurant_id: restaurantId, p_tz: zona });
    return error ? null : leerSenales(data);
  } catch {
    return null;
  }
}
