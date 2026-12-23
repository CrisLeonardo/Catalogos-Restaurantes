'use client';

/* El local entero en un solo dibujo: piso, paredes, cuartos y mesas.
   ------------------------------------------------------------------
   Es solo dibujo (`aria-hidden`): lo que se toca son los botones que
   pone encima cada pantalla. Lo comparten Mesas, Tomar pedido, Ajustes
   y Acomodar, así que el local se ve igual en las cuatro. */

import { MURO, type LocalMedido, type LocalTrazado, type Limites } from '@/lib/plano-dibujo';
import { fixtureLabel } from '@/components/admin/salon/fixtures';
import type { FloorFixture } from '@/lib/theme/defaults';
import type { VistaEnPlano } from '@/lib/servicio/plano-estado';
import { Cuarto, Entrada, MesaDibujada, Planta, Tramas } from './piezas-local';
import css from './plano.module.css';

const n1 = (v: number) => Math.round(v * 10) / 10;

export interface LocalDibujadoProps {
  /** Prefijo de los dibujos del piso; uno distinto por plano en pantalla. */
  trama: string;
  local: LocalMedido;
  limites: Limites;
  trazo: LocalTrazado;
  alAire: boolean;
  girado: boolean;
  /** Lo que se ve, en unidades del dibujo. */
  vista: { x: number; y: number; w: number; h: number };
  /** Cuántos píxeles mide una unidad: los textos se escriben al revés de esto
      para que siempre se lean a 12 px, esté el plano grande o chico. */
  escala: number;
  mesas?: Map<number, VistaEnPlano>;
  /** Poco ancho: debajo de la mesa va el texto corto y el reloj no se repite. */
  corto?: boolean;
  /** Muy apretado: solo se escribe lo que pide a alguien. */
  soloUrgente?: boolean;
  sel?: number | null;
  /** Platos listos esperando en el pase. */
  listos?: number;
  apagadas?: ReadonlySet<number>;
  editor?: boolean;
  elegida?: string | null;
  nueva?: string | null;
}

