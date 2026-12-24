'use client';

import { useActionState } from 'react';
import { suspenderPorImpago, type SuperState } from '@/lib/actions/super-admin';
import { Button } from '@/components/ui/button';

/** «Suspender ahora» de Cobranza. Si la base dice que no (pagó o sigue en su
 *  plazo), el motivo se lee aquí mismo. */
export default function SuspenderPorImpago({ restaurantId }: { restaurantId: string }) {
  const [state, action, pending] = useActionState<SuperState, FormData>(suspenderPorImpago, null);
  return (
    <form data-delicado action={action} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <input type="hidden" name="id" value={restaurantId} />
      <Button variant="destructive" size="sm" type="submit" disabled={pending}>
        {pending ? 'Suspendiendo…' : 'Suspender ahora'}
      </Button>
      {state?.error && <span role="alert" style={{ fontSize: 12, color: 'var(--c-danger)' }}>{state.error}</span>}
    </form>
  );
}
