/* Los muebles del local, vistos desde arriba.
   ------------------------------------------------------------------
   Maqueta aprobada: docs/diseno/pedidos-restaurante-vivo (22-dic-2026).

   Cada cuarto se dibuja en su propio marco: la x corre a lo largo de la
   pared (0..largo) y la y se aleja de ella (0..fondo). El giro y el
   sitio los pone `trazarLocal`. Los colores salen de plano.module.css,
   que ya cambia entre claro y oscuro. Aquí no se decide nada: ni qué le
   pasa a una mesa ni dónde va. */

import { Fragment } from 'react';
import type { FixtureKind } from '@/lib/theme/defaults';
import { MEDIA_ENTRADA, medidasDeMesa, type CuartoTrazado } from '@/lib/plano-dibujo';
import css from './plano.module.css';

const n1 = (v: number) => Math.round(v * 10) / 10;

/** Los dibujos del piso. Cada plano lleva los suyos: si compartieran id y el
    primero estuviera oculto, los demás se quedarían sin piso. */
export function Tramas({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-loseta`} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" className={css.loseta} /></pattern>
      <pattern id={`${id}-azulejo`} width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" className={css.loseta} /></pattern>
      <pattern id={`${id}-tabla`} width="160" height="22" patternUnits="userSpaceOnUse"><path d="M0 0H160M60 0V22" className={css.loseta} /></pattern>
      <pattern id={`${id}-raya`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" className={css.rayita} /></pattern>
      <pattern id={`${id}-puntos`} width="25" height="25" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.5" className={css.punto} /></pattern>
    </defs>
  );
}

function Puerta({ x, y, r, dir = 1 }: { x: number; y: number; r: number; dir?: 1 | -1 }) {
  return (
    <>
      <path d={`M${n1(x)} ${n1(y)}v${-r}`} className={css.hoja} />
      <path d={`M${n1(x)} ${n1(y - r)}A${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${n1(x + r * dir)} ${n1(y)}`} className={css.arco} />
    </>
  );
}

export function Planta({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <circle cx={n1(x)} cy={n1(y)} r={r} className={css.maceta} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse key={a} cx={n1(x)} cy={n1(y - r * 0.52)} rx={n1(r * 0.26)} ry={n1(r * 0.52)} className={css.hojas} transform={`rotate(${a} ${n1(x)} ${n1(y)})`} />
      ))}
    </>
  );
}

type Marco = Pick<CuartoTrazado, 'largo' | 'fondo'> & Partial<Pick<CuartoTrazado, 'pared' | 'ini' | 'fin'>>;

const Tabique = ({ d }: { d: string }) => <path d={d} className={css.tabique} />;

function Cocina({ largo: l, fondo: d, ini, fin, trama, listos }: Marco & { trama: string; listos: number }) {
  const f = 30;
  const estufa = Math.min(70, l * 0.24);
  const ex = l * 0.5 - estufa / 2;
  const p0 = 16;
  const p1 = Math.max(p0 + 40, l - 62);
  // Los platos listos esperan sobre el pase: se ven desde el salón.
  const platos = Math.min(4, listos, Math.floor((p1 - p0 - 12) / 27));
  return (
    <>
      <rect width={n1(l)} height={n1(d)} className={css.pisoCuarto} />
      <rect width={n1(l)} height={n1(d)} fill={`url(#${trama}-azulejo)`} />
      <rect x="4" y="4" width={n1(l - 8)} height={f} rx="3" className={css.mueble} />
      <rect x="8" y="7" width="32" height={f - 6} rx="3" className={css.mueble2} />
      <path d="M12 12h24" className={css.fina} />
      <rect x={n1(ex)} y="6" width={n1(estufa)} height={f - 4} rx="3" className={css.mueble2} />
      {[[0.27, 0.3], [0.73, 0.3], [0.27, 0.74], [0.73, 0.74]].map(([u, v]) => (
        <circle key={`${u}${v}`} cx={n1(ex + estufa * u)} cy={n1(6 + (f - 4) * v)} r="5" className={css.hornilla} />
      ))}
      <rect x={n1(l - 62)} y="9" width="46" height={f - 10} rx="5" className={css.mueble2} />
      <circle cx={n1(l - 39)} cy={9 + (f - 10) / 2} r="3" className={css.fina} />
      {d > 130 && <rect x={n1(l * 0.22)} y={n1(d * 0.43)} width={n1(l * 0.44)} height="26" rx="4" className={css.mueble} />}
      <Tabique d={`M0 ${n1(d)}H${p0}M${n1(l - 12)} ${n1(d)}H${n1(l)}`} />
      <rect x={p0} y={n1(d - 13)} width={n1(p1 - p0)} height="26" rx="5" className={css.mueble} />
      {Array.from({ length: Math.max(0, platos) }, (_, i) => (
        <Fragment key={i}>
          <circle cx={p0 + 22 + i * 27} cy={n1(d)} r="9.5" className={css.plato} />
          <circle cx={p0 + 22 + i * 27} cy={n1(d)} r="5" className={css.platoAro} />
        </Fragment>
      ))}
      <Puerta x={l - 14} y={d} r={40} dir={-1} />
      {!ini && <Tabique d={`M0 0V${n1(d)}`} />}
      {!fin && <Tabique d={`M${n1(l)} 0V${n1(d)}`} />}
    </>
  );
}

function Barra({ largo: l, fondo: d, pared }: Marco) {
  const y = pared ? Math.max(44, d - 34) : d / 2 - 15;
  const bancos = Math.max(1, Math.floor((l - 30) / 40));
  const paso = (l - 30) / bancos;
  const botellas = Math.max(0, Math.floor((l - 24) / 12));
  return (
    <>
      {pared && (
        <>
          <rect x="4" y="3" width={n1(l - 8)} height="17" rx="3" className={css.mueble2} />
          {Array.from({ length: botellas }, (_, i) => <circle key={i} cx={14 + i * 12} cy="11.5" r={i % 3 ? 3 : 3.8} className={css.botella} />)}
        </>
      )}
      <rect x="4" y={n1(y)} width={n1(l - 8)} height="30" rx="9" className={css.mueble} />
      <rect x="9" y={n1(y + 5)} width={n1(Math.max(0, l - 18))} height="20" rx="6" className={css.fina} />
      {Array.from({ length: bancos }, (_, i) => <circle key={i} cx={n1(15 + paso * (i + 0.5))} cy={n1(y + 44)} r="10" className={css.banco} />)}
    </>
  );
}

function Banos({ largo: l, fondo: d, ini, fin, trama }: Marco & { trama: string }) {
  const m = l / 2;
  const r = Math.min(30, m * 0.5);
  return (
    <>
      <rect width={n1(l)} height={n1(d)} className={css.pisoCuarto} />
      <rect width={n1(l)} height={n1(d)} fill={`url(#${trama}-azulejo)`} />
      <Tabique d={`M${n1(m)} 0V${n1(d)}`} />
      {[0, 1].map((i) => {
        const x = i * m;
        const cx = x + m * (i ? 0.66 : 0.34);
        const px = i ? x + 8 : x + m - 8 - r;
        return (
          <Fragment key={i}>
            <rect x={n1(cx - 11)} y="5" width="22" height="9" rx="2" className={css.mueble2} />
            <ellipse cx={n1(cx)} cy="24" rx="9" ry="12" className={css.mueble2} />
            <rect x={n1(i ? x + 8 : x + m - 26)} y="8" width="18" height="14" rx="4" className={css.mueble2} />
            <Tabique d={`M${n1(x)} ${n1(d)}H${n1(px)}M${n1(px + r)} ${n1(d)}H${n1(x + m)}`} />
            <Puerta x={i ? px : px + r} y={d} r={r} dir={i ? 1 : -1} />
          </Fragment>
        );
      })}
      {!ini && <Tabique d={`M0 0V${n1(d)}`} />}
      {!fin && <Tabique d={`M${n1(l)} 0V${n1(d)}`} />}
    </>
  );
}

function Caja({ largo: l, fondo: d }: Marco) {
  const w = Math.min(l, 92);
  const x = (l - w) / 2;
  const c = x + w / 2;
  return (
    <>
      <rect x={n1(x)} y={n1(d / 2 - 20)} width={n1(w)} height="40" rx="6" className={css.mueble} />
      <rect x={n1(c - 19)} y={n1(d / 2 - 14)} width="38" height="24" rx="4" className={css.mueble2} />
      <rect x={n1(c - 13)} y={n1(d / 2 - 10)} width="26" height="7" rx="2" className={css.pantalla} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={n1(c - 10 + i * 7)} cy={n1(d / 2 + 4)} r="1.6" className={css.pantalla} />)}
    </>
  );
}

