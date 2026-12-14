/* Preferencias de ESTE aparato que deciden cómo se pinta una pantalla.
   ------------------------------------------------------------------
   Antes vivían en localStorage y se aplicaban después de pintar: la
   pantalla salía con la forma por defecto y un instante después saltaba
   a la elegida (auditoría de Pedidos del 12-dic, P0-5: CLS de 0,083 en
   Ahora y 0,058 en Mesas). Una tablet de Cocina a pantalla completa
   pintaba el panel entero y luego lo quitaba en cada carga.

   Ahora van en cookies que el servidor lee antes de pintar
   (`preferencias-aparato-server.ts`). Este archivo no importa nada del
   servidor: lo usan los dos lados. */

/** Ancho de la ventana medido en este aparato, en px. */
export const COOKIE_ANCHO = 'leogin-ancho';
/** Ancho del módulo de Tomar pedido (sin la barra lateral), guardado como
    «ventana x módulo» (1024x780): solo vale con la misma ventana. Con otra, se calcula. */
export const COOKIE_ANCHO_SERVICIO = 'leogin-servicio-ancho';
/** «fino» (ratón) o «grueso» (dedo): decide si Tomar pedido enseña los atajos. */
export const COOKIE_PUNTERO = 'leogin-puntero';
/** Vista del tablero de Mesas: fichas, plano o lista. */
export const COOKIE_SALON_VISTA = 'leogin-salon-vista';
/** Cifra que muestra cada mesa del tablero. */
export const COOKIE_SALON_METRICA = 'leogin-salon-metrica';
/** Vista del salón en Tomar pedido: mesas o plano. */
export const COOKIE_SERVICIO_VISTA = 'leogin-servicio-vista';
/** Barra lateral de la PC y la tableta: «1» = plegada (solo iconos). */
export const COOKIE_BARRA = 'leogin-barra-plegada';

/** Ancho de la barra lateral abierta y plegada, en px (ver admin.css). */
export const ANCHO_BARRA = 244;
export const ANCHO_BARRA_PLEGADA = 72;

export type PantallaKiosk = 'cocina' | 'mesero' | 'caja';
/** Pantalla completa por pantalla: `leogin-kiosk-cocina`, `-mesero`, `-caja`. */
export const cookieKiosk = (pantalla: PantallaKiosk) => `leogin-kiosk-${pantalla}`;

export interface PreferenciasAparato {
  /** Ancho de ventana medido o, la primera vez, estimado; nunca nulo. */
  ancho: number;
  /** «ventana x módulo» (1024x780) de Tomar pedido; ver `anchoDelModulo`. */
  anchoServicio: string | null;
  salonVista: string | null;
  salonMetrica: string | null;
  servicioVista: string | null;
  kiosk: Record<PantallaKiosk, boolean>;
  /** La barra lateral está plegada a iconos (solo por encima de 820 px). */
  barraPlegada: boolean;
  /** Con ratón y teclado: medido o, la primera vez, deducido del navegador. */
  punteroFino: boolean;
  /** «⌘» en Apple, «Ctrl» en lo demás. */
  teclaMod: string;
}

/** Sin preferencias (vista previa del editor, pruebas): la forma de PC. */
export const PREFERENCIAS_POR_DEFECTO: PreferenciasAparato = {
  ancho: 1440, anchoServicio: null, salonVista: null, salonMetrica: null, servicioVista: null,
  kiosk: { cocina: false, mesero: false, caja: false },
  barraPlegada: false,
  punteroFino: true, teclaMod: 'Ctrl',
};

/** La primera visita no tiene medida: se estima por el tipo de aparato. */
export function anchoPorAgente(agente: string | null, movilHint: string | null): number {
  if (movilHint === '?1') return 390;
  const ua = agente ?? '';
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 820;
  if (/Mobi|iPhone|Android/i.test(ua)) return 390;
  return 1440;
}

/** Sin medida del puntero: ratón en una PC, dedo en teléfonos y tabletas. */
export function punteroPorAgente(agente: string | null, movilHint: string | null): boolean {
  return anchoPorAgente(agente, movilHint) === 1440;
}

/** «⌘» en un Mac, iPhone o iPad; «Ctrl» en todo lo demás. */
export function teclaModPorAgente(agente: string | null): string {
  return /Macintosh|Mac OS X|iPhone|iPad/i.test(agente ?? '') ? '⌘' : 'Ctrl';
}

export function numeroDeCookie(v: string | undefined): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 10000 ? Math.round(n) : null;
}

/** Guarda una preferencia del aparato (lado del navegador), por un año. */
export function guardarPreferencia(nombre: string, valor: string | number): void {
  try {
    document.cookie = `${nombre}=${encodeURIComponent(String(valor))}; path=/; max-age=31536000; samesite=lax`;
  } catch { /* sin cookies: la próxima carga sale con la forma por defecto */ }
}

/** Lee una preferencia en el navegador; null si no está guardada. */
export function leerPreferencia(nombre: string): string | null {
  try {
    const par = document.cookie.split('; ').find((c) => c.startsWith(`${nombre}=`));
    return par ? decodeURIComponent(par.slice(nombre.length + 1)) : null;
  } catch { return null; }
}

/** Sin medida del módulo de Tomar pedido, se calcula desde la ventana: por
    encima de 820 px le quita la barra lateral (244 px, o 72 si está
    plegada); por debajo ocupa la ventana entera. Medido el 14-dic:
    375→375, 768→768, 1024→780, 1440→1196. */
export function anchoEstimadoDelModulo(ancho: number, barraPlegada = false): number {
  return ancho > 820 ? ancho - (barraPlegada ? ANCHO_BARRA_PLEGADA : ANCHO_BARRA) : ancho;
}

/** La medida guardada del módulo, si se tomó con esta misma ventana. */
export function anchoDelModulo(ancho: number, guardado: string | null, barraPlegada = false): number {
  const [ventana, modulo] = (guardado ?? '').split('x').map(Number);
  return ventana === ancho && modulo > 0 ? modulo : anchoEstimadoDelModulo(ancho, barraPlegada);
}
