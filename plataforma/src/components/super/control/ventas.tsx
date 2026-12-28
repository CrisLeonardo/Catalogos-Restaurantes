'use client';

/* Ventas: la franja de cinco pasos y a quién toca ir a ver.
   Lo abierto va en la dirección (?ver, ?p), así que «atrás» cierra la hoja. */

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/icons';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { crearAccesosQueFaltan } from '@/lib/actions/control-ventas';
import type { PlanPricing } from '@/lib/plans';
import { sinTildes } from '@/lib/super/clientes';
import { clavesDe, cuandoToca, enPalabrasLaEtapa, queEs, repartir, type EtapaDeVenta, type PasoDeVenta, type Prospecto } from '@/lib/super/prospectos';
import { useAccion } from './formulario';
import HojaProspecto, { HojaExcel, HojaExcelConAccesos, HojaNuevo, type ModoDeHoja } from './prospecto';
import { Cabeza, Eti, Vacio, Zona } from './piezas';
import s from './control.module.css';

const DE_ENTRADA = 25;

export default function Ventas({ prospectos, pasos, muestras, hoy, precios, diasPrueba, completo, aviso }: {
  prospectos: Prospecto[];
  pasos: PasoDeVenta[];
  /** Cartas de muestra que todavía no son de ningún prospecto. */
  muestras: { id: string; nombre: string }[];
  hoy: string;
  precios: PlanPricing;
  diasPrueba: number;
  /** Se leyeron bien. Sin esto no se puede decir que no hay nadie. */
  completo: boolean;
  aviso: ReactNode;
}) {
  const [ver, setVer] = useDeLaDireccion('ver');
  const [cual, setCual] = useDeLaDireccion('p');
  const abierto = prospectos.find((p) => p.id === cual);
  const [modo, setModo] = useState<ModoDeHoja>('ver');
  const [aparte, setAparte] = useState<'nuevo' | 'excel' | 'accesos' | null>(null);
  const creacion = useAccion();
  const [busca, setBusca] = useState('');
  const [lugar, setLugar] = useState('');
  const [todos, setTodos] = useState(false);

  const lugares = useMemo(() => [...new Set(prospectos.flatMap((p) => p.lugar ?? []))].sort((a, b) => a.localeCompare(b, 'es')), [prospectos]);
  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    return prospectos.filter((p) => (ver ? p.etapa === ver : p.etapa !== 'no') && (!lugar || p.lugar === lugar) && (!q || clavesDe(p).includes(q)));
  }, [prospectos, ver, lugar, busca]);
  const { conFecha, sinFecha } = repartir(visibles);
  const descartados = prospectos.filter((p) => p.etapa === 'no').length;
  // Las cartas de muestra que se hicieron sin usuario: se arreglan de una vez.
  const sinAcceso = new Set(prospectos.flatMap((p) => (p.muestra?.acceso === null && p.etapa !== 'cliente' && p.etapa !== 'no' ? [p.muestra.id] : []))).size;

  function filtrar(etapa: EtapaDeVenta | null) { setVer(etapa); setTodos(false); }
  function abrir(p: Prospecto, m: ModoDeHoja = 'ver') { setModo(m); setCual(p.id, 'pushState'); }
  function cerrar() { setModo('ver'); setCual(null); }

  const lista = (grupo: Prospecto[], conFecha?: boolean) => (
    <ul className={`${s.tarj} ${s.ventas}`} data-con-fecha={conFecha ? '' : undefined}>
      {grupo.map((p) => (
        <li key={p.id} className={s.venta}>
          <button type="button" className={s.abre} onClick={() => abrir(p)}>
            <span><b>{p.nombre}</b><small>{[queEs(p), enPalabrasLaEtapa(p.etapa)].filter(Boolean).join('. ')}</small></span>
            <span>{p.volverEl ? <><b>{cuandoToca(p.volverEl, hoy)}.</b> {p.sigue}</> : p.sigue ?? (p.usa ? `Hoy usa: ${p.usa}` : p.direccion)}</span>
          </button>
          <Siguiente p={p} alAbrir={(m) => abrir(p, m)} />
        </li>
      ))}
    </ul>
  );
  const sobran = todos ? 0 : Math.max(0, sinFecha.length - DE_ENTRADA);

  return (
    <>
      <Cabeza titulo="Ventas">
        <button type="button" className={`${s.boton} ${s.principal}`} onClick={() => setAparte('nuevo')}><Icon name="plus" size={18} strokeWidth={1.75} />Prospecto</button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<button type="button" className={`${s.boton} ${s.icono}`} aria-label="Más acciones" />}><Icon name="more" size={20} strokeWidth={1.5} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[256px]">
            <DropdownMenuItem className="min-h-11" onClick={() => setAparte('excel')}><Icon name="upload" size={18} strokeWidth={1.5} />Traer mi Excel</DropdownMenuItem>
            <DropdownMenuItem className="min-h-11" onClick={() => setAparte('accesos')}><Icon name="download" size={18} strokeWidth={1.5} />Bajar mi Excel con accesos</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Cabeza>
      <Zona tope>
        {aviso}
        <nav className={s.pasos} aria-label="De prospecto a cliente">
          {pasos.map((x) => {
            const dentro = <><b>{x.n}</b><span><i>{x.titulo}</i><i>{x.corto}</i></span><small>{x.detalle}</small></>;
            // En el teléfono el nombre va corto y sin detalle: se dice completo a quien no lo ve.
            const nombre = [`${x.titulo}: ${x.n}`, x.detalle].filter(Boolean).join('. ');
            return x.etapa
              ? <button key={x.titulo} type="button" aria-label={nombre} aria-pressed={ver === x.etapa} onClick={() => filtrar(ver === x.etapa ? null : x.etapa)}>{dentro}</button>
              : <Link key={x.titulo} href={x.href} aria-label={nombre}>{dentro}</Link>;
          })}
        </nav>
        {sinAcceso > 0 && (
          <div className={s.alerta}>
            <Icon name="key" size={20} strokeWidth={1.5} />
            <p><b>{sinAcceso === 1 ? '1 carta de muestra sin acceso' : `${sinAcceso} cartas de muestra sin acceso`}</b></p>
            <button type="button" className={s.boton} disabled={creacion.pendiente} onClick={() => creacion.correr(crearAccesosQueFaltan, { delicada: true })}>
              {creacion.pendiente ? 'Creando…' : sinAcceso === 1 ? 'Crear su acceso' : 'Crear los que faltan'}
            </button>
          </div>
        )}
        {creacion.error && <p className={s.error} role="alert">{creacion.error}</p>}
        {prospectos.length > 8 && (
          <div className={s.filtros} data-solo="">
            {lugares.length > 1 && (
              <label className={s.campo}><span className={s.oculto}>Dónde</span>
                <select value={lugar} onChange={(e) => setLugar(e.target.value)}>
                  <option value="">Pueblo</option>
                  {lugares.map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
            )}
            <label className={s.busca}>
              <Icon name="search" size={18} strokeWidth={1.5} /><span className={s.oculto}>Buscar</span>
              <input type="search" placeholder="Nombre o teléfono" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
          </div>
        )}
        {ver === 'no' && <Eti accion={<button type="button" className={`${s.boton} ${s.suave}`} onClick={() => filtrar(null)}>Volver a la lista</button>}>No por ahora</Eti>}
        {conFecha.length > 0 && <><Eti n={conFecha.length}>Con fecha</Eti>{lista(conFecha, true)}</>}
        {sinFecha.length > 0 && (
          <>
            {ver !== 'no' && <Eti n={sinFecha.length}>Sin fecha</Eti>}
            {lista(sobran ? sinFecha.slice(0, DE_ENTRADA) : sinFecha)}
            {sobran > 0 && <button type="button" className={`${s.boton} ${s.suave} ${s.aparte}`} onClick={() => setTodos(true)}>Ver los {sobran} que faltan</button>}
          </>
        )}
        {visibles.length === 0 && completo && (prospectos.length === 0
          ? (
            <Vacio titulo="Todavía no hay prospectos.">
              Agrega uno, o trae la lista que ya tienes en Excel.
              <div className={s.aparte}><button type="button" className={s.boton} onClick={() => setAparte('excel')}><Icon name="upload" size={18} strokeWidth={1.5} />Traer mi Excel</button></div>
            </Vacio>
          )
          : <Vacio titulo={busca || lugar ? 'Nadie coincide.' : 'Nadie en esta etapa.'}>{busca || lugar ? 'Prueba con otro nombre u otro lugar.' : null}</Vacio>)}
        {!ver && descartados > 0 && (
          <button type="button" className={`${s.boton} ${s.suave} ${s.aparte}`} onClick={() => filtrar('no')}>
            {descartados === 1 ? 'Ver al que dijo que no por ahora' : `Ver los ${descartados} que dijeron que no por ahora`}
          </button>
        )}
      </Zona>
      {abierto && (
        <HojaProspecto
          key={abierto.id} p={abierto} modo={modo} alCambiar={setModo} alCerrar={cerrar}
          hoy={hoy} muestras={muestras} precios={precios} diasPrueba={diasPrueba}
        />
      )}
      {aparte === 'nuevo' && <HojaNuevo alCerrar={() => setAparte(null)} alTraerExcel={() => setAparte('excel')} />}
      {aparte === 'excel' && <HojaExcel alCerrar={() => setAparte(null)} />}
      {aparte === 'accesos' && <HojaExcelConAccesos alCerrar={() => setAparte(null)} />}
    </>
  );
}

