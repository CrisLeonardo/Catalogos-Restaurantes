import type { HourExceptions, WeeklyHours } from '@/lib/hours';
import type { OrderType } from '@/lib/theme/defaults';
import type { ProgramadosCheckout } from '@/components/checkout/cuando-pedido';
import type { PuntosAlPagar } from '@/components/checkout/puntos-al-pagar';

/**
 * Datos que la carta ya trae del servidor para abrir el Checkout Express
 * como hoja nativa dentro del menú sin recargar /checkout.
 */
export interface CheckoutMenuData {
  restaurantName: string;
  slug: string | null;
  whatsappNumber: string | null;
  deliveryZones: { nombre: string; tarifa: number }[];
  hasCoupons: boolean;
  mostrador: boolean;
  encuestasActive: boolean;
  hubUrl: string | null;
  hubToken: string | null;
  programados: ProgramadosCheckout | null;
  puntosAlPagar: PuntosAlPagar | null;
  /** Modalidades permitidas por el plan + reparto confirmado (misma regla que /checkout). */
  allowedOrderTypes: OrderType[];
  /** «Pedir con más gente» (migración 223): encendido y con las tablas puestas. */
  pedidoEntreAmigos: boolean;
  /** Si el local está cerrado y no acepta programados (o pausado), el motivo. */
  blockedReason: 'paused' | 'closed' | null;
}

/**
 * Datos públicos del local para la Hoja de Información («ⓘ» en la cabecera),
 * separados del Perfil personal del comensal.
 */
export interface RestaurantInfoData {
  name: string;
  address: string | null;
  hours: WeeklyHours | null;
  hourExceptions: HourExceptions | null;
  timezone: string;
  isOpen: boolean;
  pausado: boolean;
  reopenHint: string | null;
  cierraEn: number | null;
  whatsappNumber: string | null;
  restaurantLat: number | null;
  restaurantLng: number | null;
  googleReviewUrl: string | null;
}
