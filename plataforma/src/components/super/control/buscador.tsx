'use client';

/* Un solo buscador para todo (Ctrl K): locales, personas y ajustes. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';
import { indiceDelBuscador, type Hallazgo } from '@/lib/actions/control';
import { sinTildes } from '@/lib/super/clientes';
import { Iniciales } from './piezas';
import s from './control.module.css';

const TOPE = 9;

export default function Buscador({ alCerrar }: { alCerrar: () => void }) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [indice, setIndice] = useState<Hallazgo[] | 'error' | null>(null);
  const [busca, setBusca] = useState('');
  const [marcado, setMarcado] = useState(0);

  useEffect(() => {
    dialogo.current?.showModal();
    let vivo = true;
    indiceDelBuscador().then((i) => { if (vivo) setIndice(i); }, () => { if (vivo) setIndice('error'); });
    return () => { vivo = false; };
  }, []);

  const hallados = useMemo(() => {
    if (!Array.isArray(indice)) return [];
    const q = sinTildes(busca.trim());
    // Un teléfono se escribe con guion, con espacios o con el 502 adelante.
    const digitos = q.replace(/\D/g, '');
    const esTelefono = digitos.length >= 4 && digitos.length === q.replace(/[\s+-]/g, '').length;
    if (!q) return indice.filter((h) => h.tipo === 'Cliente').slice(0, TOPE);
    return indice.filter((h) => h.claves.includes(esTelefono ? digitos : q)).slice(0, TOPE);
  }, [indice, busca]);

  function abrir(h: Hallazgo | undefined) {
    if (!h) return;
    alCerrar();
    router.push(h.href);
  }

  return (
    <dialog
      ref={dialogo} className={s.paleta} aria-label="Buscar"
      onCancel={(e) => { e.preventDefault(); alCerrar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) alCerrar(); }}
    >
      <label className={s.busca}>
        <Icon name="search" size={20} strokeWidth={1.5} />
        <span className={s.oculto}>Buscar</span>
        <input
          type="search" autoFocus autoComplete="off" value={busca} placeholder="Busca un local, una persona, un teléfono o un ajuste"
          role="combobox" aria-expanded aria-controls="hallados" aria-activedescendant={hallados[marcado] ? `hallado-${marcado}` : undefined}
          onChange={(e) => { setBusca(e.target.value); setMarcado(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (hallados.length) setMarcado((m) => (m + (e.key === 'ArrowDown' ? 1 : -1) + hallados.length) % hallados.length);
            } else if (e.key === 'Enter') { e.preventDefault(); abrir(hallados[marcado]); }
          }}
        />
      </label>
      <ul id="hallados" className={s.hallados} role="listbox" aria-label="Resultados">
        {hallados.map((h, i) => (
          <li key={`${h.tipo}-${h.href}`} role="presentation">
            <button
              type="button" role="option" id={`hallado-${i}`} aria-selected={i === marcado} tabIndex={-1}
              onPointerMove={() => setMarcado(i)} onClick={() => abrir(h)}
            >
              {h.icono ? <span className={s.senal}><Icon name={h.icono} size={18} strokeWidth={1.5} /></span> : <Iniciales nombre={h.titulo} />}
              <span><b>{h.titulo}</b><small>{h.detalle}</small></span>
              <em>{h.tipo}</em>
            </button>
          </li>
        ))}
        {hallados.length === 0 && (
          <li className={s.vacio} role="presentation">
            {indice === null ? 'Buscando…' : indice === 'error' ? 'No se pudo buscar. Cierra e inténtalo de nuevo.' : <b>Nada con «{busca.trim()}».</b>}
          </li>
        )}
      </ul>
    </dialog>
  );
}
