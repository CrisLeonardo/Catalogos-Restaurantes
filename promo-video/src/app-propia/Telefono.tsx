// Teléfono 3D que flota. La pantalla mide 390×844 (como el móvil real donde se
// grabó el menú) y todo se escala junto con el teléfono.
import React from 'react';

export const PANTALLA = { w: 390, h: 844 } as const;
const MARCO = 12;

export type Pose = { x: number; y: number; s: number; ry: number; rx: number; rz: number; o: number };

export const Telefono: React.FC<{ pose: Pose; flota: number; cy?: number; children: React.ReactNode }> = ({ pose, flota, cy = 1215, children }) => {
  const { x, y, s, ry, rx, rz, o } = pose;
  const dy = Math.sin(flota / 26) * 14;
  const dry = Math.sin(flota / 41) * 3.2;
  const ancho = PANTALLA.w + MARCO * 2;
  const alto = PANTALLA.h + MARCO * 2;
  return (
    <div
      style={{
        position: 'absolute',
        left: 540 - ancho / 2,
        top: cy - alto / 2,
        width: ancho,
        height: alto,
        perspective: 2200,
        opacity: o,
      }}
    >
      {/* sombra en el «suelo» */}
      <div
        style={{
          position: 'absolute',
          left: 40,
          right: 40,
          bottom: -70 + dy * -0.6,
          height: 46,
          borderRadius: '50%',
          background: 'radial-gradient(closest-side, rgba(40,10,0,0.45), rgba(40,10,0,0))',
          transform: `translate(${x}px, ${y}px) scale(${s})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transformStyle: 'preserve-3d',
          transform: `translate(${x}px, ${y + dy}px) scale(${s}) rotateX(${rx}deg) rotateY(${ry + dry}deg) rotateZ(${rz}deg)`,
        }}
      >
        {/* cuerpo */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 68,
            background: 'linear-gradient(145deg, #2b2b30, #0b0b0d 55%, #1b1b1f)',
            boxShadow: '0 40px 80px rgba(60,15,0,0.45), inset 0 0 0 2px rgba(255,255,255,0.14), inset 0 0 0 5px #08080a',
          }}
        />
        {/* pantalla */}
        <div
          style={{
            position: 'absolute',
            left: MARCO,
            top: MARCO,
            width: PANTALLA.w,
            height: PANTALLA.h,
            borderRadius: 56,
            overflow: 'hidden',
            background: '#fff',
            isolation: 'isolate',
          }}
        >
          {children}
          {/* isla dinámica y reflejo */}
          <div style={{ position: 'absolute', top: 11, left: '50%', width: 108, height: 31, marginLeft: -54, borderRadius: 20, background: '#000', zIndex: 80 }} />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 90,
              pointerEvents: 'none',
              background: 'linear-gradient(115deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 28%, rgba(255,255,255,0) 45%)',
            }}
          />
        </div>
        {/* botones laterales */}
        <div style={{ position: 'absolute', right: -3, top: 210, width: 4, height: 90, borderRadius: 3, background: '#18181b' }} />
        <div style={{ position: 'absolute', left: -3, top: 170, width: 4, height: 56, borderRadius: 3, background: '#18181b' }} />
        <div style={{ position: 'absolute', left: -3, top: 245, width: 4, height: 56, borderRadius: 3, background: '#18181b' }} />
      </div>
    </div>
  );
};
