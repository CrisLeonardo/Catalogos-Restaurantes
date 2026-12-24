'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons';
import { coincide, estadoDe, FILTROS, pasaElFiltro, type Cliente, type Filtro } from '@/lib/super/clientes';
import { dinero, Estado, Iniciales, Pulso, Vacio } from './piezas';
import s from './control.module.css';

export default function ListaDeClientes({ clientes, filtroInicial, ahora }: { clientes: Cliente[]; filtroInicial: Filtro; ahora: number }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial);
  const [busca, setBusca] = useState('');
  const conteo = useMemo(() => Object.fromEntries(FILTROS.map((f) => [f.filtro, clientes.filter((c) => pasaElFiltro(c, f.filtro, ahora)).length])), [clientes, ahora]);
  const filas = useMemo(
    () => clientes.filter((c) => pasaElFiltro(c, filtro, ahora) && coincide(c, busca))
      .sort((a, b) => b.pedidos30 - a.pedidos30 || a.nombre.localeCompare(b.nombre, 'es')),
    [clientes, filtro, busca, ahora],
  );

  function elegir(f: Filtro) {
    setFiltro(f);
    // Volver atrás desde una ficha trae el mismo filtro.
    window.history.replaceState(null, '', f === 'todos' ? '/super/restaurantes' : `/super/restaurantes?ver=${f}`);
  }

  return (
    <>
      <div className={s.filtros}>
        {FILTROS.filter((f) => f.filtro === 'todos' || f.filtro === filtro || conteo[f.filtro] > 0).map((f) => (
          <button key={f.filtro} type="button" className={s.filtro} aria-pressed={filtro === f.filtro} onClick={() => elegir(f.filtro)}>
            {f.titulo}<b>{conteo[f.filtro]}</b>
          </button>
        ))}
        <label className={s.busca}>
          <Icon name="search" size={18} strokeWidth={1.5} /><span className={s.oculto}>Buscar</span>
          <input type="search" placeholder="Nombre, dueño o teléfono" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
      </div>
      {filas.length === 0 ? (
        <Vacio titulo={clientes.length ? 'Nadie coincide.' : 'Todavía no hay locales.'}>{clientes.length ? 'Prueba con otro nombre o quita el filtro.' : 'Crea el primero con «Nuevo».'}</Vacio>
      ) : (
        <div className={s.tarj}>
          <table className={s.tabla}>
            <thead><tr>
              <th scope="col">Local</th><th scope="col">Plan</th><th scope="col">Pedidos por día, 30 días</th>
              <th scope="col" className={s.der}>Pedidos</th><th scope="col" className={`${s.der} ${s.sobra}`}>Vendió</th><th scope="col">Cómo va</th>
            </tr></thead>
            <tbody>
              {filas.map((c) => {
                const href = `/super/restaurantes/${c.id}`;
                return (
                  <tr key={c.id} onClick={(e) => { if (!(e.target as Element).closest('a')) router.push(href); }}>
                    <td>
                      <Link href={href} className={s.local}>
                        <Iniciales nombre={c.nombre} />
                        <span><b>{c.nombre}</b><small>{[c.dueno?.nombre ?? c.dueno?.correo ?? 'Sin dueño', c.grupo?.nombre].filter(Boolean).join(', ')}</small></span>
                      </Link>
                    </td>
                    <td>{c.planNombre}<small>{c.mensualidad > 0 ? dinero(c.mensualidad, c.moneda) : 'Q0'}</small></td>
                    <td><Pulso serie={c.serie} /></td>
                    <td className={s.der}>{c.pedidos30.toLocaleString('es-GT')}</td>
                    <td className={`${s.der} ${s.sobra}`}>{c.venta30 ? dinero(Math.round(c.venta30), c.moneda) : '–'}</td>
                    <td><Estado {...estadoDe(c, ahora)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