function Recepcion({ largo: l, fondo: d }: Marco) {
  const w = Math.max(60, Math.min(l, 96));
  const x = (l - w) / 2;
  const y = d / 2;
  return (
    <>
      <path d={`M${n1(x)} ${n1(y + 20)}V${n1(y - 4)}q0-16 16-16h${n1(w - 32)}q16 0 16 16v24h-20v-18q0-3-3-3h-${n1(w - 46)}q-3 0-3 3v18z`} className={css.mueble} />
      <circle cx={n1(l / 2)} cy={n1(y + 12)} r="10" className={css.banco} />
    </>
  );
}

/** Un cuarto en su propio marco; el sitio y el giro los pone quien lo usa. */
export function Cuarto({ kind, trama, listos = 0, ...m }: Marco & { kind: FixtureKind; trama: string; listos?: number }) {
  switch (kind) {
    case 'kitchen': return <Cocina {...m} trama={trama} listos={listos} />;
    case 'bar': return <Barra {...m} />;
    case 'restroom': return <Banos {...m} trama={trama} />;
    case 'cashier': return <Caja {...m} />;
    case 'reception': return <Recepcion {...m} />;
    case 'wall': return <rect width={n1(m.largo)} height={n1(Math.max(8, m.fondo))} rx="2" className={css.muroSuelto} />;
    default: return null;
  }
}

