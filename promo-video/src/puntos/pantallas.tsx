// Pantallas de lealtad (puntos) para los videos de Leogin. Se dibujan en código copiando los textos y el
// estilo de la app real (menú del comensal y panel del dueño), porque la demo de producción no tiene
// recompensas configuradas. Los datos (nombres, cifras) son de ejemplo.
import React from 'react';
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont as cargarFraunces } from '@remotion/google-fonts/Fraunces';
import { COLORS, FONT_DISPLAY, FONT_SANS, Toque, limitar, mezcla, suave } from '../app-propia/base';
import { BarraEstado } from '../app-propia/pantallas';

export const SERIF = cargarFraunces('normal', { weights: ['600', '700'], subsets: ['latin'] }).fontFamily;
const BG = '#F6F5F1';
const VERDE = '#3B7A57';
const TINTA = '#17161A';
const plato = (n: string) => staticFile(`una-toma/platos/${n}.webp`);

const Estrella: React.FC<{ c?: string; s?: number }> = ({ c = '#fff', s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={c} stroke={c} strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z" /></svg>
);
const Regalo: React.FC<{ c?: string; s?: number }> = ({ c = VERDE, s = 16 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2 0-4-1-4-2.5S10 3 12 7zM12 7c2 0 4-1 4-2.5S14 3 12 7z" /></svg>
);

// ── lo que ve el comensal: Recompensas ────────────────────────────────────
export const Recompensas: React.FC<{ toca?: number }> = ({ toca = 40 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canje = f > toca + 4;
  const barra = spring({ frame: Math.max(0, f - (toca + 6)), fps, config: { damping: 14, stiffness: 150 } });
  const filas: [string, string, number, boolean][] = [
    ['rincon-clasica', 'Rincón Clásica', 100, true],
    ['limonada-con-menta', 'Limonada con Menta', 40, true],
    ['papas-con-queso', 'Papas con Queso', 160, false],
  ];
  return (
    <div style={{ position: 'absolute', inset: 0, background: BG, fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 60, left: 16, width: 40, height: 40, borderRadius: 12, background: '#E6E5DF', display: 'grid', placeItems: 'center', fontSize: 20, color: TINTA }}>‹</div>
      <div style={{ position: 'absolute', top: 58, left: 70, fontSize: 11, letterSpacing: '0.2em', color: '#6b6b60', fontWeight: 600 }}>PROGRAMA DE LEALTAD</div>
      <div style={{ position: 'absolute', top: 74, left: 70, fontFamily: SERIF, fontWeight: 700, fontSize: 30, color: '#16221A', letterSpacing: '-0.02em' }}>Recompensas</div>
      <div style={{ position: 'absolute', top: 124, left: 16, right: 16, borderRadius: 26, padding: '20px 22px', background: 'linear-gradient(135deg, #D7E3D6, #E6E8E1)', border: '1px solid #C9D1C6' }}>
        <div style={{ fontSize: 14, color: '#4b5a4e', fontWeight: 600 }}>Tus puntos</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 56, color: '#16221A', letterSpacing: '-0.03em', lineHeight: 1.05 }}>120</span>
          <span style={{ fontSize: 16, color: '#4b5a4e', fontWeight: 700 }}>pts</span>
        </div>
      </div>
      {filas.map(([foto, nombre, costo, alcanza], i) => {
        const e = suave(limitar((f + 6 - i * 4) / 10));
        const elegido = i === 0 && canje;
        return (
          <div key={nombre} style={{ position: 'absolute', top: 262 + i * 112, left: 16, right: 16, height: 98, borderRadius: 24, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', padding: 12, gap: 14, opacity: e, transform: `translateY(${(1 - e) * 24}px)` }}>
            <Img src={plato(foto)} style={{ width: 74, height: 74, borderRadius: 18, objectFit: 'cover' }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 19, color: TINTA }}>{nombre}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4, fontSize: 15, fontWeight: 800, color: '#16221A' }}><Estrella c={COLORS.coral} s={15} /> {costo} pts</div>
            </div>
            {alcanza ? (
              <div style={{ height: 40, padding: '0 14px', borderRadius: 20, background: elegido ? '#E6F6EC' : VERDE, color: elegido ? '#166534' : '#fff', fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                {elegido ? '✓ En tu pedido' : <><Regalo c="#fff" s={14} /> Canjear</>}
              </div>
            ) : (
              <div style={{ fontSize: 12, fontWeight: 700, color: '#9b9a90', width: 70, textAlign: 'right' }}>Te faltan puntos</div>
            )}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 24, right: 24, top: 610, textAlign: 'center', fontSize: 13, color: '#6b6b60', lineHeight: 1.4 }}>Toca una recompensa para agregarla a tu pedido. Los puntos se descuentan al confirmar.</div>
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 22, height: 62, borderRadius: 31, background: '#1E2B22', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px', fontWeight: 800, fontSize: 16, transform: `translateY(${(1 - barra) * 110}px)`, opacity: limitar(barra * 2) }}>
        <span>1 premio en tu pedido</span><span>Q0.00 ›</span>
      </div>
      <Toque x={322} y={311} en={toca} />
    </div>
  );
};

// ── el carrito con el premio a Q0 ─────────────────────────────────────────
export const CarritoPremio: React.FC<{ baja?: number }> = ({ baja = 26 }) => {
  const f = useCurrentFrame();
  const t = suave(limitar((f - baja) / 18));
  const precio = Math.round(mezcla(52, 0, t));
  const pulso = 0.5 + 0.5 * Math.sin(f / 4);
  return (
    <div style={{ position: 'absolute', inset: 0, background: BG, fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 66, left: 20, fontFamily: SERIF, fontWeight: 700, fontSize: 30, color: TINTA, letterSpacing: '-0.02em' }}>Tu pedido</div>
      <div style={{ position: 'absolute', top: 126, left: 16, right: 16, height: 128, borderRadius: 26, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', padding: 14, gap: 14 }}>
        <Img src={plato('rincon-clasica')} style={{ width: 98, height: 98, borderRadius: 20, objectFit: 'cover' }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 21, color: TINTA }}>Rincón Clásica</div>
          <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 12, background: COLORS.butter, color: '#7a4a12', fontWeight: 800, fontSize: 13 }}><Regalo c="#7a4a12" s={13} /> PREMIO · 100 pts</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          {t < 1 && <div style={{ fontSize: 15, color: '#9b9a90', textDecoration: 'line-through', opacity: 1 - t }}>Q52.00</div>}
          <div style={{ fontSize: 22, fontWeight: 800, color: t > 0.6 ? '#15803D' : TINTA }}>Q{precio}.00</div>
        </div>
      </div>
      <div style={{ position: 'absolute', top: 276, left: 20, right: 20, display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: '#4b5a4e', fontWeight: 700 }}><Regalo s={16} /> Puntos a canjear · 100 pts</div>
      <div style={{ position: 'absolute', top: 336, left: 16, right: 16, height: 96, borderRadius: 26, background: '#fff', boxShadow: `0 0 0 ${t > 0.9 ? 3 + pulso * 4 : 0}px rgba(194,84,47,0.35)`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px' }}>
        <span style={{ fontSize: 24, fontWeight: 800, color: TINTA }}>Total</span>
        <span style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 46, color: t > 0.6 ? '#15803D' : TINTA, letterSpacing: '-0.03em' }}>Q{precio}.00</span>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 40, height: 64, borderRadius: 32, background: VERDE, color: '#fff', fontWeight: 800, fontSize: 19, display: 'grid', placeItems: 'center' }}>Enviar pedido</div>
    </div>
  );
};

// ── pedido confirmado: el sello de puntos ─────────────────────────────────
export const PedidoSello: React.FC<{ sella?: number }> = ({ sella = 12 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const golpe = spring({ frame: Math.max(0, f - sella), fps, config: { damping: 9, stiffness: 220, mass: 0.6 } });
  const barra = suave(limitar((f - sella - 14) / 26));
  const n = Math.round(26 * suave(limitar((f - sella) / 14)));
  return (
    <div style={{ position: 'absolute', inset: 0, background: BG, fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 70, left: 0, right: 0, textAlign: 'center', fontFamily: SERIF, fontWeight: 700, fontSize: 34, color: TINTA, letterSpacing: '-0.02em' }}>¡Pedido enviado!</div>
      <div style={{ position: 'absolute', top: 124, left: 16, right: 16, borderRadius: 26, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', padding: 18, display: 'flex', gap: 16, alignItems: 'center' }}>
        <div style={{ position: 'relative', width: 96, height: 96, flex: 'none' }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 96, border: `5px solid ${COLORS.coral}`, boxShadow: `inset 0 0 0 4px #fff, inset 0 0 0 7px ${COLORS.coral}`, display: 'grid', placeItems: 'center', fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 32, color: COLORS.coral, transform: `scale(${mezcla(2.4, 1, golpe)}) rotate(${mezcla(-30, -9, golpe)}deg)`, opacity: limitar(golpe * 3), letterSpacing: '-0.03em' }}>+{n}</div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: TINTA, lineHeight: 1.2 }}>Sumas 26 puntos, doble por tu primer pedido</div>
          <div style={{ fontSize: 13, color: '#6b6b60', marginTop: 6 }}>Se acreditan cuando te lo entreguen · quedarás con 26.</div>
        </div>
      </div>
      <div style={{ position: 'absolute', top: 280, left: 24, right: 24 }}>
        <div style={{ height: 14, borderRadius: 7, background: '#E3E1D8', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${26 * barra}%`, borderRadius: 7, background: VERDE }} />
        </div>
        <div style={{ marginTop: 10, fontSize: 17, color: '#3a3a35' }}>Te faltan <b>74</b> para Rincón Clásica</div>
      </div>
      <div style={{ position: 'absolute', top: 400, left: 16, right: 16, height: 64, borderRadius: 32, background: '#fff', border: '2px solid #17161A', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 17, color: TINTA }}>Seguir mi pedido en vivo  ›</div>
    </div>
  );
};

// ── lo que ve el dueño: sus clientes con puntos ───────────────────────────
export const PanelClientes: React.FC = () => {
  const f = useCurrentFrame();
  const pulso = 0.5 + 0.5 * Math.sin(f / 4);
  const filas: [string, string, string, string][] = [
    ['AM', 'Andrea Morales', 'ganó 1,240 en total', '380'],
    ['LP', 'Luis Pérez', 'ganó 860 en total', '240'],
    ['ML', 'Marta López', 'ganó 610 en total', '95'],
    ['CR', 'Carlos Ruiz', 'ganó 430 en total', '60'],
  ];
  const colores = ['#C2542F', '#2F7D57', '#6D5BD0', '#C58A1B'];
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#F2F1EE', fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 66, left: 20, fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 30, color: TINTA, letterSpacing: '-0.03em' }}>Lealtad</div>
      {[['Miembros', '148'], ['Canjeados este mes', '23']].map(([e, v], i) => (
        <div key={e} style={{ position: 'absolute', top: 122, left: 16 + i * 184, width: 174, height: 92, borderRadius: 22, background: '#fff', padding: '14px 16px', boxShadow: '0 1px 3px rgba(0,0,0,0.07)' }}>
          <div style={{ fontSize: 13, color: '#6b6a64', fontWeight: 600 }}>{e}</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 38, color: TINTA, letterSpacing: '-0.03em', marginTop: 2 }}>{v}</div>
        </div>
      ))}
      <div style={{ position: 'absolute', top: 238, left: 22, fontSize: 15, fontWeight: 800, color: '#4b4a44' }}>Clientes con puntos</div>
      {filas.map(([ini, nom, sub, pts], i) => {
        const e = suave(limitar((f + 6 - i * 5) / 10));
        const top = i === 0;
        return (
          <div key={nom} style={{ position: 'absolute', top: 272 + i * 94, left: 16, right: 16, height: 82, borderRadius: 22, background: top ? '#FFF3D6' : '#fff', boxShadow: top ? `0 0 0 ${2 + pulso * 3}px rgba(194,84,47,0.55)` : '0 1px 3px rgba(0,0,0,0.07)', display: 'flex', alignItems: 'center', gap: 14, padding: '0 16px', opacity: e, transform: `translateY(${(1 - e) * 20}px)` }}>
            <div style={{ width: 48, height: 48, borderRadius: 48, background: colores[i], color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 17 }}>{ini}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: TINTA }}>{nom}</div>
              <div style={{ fontSize: 13, color: '#6b6a64' }}>{sub}</div>
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: TINTA }}>{pts}<small style={{ fontSize: 12, marginLeft: 3, color: '#6b6a64' }}>pts</small></div>
          </div>
        );
      })}
    </div>
  );
};

// ── entrar con Google: sin contraseñas, sin descargar nada ────────────────
export const IngresoGoogle: React.FC<{ toca?: number }> = ({ toca = 56 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dentro = spring({ frame: Math.max(0, f - (toca + 4)), fps, config: { damping: 14, stiffness: 170 } });
  const hecho = f > toca + 4;
  return (
    <div style={{ position: 'absolute', inset: 0, background: BG, fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 58, left: 70, fontSize: 11, letterSpacing: '0.2em', color: '#6b6b60', fontWeight: 600 }}>PROGRAMA DE LEALTAD</div>
      <div style={{ position: 'absolute', top: 74, left: 70, fontFamily: SERIF, fontWeight: 700, fontSize: 30, color: '#16221A', letterSpacing: '-0.02em' }}>Tus puntos</div>
      <div style={{ position: 'absolute', top: 150, left: 16, right: 16, borderRadius: 26, padding: '26px 24px', background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 26, color: TINTA, lineHeight: 1.15 }}>Entra para sumar puntos con cada pedido</div>
        <div style={{ fontSize: 15, color: '#6b6b60', marginTop: 10, lineHeight: 1.4 }}>Sin contraseñas. Sin descargar nada.</div>
        <div style={{ marginTop: 22, height: 62, borderRadius: 31, background: hecho ? '#E6F6EC' : '#fff', border: `2px solid ${hecho ? '#86C99D' : '#17161A'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, fontWeight: 800, fontSize: 18, color: hecho ? '#166534' : TINTA, transform: `scale(${hecho ? 1 + Math.sin(dentro * Math.PI) * 0.04 : 1})` }}>
          {hecho ? (
            <>✓ Cuenta conectada</>
          ) : (
            <>
              <span style={{ width: 30, height: 30, borderRadius: 30, background: '#fff', border: '1.5px solid #dadce0', display: 'grid', placeItems: 'center', fontFamily: 'Arial, sans-serif', fontWeight: 700, fontSize: 19, color: '#4285F4' }}>G</span>
              Continuar con Google
            </>
          )}
        </div>
      </div>
      <div style={{ position: 'absolute', top: 400, left: 16, right: 16, borderRadius: 26, padding: '22px 24px', background: 'linear-gradient(135deg, #D7E3D6, #E6E8E1)', border: '1px solid #C9D1C6', opacity: hecho ? dentro : 0.45 }}>
        <div style={{ fontSize: 14, color: '#4b5a4e', fontWeight: 600 }}>Tus puntos</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 56, color: '#16221A', letterSpacing: '-0.03em', lineHeight: 1.05 }}>0</span>
          <span style={{ fontSize: 16, color: '#4b5a4e', fontWeight: 700 }}>pts</span>
        </div>
      </div>
      <Toque x={195} y={250} en={toca} />
    </div>
  );
};

