'use client';

/* Quién entra a Leogin, con local o sin él. Los accesos con PIN no salen:
   son del local y se atienden desde su ficha. */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { haceTiempo } from '@/lib/dates';
import { sinTildes } from '@/lib/super/clientes';
import { Vacio } from './piezas';
import s from './control.module.css';

export type Persona = {
  id: string; nombre: string; correo: string | null; detalle: string; entraCon: string; ultimoAcceso: string | null;
  /** Le falta algo para poder usar Leogin. */
  caso: 'sin-local' | 'huerfana' | 'sin-verificar' | null;
  /** Cuenta con control total: su acceso se cuida en Ajustes, no aquí. */
  deLeogin: boolean;
};

const CASOS = [
  { caso: 'sin-local', titulo: 'Sin restaurante' },
  { caso: 'huerfana', titulo: 'Su local se borró' },
  { caso: 'sin-verificar', titulo: 'Correo sin confirmar' },
] as const;
const A_LA_VISTA = 40;

export default function ListaDePersonas({ personas, ahora }: { personas: Persona[]; ahora: number }) {
  const [caso, setCaso] = useState<Persona['caso']>(null);
  const [busca, setBusca] = useState('');
  const [todas, setTodas] = useState(false);
  const hay = CASOS.map((c) => ({ ...c, n: personas.filter((p) => p.caso === c.caso).length })).filter((c) => c.n > 0);
  const filas = useMemo(() => {
    const q = sinTildes(busca.trim());
    return personas.filter((p) => (!caso || p.caso === caso) && (!q || sinTildes(`${p.nombre} ${p.correo ?? ''} ${p.detalle}`).includes(q)));
  }, [personas, caso, busca]);
  const aLaVista = todas ? filas : filas.slice(0, A_LA_VISTA);

  return (
    <>
      <div className={s.filtros} data-solo={hay.length ? undefined : ''}>
        {hay.length > 0 && <button type="button" className={s.filtro} aria-pressed={!caso} onClick={() => setCaso(null)}>Todas<b>{personas.length}</b></button>}
        {hay.map((c) => (
          <button key={c.caso} type="button" className={s.filtro} aria-pressed={caso === c.caso} onClick={() => setCaso(c.caso)}>{c.titulo}<b>{c.n}</b></button>
        ))}
        <label className={s.busca}>
          <Icon name="search" size={18} strokeWidth={1.5} /><span className={s.oculto}>Buscar</span>
          <input type="search" placeholder="Nombre, correo o local" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
      </div>
      {filas.length === 0 ? <Vacio titulo="Nadie coincide.">Prueba con otro nombre o correo.</Vacio> : (
        <ul className={s.tarj}>
          {aLaVista.map((p) => (
            <li key={p.id} className={`${s.lin} ${s.persona}`}>
              <div><b>{p.nombre}</b><small className={s.estado} data-tono={p.caso ? 'ojo' : undefined}>{p.detalle}</small></div>
              <div><span className={s.t2}>{p.correo ?? 'Sin correo'}</span><small>{p.entraCon}. {p.ultimoAcceso ? `Entró ${haceTiempo(p.ultimoAcceso, ahora)}` : 'Nunca ha entrado'}</small></div>
              <Link className={s.boton} href={`/super/cuentas/${p.id}`}>{p.deLeogin ? 'Ver' : 'Ayudarle a entrar'}</Link>
            </li>
          ))}
        </ul>
      )}
      <p className={`${s.t3} ${s.chico} ${s.pieLista}`}>
        {filas.length > aLaVista.length && <button type="button" className={s.boton} onClick={() => setTodas(true)}>Ver las {filas.length}</button>}
        {' '}Quien entra con PIN se atiende desde su local.
      </p>
    </>
  );
}
