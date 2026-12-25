'use client';

/* Ajustes: el índice a la izquierda y lo elegido a la derecha. En el teléfono
   son dos pasos: primero el índice y luego lo elegido, con su flecha. */

import { Suspense, use, type ReactNode } from 'react';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { useAdminScheme } from '@/components/admin/theme-toggle';
import { Icon } from '@/components/icons';
import { logout } from '@/lib/actions/auth';
import { GRUPOS_DE_AJUSTES, hrefDeAjuste } from '@/lib/super/ajustes';
import { Cabeza, Eti, Vista } from './piezas';
import s from './control.module.css';

export type PorAtender = Record<string, number>;

function Cuantos({ de, porAtender }: { de: string; porAtender: Promise<PorAtender> }) {
  const n = use(porAtender)[de];
  return n ? <span className={s.cuantos} aria-label={`${n} por atender`}>{n}</span> : null;
}

export default function MarcoDeAjustes({ porAtender, children }: { porAtender: Promise<PorAtender>; children: ReactNode }) {
  const abierto = useSelectedLayoutSegment();
  const { scheme, toggle } = useAdminScheme();
  return (
    <Vista>
      <Cabeza titulo="Ajustes" volver={abierto ? { href: '/super/ajustes', nombre: 'Volver a Ajustes' } : undefined} />
      <div className={s.aj} data-abierta={abierto ? '' : undefined}>
        <nav className={s.ind} aria-label="Partes de Ajustes">
          {GRUPOS_DE_AJUSTES.map((g) => (
            <div key={g.nombre}>
              <Eti>{g.nombre}</Eti>
              <div className={s.grupoInd}>
                {g.ajustes.map((a) => (
                  <Link key={a.seg} href={hrefDeAjuste(a)} aria-current={a.seg === (abierto ?? 'seguridad') ? 'page' : undefined}>
                    <Icon name={a.icono} size={20} strokeWidth={1.5} />
                    <span>{a.titulo}</span>
                    <Suspense fallback={null}><Cuantos de={a.seg} porAtender={porAtender} /></Suspense>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <div className={`${s.grupoInd} ${s.soloTel}`}>
            <button type="button" onClick={toggle}><Icon name={scheme === 'light' ? 'moon' : 'sol'} size={20} strokeWidth={1.5} /><span>{scheme === 'light' ? 'Ver en oscuro' : 'Ver en claro'}</span></button>
            <form action={logout}><button type="submit"><Icon name="logOut" size={20} strokeWidth={1.5} /><span>Salir</span></button></form>
          </div>
        </nav>
        <div className={s.panel}><div>{children}</div></div>
      </div>
    </Vista>
  );
}
