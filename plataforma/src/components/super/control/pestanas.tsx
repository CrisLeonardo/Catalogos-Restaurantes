'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import s from './control.module.css';

/** Las partes de una sección. La primera es la raíz y solo se marca en su dirección exacta. */
export default function Pestanas({ base, nombre, partes }: { base: string; nombre: string; partes: { seg: string; titulo: string; cuantos?: number }[] }) {
  const ruta = usePathname();
  const barra = useRef<HTMLElement>(null);
  // En el teléfono no caben todas: la que está abierta queda a la vista.
  useEffect(() => {
    const b = barra.current, a = b?.querySelector<HTMLElement>('[aria-current]');
    if (b && a) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2;
  }, [ruta]);
  return (
    <nav ref={barra} className={s.tabs} aria-label={nombre}>
      {partes.map((p) => {
        const href = p.seg ? `${base}/${p.seg}` : base;
        const aqui = p.seg ? ruta === href || ruta.startsWith(`${href}/`) : ruta === base;
        return <Link key={p.seg} href={href} aria-current={aqui ? 'page' : undefined}>{p.titulo}{!!p.cuantos && <b>{p.cuantos}</b>}</Link>;
      })}
    </nav>
  );
}