// ── piezas fuera del teléfono ─────────────────────────────────────────────
/** Un local lleno que entra de golpe y se vacía: nadie se queda. */
export const Multitud: React.FC<{ apaga: number }> = ({ apaga }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 34, width: 860, justifyContent: 'center' }}>
      {Array.from({ length: 24 }).map((_, i) => {
        const llega = suave(limitar((f - (i % 5) * 1.2 - Math.floor(i / 5) * 1.6) / 6));
        const se = suave(limitar((f - apaga - ((i * 7) % 24) * 0.9) / 8));
        return (
          <svg key={i} width="118" height="134" viewBox="0 0 44 50" style={{ opacity: llega * (1 - se * 0.9), transform: `scale(${(0.55 + llega * 0.45) * (1 - se * 0.25)}) translateY(${se * 14}px)` }}>
            <circle cx="22" cy="15" r="9" fill="#fff" />
            <path d="M5 46c0-10 7-17 17-17s17 7 17 17z" fill="#fff" />
          </svg>
        );
      })}
    </div>
  );
};

/** Sello que cae de golpe sobre la multitud: «solo 1 visita». */
export const SelloUnaVisita: React.FC<{ cae: number; sale: number }> = ({ cae, sale }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = spring({ frame: Math.max(0, f - cae), fps, config: { damping: 10, stiffness: 240, mass: 0.7 } });
  const fuera = limitar((f - sale) / 8);
  if (f < cae) return null;
  return (
    <div
      style={{
        padding: '22px 46px 26px',
        borderRadius: 30,
        background: '#FFF9EE',
        border: `8px solid ${COLORS.coral}`,
        boxShadow: '0 30px 60px rgba(60,15,0,0.45)',
        fontFamily: FONT_DISPLAY,
        fontWeight: 800,
        textAlign: 'center',
        color: COLORS.coral,
        letterSpacing: '-0.03em',
        lineHeight: 0.95,
        transform: `rotate(-7deg) scale(${mezcla(2.6, 1, g)})`,
        opacity: limitar(g * 3) * (1 - fuera),
      }}
    >
      <div style={{ fontSize: 56, letterSpacing: '0.04em' }}>SOLO</div>
      <div style={{ fontSize: 150 }}>1 visita</div>
    </div>
  );
};

