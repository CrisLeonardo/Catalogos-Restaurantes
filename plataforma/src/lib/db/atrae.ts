import 'server-only';
import { subdomainUrl } from '@/lib/tenant';
import { direccionLegible } from '@/lib/qr-material';
import { getLoyaltySettings, getPublicRewards, leerAjustesExtraLealtad, loyaltyActive, premioMasFacil } from '@/lib/db/loyalty';
import { getMasPedidosSemanaCached } from '@/lib/db/menu';
import { createServiceClient } from '@/lib/supabase/service';
import { formatPriceCarta, SELF_HOSTED_FONT_VARS } from '@/lib/theme/resolve';
import { diaDeNegocio } from '@/lib/caja/dia';
import { corteDelRestaurante } from '@/lib/db/dia-negocio';
import { partesDe } from '@/lib/combo-atrae';
import { descripcionDeCartel, loQueTrae } from '@/lib/carta-atrae';
import { lineaDeDescripcion } from '@/lib/formatos-atrae';
import { precioEnCarta } from '@/lib/menu/opciones';
import { precioSuma } from '@/lib/ideas-atrae';
import { listoElDe, puntosDelPlatillo, tocaRecordar, type DatosAtrae, type LealtadAtrae, type PlatilloAtrae, type PremioAtrae } from '@/lib/atrae-clientes';
import type { EstiloCarta, LetraDeCarta } from '@/lib/en-linea-atrae';
import type { HourExceptions, WeeklyHours } from '@/lib/hours';
import type { ThemeConfig } from '@/lib/theme/defaults';
import type { ProductOptionGroup } from '@/types';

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
    // Lo que cuesta ese platillo, para tacharlo en su cartel: solo si está a la venta.
    premios: premios.map(({ productId, ...p }) => ({ ...p, antes: platillos.find((x) => x.id === productId)?.precioTexto ?? null })),
    acento: config.colorAccent || '#D97757',
    estilo: estiloDe(config),
    logoDe: config.logoUrl ? restaurant.id : null,
    horario: horas || excepciones ? { semana: horas, excepciones, zona: restaurant.timezone || 'America/Guatemala' } : null,
  };
}

/** `var(--font-playfair)` → `--font-playfair`: el lienzo la lee de <html>. */
const letraDe = (nombre: string): LetraDeCarta => ({ nombre, variable: SELF_HOSTED_FONT_VARS[nombre]?.replace(/^var\(|\)$/g, '') ?? '' });

/** La letra y los colores de su carta, tal como se ven en ella. */
function estiloDe(config: ThemeConfig): EstiloCarta {
  return {
    letra: letraDe(config.fontDisplay), cuerpo: letraDe(config.fontBody),
    fondo: config.colorBg, fondo2: config.colorBg2, texto: config.colorText,
    acento: config.colorAccent || '#D97757', sobreAcento: config.onAccent, lema: config.tagline?.trim() ?? '',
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
async function leerPremios(restaurantId: string): Promise<(PremioAtrae & { productId: string | null })[]> {
  try {
    return (await getPublicRewards(restaurantId)).map((r) => ({ id: r.id, titulo: r.title, puntos: r.points_cost, foto: r.image_url, productId: r.product_id }));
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
        .select('id, name, price, image_url, loyalty_points, created_at, description, track_stock, stock, options, categories(name)')
        .eq('restaurant_id', restaurantId)
        .eq('is_active', true)
        .eq('is_available', true)
        .order('sort_order')
        .limit(300),
    ]);
    if (error || !data?.length) return [];
    const filas = data as { id: string; name: string; price: number; image_url: string | null; loyalty_points: number | null; created_at: string | null; description: string | null; track_stock: boolean | null; stock: number | null; options: ProductOptionGroup[] | null; categories: { name: string } | { name: string }[] | null }[];
    const lugar = new Map(masPedidos.map((m, i) => [m.id, i]));
    const desde = Date.now() - DIAS_NUEVO * 86_400_000;
    const orden = (p: (typeof filas)[number]) => (p.image_url ? 0 : 10_000) + (lugar.get(p.id) ?? 1_000);
    return [...filas]
      .sort((a, b) => orden(a) - orden(b))
      // El precio que se ve en la carta: el de un combo incluye lo que suman sus partes.
      .map((p) => ({ ...p, precio: precioEnCarta(Number(p.price), p.options) }))
      .map((p) => ({
        id: p.id,
        nombre: p.name,
        precioTexto: formatPriceCarta(p.precio, config),
        foto: p.image_url,
        puntos: lealtad ? puntosDelPlatillo(p.precio, p.loyalty_points, lealtad.puntosPorMonto, lealtad.monto) : null,
        masPedido: lugar.get(p.id) === 0,
        lugar: lugar.get(p.id) ?? null,
        nuevo: !!p.created_at && new Date(p.created_at).getTime() >= desde,
        quedan: p.track_stock && p.stock !== null && p.stock >= 1 ? Math.floor(p.stock) : null,
        linea: lineaDeDescripcion(p.description),
        descripcion: descripcionDeCartel(p.description),
        trae: loQueTrae(p.description),
        categoria: (Array.isArray(p.categories) ? p.categories[0] : p.categories)?.name ?? null,
        precioSuma: precioSuma(p.options),
        partes: partesDe(p.options),
      }));
  } catch {
    return [];
  }
}

/**
 * Lo que escribieron los últimos clientes que dieron cinco estrellas, para el
 * formato «Lo dijo un cliente». Solo el primer nombre, y la pantalla no lo pone
 * hasta que el dueño dice que tiene permiso. Quien llama comprueba que esta
 * persona puede ver Encuestas.
 */
export async function leerResenasParaPublicar(restaurantId: string): Promise<{ texto: string; quien: string | null }[]> {
  try {
    const { data, error } = await createServiceClient()
      .from('order_ratings')
      .select('comment, customer_name')
      .eq('restaurant_id', restaurantId)
      .eq('rating', 5)
      .not('comment', 'is', null)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error || !data) return [];
    return (data as { comment: string | null; customer_name: string | null }[])
      .map((r) => ({ texto: r.comment?.replace(/\s+/g, ' ').trim() ?? '', quien: r.customer_name?.trim().split(/\s+/)[0] || null }))
      .filter((r) => r.texto.length >= 8 && r.texto.length <= 110)
      .slice(0, 5);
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
