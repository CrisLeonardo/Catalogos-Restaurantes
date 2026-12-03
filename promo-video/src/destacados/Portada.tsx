// Portadas de los Destacados de Instagram («características de Leogin»). Instagram recorta la portada
// en un círculo centrado, así que el dibujo vive dentro de ~620 px alrededor del centro (540, 960).
// Una portada por característica, con el mismo fondo coral y el mismo trazo blanco.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Fondo } from '../app-propia/AppPropia';
import { LeoginLogoLockup } from '../presentacion/components/Primitives';
import { COLORS } from '../app-propia/base';

export type TipoPortada = 'app' | 'lealtad' | 'leogin';

const TRAZO = { fill: 'none', stroke: '#fff', strokeWidth: 14, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const Icono: React.FC<{ tipo: TipoPortada }> = ({ tipo }) => {
  if (tipo === 'app') {
    // teléfono con su propia app: una cuadrícula de íconos y uno que brilla (el del restaurante)
    return (
      <svg width="520" height="620" viewBox="0 0 260 310">
        <rect x="40" y="8" width="180" height="294" rx="38" {...TRAZO} strokeWidth={9} />
        <rect x="104" y="22" width="52" height="14" rx="7" fill="#fff" />
        {[0, 1, 2, 3].map((i) => {
          const x = 66 + (i % 2) * 70;
          const y = 78 + Math.floor(i / 2) * 70;
          return i === 0 ? (
            <g key={i}>
              <rect x={x} y={y} width="58" height="58" rx="16" fill={COLORS.butter} />
              <path d={`M${x + 18} ${y + 30} l8 8 l16 -18`} fill="none" stroke={COLORS.coral} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : (
            <rect key={i} x={x} y={y} width="58" height="58" rx="16" fill="rgba(255,255,255,0.28)" />
          );
        })}
        <rect x="66" y="222" width="128" height="40" rx="20" fill="rgba(255,255,255,0.28)" />
      </svg>
    );
  }
  if (tipo === 'lealtad') {
    // sello de puntos: una estrella dentro de un anillo, con destellos
    return (
      <svg width="560" height="560" viewBox="0 0 280 280">
        <circle cx="140" cy="140" r="118" {...TRAZO} strokeWidth={9} />
        <circle cx="140" cy="140" r="96" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" />
        <path d="M140 66l22 46 50 6-37 34 10 49-45-24-45 24 10-49-37-34 50-6z" fill={COLORS.butter} stroke="#fff" strokeWidth="7" strokeLinejoin="round" />
      </svg>
    );
  }
  return <LeoginLogoLockup size={150} />;
};

export const Portada: React.FC<{ tipo: TipoPortada }> = ({ tipo }) => (
  <AbsoluteFill>
    {tipo === 'leogin' ? <AbsoluteFill style={{ background: COLORS.cream }} /> : <Fondo f={0} />}
    <div style={{ position: 'absolute', left: 0, right: 0, top: 960 - 320, height: 640, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icono tipo={tipo} />
    </div>
  </AbsoluteFill>
);