/** Los mismos clientes, pero ahora se van encendiendo uno a uno: vuelven. */
export const ClientesVuelven: React.FC<{ enciende: number }> = ({ enciende }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 34, width: 860, justifyContent: 'center' }}>
      {Array.from({ length: 20 }).map((_, i) => {
        const orden = (i * 7) % 20;
        const e = suave(limitar((f - enciende - orden * 2.2) / 9));
        const sc = 1 + Math.sin(e * Math.PI) * 0.16;
        return (
          <svg key={i} width="118" height="134" viewBox="0 0 44 50" style={{ opacity: 0.28 + 0.72 * e, transform: `scale(${sc})` }}>
            <circle cx="22" cy="15" r="9" fill={e > 0.5 ? COLORS.butter : '#fff'} />
            <path d="M5 46c0-10 7-17 17-17s17 7 17 17z" fill={e > 0.5 ? COLORS.butter : '#fff'} />
            {e > 0.5 && <path d="M35 6l2 4 4.5.6-3.2 3.1.8 4.4-4-2.1-4 2.1.8-4.4-3.2-3.1 4.5-.6z" fill="#fff" stroke={COLORS.coral} strokeWidth="1.2" />}
          </svg>
        );
      })}
    </div>
  );
};

/** La tarjeta de cartón de sellos de siempre. */
export const TarjetaSellos: React.FC = () => (
  <div style={{ width: 720, height: 440, borderRadius: 34, background: 'linear-gradient(145deg, #D9BE92, #C9A672)', boxShadow: '0 30px 60px rgba(60,20,0,0.4), inset 0 0 0 4px rgba(255,255,255,0.25)', padding: '34px 40px', fontFamily: FONT_DISPLAY, color: '#5a3d1a' }}>
    <div style={{ fontWeight: 800, fontSize: 40, letterSpacing: '-0.02em' }}>TARJETA DE SELLOS</div>
    <div style={{ fontFamily: FONT_SANS, fontWeight: 600, fontSize: 24, marginTop: 4, opacity: 0.8 }}>Al décimo, el café va por la casa</div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, marginTop: 34 }}>
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} style={{ width: 96, height: 96, borderRadius: 96, border: '5px solid rgba(90,61,26,0.55)', display: 'grid', placeItems: 'center', fontSize: 44, color: '#8a2f1c', fontWeight: 800 }}>{i < 6 ? '✕' : ''}</div>
      ))}
    </div>
  </div>
);

