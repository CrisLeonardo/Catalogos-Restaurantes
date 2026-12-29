import { createServiceClient } from '@/lib/supabase/service';
import { inicioDelMes } from '@/lib/db/dia-negocio';
import { lecturaDe, type Lectura } from '@/lib/db/lectura';
import { porBloques } from '@/lib/db/por-bloques';

export interface OrderRating {
  id: string;
  restaurant_id: string;
  order_id: string | null;
  rating: number;
  comment: string | null;
  customer_name: string | null;
  created_at: string;
  /** Cuándo abrió el enlace de Google desde la encuesta (208). */
  abrio_google_at?: string | null;
  /** Teléfono del pedido, para «Escribirle por WhatsApp». */
  customer_phone?: string | null;
}

/** El enlace de reseñas de Google y cuántos lo abrieron este mes (208). */
export interface ResenasGoogle {
  /** false sin la migración 208: no se ofrece la tarjeta. */
  disponible: boolean;
  url: string | null;
  abiertosEsteMes: number;
}

export interface RatingsSummary {
  total: number;
  average: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  thisMonth: number;
  avgThisMonth: number;
}

/* Un error ya no se pinta «sin calificaciones» ni promedio 0 (auditoría
   2026-11-03, X20). */
export async function getRatings(restaurantId: string, limit = 100): Promise<Lectura<OrderRating[]>> {
  const db = createServiceClient();
  const { data, error } = await db
    .from('order_ratings')
    .select('*, orders(customer_phone)')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
    .limit(limit);
  const filas = (data as (OrderRating & { orders?: { customer_phone: string | null } | null })[] | null)
    ?.map(({ orders, ...r }) => ({ ...r, customer_phone: orders?.customer_phone ?? null })) ?? null;
  return lecturaDe(error, filas, [], { contexto: 'getRatings' });
}

/** Sin la migración 208 (o si la lectura falla) devuelve `disponible: false`. */
export async function getResenasGoogle(restaurantId: string): Promise<ResenasGoogle> {
  const db = createServiceClient();
  const inicioDeMes = await inicioDelMes(restaurantId);
  const [rest, abiertos] = await Promise.all([
    db.from('restaurants').select('google_review_url').eq('id', restaurantId).maybeSingle(),
    db.from('order_ratings').select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId).gte('abrio_google_at', inicioDeMes.toISOString()),
  ]);
  if (rest.error) return { disponible: false, url: null, abiertosEsteMes: 0 };
  return {
    disponible: true,
    url: (rest.data?.google_review_url as string | null) ?? null,
    abiertosEsteMes: abiertos.error ? 0 : abiertos.count ?? 0,
  };
}

export async function getRatingsSummary(restaurantId: string): Promise<Lectura<RatingsSummary>> {
  const db = createServiceClient();
  const [{ data, error }, monthStart] = await Promise.all([
    porBloques<{ rating: number; created_at: string }>((a, b) => db
      .from('order_ratings')
      .select('rating, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false }).order('id').range(a, b)),
    inicioDelMes(restaurantId),
  ]);
  if (error) return lecturaDe(error, null, resumenVacio(), { contexto: 'getRatingsSummary' });

  const rows = data ?? [];
  const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;

  let monthSum = 0, monthCount = 0;

  for (const r of rows) {
    const rating = Number(r.rating);
    dist[rating] = (dist[rating] ?? 0) + 1;
    sum += rating;
    if (new Date(r.created_at as string) >= monthStart) {
      monthSum += rating;
      monthCount++;
    }
  }

  return lecturaDe(null, {
    total: rows.length,
    average: rows.length ? sum / rows.length : 0,
    distribution: dist as Record<1 | 2 | 3 | 4 | 5, number>,
    thisMonth: monthCount,
    avgThisMonth: monthCount ? monthSum / monthCount : 0,
  }, resumenVacio());
}

function resumenVacio(): RatingsSummary {
  return { total: 0, average: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, thisMonth: 0, avgThisMonth: 0 };
}
