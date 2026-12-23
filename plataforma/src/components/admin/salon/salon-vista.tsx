'use client';

/* EL SALÓN A LA VISTA — el plano o la lista.
   ------------------------------------------------------------------
   Lo comparten Mesas y Tomar pedido: las mismas mesas, los mismos
   colores y el mismo gusto del aparato (plano o lista), para que quien
   salta de una a otra no tenga que volver a orientarse. */

import { useCallback, useMemo, useState, type ReactNode } from 'react';

import { Icon } from '@/components/icons';
import PlanoLocal, { type MesaDelPlano } from '@/components/admin/salon/plano/plano-local';
import type { Tamano } from '@/components/admin/salon/plano/use-tamano';
import { planoAutomatico } from '@/lib/plano-dibujo';
import { COOKIE_SALON_VISTA, guardarPreferencia } from '@/lib/preferencias-aparato';
import type { MesaServicio } from '@/lib/servicio/estado';
import { describirMesa, ordenDeLista, vistaEnPlano, type VistaEnPlano } from '@/lib/servicio/plano-estado';
import { hayPlano, mesasDelNivel, nivelesConMesas } from '@/lib/servicio/plano-salon';
import type { Pendiente } from '@/lib/servicio/te-necesitan';
import { fmtMin } from '@/lib/table-state';
import type { FloorPlan } from '@/lib/theme/defaults';
import css from './salon-vista.module.css';

export type ModoSalon = 'plano' | 'lista';

/** Todo lo que se sabe del salón para pintarlo. */
export function useSalon({ mesas, floorPlan, tableCount, tardeMin, money, vistaGuardada }: {
  mesas: MesaServicio[];
  floorPlan: FloorPlan | null;
  tableCount: number;
  /** Minutos en cocina desde los que una mesa va tarde. */
  tardeMin: number;
  money: (n: number) => string;
  vistaGuardada: string | null;
}) {
  const [modo, setModo] = useState<ModoSalon>(vistaGuardada === 'lista' ? 'lista' : 'plano');
  const elegirModo = useCallback((v: ModoSalon) => { setModo(v); guardarPreferencia(COOKIE_SALON_VISTA, v); }, []);

  const vistas = useMemo(() => new Map(mesas.map((m) => [m.n, vistaEnPlano(m, tardeMin)])), [mesas, tardeMin]);
  const dibujado = hayPlano(floorPlan);
  const plano = useMemo(
    () => (dibujado ? floorPlan! : planoAutomatico(Array.from({ length: Math.max(0, tableCount) }, (_, i) => i + 1))),
    [dibujado, floorPlan, tableCount],
  );
  const niveles = useMemo(() => nivelesConMesas(plano), [plano]);
  const [nivelElegido, setNivel] = useState<string | null>(null);
  const nivel = niveles.find((l) => l.id === nivelElegido)?.id ?? niveles[0]?.id ?? plano.levels[0]?.id ?? '';
  const colocadas = useMemo(() => new Set(plano.tables.map((t) => t.n)), [plano]);
  const sinLugar = useMemo(() => mesas.filter((m) => !colocadas.has(m.n)), [mesas, colocadas]);
  const enPlano = useMemo<MesaDelPlano[]>(() => mesas.map((m) => ({
    n: m.n, vista: vistas.get(m.n)!, descripcion: describirMesa(m, vistas.get(m.n)!, money),
  })), [mesas, vistas, money]);
  const listos = useMemo(() => mesas.filter((m) => vistas.get(m.n)!.tono === 'listo').length, [mesas, vistas]);
  const conGente = mesas.filter((m) => m.estado !== 'libre' && m.estado !== 'limpieza').length;

  return { mesas, modo, elegirModo, vistas, dibujado, plano, niveles, nivel, setNivel, sinLugar, enPlano, listos, conGente, money };
}
export type Salon = ReturnType<typeof useSalon>;

