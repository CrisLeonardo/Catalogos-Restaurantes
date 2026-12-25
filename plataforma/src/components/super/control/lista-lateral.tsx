'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Iniciales } from './piezas';
import type { Tono } from '@/lib/super/clientes';
import s from './control.module.css';

/** Los demás clientes, al lado de la ficha: pasar de uno a otro sin volver. */
export function ListaLateral({ filas, aqui }: { filas: { id: string; nombre: string; texto: string; tono: Tono }[]; aqui: string }) {
  const actual = useRef<HTMLAnchorElement>(null);
  useEffect(() => { actual.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return (
    <nav aria-label="Otros clientes" className={s.lista}>
      <ul>
        {filas.map((f) => (
          <li key={f.id}>
            <Link ref={f.id === aqui ? actual : undefined} href={`/super/restaurantes/${f.id}`} aria-current={f.id === aqui ? 'true' : undefined}>
              <Iniciales nombre={f.nombre} />
              <span><b>{f.nombre}</b><small data-tono={f.tono || undefined}>{f.texto}</small></span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
