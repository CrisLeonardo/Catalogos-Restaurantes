import { waDigits } from '@/lib/reminder';

export type TrabajoEncargo = {
  id: string;
  nombre: string;
  descripcion: string;
  imagen_url: string;
  publicado: boolean;
};

export type ResumenEncargo = {
  referencia: number;
  trabajo_nombre: string;
  fecha: string;
  cantidad: number;
  detalles: string;
};

export type SolicitudEncargo = ResumenEncargo & {
  id: string;
  nombre: string;
  telefono: string;
  confirmado_at: string | null;
};

export function fechaHoyEncargos(timezone: string, ahora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(ahora);
}

export function fechaDeEncargo(fecha: string) {
  return new Intl.DateTimeFormat('es-GT', {
    timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(`${fecha}T12:00:00Z`));
}

export function numeroEncargo(referencia: number) {
  return `E-${referencia}`;
}

export function whatsappEncargos(local: {
  orders_whatsapp_enabled?: boolean | null;
  orders_whatsapp?: string | null;
  whatsapp_number?: string | null;
}) {
  if (local.orders_whatsapp_enabled === false) return null;
  const numero = waDigits(local.orders_whatsapp || local.whatsapp_number);
  return numero && numero.length <= 15 ? numero : null;
}

export function enlaceEncargo(numero: string, nombre: string, s: ResumenEncargo) {
  const mensaje = [
    `Hola, soy ${nombre}. Les escribo por mi solicitud ${numeroEncargo(s.referencia)}.`,
    `Encargo: ${s.trabajo_nombre}`,
    `Fecha deseada: ${fechaDeEncargo(s.fecha)}`,
    `Cantidad o porciones: ${s.cantidad}`,
    ...(s.detalles ? [`Detalles: ${s.detalles}`] : []),
    '¿Me confirman disponibilidad y precio?',
  ].join('\n');
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export function enlaceRespuestaEncargo(s: SolicitudEncargo) {
  const texto = `Hola, ${s.nombre}. Te escribimos por tu solicitud ${numeroEncargo(s.referencia)} para el ${fechaDeEncargo(s.fecha)}.`;
  return `https://wa.me/${s.telefono}?text=${encodeURIComponent(texto)}`;
}
