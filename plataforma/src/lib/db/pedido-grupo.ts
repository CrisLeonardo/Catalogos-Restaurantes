import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { esCodigoGrupo } from '@/lib/pedido-grupo';

/* El pedido entre amigos (migración 223), del lado de la base. */

let hay: { si: boolean; hasta: number } | null = null;

/**
 * ¿Ya está la 223 en esta base? Sin ella la carta no ofrece «Pedir con más
 * gente». Un sí no cambia: se recuerda; un no se vuelve a mirar al minuto.
 */
export async function hayPedidoEntreAmigos(): Promise<boolean> {
  if (hay && (hay.si || hay.hasta > Date.now())) return hay.si;
  const { error } = await createServiceClient().from('order_items').select('persona').limit(1);
  hay = { si: !error, hasta: Date.now() + 60_000 };
  return hay.si;
}

/** Lo que dice la vista previa del enlace: de quién es y hasta qué hora. */
export async function tarjetaDeGrupo(restaurantId: string, codigo: unknown): Promise<{ anfitrion: string; cierraAt: string; productId: string | null } | null> {
  if (!esCodigoGrupo(codigo)) return null;
  const { data, error } = await createServiceClient()
    .from('pedidos_grupo')
    .select('anfitrion, anfitrion_id, cierra_at, pedido_grupo_partes(visitor_id, items)')
    .eq('restaurant_id', restaurantId).eq('codigo', codigo)
    .maybeSingle();
  if (error || !data) return null;
  const f = data as unknown as {
    anfitrion: string; anfitrion_id: string; cierra_at: string;
    pedido_grupo_partes: { visitor_id: string; items: { productId?: string; image_url?: string | null }[] }[];
  };
  const suyos = f.pedido_grupo_partes?.find((p) => p.visitor_id === f.anfitrion_id)?.items ?? [];
  return { anfitrion: f.anfitrion, cierraAt: f.cierra_at, productId: suyos.find((i) => i.image_url)?.productId ?? null };
}
