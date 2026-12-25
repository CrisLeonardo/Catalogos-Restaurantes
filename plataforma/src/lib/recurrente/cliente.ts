import 'server-only';

import { rootDomainForUrls } from '@/lib/tenant';

/* ============================================================
   RECURRENTE — cliente de su API (docs.recurrente.com)
   ------------------------------------------------------------
   Solo lo que usa el cobro de la mensualidad: abrir una página de pago,
   preguntar cómo va y vencerla. La tarjeta se escribe allá: por aquí nunca
   pasa un número de tarjeta.

   RECURRENTE_SECRET_KEY
     sk_live_…  cobra de verdad.
     sk_test_…  pagos simulados. Solo cuenta en desarrollo: en producción
                cualquiera marcaría pagada su mensualidad con la tarjeta de
                prueba, así que ahí es como no tenerla.
   ============================================================ */

const API = 'https://app.recurrente.com/api';
const ESPERA_MS = 12_000;

function esDesarrollo(): boolean {
  return /^(localhost|127\.)/.test(rootDomainForUrls());
}

export type ModoRecurrente = 'vivo' | 'prueba';

/** La llave que se puede usar aquí, o null si no hay pago en línea. */
function llave(): { valor: string; modo: ModoRecurrente } | null {
  const valor = (process.env.RECURRENTE_SECRET_KEY ?? '').trim();
  if (/^sk_live_\S+$/.test(valor)) return { valor, modo: 'vivo' };
  if (/^sk_test_\S+$/.test(valor) && esDesarrollo()) return { valor, modo: 'prueba' };
  return null;
}

export function modoRecurrente(): ModoRecurrente | null {
  return llave()?.modo ?? null;
}

/** Recurrente no cobra menos de Q5 ni de $1. */
export const MINIMO: Record<string, number> = { GTQ: 5, USD: 1 };

export type EstadoCheckout = 'unpaid' | 'paid' | 'payment_in_progress' | 'expired';

export interface Checkout {
  id: string;
  estado: EstadoCheckout;
  /** Lo que cobra o cobró, en quetzales o dólares. */
  importe: number;
  moneda: string;
  intento: string | null;
  /** Como queda en el historial del dueño. */
  metodo: string;
}

export class ErrorRecurrente extends Error {
  constructor(readonly http: number, readonly codigo: string | null) {
    super(`Recurrente respondió ${http || 'sin conexión'}${codigo ? ` (${codigo})` : ''}`);
  }
}

async function pedir(metodo: 'GET' | 'POST' | 'PATCH', ruta: string, cuerpo?: object, idempotencia?: string) {
  const k = llave();
  if (!k) throw new ErrorRecurrente(0, 'sin-llave');
  // Otra dirección solo en desarrollo, para ensayar sin internet.
  const base = (esDesarrollo() && process.env.RECURRENTE_API_URL) || API;
  let res: Response;
  try {
    res = await fetch(`${base}${ruta}`, {
      method: metodo,
      cache: 'no-store',
      signal: AbortSignal.timeout(ESPERA_MS),
      headers: {
        'X-SECRET-KEY': k.valor,
        'Content-Type': 'application/json',
        ...(idempotencia ? { 'Idempotency-Key': idempotencia } : {}),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorRecurrente(0, 'sin-conexion');
  }
  const datos = await res.json().catch(() => null) as Record<string, unknown> | null;
  if (!res.ok || !datos) {
    throw new ErrorRecurrente(res.status, typeof datos?.code === 'string' ? datos.code : null);
  }
  return { datos, modo: k.modo };
}

const ESTADOS: readonly string[] = ['unpaid', 'paid', 'payment_in_progress', 'expired'];

/** Al registro va qué campo no vino como se esperaba, nunca su valor. */
const inesperada = (campo: string) => new ErrorRecurrente(200, `respuesta-inesperada: ${campo}`);

function leer({ datos, modo }: { datos: Record<string, unknown>; modo: ModoRecurrente }): Checkout {
  const { id, status, total_in_cents: total, currency, live_mode: vivo } = datos;
  if (typeof id !== 'string') throw inesperada('id');
  if (typeof status !== 'string' || !ESTADOS.includes(status)) throw inesperada('status');
  if (!Number.isInteger(total)) throw inesperada('total_in_cents');
  if (typeof currency !== 'string') throw inesperada('currency');
  // Un pago simulado nunca puede saldar una mensualidad de verdad.
  if (vivo !== (modo === 'vivo')) throw new ErrorRecurrente(200, 'otro-ambiente');
  const intento = datos.latest_intent as { id?: unknown; type?: unknown } | null | undefined;
  const conTarjeta = !!(datos.payment_method as { card?: unknown } | null | undefined)?.card;
  return {
    id, estado: status as EstadoCheckout,
    importe: (total as number) / 100, moneda: currency,
    intento: typeof intento?.id === 'string' ? intento.id : null,
    metodo: conTarjeta ? 'Tarjeta' : /bank/i.test(String(intento?.type ?? '')) ? 'Transferencia en línea' : 'Pago en línea',
  };
}

export interface NuevoCheckout {
  /** El id de nuestro pago: también es la llave de idempotencia. */
  pagoId: string;
  concepto: string;
  importe: number;
  moneda: string;
  alPagar: string;
  alVolver: string;
  vence: string;
}

/** Solo al crearlo viene la dirección de la página: al consultarlo, no. */
export async function crearCheckout(n: NuevoCheckout): Promise<Checkout & { url: string }> {
  const respuesta = await pedir('POST', '/checkouts', {
    items: [{
      name: n.concepto,
      amount_in_cents: Math.round(n.importe * 100),
      currency: n.moneda,
      quantity: 1,
      charge_type: 'one_time',
      tax_category: 'service',
      // La transferencia no paga comisión; las cuotas costarían el doble.
      payment_method_types: ['card', 'bank_transfer'],
      available_installments: [],
    }],
    success_url: n.alPagar,
    cancel_url: n.alVolver,
    expires_at: n.vence,
    metadata: { pago_leogin: n.pagoId },
  }, n.pagoId);
  const url = respuesta.datos.checkout_url;
  if (typeof url !== 'string' || !(url.startsWith('https://') || (esDesarrollo() && url.startsWith('http://localhost')))) {
    throw inesperada('checkout_url');
  }
  return { ...leer(respuesta), url };
}

const rutaDe = (id: string) => `/checkouts/${encodeURIComponent(id)}`;

export async function leerCheckout(id: string): Promise<Checkout> {
  return leer(await pedir('GET', rutaDe(id)));
}

/** Cierra una página de pago que ya no corresponde a lo que se debe. */
export async function vencerCheckout(id: string): Promise<void> {
  await pedir('PATCH', rutaDe(id), { expires_at: new Date().toISOString() });
}

/** ¿La llave sirve? Lo pregunta Super › Ajustes › Cómo te pagan. */
export async function probarConexion(): Promise<{ ok: true; modo: ModoRecurrente } | { ok: false; error: string }> {
  try {
    const { datos, modo } = await pedir('GET', '/test');
    const esperado = modo === 'vivo' ? 'live' : 'sandbox';
    return datos.environment === esperado ? { ok: true, modo } : { ok: false, error: 'La llave es de otro ambiente.' };
  } catch (e) {
    return { ok: false, error: e instanceof ErrorRecurrente ? e.message : 'No se pudo consultar.' };
  }
}
