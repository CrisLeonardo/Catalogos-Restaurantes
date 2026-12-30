/**
 * La hora de corte de un restaurante (migración 145), leída una vez por
 * petición.
 *
 * Las funciones de Hoy, Pedidos, Mesas, reportes y analítica reciben la
 * zona horaria desde siempre; en vez de cambiarle la firma a cada una y a
 * cada llamador, preguntan aquí. `cache` de React hace que una pantalla que
 * pinta cinco tarjetas haga una sola consulta.
 *
 * Si la 145 todavía no corrió en esta base, el corte es la medianoche: el
 * día de calendario de siempre, que es exactamente lo que había antes.
 */

import { cache } from 'react';
import { createServiceClient } from '@/lib/supabase/service';
import { faltaLaColumna } from '@/lib/db/migracion-ausente';
import { diaDeNegocio, inicioDelDia, normalizarCorte } from '@/lib/caja/dia';

export const corteDelRestaurante = cache(async (restaurantId: string): Promise<number> => {
  if (!/^[0-9a-f-]{36}$/i.test(restaurantId)) return 0;
  const { data, error } = await createServiceClient()
    .from('restaurants')
    .select('day_cutoff_minutes')
    .eq('id', restaurantId)
    .maybeSingle();
  if (error) return faltaLaColumna(error) ? 0 : normalizarCorte(null);
  return normalizarCorte((data as { day_cutoff_minutes?: number } | null)?.day_cutoff_minutes);
});

/* El servidor corre en UTC: su medianoche son las 6 de la tarde en Guatemala.
   Calcular «hoy» con `setHours(0)` ponía en cero el efectivo de los
   repartidores justo al empezar la cena (auditoría 2026-12-29). */
const zonaDelRestaurante = cache(async (restaurantId: string): Promise<string> => {
  const { data } = await createServiceClient().from('restaurants').select('timezone').eq('id', restaurantId).maybeSingle();
  return (data?.timezone as string | null)?.trim() || 'America/Guatemala';
});

/** Cuándo empezó el día de negocio en curso, en la hora del restaurante. */
export async function inicioDeHoy(restaurantId: string): Promise<Date> {
  const [zona, corte] = await Promise.all([zonaDelRestaurante(restaurantId), corteDelRestaurante(restaurantId)]);
  return inicioDelDia(diaDeNegocio(new Date(), zona, corte), zona, corte);
}

/** Cuándo empezó el mes en curso, en la hora del restaurante. */
export async function inicioDelMes(restaurantId: string): Promise<Date> {
  const [zona, corte] = await Promise.all([zonaDelRestaurante(restaurantId), corteDelRestaurante(restaurantId)]);
  return inicioDelDia(`${diaDeNegocio(new Date(), zona, corte).slice(0, 7)}-01`, zona, corte);
}
