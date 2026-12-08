import 'server-only';
import { subdomainUrl } from '@/lib/tenant';
import { direccionLegible } from '@/lib/qr-material';
import { getLoyaltySettings, leerAjustesExtraLealtad, loyaltyActive, premioMasFacil } from '@/lib/db/loyalty';
import { getMasPedidosSemanaCached } from '@/lib/db/menu';
import { createServiceClient } from '@/lib/supabase/service';
import { formatPriceCarta } from '@/lib/theme/resolve';
import { diaDeNegocio } from '@/lib/caja/dia';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';
import { listoElDe, puntosDelPlatillo, tocaRecordar, type DatosAtrae, type LealtadAtrae, type PlatilloAtrae } from '@/lib/atrae-clientes';
import type { ThemeConfig } from '@/lib/theme/defaults';

/* Lo que las piezas de «Atrae clientes» pueden decir de un restaurante.
   Lo leen la pantalla de Atrae clientes y la tarjeta «Hoy toca» de Hoy
   (fase 5). Todo sale de lo que el restaurante tiene encendido: Lealtad
   con un premio, pedidos en línea y un platillo con foto. Una lectura que
   falla deja esa parte fuera, nunca inventa un dato. */
export async function leerDatosAtrae(
  restaurant: { id: string; name: string; slug: string },
  config: ThemeConfig,
  enLinea: boolean,
): Promise<DatosAtrae> {
  const orderTypes = config.orderTypes ?? [];
  const [lealtad, platilloBase] = await Promise.all([
    leerLealtad(restaurant.id, config),
    leerPlatillo(restaurant.id, config),
  ]);
  const platillo: PlatilloAtrae | null = platilloBase
    ? { ...platilloBase.datos, puntos: lealtad ? puntosDelPlatillo(platilloBase.precio, platilloBase.propios, lealtad.puntosPorMonto, lealtad.monto) : null }
    : null;
  const enlaceCorto = subdomainUrl(restaurant.slug);
  return {
    restaurantName: restaurant.name,
    direccion: direccionLegible(enlaceCorto),
    enlace: enlaceCorto.replace(/\/$/, ''),
    enLinea,
    llevar: orderTypes.includes('pickup'),
    domicilio: orderTypes.includes('delivery'),
    lealtad,
    platillo,
  };
}

/** Lealtad encendida con su regla, el premio más fácil y la bienvenida; null si está apagada. */
async function leerLealtad(restaurantId: string, config: ThemeConfig): Promise<LealtadAtrae | null> {
  try {
    if (!(await loyaltyActive(restaurantId))) return null;
    const [ajustes, premio, extra] = await Promise.all([
      getLoyaltySettings(restaurantId),
      premioMasFacil(restaurantId),
      leerAjustesExtraLealtad(restaurantId),
    ]);
    const monto = Number(ajustes.earn_amount) || 10;
    return {
      puntosPorMonto: Number(ajustes.earn_rate) || 0,
      monto,
      montoTexto: formatPriceCarta(monto, config),
      premio,
      bienvenida: Math.max(0, Math.floor(Number(ajustes.signup_bonus) || 0)),
      primerDoble: extra.primerPedidoDoble,
    };
  } catch {
    return null;
  }
}

/** El más pedido de la semana con foto; si no hay, el primero de la carta con foto. */
async function leerPlatillo(restaurantId: string, config: ThemeConfig): Promise<{ datos: Omit<PlatilloAtrae, 'puntos'>; precio: number; propios: number | null } | null> {
  try {
    const [masPedidos, { data, error }] = await Promise.all([
      getMasPedidosSemanaCached(restaurantId),
      createServiceClient()
        .from('products')
        .select('id, name, price, image_url, loyalty_points')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .eq('is_available', true)
        .not('image_url', 'is', null)
        .order('sort_order')
        .limit(300),
    ]);
    if (error || !data?.length) return null;
    const conFoto = data as { id: string; name: string; price: number; image_url: string; loyalty_points: number | null }[];
    const porId = new Map(conFoto.map((p) => [p.id, p]));
    const top = masPedidos.map((m) => porId.get(m.id)).find(Boolean);
    const p = top ?? conFoto[0];
    return {
      datos: { nombre: p.name, precioTexto: formatPriceCarta(Number(p.price), config), foto: p.image_url, masPedido: !!top },
      precio: Number(p.price),
      propios: p.loyalty_points,
    };
  } catch {
    return null;
  }
}

/**
 * ¿Toca la tarjeta «Hoy toca» (fase 5)? Lee `module_settings` directo, no
 * de la carta en caché: tras compartir, la tarjeta no debe volver al
 * recargar. Ante un error, no se enseña (nada que estorbe).
 */
export async function tocaHoyAtrae(restaurantId: string, timezone: string): Promise<boolean> {
  try {
    const { data, error } = await createServiceClient()
      .from('restaurants')
      .select('module_settings')
      .eq('id', restaurantId)
      .single();
    if (error || !data) return false;
    const hoy = diaDeNegocio(new Date(), timezone, await corteDelRestaurante(restaurantId));
    return tocaRecordar(listoElDe(data.module_settings), hoy);
  } catch {
    return false;
  }
}
