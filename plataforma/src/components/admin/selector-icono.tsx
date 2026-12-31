'use client';

/* Selector de ícono para categorías y platillos (maqueta aprobada
   2026-12-30): los dibujos de Leogin por grupo, con su nombre y búsqueda.
   Antes eran doce cuadritos sin nombre. `value` null = automático: se
   guarda vacío y el ícono sigue al nombre. */

import { useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { fold, PALABRAS_ICONO } from '@/lib/category-icon';
import { GRUPOS_DE_ICONOS, nombreDeIcono } from '@/lib/iconos/catalogo';
import s from './selector-icono.module.css';

export function SelectorIcono({ value, sugerido, onChange, enFila = false }: {
  value: string | null;
  /** El que toca si nadie elige. */
  sugerido: string;
  onChange: (v: string | null) => void;
  /** Con su nombre y a todo el ancho (ficha del platillo). */
  enFila?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState('');
  const actual = value ?? sugerido;
  const nombre = nombreDeIcono(actual) ?? 'Elegido antes';

  const grupos = useMemo(() => {
    const q = fold(busca.trim());
    return GRUPOS_DE_ICONOS
      .map(([grupo, iconos]) => [grupo, q
        ? iconos.filter(([clave, n]) => fold(`${n},${PALABRAS_ICONO[clave] ?? ''}`).includes(q))
        : iconos] as const)
      .filter(([, iconos]) => iconos.length > 0);
  }, [busca]);

  const cerrar = () => { setAbierto(false); setBusca(''); };
  const elegir = (v: string | null) => { onChange(v); cerrar(); };

  return (
    <>
      <button type="button" className={`${s.boton} ${enFila ? s.fila : ''} press`} onClick={() => setAbierto(true)}
        aria-haspopup="dialog" aria-label={`Cambiar ícono: ${nombre}`} title="Cambiar ícono">
        <Icon name={actual} size={enFila ? 28 : 26} />
        {enFila && <><span>{nombre}<small>{value ? 'Elegido por ti' : 'Automático, según el nombre'}</small></span><Icon name="chevronRight" size={18} /></>}
      </button>
      {abierto && (
        <HojaOperativa label="Elegir ícono" title="Elegir ícono" onClose={cerrar}>
          <div className={s.busca}>
            <input
              type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className="adm-field"
              placeholder="Buscar: pepián, helado, café…" aria-label="Buscar ícono" autoComplete="off"
              onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
            />
          </div>
          {!busca.trim() && (
            <button type="button" className={`${s.auto} press`} aria-pressed={value === null} onClick={() => elegir(null)}>
              <Icon name={sugerido} size={28} />
              <span>Automático<small>Sigue al nombre: hoy, {nombreDeIcono(sugerido) ?? 'General'}</small></span>
            </button>
          )}
          {grupos.map(([grupo, iconos]) => (
            <section key={grupo} aria-label={grupo}>
              <h3 className={s.grupo}>{grupo}</h3>
              <div className={s.rejilla}>
                {iconos.map(([clave, n]) => (
                  <button key={clave} type="button" className={`${s.icono} press`} aria-pressed={value === clave} onClick={() => elegir(clave)}>
                    <Icon name={clave} size={28} />{n}
                  </button>
                ))}
              </div>
            </section>
          ))}
          {grupos.length === 0 && <p className={s.vacio}>Ninguno con ese nombre. Prueba con otra palabra.</p>}
        </HojaOperativa>
      )}
    </>
  );
}
