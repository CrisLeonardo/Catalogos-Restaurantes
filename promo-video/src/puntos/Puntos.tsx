// «Característica 02 · Puntos»: premia con comida, no con descuentos (gancho 5).
// Mismo lenguaje que «Tu restaurante, con su propia app» (texto palabra por palabra, teléfono 3D,
// coral que pasa a crema), pero todo queda dentro de la zona segura de Instagram (de y=250 a y=1670),
// así sirve igual en Reels, historias y Destacados.
import React from 'react';
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { Audio } from '@remotion/media';
import { LeoginLogoLockup } from '../presentacion/components/Primitives';
import { Fondo } from '../app-propia/AppPropia';
import { COLORS, FONT_SANS, Frase, limitar, mezcla, suave } from '../app-propia/base';
import { Pose, Telefono } from '../app-propia/Telefono';
import { CarritoPremio, ChipDescuento, ClientesVuelven, IngresoGoogle, Multitud, PanelClientes, PedidoSello, Recompensas, SelloUnaVisita, TarjetaSellos } from './pantallas';
import tiempos from './tiempos.json';

export const FPS_P = tiempos.fps;
type Tramo = { id: string; desde: number; dur: number };
export const planPuntos = (): Tramo[] => {
  let desde = 0;
  return (tiempos.tramos as [string, number][]).map(([id, s]) => {
    const dur = Math.round(s * FPS_P);
    const t = { id, desde, dur };
    desde += dur;
    return t;
  });
};
export const totalPuntos = () => planPuntos().reduce((a, t) => a + t.dur, 0);

const CY = 1150;
const BASE: Pose = { x: 0, y: 0, s: 1.1, ry: -10, rx: 6, rz: 0, o: 1 };
const POSES: Record<string, Pose> = {
  hook: { ...BASE, o: 0, y: 240, s: 0.92 },
  premia: BASE,
  pivote: { ...BASE, ry: 10 },
  gana: BASE,
  sintarjeta: { ...BASE, ry: 10 },
  vuelven: { ...BASE, o: 0, y: 240, s: 0.92 },
  dueno: { ...BASE, ry: 10 },
  cta: { ...BASE, o: 0, y: 700, s: 0.9 },
};

const TEXTOS: Record<string, string> = {
  hook: 'Tus clientes comen / una vez… y / *no vuelven.*',
  premia: 'Premia con *comida,* / no con / descuentos.',
  pivote: 'Un descuento / se olvida. / *Un premio no.*',
  gana: 'Cada pedido / suma / *puntos.*',
  sintarjeta: 'Sin tarjeta. / Sin descargar / *nada.*',
  vuelven: 'Y los puntos / los traen / *de vuelta.*',
  dueno: 'Tú ves quién / es tu / *mejor cliente.*',
};

const Entra: React.FC<{ n?: number; children: React.ReactNode }> = ({ n = 6, children }) => {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', inset: 0, opacity: limitar(f / n) }}>{children}</div>;
};

const pantallaDe = (id: string): React.ReactNode => {
  switch (id) {
    case 'premia': return <Recompensas toca={52} />;
    case 'pivote': return <CarritoPremio baja={16} />;
    case 'gana': return <PedidoSello sella={14} />;
    case 'sintarjeta': return <IngresoGoogle toca={58} />;
    case 'dueno': return <PanelClientes />;
    default: return null;
  }
};

/** Lo que sale del teléfono o pasa por delante, por tramo. */
const Extra: React.FC<{ id: string }> = ({ id }) => {
  const f = useCurrentFrame();
  if (id === 'hook') {
    return (
      <>
        <div style={{ position: 'absolute', left: 110, top: 770 }}><Multitud apaga={40} /></div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1000, display: 'flex', justifyContent: 'center' }}>
          <SelloUnaVisita cae={22} sale={98} />
        </div>
      </>
    );
  }
  if (id === 'premia') {
    const sale = 1 - limitar((f - 90) / 10);
    return (
      <div style={{ position: 'absolute', left: 600, top: 610, opacity: sale }}>
        <ChipDescuento aparece={8} />
      </div>
    );
  }
  if (id === 'sintarjeta') {
    const cae = limitar((f - 26) / 26);
    const temblor = f < 26 ? Math.sin(f / 2.2) * 1.4 : 0;
    const entra = suave(limitar(f / 6));
    return (
      <div style={{ position: 'absolute', left: 180, top: 800, transform: `translateY(${cae * cae * 1500}px) rotate(${-6 + temblor + cae * 38}deg) scale(${0.92 + entra * 0.08})`, opacity: entra * (1 - limitar((cae - 0.7) / 0.3)) }}>
        <TarjetaSellos />
      </div>
    );
  }
  if (id === 'vuelven') {
    return <div style={{ position: 'absolute', left: 110, top: 770 }}><ClientesVuelven enciende={12} /></div>;
  }
  return null;
};