/**
 * Un dato que vive en la dirección y se ve al instante. La dirección sola no
 * alcanza: Next la entrega junto con la lista ya actualizada, y mientras tanto
 * la hoja que acabas de cerrar volvía a asomarse.
 */
function useDeLaDireccion(clave: string) {
  const enLaDireccion = useSearchParams().get(clave);
  const [visto, setVisto] = useState(enLaDireccion);
  const [valor, setValor] = useState(enLaDireccion);
  if (enLaDireccion !== visto) { setVisto(enLaDireccion); setValor(enLaDireccion); }
  const poner = (v: string | null, metodo: 'pushState' | 'replaceState' = 'replaceState') => {
    setValor(v);
    const q = new URLSearchParams(window.location.search);
    if (v) q.set(clave, v); else q.delete(clave);
    window.history[metodo](null, '', `/super/ventas${q.size ? `?${q}` : ''}`);
  };
  return [valor, poner] as const;
}

/** Lo que toca hacer con él, según la etapa. */
function Siguiente({ p, alAbrir }: { p: Prospecto; alAbrir: (m: ModoDeHoja) => void }) {
  if (p.etapa === 'contactar' && p.muestra) return <Link className={s.boton} href={`/super/restaurantes/${p.muestra.id}`}>Terminar su carta</Link>;
  const [texto, modo]: [string, ModoDeHoja] = p.etapa === 'contactar' ? ['Armar su carta', 'carta']
    : p.etapa === 'carta' ? ['Anotar visita', 'visita'] : p.etapa === 'visitado' ? ['Empezar prueba', 'prueba'] : ['Ver', 'ver'];
  return <button type="button" className={s.boton} aria-label={`${texto}: ${p.nombre}`} onClick={() => alAbrir(modo)}>{texto}</button>;
}
