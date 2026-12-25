'use client';

import Link from 'next/link';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { deleteAccount, toggleAccountSuspension } from '@/lib/actions/accounts';
import { useAccion } from './formulario';
import s from './control.module.css';

/** Suspender y borrar una cuenta. A la única persona dueña de un local no se le borra. */
export default function CuentaDelicada({ userId, nombre, suspendida, sinDueno }: { userId: string; nombre: string; suspendida: boolean; sinDueno: { id: string; nombre: string }[] }) {
  const { confirm, dialog } = useConfirm();
  const { correr, pendiente, error } = useAccion();
  const datos = (extra: Record<string, string> = {}) => { const f = new FormData(); f.set('userId', userId); for (const [k, v] of Object.entries(extra)) f.set(k, v); return f; };

  async function suspender() {
    const si = suspendida || await confirm({ title: `¿Suspender a ${nombre}?`, description: 'No puede entrar a ningún lado. Sus locales siguen funcionando. Lo puedes deshacer.', confirmLabel: 'Suspender' });
    if (si) correr(() => toggleAccountSuspension(null, datos({ suspender: String(!suspendida) })), { delicada: true });
  }
  async function borrar() {
    const si = await confirm({ title: `¿Borrar la cuenta de ${nombre}?`, description: 'Pierde todos sus accesos. No se puede deshacer.', confirmLabel: 'Borrar la cuenta' });
    if (si) correr(() => deleteAccount(null, datos()), { delicada: true });
  }

  return (
    <section className={s.tarj}>
      <div className={s.lin}>
        <div><b>{suspendida ? 'Está suspendida' : 'Suspender'}</b><small>{suspendida ? 'Al reactivarla entra con lo de siempre.' : 'Deja de entrar. Sus locales siguen funcionando.'}</small></div>
        <button type="button" className={s.boton} disabled={pendiente} onClick={() => void suspender()}>{suspendida ? 'Reactivar' : 'Suspender'}</button>
      </div>
      <div className={s.lin}>
        <div>
          <b>Borrar la cuenta</b>
          <small>{sinDueno.length ? <>No se puede: es la única persona dueña de {sinDueno.map((l, i) => <span key={l.id}>{i ? ', ' : ''}<Link href={`/super/restaurantes/${l.id}/accesos`}>{l.nombre}</Link></span>)}. Nombra dueño a otra primero.</> : 'No se puede deshacer.'}</small>
        </div>
        {!sinDueno.length && <button type="button" className={`${s.boton} ${s.peligro}`} disabled={pendiente} onClick={() => void borrar()}>Borrar</button>}
      </div>
      {error && <p className={`${s.error} ${s.caja}`} role="alert">{error}</p>}
      {dialog}
    </section>
  );
}
