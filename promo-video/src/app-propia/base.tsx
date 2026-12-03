// Base del video «Tu restaurante, con su propia app»: línea de tiempo, texto que entra
// palabra por palabra (como el reel de referencia) y el dedo que toca la pantalla.
import React from 'react';
import { Easing, useCurrentFrame } from 'remotion';
import { COLORS, FONT_DISPLAY, FONT_SANS } from '../presentacion/brand';
import tiempos from './tiempos.json';

export { COLORS, FONT_DISPLAY, FONT_SANS };
export const FPS = tiempos.fps;
export const URL_MENU = tiempos.url;
export const URL_CORTA = tiempos.url.replace('https://', '');

export type Variante = 'A' | 'B' | 'C';
export type Tramo = { id: string; desde: number; dur: number };

/** Cuadro inicial y duración de cada tramo de una variante. */
export const planDe = (v: Variante): Tramo[] => {
  let desde = 0;
  return (tiempos.variantes[v] as [string, number][]).map(([id, s]) => {
    const dur = Math.round(s * FPS);
    const t = { id, desde, dur };
    desde += dur;
    return t;
  });
};
export const totalDe = (v: Variante) => planDe(v).reduce((a, t) => a + t.dur, 0);

export const suave = Easing.bezier(0.22, 1, 0.36, 1);
export const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
export const limitar = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

// ── texto ─────────────────────────────────────────────────────────────────
export type Palabra = { t: string; em?: boolean; br?: boolean };
/** «hola *mundo*» → palabras; lo que va entre asteriscos se resalta; «/» salta de línea. */
export const palabras = (s: string): Palabra[] => {
  const out: Palabra[] = [];
  let em = false;
  for (const trozo of s.split(/(\*|\/)/)) {
    if (trozo === '*') { em = !em; continue; }
    if (trozo === '/') { out.push({ t: '', br: true }); continue; }
    for (const w of trozo.split(/\s+/).filter(Boolean)) out.push({ t: w, em });
  }
  return out;
};

const ONDA = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='14' viewBox='0 0 36 14'><path d='M0 7 Q9 -1 18 7 T36 7' fill='none' stroke='#FFE2A8' stroke-width='4.5' stroke-linecap='round'/></svg>`,
)}")`;
const ONDA_OSCURA = ONDA.replace('%23FFE2A8', '%23C2542F');

/**
 * Texto grande que entra palabra por palabra (opacidad, subida y desenfoque).
 * `retraso`: cuadros antes de la primera palabra. `paso`: cuadros entre palabras.
 * `salida`: cuadro (del tramo) en que empieza a desvanecerse; 0 = no se va.
 */
export const Frase: React.FC<{
  texto: string;
  tam?: number;
  retraso?: number;
  paso?: number;
  salida?: number;
  claro?: boolean;
  ancho?: number;
}> = ({ texto, tam = 112, retraso = 0, paso = 5, salida = 0, claro = true, ancho = 940 }) => {
  const f = useCurrentFrame();
  const lista = palabras(texto);
  let k = 0;
  const tinta = claro ? '#FFFFFF' : COLORS.ink;
  const resalte = claro ? COLORS.butter : COLORS.coral;
  const sal = salida ? limitar((f - salida) / 6) : 0;
  return (
    <div
      style={{
        width: ancho,
        fontFamily: FONT_DISPLAY,
        fontWeight: 800,
        fontSize: tam,
        lineHeight: 1.02,
        letterSpacing: '-0.035em',
        color: tinta,
        opacity: 1 - sal,
        transform: `translateY(${-14 * sal}px)`,
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: tam * 0.24,
        rowGap: tam * 0.03,
      }}
    >
      {lista.map((p, i) => {
        if (p.br) return <div key={i} style={{ flexBasis: '100%', height: 0 }} />;
        const ini = retraso + k++ * paso;
        const e = suave(limitar((f - ini) / 10));
        const sub = p.em ? suave(limitar((f - ini - 9) / 14)) : 0;
        return (
          <span
            key={i}
            style={{
              position: 'relative',
              display: 'inline-block',
              opacity: e,
              transform: `translateY(${(1 - e) * 0.28 * tam}px)`,
              filter: `blur(${(1 - e) * 12}px)`,
              color: p.em ? resalte : tinta,
              paddingBottom: p.em ? tam * 0.1 : 0,
            }}
          >
            {p.t}
            {p.em && (
              <span
                style={{
                  position: 'absolute',
                  left: 0,
                  bottom: -2,
                  height: 14,
                  width: '100%',
                  backgroundImage: claro ? ONDA : ONDA_OSCURA,
                  backgroundRepeat: 'repeat-x',
                  backgroundSize: '36px 14px',
                  clipPath: `inset(0 ${(1 - sub) * 100}% 0 0)`,
                }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
};

// ── dedo ──────────────────────────────────────────────────────────────────
/** Toque en (x, y) de la pantalla del teléfono, en el cuadro `en` del tramo. */
export const Toque: React.FC<{ x: number; y: number; en: number; dedo?: boolean }> = ({ x, y, en, dedo = true }) => {
  const f = useCurrentFrame();
  const t = f - en;
  if (t < -14 || t > 22) return null;
  const llega = suave(limitar((t + 14) / 14));
  const presiona = limitar(1 - Math.abs(t) / 5);
  const onda = limitar(t / 20);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, pointerEvents: 'none', zIndex: 50 }}>
      {t >= 0 && (
        <div
          style={{
            position: 'absolute',
            left: -30,
            top: -30,
            width: 60,
            height: 60,
            borderRadius: 60,
            border: '3px solid rgba(255,255,255,0.85)',
            transform: `scale(${0.5 + onda * 1.5})`,
            opacity: (1 - onda) * 0.8,
          }}
        />
      )}
      {dedo && (
        <div
          style={{
            position: 'absolute',
            left: -23 + (1 - llega) * 40,
            top: -23 + (1 - llega) * 70,
            width: 46,
            height: 46,
            borderRadius: 46,
            background: 'rgba(255,255,255,0.55)',
            border: '2px solid rgba(255,255,255,0.9)',
            boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
            transform: `scale(${1 - presiona * 0.22})`,
            opacity: t > 12 ? 1 - (t - 12) / 10 : llega,
          }}
        />
      )}
    </div>
  );
};