export const Puntos: React.FC<{ sinAudio?: boolean }> = ({ sinAudio }) => {
  const f = useCurrentFrame();
  const plan = planPuntos();
  const idx = Math.max(0, plan.findIndex((t) => f >= t.desde && f < t.desde + t.dur));
  const actual = plan[idx];
  const previa = plan[Math.max(0, idx - 1)];
  const tp = suave(limitar((f - actual.desde) / 18));
  const a = POSES[previa.id];
  const b = POSES[actual.id];
  const pose: Pose = {
    x: mezcla(a.x, b.x, tp), y: mezcla(a.y, b.y, tp), s: mezcla(a.s, b.s, tp),
    ry: mezcla(a.ry, b.ry, tp), rx: mezcla(a.rx, b.rx, tp), rz: mezcla(a.rz, b.rz, tp), o: mezcla(a.o, b.o, tp),
  };
  const cta = plan.find((t) => t.id === 'cta')!;
  const radio = suave(limitar((f - cta.desde) / 22)) * 2000;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_SANS }}>
      <Fondo f={f} />

      <Telefono pose={pose} flota={f} cy={CY}>
        {plan.map((t, i) => {
          const pant = pantallaDe(t.id);
          if (!pant) return null;
          return (
            <Sequence key={t.id} from={t.desde} durationInFrames={t.dur + 6} layout="none">
              {i === 0 ? <div style={{ position: 'absolute', inset: 0 }}>{pant}</div> : <Entra>{pant}</Entra>}
            </Sequence>
          );
        })}
      </Telefono>

      {plan.map((t) => (
        <Sequence key={`ex-${t.id}`} from={t.desde} durationInFrames={t.dur} layout="none">
          <Extra id={t.id} />
        </Sequence>
      ))}

      {plan.map((t) => {
        const texto = TEXTOS[t.id];
        if (!texto) return null;
        return (
          <Sequence key={`tx-${t.id}`} from={t.desde} durationInFrames={t.dur} layout="none">
            <div style={{ position: 'absolute', left: 64, top: 290 }}>
              <Frase texto={texto} tam={96} retraso={t.id === 'hook' ? -9 : 2} paso={t.id === 'hook' ? 4 : 5} salida={t.dur - 6} />
            </div>
          </Sequence>
        );
      })}

      {f >= cta.desde && (
        <AbsoluteFill style={{ background: COLORS.cream, clipPath: `circle(${radio}px at 50% 58%)` }}>
          <Sequence from={cta.desde} layout="none">
            <Cierre />
          </Sequence>
        </AbsoluteFill>
      )}

      {!sinAudio && <Audio src={staticFile('puntos/banda.wav')} />}
    </AbsoluteFill>
  );
};

/** Cierre de la serie: «Característica 02 · Puntos», sobre crema. */
const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const url = 'distleogin.com';
  const n = Math.min(url.length, Math.floor(Math.max(0, f - 82) * 0.75));
  const ok = suave(limitar((f - 82 - url.length / 0.75) / 8));
  const entraLogo = suave(limitar((f - 66) / 14));
  const entraBarra = suave(limitar((f - 76) / 12));
  const entraTag = suave(limitar((f - 6) / 10));
  return (
    <AbsoluteFill>
      {/* etiqueta de la serie, fija en toda la crema */}
      <div style={{ position: 'absolute', left: 64, top: 300, height: 62, padding: '0 30px', borderRadius: 31, background: COLORS.coral, color: '#fff', display: 'flex', alignItems: 'center', gap: 14, fontFamily: FONT_SANS, fontWeight: 800, fontSize: 27, letterSpacing: '0.04em', opacity: entraTag, transform: `translateY(${(1 - entraTag) * 14}px)` }}>
        CARACTERÍSTICA · PROGRAMA DE LEALTAD
      </div>
      {/* 1.º: la frase de cierre */}
      <div style={{ position: 'absolute', left: 64, top: 600, opacity: 1 - limitar((f - 54) / 8) }}>
        <Frase texto={'Haz que tus / clientes / *vuelvan.*'} tam={136} claro={false} retraso={10} paso={6} />
      </div>
      {/* 2.º: logo, dirección y oferta */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470, display: 'flex', justifyContent: 'center', opacity: entraLogo, transform: `translateY(${(1 - entraLogo) * 24}px)` }}>
        <LeoginLogoLockup size={120} />
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 700, height: 120, borderRadius: 60, background: '#fff', boxShadow: '0 12px 36px rgba(60,30,10,0.16)', display: 'flex', alignItems: 'center', padding: '0 24px 0 48px', gap: 20, opacity: entraBarra, transform: `translateY(${(1 - entraBarra) * 30}px)` }}>
        <div style={{ flex: 1, fontFamily: FONT_SANS, fontWeight: 700, fontSize: 52, color: COLORS.ink, letterSpacing: '-0.02em' }}>
          {url.slice(0, n)}
          {n < url.length && <span style={{ display: 'inline-block', width: 4, height: 54, background: COLORS.coral, marginLeft: 3, verticalAlign: 'middle', opacity: f % 16 < 9 ? 1 : 0 }} />}
        </div>
        <div style={{ width: 76, height: 76, borderRadius: 76, background: ok > 0.5 ? COLORS.okSolid : COLORS.coral, display: 'grid', placeItems: 'center', transform: `scale(${1 + Math.sin(ok * Math.PI) * 0.18})` }}>
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            {ok > 0.5 ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
          </svg>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 64, top: 900, opacity: entraBarra }}>
        <Frase texto={'Activa los / *puntos.*'} tam={128} claro={false} retraso={92} paso={6} />
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 1250, display: 'flex', gap: 16, justifyContent: 'center' }}>
        {['Sin tarjetas', 'Sin app', 'Panel del dueño'].map((e, i) => {
          const u = suave(limitar((f - 108 - i * 6) / 10));
          return (
            <div key={e} style={{ height: 78, padding: '0 28px', borderRadius: 39, border: `4px solid ${COLORS.coral}`, color: COLORS.coral, fontFamily: FONT_SANS, fontWeight: 800, fontSize: 31, display: 'flex', alignItems: 'center', gap: 10, opacity: u, transform: `translateY(${(1 - u) * 20}px)` }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={COLORS.coral} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              {e}
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 1480, textAlign: 'center', fontFamily: FONT_SANS, fontWeight: 600, fontSize: 29, lineHeight: 1.35, color: COLORS.inkMuted, opacity: limitar((f - 124) / 10) }}>
        Módulo de puntos desde el plan Estándar · incluido en Premium
      </div>
    </AbsoluteFill>
  );
};
