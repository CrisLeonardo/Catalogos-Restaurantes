// «Tu restaurante, con su propia app»: video vertical de ~36 s sobre el menú digital de Leogin.
// Estilo: texto enorme que entra palabra por palabra, un teléfono 3D que flota y cambia de
// pantalla, fondo coral que pasa a crema al cierre (como el reel de referencia).
// Tres ganchos: A (curiosidad), B (contraintuitivo) y C (dinero). El resto del video es el mismo.
import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Audio } from '@remotion/media';
import { staticFile } from 'remotion';
import { LeoginLogoLockup } from '../presentacion/components/Primitives';
import { COLORS, FONT_SANS, FPS, Frase, Tramo, Variante, limitar, mezcla, planDe, suave } from './base';
import { Telefono, Pose } from './Telefono';
import vozA from './voz-A.json';
import { Busqueda, Camara, Comanda, Domicilio, Guardar, Inicio, InicioAbreMenu, Menu, Pedido, Redes, TarjetaComision, Tienda } from './pantallas';

const POSE0: Pose = { x: 0, y: 0, s: 1.28, ry: -12, rx: 7, rz: 0, o: 1 };

const poseDe = (id: string, v: Variante, i: number): Pose => {
  const lado = i % 2 === 0 ? -1 : 1;
  const base = { ...POSE0, ry: 12 * lado };
  if (id === 'hook') return v === 'C' ? { ...base, o: 0, y: 320 } : { ...base, s: 1.34, y: 24 };
  if (id === 'pedido') return { ...base, x: -150, s: 1.1, ry: 12 };
  if (id === 'comision' || id === 'cta') return { ...base, o: 0, y: 1000, s: 0.9 };
  return base;
};

const TEXTOS: Record<string, { texto: string; tam?: number }> = {
  'A-hook': { texto: 'Esta app / no está en / *ninguna tienda.*', tam: 108 },
  'B-hook': { texto: 'Tus clientes / *no van a descargar* / tu app.', tam: 104 },
  'C-hook': { texto: 'Las apps de delivery / se quedan con / el *25 %* / de cada pedido.', tam: 104 },
  'A-pivote': { texto: 'Es el *menú* / de un restaurante.' },
  'B-pivote': { texto: 'Porque tu menú digital / *ya es una app.*', tam: 104 },
  'C-pivote': { texto: 'Haz que pidan / directo contigo, / con tu *propia app.*', tam: 104 },
  nodl: { texto: 'Nadie descarga / una app / para pedir / una pizza.', tam: 104 },
  sinapp: { texto: 'Aquí / *no hace falta.*' },
  qr: { texto: 'Entran / con un *QR.*' },
  goog: { texto: 'Te encuentran / en *Google.*' },
  link: { texto: 'O con un link / en tus *redes.*' },
  guarda: { texto: 'Y si les gusta, / la guardan / en su *celular.*' },
  icono: { texto: 'Con tu logo. / Tu nombre. / *Tu app.*', tam: 118 },
  domicilio: { texto: '¿A *domicilio?* / También. / Con mapa y / seguimiento.', tam: 104 },
  comision: { texto: 'Sin comisión / *por pedido.*' },
};