export default function LocalDibujado({
  trama, local, limites, trazo, alAire, girado, vista, escala, mesas,
  corto = false, soloUrgente = false, sel = null, listos = 0, apagadas, editor = false, elegida = null, nueva = null,
}: LocalDibujadoProps) {
  const { x0, y0, x1, y1 } = limites;
  const w = x1 - x0;
  const h = y1 - y0;
  const px = 1 / Math.max(0.05, escala);
  const clase = (id: string) => (nueva === id ? css.nueva : undefined);

  return (
    <svg
      className={css.plano}
      viewBox={[vista.x, vista.y, vista.w, vista.h].map(n1).join(' ')}
      aria-hidden="true"
      focusable="false"
    >
      <Tramas id={trama} />
      {editor && <rect x={n1(vista.x)} y={n1(vista.y)} width={n1(vista.w)} height={n1(vista.h)} fill={`url(#${trama}-puntos)`} />}

      {/* Piso y paredes */}
      {alAire ? (
        <>
          <rect x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} rx="4" className={css.tablas} />
          <rect x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} rx="4" fill={`url(#${trama}-tabla)`} />
          <rect x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} rx="4" className={css.baranda} />
          <Postes limites={limites} />
          {!editor && (
            <>
              {/* Una planta en cada esquina que esté libre. */}
              {([[x0 + 30, y1 - 30], [x1 - 30, y1 - 30], [x1 - 30, y0 + 30]] as const)
                .filter(([x, y]) => !trazo.cuartos.some(({ pieza: q }) => x + 24 > q.x && x - 24 < q.x + q.w && y + 24 > q.y && y - 24 < q.y + q.h))
                .map(([x, y]) => <Planta key={`${n1(x)},${n1(y)}`} x={x} y={y} r={17} />)}
            </>
          )}
        </>
      ) : (
        <>
          <rect x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} className={css.piso} />
          <rect x={n1(x0)} y={n1(y0)} width={n1(w)} height={n1(h)} fill={`url(#${trama}-loseta)`} />
          <rect x={n1(x0 - MURO / 2)} y={n1(y0 - MURO / 2)} width={n1(w + MURO)} height={n1(h + MURO)} rx="2" className={css.muro} />
          {trazo.ventanas.map((v) => {
            const [a, b] = [n1(v.centro - v.medio), n1(v.centro + v.medio)];
            const f = n1(v.fija);
            const acostada = v.lado === 'top' || v.lado === 'bottom';
            const linea = (d: number) => (acostada ? `M${a} ${n1(f + d)}H${b}` : `M${n1(f + d)} ${a}V${b}`);
            return (
              <g key={`${v.lado}${a}`}>
                <path d={linea(0)} className={css.hueco} />
                <path d={linea(-4) + linea(4)} className={css.vidrio} />
              </g>
            );
          })}
          {trazo.entradas.map((e) => (
            <g key={e.id} className={clase(e.id)}><g transform={e.transform}><Entrada elegida={elegida === e.id} /></g></g>
          ))}
        </>
      )}

      {/* Cocina, barra, baños, caja… */}
      {trazo.cuartos.map((c) => {
        const p = c.pieza;
        // La caja y la recepción no tienen espalda: se dibujan siempre derechas.
        const suelto = p.kind === 'cashier' || p.kind === 'reception';
        return (
          <g key={p.id} className={clase(p.id)}>
            {elegida === p.id && <rect x={n1(p.x - 7)} y={n1(p.y - 7)} width={n1(p.w + 14)} height={n1(p.h + 14)} rx="10" className={css.elegida} />}
            <g transform={suelto ? `translate(${n1(p.x)} ${n1(p.y)})` : c.transform}>
              <Cuarto
                kind={p.kind} trama={trama} listos={listos}
                largo={suelto ? p.w : c.largo} fondo={suelto ? p.h : c.fondo}
                pared={c.pared} ini={c.ini} fin={c.fin}
              />
            </g>
          </g>
        );
      })}
      {!soloUrgente && trazo.cuartos.map((c) => <Letrero key={c.pieza.id} cuarto={c} px={px} corto={corto} abajo={y1} />)}

      {/* Las mesas, y debajo de cada una lo que le pasa */}
      {local.mesas.map((m) => {
        const v = mesas?.get(m.n);
        const id = `m${m.n}`;
        // El reloj va en la tapa si cabe; si no, debajo, en lugar del estado.
        const conReloj = !!v?.tiempo && !corto && (2 * Math.min(m.a, m.b)) / px >= 52;
        const texto = v ? (corto || (v.tiempo && !conReloj && !v.pide) ? v.corto : v.dice) : '';
        return (
          <g key={m.n} transform={`translate(${n1(m.cx)} ${n1(m.cy)})`}>
            <g className={[css.mesa, clase(id)].filter(Boolean).join(' ')} data-tono={v?.tono ?? 'libre'} opacity={apagadas?.has(m.n) ? 0.35 : undefined}>
              <MesaDibujada
                sillas={m.sillas} a={m.a} b={m.b} parada={girado} cuadrada={m.cuadrada}
                gente={v?.gente ?? 0} trama={trama} sucia={v?.tono === 'sucia'}
                elegida={sel === m.n || elegida === id}
              />
              <text y={n1(conReloj ? -1 * px : 5.5 * px)} fontSize={n1(16.5 * px)} className={css.numero}>{m.n}</text>
              {conReloj && <text y={n1(13 * px)} fontSize={n1(11 * px)} className={css.reloj}>{v!.tiempo}</text>}
              {texto && (!soloUrgente || v!.pide) && (
                <text y={n1(m.b + 27 + 8 * px)} fontSize={n1(12 * px)} className={css.dice} data-pide={v!.pide ? '1' : undefined}>
                  {texto.length > 18 ? `${texto.slice(0, 17)}…` : texto}
                </text>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function Postes({ limites: { x0, y0, x1, y1 } }: { limites: Limites }) {
  const puntos: [number, number][] = [];
  const nx = Math.max(1, Math.round((x1 - x0) / 90));
  const ny = Math.max(1, Math.round((y1 - y0) / 90));
  for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx; puntos.push([x, y0], [x, y1]); }
  for (let i = 1; i < ny; i++) { const y = y0 + ((y1 - y0) * i) / ny; puntos.push([x0, y], [x1, y]); }
  return <>{puntos.map(([x, y]) => <circle key={`${n1(x)},${n1(y)}`} cx={n1(x)} cy={n1(y)} r="4" className={css.poste} />)}</>;
}

/** El nombre de cada cuarto, siempre derecho aunque el cuarto esté girado. */
function Letrero({ cuarto: c, px, corto, abajo }: {
  cuarto: LocalTrazado['cuartos'][number]; px: number; corto: boolean;
  /** Dónde está la pared de abajo: pegado a ella, el nombre va encima. */
  abajo: number;
}) {
  const p = c.pieza;
  if (p.kind === 'wall' || p.kind === 'entrance') return null;
  const nombre = fixtureLabel(p as unknown as FloorFixture);
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const acostada = c.atras === 'top' || c.atras === 'bottom';
  const texto = (x: number, y: number, giro = 0) => (
    <text
      x={giro ? 0 : n1(x)} y={giro ? n1(4 * px) : n1(y + 4 * px)} fontSize={n1(12 * px)} className={css.letrero}
      transform={giro ? `translate(${n1(x)} ${n1(y)}) rotate(${giro})` : undefined}
    >
      {nombre}
    </text>
  );
  if (p.kind === 'kitchen') return texto(cx, acostada ? cy + (p.h > 130 ? 34 : 0) : cy);
  if (p.kind === 'bar') {
    // El nombre va escrito sobre el mostrador.
    const y = c.pared ? Math.max(44, c.fondo - 34) + 15 : c.fondo / 2;
    if (acostada) return texto(cx, c.atras === 'top' ? p.y + y : p.y + p.h - y);
    return texto(c.atras === 'right' ? p.x + p.w - y : p.x + y, cy, 90);
  }
  if (p.kind === 'restroom') {
    if (corto) return null;
    return acostada ? texto(cx, c.atras === 'bottom' ? p.y - 16 : p.y + p.h + 16) : null;
  }
  const debajo = p.y + p.h + 14;
  return texto(cx, debajo + 8 * px > abajo ? p.y - 14 : debajo);
}
