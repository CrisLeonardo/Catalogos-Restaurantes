import 'server-only';
import { subdomainUrl } from '@/lib/tenant';
import { direccionLegible } from '@/lib/qr-material';
import { getLoyaltySettings, getPublicRewards, leerAjustesExtraLealtad, loyaltyActive, premioMasFacil } from '@/lib/db/loyalty';
import { getMasPedidosSemanaCached } from '@/lib/db/menu';
import { createServiceClient } from '@/lib/supabase/service';
import { formatPriceCarta } from '@/lib/theme/resolve';
import { diaDeNegocio } from '@/lib/caja/dia';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';
import { listoElDe, puntosDelPlatillo, tocaRecordar, type DatosAtrae, type LealtadAtrae, type PlatilloAtrae, type PremioAtrae } from '@/lib/atrae-clientes';
import type { HourExceptions, WeeklyHours } from '@/lib/hours';
import type { ThemeConfig } from '@/lib/theme/defaults';

/* Lo que las piezas de «Atrae clientes» pueden decir de un restaurante:
   todos sus platillos, sus premios y su horario (galería, 2026-12-08).
   Lo leen la pantalla de Atrae clientes y la tarjeta «Hoy toca» de Hoy
   (fase 5). Todo sale de lo que el restaurante tiene encendido: Lealtad
   con un premio, pedidos en línea y un platillo con foto. Una lectura que
   falla deja esa parte fuera, nunca inventa un dato. */
export async function leerDatosAtrae(
  restaurant: {
    id: string; name: string; slug: string;
    hours?: WeeklyHours | null; hour_exceptions?: HourExceptions | null; timezone?: string | null;
  },
  config: ThemeConfig,
  enLinea: boolean,
): Promise<DatosAtrae> {
  const orderTypes = config.orderTypes ?? [];
  const lealtad = await leerLealtad(restaurant.id, config);
  const [platillos, premios] = await Promise.all([
    leerPlatillos(restaurant.id, config, lealtad),
    // Sin un premio que prometer (Lealtad apagada o catálogo oculto) no hay piezas de premio.
    lealtad?.premio ? leerPremios(restaurant.id) : Promise.resolve([]),
  ]);
  const enlaceCorto = subdomainUrl(restaurant.slug);
  const horas = restaurant.hours ?? null;
  const excepciones = restaurant.hour_exceptions ?? null;
  return {
    restaurantName: restaurant.name,
    direccion: direccionLegible(enlaceCorto),
    enlace: enlaceCorto.replace(/\/$/, ''),
    enLinea,
    llevar: orderTypes.includes('pickup'),
    domicilio: orderTypes.includes('delivery'),
    lealtad,
    platillos,
    premios,
    horario: horas || excepciones ? { semana: horas, excepciones, zona: restaurant.timezone || 'America/Guatemala' } : null,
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

/** Los premios activos con existencias, con su foto (la propia o la del platillo). */
async function leerPremios(restaurantId: string): Promise<PremioAtrae[]> {
  try {
    return (await getPublicRewards(restaurantId)).map((r) => ({ id: r.id, titulo: r.title, puntos: r.points_cost, foto: r.image_url }));
  } catch {
    return [];
  }
}

const DIAS_NUEVO = 14;

/**
 * Todos los platillos activos y disponibles: primero los de foto, con los
 * más pedidos de la semana delante; los sin foto, al final. El dueño elige
 * cualquiera para darlo a conocer, no solo el más vendido (dueño, 2026-12-08).
 */
async function leerPlatillos(restaurantId: string, config: ThemeConfig, lealtad: LealtadAtrae | null): Promise<PlatilloAtrae[]> {
  try {
    const [masPedidos, { data, error }] = await Promise.all([
      getMasPedidosSemanaCached(restaurantId),
      createServiceClient()
        .from('products')
        .select('id, name, price, image_url, loyalty_points, created_at')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .eq('is_available', true)
        .order('sort_order')
        .limit(300),
    ]);
    if (error || !data?.length) return [];
    const filas = data as { id: string; name: string; price: number; image_url: string | null; loyalty_points: number | null; created_at: string | null }[];
    const lugar = new Map(masPedidos.map((m, i) => [m.id, i]));
    const desde = Date.now() - DIAS_NUEVO * 86_400_000;
    const orden = (p: (typeof filas)[number]) => (p.image_url ? 0 : 10_000) + (lugar.get(p.id) ?? 1_000);
    return [...filas]
      .sort((a, b) => orden(a) - orden(b))
      .map((p) => ({
        id: p.id,
        nombre: p.name,
        precioTexto: formatPriceCarta(Number(p.price), config),
        foto: p.image_url,
        puntos: lealtad ? puntosDelPlatillo(Number(p.price), p.loyalty_points, lealtad.puntosPorMonto, lealtad.monto) : null,
        masPedido: lugar.get(p.id) === 0,
        lugar: lugar.get(p.id) ?? null,
        nuevo: !!p.created_at && new Date(p.created_at).getTime() >= desde,
      }));
  } catch {
    return [];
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
