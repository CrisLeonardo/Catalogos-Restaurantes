import Link from 'next/link';
import { Icon } from '@/components/icons';
import s from './control.module.css';

/** Clientes por local o por persona, y el alta. */
export default function VerPor({ aqui }: { aqui: 'locales' | 'personas' }) {
  return (
    <>
      <nav className={s.seg} aria-label="Ver por">
        <Link href="/super/restaurantes" aria-current={aqui === 'locales' ? 'page' : undefined}>Locales</Link>
        <Link href="/super/cuentas" aria-current={aqui === 'personas' ? 'page' : undefined}>Personas</Link>
      </nav>
      <Link className={`${s.boton} ${s.principal}`} href="/super/restaurantes/new"><Icon name="plus" size={18} strokeWidth={1.5} />Nuevo</Link>
    </>
  );
}