/** Veinticuatro clientes; casi todos se apagan y solo unos pocos vuelven. */
export const ClientesQueSeVan: React.FC<{ apaga: number }> = ({ apaga }) => {
  const f = useCurrentFrame();
  const vuelven = new Set([4, 13, 20]);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 34, width: 860, justifyContent: 'center' }}>
      {Array.from({ length: 24 }).map((_, i) => {
        const apagado = suave(limitar((f - apaga - (i % 8) * 2 - Math.floor(i / 8) * 3) / 10));
        const queda = vuelven.has(i);
        const a = queda ? 1 : 1 - apagado * 0.78;
        const sc = queda ? 1 + suave(limitar((f - apaga - 18) / 10)) * 0.14 : 1;
        return (
          <svg key={i} width="118" height="134" viewBox="0 0 44 50" style={{ opacity: a, transform: `scale(${sc})` }}>
            <circle cx="22" cy="15" r="9" fill={queda ? COLORS.butter : '#fff'} />
            <path d="M5 46c0-10 7-17 17-17s17 7 17 17z" fill={queda ? COLORS.butter : '#fff'} />
            {queda && <path d="M35 6l2 4 4.5.6-3.2 3.1.8 4.4-4-2.1-4 2.1.8-4.4-3.2-3.1 4.5-.6z" fill="#fff" stroke={COLORS.coral} strokeWidth="1.2" />}
          </svg>
        );
      })}
    </div>
  );
};

/** «−20 %» tachado: el descuento de siempre. */
export const ChipDescuento: React.FC<{ aparece: number }> = ({ aparece }) => {
  const f = useCurrentFrame();
  const e = suave(limitar((f - aparece) / 8));
  const raya = suave(limitar((f - aparece - 14) / 8));
  return (
    <div style={{ position: 'relative', padding: '16px 36px', borderRadius: 30, background: '#FFF9EE', fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 84, color: COLORS.coral, letterSpacing: '-0.03em', transform: `rotate(7deg) scale(${0.7 + e * 0.3})`, opacity: e, boxShadow: '0 20px 40px rgba(60,15,0,0.3)' }}>
      −20 %
      <div style={{ position: 'absolute', left: 14, top: '50%', height: 10, width: `${raya * 100 - 8}%`, borderRadius: 5, background: '#1c1c1e', transform: 'rotate(-6deg)' }} />
    </div>
  );
};
