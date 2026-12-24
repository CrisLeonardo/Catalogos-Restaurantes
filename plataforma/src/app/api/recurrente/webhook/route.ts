/* ============================================================
   AVISO DE PAGO DE RECURRENTE (migración 224)
   ------------------------------------------------------------
   Se registra en Recurrente › Configuración › Desarrolladores y API ›
   Webhooks con la dirección https://<dominio>/api/recurrente/webhook.

   · Sin RECURRENTE_WEBHOOK_SECRET responde 404, como si no existiera.
   · Sin firma válida, 401, y no se toca la base.
   · El aviso solo dice QUÉ pago mirar; si está pagado y por cuánto se le
     pregunta a Recurrente (confirmarPagoEnLinea).
   · Lo que no se pudo confirmar responde 503: Recurrente lo reintenta
     durante unas horas. Repetir un aviso no cobra ni registra dos veces.
   ============================================================ */

import { firmaValida } from '@/lib/recurrente/firma';
import { confirmarPagoEnLinea, registrarFalloDePago } from '@/lib/db/pagos-en-linea';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TAMANO_MAXIMO = 256 * 1024;

/* Las cuentas nuevas mandan `intent.*`; las de antes, además, el evento por
   método. Da igual cuál llegue, o si llegan los dos. */
const COBRADO = new Set(['intent.succeeded', 'payment_intent.succeeded', 'bank_transfer_intent.succeeded']);
/* La transferencia salió y falta que se acredite, o al final no entró. */
const EN_CAMINO = new Set([
  'intent.pending', 'intent.failed', 'intent.canceled', 'bank_transfer_intent.pending', 'bank_transfer_intent.failed',
]);

export async function POST(req: Request) {
  const secreto = process.env.RECURRENTE_WEBHOOK_SECRET;
  if (!secreto) return new Response('Not found', { status: 404 });

  const cuerpo = await req.text();
  if (cuerpo.length > TAMANO_MAXIMO) return Response.json({ error: 'Demasiado grande.' }, { status: 413 });
  if (!firmaValida(cuerpo, req.headers, secreto)) return Response.json({ error: 'Firma inválida.' }, { status: 401 });

  let evento: { event_type?: unknown; checkout?: { id?: unknown } | null } | null;
  try { evento = JSON.parse(cuerpo); } catch { evento = null; }
  const checkoutId = evento?.checkout?.id;
  const tipo = String(evento?.event_type);
  if (!(COBRADO.has(tipo) || EN_CAMINO.has(tipo)) || typeof checkoutId !== 'string') return Response.json({ ok: true });

  try {
    const resultado = await confirmarPagoEnLinea(checkoutId);
    // Dice «cobrado» y al preguntar todavía no: que lo vuelva a mandar.
    const reintentar = COBRADO.has(tipo) && (resultado === 'en-proceso' || resultado === 'sin-pagar');
    return Response.json({ ok: !reintentar, resultado }, { status: reintentar ? 503 : 200 });
  } catch (e) {
    registrarFalloDePago('aviso', e);
    return Response.json({ ok: false }, { status: 503 });
  }
}
