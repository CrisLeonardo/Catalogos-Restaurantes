// Seis ganchos para el video de puntos («Característica 02»). Pensados para los Destacados de Instagram:
// todo lo importante queda dentro de la zona segura (de y=250 a y=1670) porque arriba y abajo la
// aplicación pone su propia barra.
import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Fondo } from '../app-propia/AppPropia';
import { COLORS, FONT_DISPLAY, FONT_SANS, Frase, limitar, suave } from '../app-propia/base';
import { Telefono, Pose } from '../app-propia/Telefono';
import { CarritoPremio, ChipDescuento, ClientesQueSeVan, PanelClientes, PedidoSello, Recompensas, TarjetaSellos } from './pantallas';

export const DUR_GANCHO = 108;
const CY = 1150;
const POSE: Pose = { x: 0, y: 0, s: 1.1, ry: -10, rx: 6, rz: 0, o: 1 };

export const TEXTOS_GANCHO: Record<number, string> = {
  1: '¿Por qué esta / hamburguesa / cuesta *Q0?*',
  2: 'Tu cliente ya / *perdió* su tarjeta / de sellos.',
  3: '¿Sabes quién es / tu *mejor* / cliente?',
  4: 'Tus clientes comen / una vez… y / *no vuelven.*',
  5: 'Premia con *comida,* / no con / descuentos.',
  6: 'Sin tarjetas. / Sin descargar nada. / Solo *puntos.*',
};

const Gancho: React.FC<{ n: number; etiqueta: boolean }> = ({ n, etiqueta }) => {
  const f = useCurrentFrame();
  let pose = POSE;
  let pantalla: React.ReactNode = null;
  let extra: React.ReactNode = null;

  if (n === 1) pantalla = <CarritoPremio baja={30} />;
  if (n === 3) { pantalla = <PanelClientes />; pose = { ...POSE, ry: 10 }; }
  if (n === 5) {
    pantalla = <Recompensas toca={52} />;
    extra = <div style={{ position: 'absolute', left: 600, top: 610 }}><ChipDescuento aparece={8} /></div>;
  }
  if (n === 6) { pantalla = <PedidoSello sella={14} />; pose = { ...POSE, ry: 10 }; }
  if (n === 2) {
    const sube = suave(limitar((f - 40) / 26));
    pose = { ...POSE, y: (1 - sube) * 900, o: f < 38 ? 0 : 1 };
    const cae = limitar((f - 30) / 26);
    const temblor = f < 30 ? Math.sin(f / 2.2) * 1.2 : 0;
    pantalla = <Sequence from={54} layout="none"><PedidoSello sella={12} /></Sequence>;
    extra = (
      <div style={{ position: 'absolute', left: 180, top: 800, transform: `translateY(${cae * cae * 1500}px) rotate(${-6 + temblor + cae * 38}deg)`, opacity: 1 - limitar((cae - 0.7) / 0.3) }}>
        <TarjetaSellos />
      </div>
    );
  }
  if (n === 4) extra = <div style={{ position: 'absolute', left: 100, top: 800 }}><ClientesQueSeVan apaga={30} /></div>;

  return (
    <AbsoluteFill>
      {pantalla && (
        <Telefono pose={pose} flota={f + n * 20} cy={CY}>
          {pantalla}
        </Telefono>
      )}
      {extra}
      <div style={{ position: 'absolute', left: 64, top: 290 }}>
        <Frase texto={TEXTOS_GANCHO[n]} tam={96} retraso={-9} paso={5} />
      </div>
      {etiqueta && (
        <div style={{ position: 'absolute', left: 64, top: 214, display: 'flex', alignItems: 'center', gap: 14, fontFamily: FONT_SANS, fontWeight: 800, color: '#fff' }}>
          <span style={{ width: 54, height: 54, borderRadius: 54, background: '#fff', color: COLORS.coral, display: 'grid', placeItems: 'center', fontFamily: FONT_DISPLAY, fontSize: 32 }}>{n}</span>
          <span style={{ fontSize: 26, opacity: 0.9 }}>Opción de gancho</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Un gancho suelto. */
export const PuntosGancho: React.FC<{ n: number }> = ({ n }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Fondo f={f} />
      <Gancho n={n} etiqueta={false} />
    </AbsoluteFill>
  );
};

/** Los seis seguidos, con su número, para elegir de un vistazo. */
export const PuntosGanchos: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Fondo f={f} />
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <Sequence key={n} from={(n - 1) * DUR_GANCHO} durationInFrames={DUR_GANCHO} layout="none">
          <Gancho n={n} etiqueta />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
