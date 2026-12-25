import Link from 'next/link';
import { fechaCorta, haceTiempo } from '@/lib/dates';
import type { LogRow } from '@/lib/db/super-admin-log';
import { detalleDeNota, fraseDeNota } from '@/lib/super/bitacora';
import s from './control.module.css';

/** Lo hecho desde el control. `suyas`: en la ficha de alguien, donde ya se sabe a quién. */
export default function NotasDeBitacora({ notas, yo, suyas }: { notas: LogRow[]; yo?: string | null; suyas?: boolean }) {
  return (
    <ul className={s.tarj}>
      {notas.map((n) => {
        const frase = fraseDeNota(n.action);
        const objetivo = suyas ? null : n.targetLabel;
        // Lo borrado se sigue leyendo, pero no se enlaza a una página que ya no existe.
        const href = frase.borra || !n.targetExists ? null
          : n.targetRestaurantId ? `/super/restaurantes/${n.targetRestaurantId}` : n.targetUserId && !suyas ? `/super/cuentas/${n.targetUserId}` : null;
        const quien = n.actorEmail === yo ? null : n.actorEmail ?? 'Una cuenta que ya se borró';
        const detalle = [detalleDeNota(n), quien].filter(Boolean).join('. ');
        return (
          <li key={n.id} className={s.lin}>
            <div>
              <b>{objetivo ? <>{frase.con} {href ? <Link className={s.limpio} href={href}>{objetivo}</Link> : objetivo}</> : frase.solo}</b>
              {detalle && <small>{detalle}</small>}
            </div>
            <time className={`${s.t3} ${s.chico}`} dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString('es-GT', { timeZone: 'America/Guatemala' })}>{cuando(n.createdAt)}</time>
          </li>
        );
      })}
    </ul>
  );
}

const cuando = (iso: string) => (Date.now() - Date.parse(iso) < 6 * 86_400_000 ? haceTiempo(iso) : fechaCorta(iso));