export const Fondo: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 70% at 20% 0%, ${COLORS.coralLight} 0%, ${COLORS.coral} 55%, ${COLORS.coralDark} 100%)`, overflow: 'hidden' }}>
    <div style={{ position: 'absolute', left: -260 + Math.sin(f / 90) * 30, top: -330, width: 1100, height: 1100, borderRadius: 1100, background: 'rgba(255,255,255,0.07)' }} />
    <div style={{ position: 'absolute', right: -420 + Math.cos(f / 110) * 30, top: 380, width: 1000, height: 1000, borderRadius: 1000, background: 'rgba(255,255,255,0.05)' }} />
  </AbsoluteFill>
);

/** Sale el elemento hijo con un fundido de entrada de `n` cuadros. */
const Entra: React.FC<{ n?: number; children: React.ReactNode }> = ({ n = 6, children }) => {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', inset: 0, opacity: limitar(f / n) }}>{children}</div>;
};

const FundidoDesde: React.FC<{ desde: number; children: React.ReactNode }> = ({ desde, children }) => {
  const f = useCurrentFrame();
  return <div style={{ position: 'absolute', inset: 0, opacity: limitar((f - desde) / 8) }}>{children}</div>;
};

const pantallaDe = (id: string, v: Variante): React.ReactNode => {
  switch (id) {
    case 'hook':
      return v === 'A' ? <Inicio llega={8} /> : v === 'B' ? <Tienda toca={14} /> : null;
    case 'pivote':
      return v === 'A' ? <InicioAbreMenu toca={16} /> : <InicioAbreMenu llega={0} toca={30} />;
    case 'nodl':
      return <Tienda toca={14} />;
    case 'sinapp':
      return <Menu desliza={[26]} />;
    case 'qr':
      return (
        <>
          <Camara />
          <FundidoDesde desde={56}><Menu /></FundidoDesde>
        </>
      );
    case 'goog':
      return <Busqueda />;
    case 'link':
      return <Redes />;
    case 'guarda':
      return <Guardar />;
    case 'icono':
      return <Inicio llega={6} />;
    case 'pedido':
      return <Pedido envia={44} />;
    case 'domicilio':
      return <Domicilio confirma={62} cambia={70} />;
    default:
      return null;
  }
};

/**
 * `seguro`: versión para Historias y Destacados de Instagram. La aplicación tapa ~250 px arriba y abajo,
 * así que el texto baja a y=290, el teléfono se achica y el contenido queda entre y=250 y y=1670.
 */
export const AppPropia: React.FC<{ variante: Variante; sinAudio?: boolean; conVoz?: boolean; seguro?: boolean }> = ({ variante: v, sinAudio, conVoz, seguro }) => {
  const TOP = seguro ? 290 : 128;
  const K = seguro ? 0.8 : 1;
  const f = useCurrentFrame();
  const plan = planDe(v);
  const idx = Math.max(0, plan.findIndex((t) => f >= t.desde && f < t.desde + t.dur));
  const actual = plan[idx];
  const previa = plan[Math.max(0, idx - 1)];
  const tp = suave(limitar((f - actual.desde) / 18));
  const a = poseDe(previa.id, v, Math.max(0, idx - 1));
  const b = poseDe(actual.id, v, idx);
  const pose: Pose = {
    x: mezcla(a.x, b.x, tp) * K, y: mezcla(a.y, b.y, tp) * (seguro ? 0.4 : 1), s: mezcla(a.s, b.s, tp) * K,
    ry: mezcla(a.ry, b.ry, tp), rx: mezcla(a.rx, b.rx, tp), rz: mezcla(a.rz, b.rz, tp), o: mezcla(a.o, b.o, tp),
  };
  const cta = plan.find((t) => t.id === 'cta')!;
  // la crema del cierre se abre como un círculo desde el centro
  const radio = suave(limitar((f - cta.desde) / 22)) * 2000;
  const porDelante = f >= cta.desde ? cta : null;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_SANS }}>
      <Fondo f={f} />

      {/* etiqueta de a quién le habla (en la versión segura se omite: queda bajo la barra de Instagram) */}
      {!seguro && <div
        style={{
          position: 'absolute',
          top: 70,
          left: 64,
          fontSize: 27,
          fontWeight: 700,
          color: 'rgba(255,255,255,0.85)',
          letterSpacing: '0.01em',
          opacity: limitar(f / 8) * (1 - limitar((f - cta.desde + 4) / 6)),
        }}
      >
        Restaurantes · cafeterías · comedores
      </div>}

      {/* el teléfono, que es el mismo objeto de principio a fin */}
      <Telefono pose={pose} flota={f} cy={seguro ? 1190 : 1215}>
        {plan.map((t, i) => {
          const pant = pantallaDe(t.id, v);
          if (!pant) return null;
          const dur = t.dur + (i < plan.length - 1 ? 6 : 0);
          return (
            <Sequence key={t.id} from={t.desde} durationInFrames={dur} layout="none">
              {i === 0 ? <div style={{ position: 'absolute', inset: 0 }}>{pant}</div> : <Entra>{pant}</Entra>}
            </Sequence>
          );
        })}
      </Telefono>

      {/* piezas que salen del teléfono */}
      {plan.map((t) => {
        if (t.id === 'pedido') {
          return (
            <Sequence key="comanda" from={t.desde} durationInFrames={t.dur} layout="none">
              <Comanda aparece={54} />
            </Sequence>
          );
        }
        if (t.id === 'comision') {
          return (
            <Sequence key="comision" from={t.desde} durationInFrames={t.dur} layout="none">
              <div style={{ position: 'absolute', left: 90, top: 620 }}>
                <TarjetaComision modo="A" aparece={6} />
              </div>
              <div style={{ position: 'absolute', left: 90, top: 1130 }}>
                <TarjetaComision modo="B" aparece={42} />
              </div>
            </Sequence>
          );
        }
        if (t.id === 'hook' && v === 'C') {
          return (
            <Sequence key="hook-c" from={t.desde} durationInFrames={t.dur + 6} layout="none">
              <div style={{ position: 'absolute', left: 90, top: 760 }}>
                <TarjetaComision modo="A" aparece={4} />
              </div>
              <div style={{ position: 'absolute', left: 90, top: 1260 }}>
                <TarjetaComision modo="B" aparece={64} />
              </div>
            </Sequence>
          );
        }
        return null;
      })}

      {/* el texto de cada tramo */}
      {plan.map((t) => {
        const clave = TEXTOS[`${v}-${t.id}`] ?? TEXTOS[t.id];
        if (!clave) return null;
        if (t.id === 'pedido') return null;
        return (
          <Sequence key={`tx-${t.id}`} from={t.desde} durationInFrames={t.dur} layout="none">
            <div style={{ position: 'absolute', left: 64, top: TOP }}>
              <Frase texto={clave.texto} tam={seguro && clave.texto.split('/').length > 3 ? 92 : (clave.tam ?? 112)} retraso={t.id === 'hook' ? -9 : 2} paso={t.id === 'hook' ? 4 : t.id === 'icono' ? 12 : t.id === 'domicilio' ? 9 : 5} salida={t.dur - 6} />
            </div>
          </Sequence>
        );
      })}
      {plan.filter((t) => t.id === 'pedido').map((t) => (
        <React.Fragment key="tx-pedido">
          <Sequence from={t.desde} durationInFrames={56} layout="none">
            <div style={{ position: 'absolute', left: 64, top: TOP }}>
              <Frase texto={'Piden sin / descargar nada.'} tam={112} retraso={2} salida={50} />
            </div>
          </Sequence>
          <Sequence from={t.desde + 56} durationInFrames={t.dur - 56} layout="none">
            <div style={{ position: 'absolute', left: 64, top: TOP }}>
              <Frase texto={'Y cae directo / en tu *cocina.*'} tam={112} retraso={0} salida={t.dur - 56 - 6} />
            </div>
          </Sequence>
        </React.Fragment>
      ))}

      {/* cierre sobre crema */}
      {porDelante && (
        <AbsoluteFill style={{ background: COLORS.cream, clipPath: `circle(${radio}px at 50% 58%)` }}>
          <Sequence from={cta.desde} layout="none">
            <Cierre dur={cta.dur} seguro={seguro} />
          </Sequence>
        </AbsoluteFill>
      )}

      {!sinAudio && <Audio src={staticFile(`app-propia/banda-${v}.wav`)} volume={conVoz ? bajaMusica(plan) : 1} />}
      {!sinAudio && conVoz && clipsDeVoz(plan).map((c) => (
        <Sequence key={c.archivo} from={c.desde} layout="none">
          <Audio src={staticFile(`app-propia/voz/${c.archivo}`)} volume={1} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

/** Cuadro de entrada y fin de cada frase de la voz (solo la versión A tiene voz). */
const clipsDeVoz = (plan: Tramo[]) =>
  vozA.flatMap((c) => {
    const t = plan.find((x) => x.id === c.tramo);
    return t ? [{ archivo: c.archivo, desde: t.desde + c.retraso, fin: t.desde + c.retraso + Math.ceil(c.dur * FPS) }] : [];
  });

/** La música baja mientras alguien habla y vuelve al terminar. */
const bajaMusica = (plan: Tramo[]) => {
  const clips = clipsDeVoz(plan);
  return (fr: number) => {
    let v = 1;
    for (const c of clips) {
      const entra = limitar((fr - (c.desde - 5)) / 5);
      const sale = limitar(((c.fin + 8) - fr) / 8);
      v = Math.min(v, 1 - 0.62 * Math.min(entra, sale));
    }
    return v;
  };
};

const Cierre: React.FC<{ dur: number; seguro?: boolean }> = ({ seguro }) => {
  const f = useCurrentFrame();
  const url = 'distleogin.com';
  const n = Math.min(url.length, Math.floor(Math.max(0, f - 82) * 0.75));
  const ok = suave(limitar((f - 82 - url.length / 0.75) / 8));
  const entraLogo = suave(limitar((f - 66) / 14));
  const entraBarra = suave(limitar((f - 76) / 12));
  return (
    <AbsoluteFill>
      {/* 1.º: la frase de cierre */}
      <div style={{ position: 'absolute', left: 64, top: 640, opacity: 1 - limitar((f - 54) / 8) }}>
        <Frase texto={'Tu restaurante / merece su / *propia app.*'} tam={132} claro={false} retraso={10} paso={6} />
      </div>
      {/* 2.º: logo, dirección y oferta */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470, display: 'flex', justifyContent: 'center', opacity: entraLogo, transform: `translateY(${(1 - entraLogo) * 24}px)` }}>
        <LeoginLogoLockup size={120} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 110,
          right: 110,
          top: 700,
          height: 120,
          borderRadius: 60,
          background: '#fff',
          boxShadow: '0 12px 36px rgba(60,30,10,0.16)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 24px 0 48px',
          gap: 20,
          opacity: entraBarra,
          transform: `translateY(${(1 - entraBarra) * 30}px)`,
        }}
      >
        <div style={{ flex: 1, fontFamily: FONT_SANS, fontWeight: 700, fontSize: 52, color: COLORS.ink, letterSpacing: '-0.02em' }}>
          {url.slice(0, n)}
          {n < url.length && <span style={{ display: 'inline-block', width: 4, height: 54, background: COLORS.coral, marginLeft: 3, verticalAlign: 'middle', opacity: f % 16 < 9 ? 1 : 0 }} />}
        </div>
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: 76,
            background: ok > 0.5 ? COLORS.okSolid : COLORS.coral,
            display: 'grid',
            placeItems: 'center',
            transform: `scale(${1 + Math.sin(ok * Math.PI) * 0.18})`,
          }}
        >
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            {ok > 0.5 ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
          </svg>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 64, top: 900, opacity: entraBarra }}>
        <Frase texto={'Crea tu menú / *gratis.*'} tam={128} claro={false} retraso={92} paso={6} />
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 1290, display: 'flex', gap: 16, justifyContent: 'center' }}>
        {['QR en la mesa', 'Búsqueda', 'Link en redes'].map((e, i) => {
          const u = suave(limitar((f - 108 - i * 6) / 10));
          return (
            <div key={e} style={{ height: 78, padding: '0 28px', borderRadius: 39, border: `4px solid ${COLORS.coral}`, color: COLORS.coral, fontFamily: FONT_SANS, fontWeight: 800, fontSize: 31, display: 'flex', alignItems: 'center', gap: 10, opacity: u, transform: `translateY(${(1 - u) * 20}px)` }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={COLORS.coral} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              {e}
            </div>
          );
        })}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          ...(seguro ? { top: 1480 } : { bottom: 110 }),
          textAlign: 'center',
          fontFamily: FONT_SANS,
          fontWeight: 600,
          fontSize: 29,
          color: COLORS.inkMuted,
          opacity: limitar((f - 118) / 10),
        }}
      >
        Menú con QR gratis para siempre · Pedidos en línea con planes de pago
      </div>
    </AbsoluteFill>
  );
};

