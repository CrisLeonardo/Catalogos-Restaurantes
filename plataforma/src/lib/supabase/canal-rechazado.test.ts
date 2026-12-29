import { describe, expect, it, vi } from 'vitest';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { vigilarEntrega } from './canal-rechazado';

function canalFalso() {
  let oyente: (a: unknown) => void = () => {};
  const canal = { on: (_t: string, _f: object, cb: (a: unknown) => void) => { oyente = cb; return canal; } };
  return { canal: canal as unknown as RealtimeChannel, llega: (a: unknown) => oyente(a) };
}

describe('vigilarEntrega', () => {
  it('distingue el rechazo de la entrega', () => {
    const { canal, llega } = canalFalso();
    const rechazo = vi.fn(), entrega = vi.fn();
    vigilarEntrega(canal, { rechazo, entrega });
    llega({ extension: 'postgres_changes', status: 'error', message: 'Unable to subscribe to changes' });
    expect(rechazo).toHaveBeenCalledTimes(1);
    expect(entrega).not.toHaveBeenCalled();
    llega({ extension: 'postgres_changes', status: 'ok', message: 'Subscribed to PostgreSQL' });
    expect(entrega).toHaveBeenCalledTimes(1);
  });

  it('no confunde otros avisos del sistema con un rechazo', () => {
    const { canal, llega } = canalFalso();
    const rechazo = vi.fn();
    vigilarEntrega(canal, { rechazo });
    llega({ extension: 'system', status: 'error' });
    llega(null);
    expect(rechazo).not.toHaveBeenCalled();
  });
});
