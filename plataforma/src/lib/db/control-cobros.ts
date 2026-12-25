import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';
import { normInvoice, type Invoice } from '@/lib/db/billing';
import { comprobantesPorRevisar } from '@/lib/db/comprobantes';
import { pagosEnLineaPorRevisar } from '@/lib/db/pagos-en-linea';
import { todasLasFilas } from '@/lib/db/todas-las-filas';
import { codigoDePago } from '@/lib/pago-plan';
import { cobroEnFila, revisarComprobante, tituloDelCobro, type CobroEnFila } from '@/lib/super/cobros';

/* ============================================================
   LA PANTALLA DE COBROS — lo que te deben, lo que hay que revisar
   y lo que ya entró
   ------------------------------------------------------------
   Los cobros se leen por páginas: la base entrega 1,000 filas como
   mucho y no avisa. Las cartas de muestra las aparta quien llama, con
   la misma lista de clientes que usa todo el control.
   ============================================================ */

export type PorRevisar = {
  clase: 'comprobante' | 'en-linea';
  id: string;
  restaurantId: string;
  importe: number;
  moneda: string;
  enviado: string;
  /** Qué cobros cubre, en palabras. */
  cubre: string[];
  boleta: string | null;
  codigo: string;
  archivo: { url: string; esPdf: boolean } | null;
  comprobado: { bien: boolean; texto: string }[];
  /** Solo en línea: por qué no cuadró y con qué se busca en Recurrente. */
  nota: string | null;
  intento: string | null;
};

export type Cobros = { pendientes: CobroEnFila[]; pagados: CobroEnFila[]; porRevisar: PorRevisar[]; fallos: string[] };

export async function getCobros(): Promise<Cobros> {
  const db = createServiceClient();
  const fallos: string[] = [];
  const [facturas, comprobantes, enLinea] = await Promise.all([
    todasLasFilas<Record<string, unknown>>((desde, hasta) => db.from('invoices').select('*')
      .in('status', ['PENDING', 'PAID']).order('created_at').order('id').range(desde, hasta), 50_000)
      .then((r) => r.filas.map(normInvoice))
      .catch((e) => { console.error('[cobros]', e instanceof Error ? e.message : e); fallos.push('los cobros'); return [] as Invoice[]; }),
    comprobantesPorRevisar(),
    pagosEnLineaPorRevisar(),
  ]);
  if (comprobantes.estado === 'error') fallos.push('los comprobantes');
  if (!enLinea) fallos.push('los pagos en línea');

  // Una boleta que ya se aprobó, o que otro local mandó, no es prueba de nada.
  const boletas = [...new Set(comprobantes.items.map((c) => c.bankReference).filter((b): b is string => !!b))];
  const usadas = new Map<string, { id: string; nombre: string }[]>();
  if (boletas.length) {
    const { data, error } = await db.from('payment_proofs').select('id, bank_reference, restaurants(name)')
      .in('bank_reference', boletas).in('status', ['SUBMITTED', 'APPROVED']);
    if (error) fallos.push('si una boleta ya se usó');
    for (const p of data ?? []) {
      const b = p.bank_reference as string;
      usadas.set(b, [...(usadas.get(b) ?? []), { id: p.id as string, nombre: (p as { restaurants?: { name?: string } | null }).restaurants?.name ?? 'otro local' }]);
    }
  }

  const porId = new Map(facturas.map((f) => [f.id, f]));
  const enviados = new Map(comprobantes.items.flatMap((c) => c.invoiceIds.map((i) => [i, c.createdAt] as const)));
  const filas = facturas.map((f) => cobroEnFila(f, enviados));
  return {
    fallos,
    pendientes: filas.filter((c) => c.estado !== 'pagado'),
    pagados: filas.filter((c) => c.estado === 'pagado').sort((a, b) => (b.pagadoEn ?? '').localeCompare(a.pagadoEn ?? '')),
    porRevisar: [
      ...(enLinea ?? []).map((p): PorRevisar => ({
        clase: 'en-linea', id: p.id, restaurantId: p.restaurantId, importe: p.importe, moneda: p.moneda, enviado: p.pagadoEn, cubre: [],
        boleta: null, codigo: codigoDePago(p.restaurantId), archivo: null, comprobado: [], nota: p.nota || null, intento: p.intento,
      })),
      ...comprobantes.items.map((c): PorRevisar => {
        const cubre = c.invoiceIds.map((i) => porId.get(i)).filter((f): f is Invoice => !!f);
        return {
          clase: 'comprobante', id: c.id, restaurantId: c.restaurantId, importe: c.amount, moneda: c.currency, enviado: c.createdAt,
          cubre: cubre.map((f) => tituloDelCobro(f)), boleta: c.bankReference, codigo: codigoDePago(c.restaurantId),
          archivo: c.url ? { url: c.url, esPdf: c.esPdf } : null, nota: null, intento: null,
          comprobado: revisarComprobante({
            importe: c.amount, moneda: c.currency, boleta: c.bankReference,
            debe: cubre.filter((f) => f.status === 'PENDING').reduce((t, f) => t + f.amount, 0),
            boletaRepetida: usadas.get(c.bankReference ?? '')?.find((u) => u.id !== c.id)?.nombre ?? null,
          }),
        };
      }),
    ].sort((a, b) => a.enviado.localeCompare(b.enviado)),
  };
}
