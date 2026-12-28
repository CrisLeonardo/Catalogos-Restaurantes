/* ============================================================
   ATRAE CLIENTES: REGLAS SUELTAS DEL ENLACE (ficha 2.10)
   ------------------------------------------------------------
   Puras, sin navegador: si se puede pedir en línea, si el código apunta a
   una computadora de prueba, cómo se lee la dirección y cómo se nombra un
   archivo. Lo que se imprime está en `lib/impresos.ts`.
   ============================================================ */

/** Las tres pestañas de Atrae clientes. */
export type Seccion = 'redes' | 'codigos' | 'mensaje';

/** Lo que el restaurante tiene encendido y decide si se pide en línea. */
export interface Encendido {
  pedidos: boolean;
  orderTypes: readonly string[];
}

/** Pedidos en línea: el módulo encendido y al menos para llevar o a domicilio. */
export function pidenEnLinea(e: Encendido): boolean {
  return e.pedidos && (e.orderTypes.includes('pickup') || e.orderTypes.includes('delivery'));
}

/** El QR apunta a esta computadora: en el restaurante no abrirá. */
export function esDireccionDePrueba(url: string): boolean {
  try {
    const h = new URL(url).hostname;
    return h === 'localhost' || h.endsWith('.localhost') || h.startsWith('127.') || h === '0.0.0.0' || h.endsWith('.local') || h.endsWith('.test');
  } catch {
    return true;
  }
}

/** La dirección sin «https://» ni la barra final, para leerla en papel. */
export function direccionLegible(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

/** Nombre de archivo sin acentos ni espacios. */
export function nombreDeArchivo(nombre: string): string {
  return nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'restaurante';
}
