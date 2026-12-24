'use client';

import { useActionState } from 'react';
import { resolverPagoEnLinea } from '@/lib/actions/pago-en-linea';
import { Button } from '@/components/ui/button';

/* El dinero ya se devolvió o se acomodó: sale de la lista y queda en la
   bitácora. No mueve dinero ni cambia cobros. */
export default function PagoPorRevisar({ id }: { id: string }) {
  const [estado, resolver, guardando] = useActionState(resolverPagoEnLinea, null);
  return (
    <form action={resolver} style={{ marginTop: 12 }}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="secondary" disabled={guardando}>{guardando ? 'Guardando…' : 'Ya lo resolví'}</Button>
      {estado?.error && <p role="alert" style={{ fontSize: 13, color: 'var(--c-danger)', margin: '8px 0 0' }}>{estado.error}</p>}
    </form>
  );
}