/** Los niveles del local o, si solo hay uno, cuántas mesas están ocupadas. */
export function NivelesDelSalon({ salon }: { salon: Salon }) {
  if (salon.modo !== 'plano' || salon.niveles.length < 2) {
    return <p className={css.resumen}><b>{salon.conGente}</b> de {salon.mesas.length} <span>mesas </span>ocupadas</p>;
  }
  return (
    <div className="pase-fichas" role="group" aria-label="Nivel del local">
      {salon.niveles.map((l) => {
        const suyas = mesasDelNivel(salon.plano, l.id, salon.mesas);
        return (
          <button key={l.id} type="button" className="pase-ficha" aria-pressed={l.id === salon.nivel} onClick={() => salon.setNivel(l.id)}>
            {l.name}
            <span>{suyas.filter((m) => m.estado !== 'libre').length}/{suyas.length}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Plano | Lista. */
export function ModoDelSalon({ salon }: { salon: Salon }) {
  return (
    <div className={`pase-seg ${css.modo}`} role="group" aria-label="Cómo ver el salón">
      {([['plano', 'Plano', 'layout'], ['lista', 'Lista', 'list']] as const).map(([v, texto, icono]) => (
        <button key={v} type="button" aria-pressed={salon.modo === v} aria-label={texto} title={texto} onClick={() => salon.elegirModo(v)}>
          <Icon name={icono} size={17} /><span>{texto}</span>
        </button>
      ))}
    </div>
  );
}

export function MesasDelSalon({ salon, sel, onPick, tamInicial, apagadas, bajoPlano, bajoLista }: {
  salon: Salon;
  sel: number | null;
  onPick: (n: number) => void;
  tamInicial: Tamano;
  /** Las que no son de quien mira: se ven, pero atrás. */
  apagadas?: ReadonlySet<number>;
  bajoPlano?: ReactNode;
  bajoLista?: ReactNode;
}) {
  const { mesas, vistas, money, niveles } = salon;
  if (salon.modo === 'plano') {
    return (
      <div className={css.local}>
        <PlanoLocal
          plano={salon.plano} nivel={salon.nivel} mesas={salon.enPlano} sel={sel} onPick={onPick} listos={salon.listos}
          apagadas={apagadas} className={css.plano} tamInicial={tamInicial}
        />
        {salon.sinLugar.length > 0 && (
          <div className={css.sinLugar}>
            <span>Sin lugar en el plano</span>
            {salon.sinLugar.map((m) => (
              <button
                key={m.n} type="button" className={css.numero} data-tono={vistas.get(m.n)!.tono} data-apagada={apagadas?.has(m.n) || undefined}
                aria-pressed={sel === m.n} aria-label={describirMesa(m, vistas.get(m.n)!, money)} title={describirMesa(m, vistas.get(m.n)!, money)}
                onClick={() => onPick(m.n)}
              >
                {m.n}
              </button>
            ))}
          </div>
        )}
        {!salon.dibujado && bajoPlano}
      </div>
    );
  }
  return (
    <div className={css.listaCaja}>
      <ul className={css.lista}>
        {mesas.filter((m) => !apagadas?.has(m.n))
          .sort((a, b) => ordenDeLista(a, vistas.get(a.n)!) - ordenDeLista(b, vistas.get(b.n)!) || a.n - b.n)
          .map((m) => <Renglon key={m.n} m={m} v={vistas.get(m.n)!} conZona={niveles.length > 1} elegida={sel === m.n} money={money} onPick={onPick} />)}
      </ul>
      {bajoLista}
    </div>
  );
}

function Renglon({ m, v, conZona, elegida, money, onPick }: {
  m: MesaServicio; v: VistaEnPlano; conZona: boolean; elegida: boolean; money: (n: number) => string; onPick: (n: number) => void;
}) {
  const nombre = m.nombre || m.alias;
  const conGente = m.estado !== 'libre' && m.estado !== 'limpieza';
  const detalle = [
    m.zona && conZona ? m.zona : null,
    conGente && m.personas ? `${m.personas} ${m.personas === 1 ? 'persona' : 'personas'}` : null,
    m.estado === 'libre' && m.sillas ? `${m.sillas} sillas` : null,
    conGente && m.minutos != null ? fmtMin(m.minutos) : null,
    m.estado !== 'libre' ? m.mesero : null,
  ].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" aria-pressed={elegida} onClick={() => onPick(m.n)}>
        <span className={css.numero} data-tono={v.tono} aria-hidden>{m.n}</span>
        <span className={css.textos}>
          <b data-tono={v.pide ? v.tono : undefined}>
            <span className="sr-only">Mesa {m.n}: </span>
            {m.estado === 'libre' && v.tono === 'libre' ? 'Libre' : v.dice}{nombre ? ` · ${nombre}` : ''}
          </b>
          {detalle && <small>{detalle}</small>}
        </span>
        {m.saldo > 0 && <i>{money(m.saldo)}</i>}
      </button>
    </li>
  );
}

/** «Te necesitan», con el botón de cada una. En el teléfono, una tira. */
export function Pendientes({ lista, ocupadas, onAbrir, onHacer, tira = false }: {
  lista: Pendiente[];
  ocupadas?: ReadonlySet<number>;
  onAbrir: (n: number) => void;
  /** Sin esto el renglón solo abre la mesa. */
  onHacer?: (p: Pendiente) => void;
  tira?: boolean;
}) {
  const renglones = (
    <ul className={css.pendientes}>
      {lista.map((p, i) => (
        <li key={`${p.n}${p.clase}`}>
          {!tira && <span className={css.numero} aria-hidden>{p.n}</span>}
          <button type="button" className={css.que} data-clase={p.clase} onClick={() => onAbrir(p.n)}>
            <b>Mesa {p.n}</b>
            <span>{p.texto}</span>
          </button>
          {onHacer && (
            <button
              type="button" className="pase-boton" data-pri={i === 0 ? true : undefined} disabled={ocupadas?.has(p.n)}
              aria-label={`${p.boton}, mesa ${p.n}`} onClick={() => onHacer(p)}
            >
              {p.boton}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
  return tira
    ? <div className={css.tira} role="group" aria-label={`Te necesitan ${lista.length}`}>{renglones}</div>
    : renglones;
}
