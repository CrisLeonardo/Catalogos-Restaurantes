'use client';

/* Cobros: el mes, cómo va el año y tres listas. Tocar un mes de la gráfica
   enseña los pagos de ese mes. */

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { generateMonthlyInvoices } from '@/lib/actions/billing';
import { descargarCobrosDelMes } from '@/lib/actions/control-cobros';
import { mesYAnio } from '@/lib/dates';
import type { PorRevisar } from '@/lib/db/control-cobros';
import { mesDelPago, type CobroEnFila, type MesCobrado } from '@/lib/super/cobros';
import { FilaDeCobro, type LocalDelCobro } from './cobro';
import { useAccion } from './formulario';
import { Cabeza, dinero, Vacio, Vista, Zona } from './piezas';
import { FilaPorRevisar } from './revisar-pago';
import s from './control.module.css';

export type Lista = 'cobrar' | 'revisar' | 'pagados';
const A_LA_VISTA = 40;

/** «diciembre», y con el año solo si no es el de ahora. */
const nombreDelMes = (mes: string, hoy: string) => mesYAnio(mes).replace(` de ${hoy.slice(0, 4)}`, '');

export default function TableroDeCobros({ comanda, aviso, meses, frase, porCobrar, porRevisar, pagados, locales, moneda, inicial, completo }: {
  comanda: ReactNode; aviso: ReactNode;
  meses: MesCobrado[]; frase: string;
  porCobrar: CobroEnFila[]; porRevisar: PorRevisar[]; pagados: CobroEnFila[];
  locales: Record<string, LocalDelCobro>;
  moneda: string;
  inicial: Lista;
  /** false si algo no se pudo leer: ningún vacío puede decir «nadie te debe». */
  completo: boolean;
}) {
  const esteMes = meses.at(-1)!.mes;
  const [lista, setLista] = useState(inicial);
  const [mes, setMes] = useState(esteMes);
  const [todos, setTodos] = useState(false);
  const { correr, pendiente, error } = useAccion();
  const delMes = pagados.filter((c) => c.pagadoEn && mesDelPago(c.pagadoEn) === mes);
  const mayor = Math.max(...meses.map((m) => m.total), 1);
  const elMes = nombreDelMes(mes, esteMes);

  function ver(nueva: Lista) {
    setLista(nueva);
    setTodos(false);
    // Volver desde una ficha cae en la misma lista.
    window.history.replaceState(null, '', nueva === 'cobrar' ? '/super/cobros' : `/super/cobros?ver=${nueva}`);
  }
  const descargar = () => correr(async () => {
    const r = await descargarCobrosDelMes(mes);
    if ('error' in r) return r;
    const datos = Uint8Array.from(atob(r.xlsx), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    Object.assign(document.createElement('a'), { href: url, download: r.nombre }).click();
    URL.revokeObjectURL(url);
    return { msg: `Pagos de ${elMes} descargados` };
  });

  const filas = lista === 'cobrar' ? porCobrar : delMes;
  const vacio = !completo ? 'No se pudo leer todo. Recarga en un momento.'
    : lista === 'cobrar' ? 'Nadie te debe.' : lista === 'revisar' ? 'Nada por revisar.' : `Sin pagos en ${elMes}.`;

  return (
    <Vista>
      <Cabeza titulo="Cobros">
        <DropdownMenu>
          <DropdownMenuTrigger render={<button type="button" className={`${s.boton} ${s.icono}`} aria-label="Más acciones" disabled={pendiente} />}><Icon name="more" size={20} strokeWidth={1.5} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[262px]">
            <DropdownMenuItem className="min-h-11" onClick={descargar}><Icon name="download" size={18} strokeWidth={1.5} />Descargar pagos de {elMes}</DropdownMenuItem>
            <DropdownMenuItem className="min-h-11" onClick={() => correr(generateMonthlyInvoices)}><Icon name="clock" size={18} strokeWidth={1.5} />Crear los cobros que falten</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </Cabeza>
      <Zona tope>
        {aviso}
        {error && <p className={s.error} role="alert">{error}</p>}
        <div className={s.resumen}>
          {comanda}
          <section className={`${s.tarj} ${s.anual}`}>
            <h2 className={s.sub}>Cobrado por mes</h2>
            <div className={s.meses}>
              {meses.map((m) => (
                <button
                  key={m.mes} type="button" aria-pressed={lista === 'pagados' && mes === m.mes} data-hoy={m.mes === esteMes ? '' : undefined}
                  aria-label={`${nombreDelMes(m.mes, esteMes)}, ${dinero(m.total, moneda)}. Ver sus pagos`}
                  onClick={() => { setMes(m.mes); ver('pagados'); }}
                >
                  <b>{m.total ? Math.round(m.total).toLocaleString('es-GT') : '0'}</b>
                  <i style={{ height: `calc(var(--alto) * ${(m.total / mayor).toFixed(3)})` }} />
                  <span>{mesYAnio(m.mes).slice(0, 3)}</span>
                </button>
              ))}
            </div>
            <p className={s.t2}>{frase}</p>
          </section>
        </div>
        <div className={s.filtros}>
          {([['cobrar', 'Por cobrar', porCobrar.length], ['revisar', 'Por revisar', porRevisar.length], ['pagados', mes === esteMes ? 'Pagados' : `Pagados en ${elMes}`, delMes.length]] as const).map(([k, t, n]) => (
            <button key={k} type="button" className={s.filtro} aria-pressed={lista === k} onClick={() => ver(k)}>{t}<b>{n}</b></button>
          ))}
        </div>
        {(lista === 'revisar' ? porRevisar.length : filas.length) === 0 ? <Vacio titulo={vacio} /> : (
          <ul className={s.tarj}>
            {lista === 'revisar'
              ? porRevisar.map((p) => <FilaPorRevisar key={p.id} pago={p} nombre={locales[p.restaurantId]?.nombre ?? 'Local borrado'} />)
              : (todos ? filas : filas.slice(0, A_LA_VISTA)).map((c) => <FilaDeCobro key={c.id} cobro={c} local={locales[c.restaurantId]} conNombre />)}
          </ul>
        )}
        {lista !== 'revisar' && !todos && filas.length > A_LA_VISTA && (
          <p className={s.pieLista}><button type="button" className={s.boton} onClick={() => setTodos(true)}>Ver los {filas.length}</button></p>
        )}
      </Zona>
    </Vista>
  );
}