/** La puerta de la calle: abre el muro y deja su tapete afuera. */
export function Entrada({ elegida = false }: { elegida?: boolean }) {
  const m = MEDIA_ENTRADA;
  return (
    <>
      {elegida && <rect x={-m - 10} y={-m - 12} width={2 * m + 20} height={m + 22} rx="10" className={css.elegida} />}
      <path d={`M${-m} 0H${m}`} className={css.hueco} />
      <Puerta x={-m} y={-5} r={m} dir={1} />
      <Puerta x={m} y={-5} r={m} dir={-1} />
      <rect x={-m + 10} y="9" width={2 * m - 20} height="13" rx="3" className={css.tapete} />
    </>
  );
}

function Silla({ x, y, giro, llena }: { x: number; y: number; giro: number; llena: boolean }) {
  return (
    <g transform={`translate(${n1(x)} ${n1(y)}) rotate(${giro})`} data-llena={llena ? '1' : undefined}>
      <rect x="-11" y="-8" width="22" height="17" rx="6" className={css.silla} />
      <path d="M-10 -9.5q10 -4 20 0" className={css.respaldo} />
    </g>
  );
}

/** La mesa con sus sillas, centrada en (0, 0). Las ocupadas se ven llenas. */
export function MesaDibujada({ sillas, a, b, parada = false, cuadrada = false, gente = 0, trama, sucia = false, elegida = false }: {
  sillas: number; a: number; b: number; parada?: boolean; cuadrada?: boolean;
  gente?: number; trama: string; sucia?: boolean; elegida?: boolean;
}) {
  const larga = sillas >= 6;
  const lugares: [number, number, number][] = [];
  if (larga) {
    const largo = Math.max(a, b);
    const ancho = Math.min(a, b);
    const porLado = Math.floor((sillas - 2) / 2);
    for (let i = 0; i < porLado; i++) {
      const t = -largo + (2 * largo * (i + 0.5)) / porLado;
      lugares.push([t, -ancho - 9, 0], [t, ancho + 9, 180]);
    }
    lugares.push([-largo - 9, 0, -90], [largo + 9, 0, 90]);
    if (parada) for (const s of lugares) { const [x, y, g] = s; s[0] = -y; s[1] = x; s[2] = g + 90; }
  } else {
    for (let i = 0; i < sillas; i++) {
      const g = (360 / sillas) * i + (sillas === 2 ? 90 : 0);
      const rad = ((g - 90) * Math.PI) / 180;
      lugares.push([Math.cos(rad) * (a + 8), Math.sin(rad) * (a + 8), g]);
    }
  }
  const tapa = (extra: number, clase?: string, fill?: string) => (larga || cuadrada
    ? <rect x={n1(-a - extra)} y={n1(-b - extra)} width={n1(2 * (a + extra))} height={n1(2 * (b + extra))} rx={12 + extra} className={clase} fill={fill} />
    : <circle r={n1(a + extra)} className={clase} fill={fill} />);
  return (
    <>
      {elegida && tapa(20, css.elegida)}
      {lugares.slice(0, sillas).map(([x, y, g], i) => <Silla key={i} x={x} y={y} giro={g} llena={i < gente} />)}
      {tapa(0, css.tapa)}
      {sucia && tapa(0, undefined, `url(#${trama}-raya)`)}
    </>
  );
}

/** Lo que se puede poner en el local, en el orden en que se ofrece. */
export type PiezaDeBandeja = 'm2' | 'm4' | 'm6' | FixtureKind;

/** La muestra suelta de una pieza, para la bandeja de Acomodar. */
export function MuestraDePieza({ pieza }: { pieza: PiezaDeBandeja }) {
  const trama = `muestra-${pieza}`;
  if (pieza === 'm2' || pieza === 'm4' || pieza === 'm6') {
    const sillas = Number(pieza[1]);
    const { a, b } = medidasDeMesa(sillas, sillas === 6 ? 30 : 34, false);
    return (
      <svg className={css.plano} viewBox="-76 -62 152 124" aria-hidden="true">
        <Tramas id={trama} /><MesaDibujada sillas={sillas} a={a} b={b} trama={trama} />
      </svg>
    );
  }
  const medidas: Record<FixtureKind, [number, number]> = {
    kitchen: [230, 120], bar: [200, 90], restroom: [150, 90], cashier: [110, 60], reception: [110, 60], wall: [170, 14], entrance: [110, 60],
  };
  const [l, d] = medidas[pieza];
  const muro = pieza === 'wall';
  return (
    <svg className={css.plano} viewBox={`-8 ${muro ? -40 : -8} ${l + 16} ${muro ? 94 : d + 22}`} aria-hidden="true">
      <Tramas id={trama} />
      {pieza === 'entrance' ? (
        <>
          <Tabique d="M0 56H110" />
          <path d="M12 56H98" className={css.hueco} />
          <Puerta x={12} y={52} r={43} dir={1} />
          <Puerta x={98} y={52} r={43} dir={-1} />
        </>
      ) : <Cuarto kind={pieza} largo={l} fondo={d} pared={pieza === 'bar'} trama={trama} />}
    </svg>
  );
}
