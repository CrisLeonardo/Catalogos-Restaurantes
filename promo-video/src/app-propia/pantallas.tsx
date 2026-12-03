// Pantallas que se ven dentro del teléfono (390×844) y las piezas que salen de él.
// El menú es la captura real de la demo en producción; lo demás se dibuja en código.
import React from 'react';
import { Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_DISPLAY, FONT_SANS, Toque, URL_CORTA, limitar, mezcla, suave } from './base';
import qr from './qr-matriz.json';

const FONDO_MENU = '#F6F5F1';

// ── piezas sueltas ────────────────────────────────────────────────────────
export const BarraEstado: React.FC<{ claro?: boolean }> = ({ claro }) => {
  const c = claro ? '#fff' : '#111';
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 52, zIndex: 60, fontFamily: FONT_SANS, color: c }}>
      <div style={{ position: 'absolute', left: 40, top: 15, fontWeight: 700, fontSize: 16 }}>9:41</div>
      <svg style={{ position: 'absolute', right: 34, top: 18 }} width="68" height="14" viewBox="0 0 68 14" fill={c}>
        <rect x="0" y="8" width="3" height="5" rx="1" /><rect x="5" y="6" width="3" height="7" rx="1" />
        <rect x="10" y="3" width="3" height="10" rx="1" /><rect x="15" y="0" width="3" height="13" rx="1" />
        <path d="M27 4a10 10 0 0 1 14 0l-2 2a7 7 0 0 0-10 0zM30 8a6 6 0 0 1 8 0l-4 4z" />
        <rect x="47" y="1" width="19" height="11" rx="3.5" fill="none" stroke={c} strokeOpacity="0.5" />
        <rect x="49" y="3" width="13" height="7" rx="2" />
      </svg>
    </div>
  );
};

/** El ícono de la app del restaurante: el que el comensal guarda en su pantalla de inicio. */
export const IconoApp: React.FC<{ tam: number }> = ({ tam }) => (
  <div
    style={{
      width: tam,
      height: tam,
      borderRadius: tam * 0.225,
      overflow: 'hidden',
      background: '#FFF7EA',
      boxShadow: '0 4px 12px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.35)',
    }}
  >
    <Img src={staticFile('app-propia/icono.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
  </div>
);

const Glifo: React.FC<{ g: number }> = ({ g }) => {
  const p = { fill: 'none', stroke: '#fff', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const dibujos = [
    <circle key="a" cx="16" cy="16" r="7" {...p} />,
    <path key="b" d="M16 5c5 0 9 4 9 9 0 6-9 13-9 13S7 20 7 14c0-5 4-9 9-9z" {...p} />,
    <path key="c" d="M12 22V9l12-3v13M12 22a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm12-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" {...p} />,
    <path key="d" d="M5 11h5l2-3h8l2 3h5v14H5zM16 21a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" {...p} />,
    <path key="e" d="M6 8h20v13H14l-6 5v-5H6z" {...p} />,
    <path key="f" d="M5 9h22v15H5zM5 9l11 9 11-9" {...p} />,
    <path key="g" d="M8 12h16l-1 14H9zM12 12a4 4 0 0 1 8 0" {...p} />,
    <path key="h" d="M16 26S5 19 5 12a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 7-11 14-11 14z" {...p} />,
    <path key="i" d="M5 22l7-9 5 6 4-4 6 7zM21 10h.01" {...p} />,
    <path key="j" d="M16 6v10l6 4M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24z" {...p} />,
  ];
  return (
    <svg width="34" height="34" viewBox="0 0 32 32">
      {dibujos[g % dibujos.length]}
    </svg>
  );
};

const GENERICAS: [string, string, string, number][] = [
  ['Mensajes', '#3C8DEB', '#2A62C9', 4], ['Fotos', '#F59E0B', '#E0522D', 8], ['Mapas', '#2FA36B', '#1B7A56', 1],
  ['Música', '#E5484D', '#B3262D', 2], ['Correo', '#4F8DF7', '#3A5FD0', 5], ['Clima', '#38BDF8', '#2D7FD8', 0],
  ['Notas', '#F4C542', '#D99B1B', 6], ['Cámara', '#6B7280', '#374151', 3], ['Reloj', '#1F2937', '#0B1220', 9],
  ['Bolsa', '#A855F7', '#6D28D9', 6], ['Ajustes', '#8E95A3', '#5C6370', 0], ['Libros', '#F97316', '#C2410C', 6],
  ['Salud', '#F472B6', '#DB2777', 7], ['Agenda', '#EF4444', '#B91C1C', 9], ['Videos', '#111827', '#374151', 3],
  ['Juegos', '#14B8A6', '#0F766E', 0], ['Banco', '#22C55E', '#15803D', 6], ['Ofertas', '#EC4899', '#9D174D', 7],
  ['Radio', '#6366F1', '#4338CA', 2],
];

const COLS = 4;
const TAM = 66;
const ESPACIO = (390 - 52 - COLS * TAM) / (COLS - 1);
const pos = (i: number) => ({ x: 26 + (i % COLS) * (TAM + ESPACIO), y: 108 + Math.floor(i / COLS) * 104 });
export const HUECO = 9; // lugar del ícono nuevo (fila 3, columna 2)
export const CENTRO_ICONO = { x: pos(HUECO).x + TAM / 2, y: pos(HUECO).y + TAM / 2 };

const AppGenerica: React.FC<{ n: number; x: number; y: number; dock?: boolean }> = ({ n, x, y, dock }) => {
  const [nombre, c1, c2, g] = GENERICAS[n % GENERICAS.length];
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: TAM, textAlign: 'center', fontFamily: FONT_SANS }}>
      <div
        style={{
          width: TAM,
          height: TAM,
          borderRadius: TAM * 0.225,
          background: `linear-gradient(160deg, ${c1}, ${c2})`,
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 3px 8px rgba(0,0,0,0.3)',
        }}
      >
        <Glifo g={g} />
      </div>
      {!dock && <div style={{ marginTop: 7, fontSize: 12, fontWeight: 500, color: 'rgba(255,255,255,0.92)' }}>{nombre}</div>}
    </div>
  );
};

// ── 1 · pantalla de inicio ────────────────────────────────────────────────
/** `llega`: cuadro en que el ícono aparece (−1 = ya está). `halo`: aro de luz alrededor. */
export const Inicio: React.FC<{ llega?: number; halo?: boolean; etiqueta?: string }> = ({ llega = -1, halo = true, etiqueta = 'Rincón 502' }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f - llega;
  const hay = llega < 0 || t >= 0;
  const pop = llega < 0 ? 1 : spring({ frame: Math.max(0, t), fps, config: { damping: 9, mass: 0.7, stiffness: 160 } });
  const ondas = llega < 0 ? 0 : t;
  const bamboleo = llega < 0 ? 0 : Math.sin(Math.max(0, t) / 2.2) * 2.4 * Math.max(0, 1 - Math.max(0, t - 8) / 26);
  const { x, y } = pos(HUECO);
  const tramo = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].slice(0, 19);
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 80% at 30% 0%, #3b3f66 0%, #1b1d33 55%, #0d0f1c 100%)' }}>
      <BarraEstado claro />
      {tramo.map((n, i) => (
        <AppGenerica key={n} n={n} x={pos(i < HUECO ? i : i + 1).x} y={pos(i < HUECO ? i : i + 1).y} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <AppGenerica key={`d${i}`} n={[7, 4, 2, 0][i]} x={pos(i).x} y={742} dock />
      ))}
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 14, height: 96, borderRadius: 34, background: 'rgba(255,255,255,0.1)', zIndex: 0 }} />
      {/* luz y ondas alrededor del ícono nuevo */}
      {halo && hay && (
        <>
          {[0, 1].map((k) => {
            const u = limitar(((ondas + (llega < 0 ? 18 * k : 0) - k * 12) % 40) / 40);
            const mostrar = llega < 0 ? true : ondas - k * 12 >= 0;
            return (
              mostrar && (
                <div
                  key={k}
                  style={{
                    position: 'absolute',
                    left: CENTRO_ICONO.x - 60,
                    top: CENTRO_ICONO.y - 60,
                    width: 120,
                    height: 120,
                    borderRadius: 120,
                    border: '4px solid rgba(255,226,168,0.9)',
                    transform: `scale(${0.6 + u * 2.4})`,
                    opacity: (1 - u) * 0.9,
                  }}
                />
              )
            );
          })}
          <div
            style={{
              position: 'absolute',
              left: CENTRO_ICONO.x - 110,
              top: CENTRO_ICONO.y - 110,
              width: 220,
              height: 220,
              borderRadius: 220,
              background: 'radial-gradient(closest-side, rgba(255,226,168,0.55), rgba(255,226,168,0))',
              opacity: llega < 0 ? 0.55 : pop * 0.8,
            }}
          />
        </>
      )}
      {hay && (
        <div style={{ position: 'absolute', left: x, top: y, width: TAM, textAlign: 'center', fontFamily: FONT_SANS, transform: `scale(${pop}) rotate(${bamboleo}deg)`, opacity: limitar(pop * 3) }}>
          <IconoApp tam={TAM} />
          <div style={{ marginTop: 7, fontSize: 12, fontWeight: 700, color: '#fff' }}>{etiqueta}</div>
        </div>
      )}
    </div>
  );
};

// ── 2 · el menú (captura real) ────────────────────────────────────────────
const ImagenMenu: React.FC<{ n: 1 | 2 | 3 }> = ({ n }) => (
  <Img src={staticFile(`app-propia/menu-${n}.png`)} style={{ position: 'absolute', left: 8, top: 36, width: 374, height: 808 }} />
);

/**
 * El menú real. `lanzar`: se abre desde el ícono (como una app) en el cuadro dado.
 * `desliza`: cuadros en que arranca el desplazamiento a la segunda y tercera captura.
 */
export const Menu: React.FC<{ lanzar?: number; desliza?: number[] }> = ({ lanzar, desliza = [] }) => {
  const f = useCurrentFrame();
  const a = lanzar === undefined ? 1 : suave(limitar((f - lanzar) / 12));
  const s2 = desliza[0] === undefined ? 0 : suave(limitar((f - desliza[0]) / 14));
  const s3 = desliza[1] === undefined ? 0 : suave(limitar((f - desliza[1]) / 14));
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: FONDO_MENU,
        overflow: 'hidden',
        transformOrigin: `${CENTRO_ICONO.x}px ${CENTRO_ICONO.y}px`,
        transform: `scale(${mezcla(0.17, 1, a)})`,
        borderRadius: mezcla(60, 0, a),
        opacity: limitar(a * 4),
      }}
    >
      <ImagenMenu n={1} />
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - s2) * 844}px)`, background: FONDO_MENU }}>
        <ImagenMenu n={2} />
      </div>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - s3) * 844}px)`, background: FONDO_MENU }}>
        <ImagenMenu n={3} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 40, background: FONDO_MENU, zIndex: 55 }} />
      <BarraEstado />
    </div>
  );
};

/** Pivote: toca el ícono en la pantalla de inicio y el menú se abre. */
export const InicioAbreMenu: React.FC<{ llega?: number; toca: number }> = ({ llega = -1, toca }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Inicio llega={llega} halo={f < toca} />
      <Toque x={CENTRO_ICONO.x} y={CENTRO_ICONO.y + 8} en={toca} />
      {f >= toca + 3 && <Menu lanzar={toca + 3} desliza={[toca + 38]} />}
    </div>
  );
};

// ── 3 · tienda de apps (nadie descarga una app para cenar) ────────────────
export const Tienda: React.FC<{ toca?: number }> = ({ toca = 16 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f - toca;
  const progreso = limitar((t - 6) / 40);
  const giro = t * 9;
  const sello = spring({ frame: Math.max(0, f - (toca + 34)), fps, config: { damping: 8, stiffness: 190, mass: 0.6 } });
  const filas = ['Tamaño: 86 MB', 'Requiere crear una cuenta', 'Pide permisos de ubicación y notificaciones'];
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#F2F2F7', fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 66, left: 22, fontSize: 30, fontWeight: 800, color: '#111' }}>Tienda de apps</div>
      <div style={{ position: 'absolute', top: 128, left: 16, right: 16, height: 188, borderRadius: 26, background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
        <div style={{ position: 'absolute', left: 18, top: 18 }}>
          <IconoApp tam={96} />
        </div>
        <div style={{ position: 'absolute', left: 130, top: 26, fontSize: 24, fontWeight: 800, color: '#111' }}>Rincón 502</div>
        <div style={{ position: 'absolute', left: 130, top: 58, fontSize: 15, color: '#6b7280' }}>Pide tu comida</div>
        <div style={{ position: 'absolute', left: 130, top: 112, width: 118, height: 40 }}>
          {t < 4 ? (
            <div style={{ width: 118, height: 40, borderRadius: 20, background: '#E8EEFB', color: '#2563EB', fontWeight: 800, fontSize: 16, display: 'grid', placeItems: 'center', transform: `scale(${1 - limitar(1 - Math.abs(t) / 4) * 0.08})` }}>OBTENER</div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <svg width="40" height="40" viewBox="0 0 40 40" style={{ transform: `rotate(${giro}deg)` }}>
                <circle cx="20" cy="20" r="15" fill="none" stroke="#DCE3F3" strokeWidth="4" />
                <circle cx="20" cy="20" r="15" fill="none" stroke="#2563EB" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${progreso * 94} 94`} />
              </svg>
              <span style={{ fontSize: 14, color: '#6b7280', fontWeight: 600 }}>{Math.round(progreso * 62)} %…</span>
            </div>
          )}
        </div>
      </div>
      {filas.map((fila, i) => (
        <div key={fila} style={{ position: 'absolute', top: 344 + i * 62, left: 16, right: 16, height: 52, borderRadius: 16, background: '#fff', display: 'flex', alignItems: 'center', padding: '0 18px', fontSize: 16, color: '#374151', fontWeight: 500 }}>
          {fila}
        </div>
      ))}
      <Toque x={190} y={265} en={toca} />
      {sello > 0 && (
        <div style={{ position: 'absolute', inset: 0, background: `rgba(255,255,255,${sello * 0.55})`, display: 'grid', placeItems: 'center', zIndex: 40 }}>
          <svg width="240" height="240" viewBox="0 0 240 240" style={{ transform: `scale(${sello}) rotate(${(1 - sello) * -25}deg)`, filter: 'drop-shadow(0 12px 24px rgba(120,0,0,0.35))' }}>
            <circle cx="120" cy="120" r="104" fill="#E5484D" />
            <path d="M80 80l80 80M160 80l-80 80" stroke="#fff" strokeWidth="22" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
};

// ── 4 · escanear el QR de la mesa ─────────────────────────────────────────
const CuadroQR: React.FC<{ tam: number }> = ({ tam }) => {
  const m = qr.n;
  const u = tam / m;
  return (
    <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} shapeRendering="crispEdges">
      <rect width={tam} height={tam} fill="#fff" />
      {qr.filas.map((fila, y) =>
        fila.split('').map((c, x) => (c === '1' ? <rect key={`${x}-${y}`} x={x * u} y={y * u} width={u + 0.4} height={u + 0.4} fill="#17161A" /> : null)),
      )}
    </svg>
  );
};

export const Camara: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entra = suave(limitar(f / 14));
  const bloqueo = limitar((f - 18) / 5);
  const chip = spring({ frame: Math.max(0, f - 24), fps, config: { damping: 14, stiffness: 150 } });
  const barrido = ((f - 6) % 26) / 26;
  const esq = (rot: number) => (
    <div
      style={{
        position: 'absolute',
        left: rot === 0 || rot === 3 ? 0 : undefined,
        right: rot === 1 || rot === 2 ? 0 : undefined,
        top: rot === 0 || rot === 1 ? 0 : undefined,
        bottom: rot === 2 || rot === 3 ? 0 : undefined,
        width: 46,
        height: 46,
        borderTop: rot <= 1 ? '6px solid' : undefined,
        borderBottom: rot >= 2 ? '6px solid' : undefined,
        borderLeft: rot === 0 || rot === 3 ? '6px solid' : undefined,
        borderRight: rot === 1 || rot === 2 ? '6px solid' : undefined,
        borderRadius: rot === 0 ? '18px 0 0 0' : rot === 1 ? '0 18px 0 0' : rot === 2 ? '0 0 18px 0' : '0 0 0 18px',
        borderColor: bloqueo > 0.5 ? COLORS.butter : '#fff',
      }}
    />
  );
  const lado = mezcla(300, 262, bloqueo);
  return (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #3a2a20 0%, #5b3f2c 45%, #2a1d15 100%)', overflow: 'hidden', fontFamily: FONT_SANS }}>
      <div style={{ position: 'absolute', inset: -40, background: 'radial-gradient(60% 40% at 30% 25%, rgba(255,190,120,0.35), transparent), radial-gradient(50% 35% at 80% 80%, rgba(255,150,90,0.25), transparent)', filter: 'blur(14px)' }} />
      {/* tarjeta de mesa con QR */}
      <div
        style={{
          position: 'absolute',
          left: 195 - 120,
          top: 300,
          width: 240,
          height: 320,
          borderRadius: 22,
          background: '#FFFDF8',
          boxShadow: '0 30px 50px rgba(0,0,0,0.5)',
          transform: `rotate(${-5 + (1 - entra) * 8}deg) scale(${0.9 + entra * 0.1})`,
          textAlign: 'center',
          opacity: entra,
        }}
      >
        <div style={{ margin: '24px auto 0', width: 168 }}>
          <CuadroQR tam={168} />
        </div>
        <div style={{ marginTop: 18, fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 24, color: '#17161A', letterSpacing: '-0.03em' }}>Escanea y pide</div>
        <div style={{ marginTop: 4, fontSize: 14, color: '#6b6b6b', fontWeight: 600 }}>Rincón 502 · Mesa 4</div>
      </div>
      {/* visor */}
      <div style={{ position: 'absolute', left: 195 - lado / 2, top: 330 - (lado - 262) / 2 - 12, width: lado, height: lado + 40 }}>
        {[0, 1, 2, 3].map((r) => <React.Fragment key={r}>{esq(r)}</React.Fragment>)}
        {bloqueo < 1 && (
          <div style={{ position: 'absolute', left: 8, right: 8, top: `${barrido * 100}%`, height: 3, borderRadius: 3, background: 'linear-gradient(90deg, transparent, #fff, transparent)', boxShadow: '0 0 14px rgba(255,255,255,0.9)' }} />
        )}
      </div>
      {/* enlace que aparece al leer el código */}
      <div
        style={{
          position: 'absolute',
          left: 28,
          right: 28,
          bottom: 150,
          height: 76,
          borderRadius: 38,
          background: '#fff',
          boxShadow: '0 14px 36px rgba(0,0,0,0.4)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px 0 22px',
          gap: 12,
          transform: `translateY(${(1 - chip) * 120}px)`,
          opacity: limitar(chip * 2),
        }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={COLORS.coral} strokeWidth="2.4" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" /></svg>
        <div style={{ flex: 1, fontWeight: 700, fontSize: 17, color: '#17161A' }}>{URL_CORTA}</div>
        <div style={{ height: 52, padding: '0 22px', borderRadius: 26, background: COLORS.coral, color: '#fff', fontWeight: 800, fontSize: 17, display: 'grid', placeItems: 'center' }}>Abrir</div>
      </div>
      <Toque x={308} y={744} en={44} />
      <div style={{ position: 'absolute', top: 58, left: 0, right: 0, textAlign: 'center', color: 'rgba(255,255,255,0.8)', fontSize: 15, fontWeight: 600 }}>Apunta al código QR</div>
      <BarraEstado claro />
    </div>
  );
};

// ── 5 · búsqueda: te encuentran en Google ─────────────────────────────────
export const Busqueda: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frase = 'hamburguesas cerca de mí';
  const n = Math.min(frase.length, Math.floor(Math.max(0, f - 4) * 1.6));
  const res = spring({ frame: Math.max(0, f - 22), fps, config: { damping: 15, stiffness: 140 } });
  const ring = 0.5 + 0.5 * Math.sin(f / 5);
  const fantasma = (w: number, i: number) => (
    <div key={i} style={{ marginBottom: 26 }}>
      <div style={{ width: 120, height: 12, borderRadius: 6, background: '#E3E5EA', marginBottom: 10 }} />
      <div style={{ width: w, height: 18, borderRadius: 8, background: '#D4D8E0', marginBottom: 8 }} />
      <div style={{ width: w - 40, height: 12, borderRadius: 6, background: '#E3E5EA' }} />
    </div>
  );
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#fff', fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 64, left: 16, right: 16, height: 58, borderRadius: 29, background: '#F1F3F7', display: 'flex', alignItems: 'center', padding: '0 20px', gap: 12, fontSize: 19, color: '#111', fontWeight: 500 }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5f6368" strokeWidth="2.6" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <span>{frase.slice(0, n)}</span>
        {n < frase.length && <span style={{ width: 2, height: 24, background: '#2563EB', marginLeft: -8, opacity: f % 14 < 8 ? 1 : 0 }} />}
      </div>
      <div style={{ position: 'absolute', top: 150, left: 22, right: 22, opacity: limitar((f - 18) / 6) }}>
        {/* nuestro resultado */}
        <div
          style={{
            position: 'relative',
            padding: '20px 20px 22px',
            borderRadius: 24,
            background: '#fff',
            boxShadow: `0 10px 30px rgba(0,0,0,0.12), 0 0 0 ${3 + ring * 2}px rgba(194,84,47,${0.55 + ring * 0.3})`,
            transform: `translateY(${(1 - res) * 50}px) scale(${0.96 + res * 0.04})`,
            marginBottom: 30,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <div style={{ width: 34, height: 34, borderRadius: 34, overflow: 'hidden', background: '#FFF7EA' }}>
              <Img src={staticFile('app-propia/icono.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div>
              <div style={{ fontSize: 15, color: '#202124', fontWeight: 600 }}>Rincón 502</div>
              <div style={{ fontSize: 13, color: '#5f6368' }}>{URL_CORTA}</div>
            </div>
          </div>
          <div style={{ fontSize: 23, color: '#1a0dab', fontWeight: 600, marginBottom: 8 }}>Rincón 502 — Menú</div>
          <div style={{ fontSize: 15, color: '#4d5156', lineHeight: 1.4, marginBottom: 14 }}>Burgers, pizza, pasta y más. Mira la carta con fotos y precios.</div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, fontSize: 14, color: '#3c4043', fontWeight: 600 }}>
            <span style={{ padding: '6px 12px', borderRadius: 14, background: '#E6F6EC', color: '#166534' }}>Abierto ahora</span>
            <span style={{ padding: '6px 12px', borderRadius: 14, background: '#F1F3F7' }}>Q18 – Q75</span>
          </div>
          <div style={{ height: 52, borderRadius: 26, background: COLORS.coral, color: '#fff', fontWeight: 800, fontSize: 18, display: 'grid', placeItems: 'center' }}>Ver el menú</div>
        </div>
        {fantasma(280, 0)}
        {fantasma(240, 1)}
      </div>
      <Toque x={190} y={438} en={52} />
    </div>
  );
};

// ── 6 · el link en la biografía de las redes ──────────────────────────────
export const Redes: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pulso = 0.5 + 0.5 * Math.sin(f / 4);
  const entra = spring({ frame: Math.max(0, f - 6), fps, config: { damping: 14, stiffness: 130 } });
  const platos = ['rincon-clasica', 'pizza-pepperoni', 'limonada-con-menta', 'papas-con-queso', 'doble-bacon', 'alitas-bbq'];
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#fff', fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 62, left: 20, right: 20, fontSize: 21, fontWeight: 800, color: '#111' }}>rincon502</div>
      <div style={{ position: 'absolute', top: 110, left: 20, width: 92, height: 92, borderRadius: 92, overflow: 'hidden', border: '3px solid #fff', boxShadow: `0 0 0 3px ${COLORS.coral}` }}>
        <Img src={staticFile('app-propia/icono.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>
      {['Publicaciones', 'Seguidores', 'Seguidos'].map((e, i) => (
        <div key={e} style={{ position: 'absolute', top: 128, left: 138 + i * 82, width: 80, textAlign: 'center' }}>
          <div style={{ height: 14, width: 34, margin: '0 auto 8px', borderRadius: 7, background: '#D9DCE3' }} />
          <div style={{ fontSize: 12, color: '#555' }}>{e}</div>
        </div>
      ))}
      <div style={{ position: 'absolute', top: 216, left: 20, right: 20, fontSize: 16, color: '#222', fontWeight: 600 }}>Rincón 502</div>
      <div style={{ position: 'absolute', top: 240, left: 20, right: 20, fontSize: 16, color: '#444', lineHeight: 1.35 }}>Burgers, pizza, pasta y más. Sabores variados para toda la familia.</div>
      {/* el link */}
      <div
        style={{
          position: 'absolute',
          top: 306,
          left: 14,
          height: 46,
          padding: '0 12px',
          borderRadius: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 16,
          fontWeight: 800,
          color: '#0b57d0',
          background: `rgba(255,226,168,${0.35 + pulso * 0.5 * entra})`,
          boxShadow: `0 0 0 ${2 + pulso * 3}px rgba(194,84,47,${0.35 * entra})`,
          transform: `scale(${1 + entra * 0.02})`,
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0b57d0" strokeWidth="2.6" strokeLinecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" /></svg>
        {URL_CORTA}
      </div>
      <div style={{ position: 'absolute', top: 372, left: 20, right: 20, display: 'flex', gap: 10 }}>
        {['Seguir', 'Mensaje'].map((b, i) => (
          <div key={b} style={{ flex: 1, height: 42, borderRadius: 12, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 15, background: i === 0 ? '#0095f6' : '#EFEFEF', color: i === 0 ? '#fff' : '#111' }}>{b}</div>
        ))}
      </div>
      <div style={{ position: 'absolute', top: 440, left: 0, right: 0, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        {platos.map((p) => (
          <Img key={p} src={staticFile(`una-toma/platos/${p}.webp`)} style={{ width: 128.6, height: 128.6, objectFit: 'cover' }} />
        ))}
      </div>
      <Toque x={92} y={330} en={46} />
    </div>
  );
};

// ── 7 · «Añadir a inicio» ─────────────────────────────────────────────────
export const Guardar: React.FC = () => {
  const f = useCurrentFrame();
  const sube = suave(limitar((f - 8) / 16));
  const baja = suave(limitar((f - 52) / 12));
  const hoja = sube * (1 - baja);
  const pulso = 0.5 + 0.5 * Math.sin(f / 3.5);
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT_SANS }}>
      <Menu />
      <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.45 * hoja})`, zIndex: 20 }} />
      <div
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          bottom: 8,
          height: 410,
          borderRadius: 40,
          background: '#F2F2F7',
          zIndex: 30,
          transform: `translateY(${(1 - hoja) * 440}px)`,
          padding: '14px 20px',
        }}
      >
        <div style={{ width: 44, height: 5, borderRadius: 3, background: '#C7C7CC', margin: '0 auto 14px' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, fontSize: 17 }}>
          <span style={{ color: '#0A84FF' }}>Cancelar</span>
          <span style={{ fontWeight: 800, color: '#111' }}>Añadir a inicio</span>
          <span style={{ fontWeight: 800, color: '#0A84FF', padding: '6px 14px', borderRadius: 16, background: `rgba(255,226,168,${0.3 + pulso * 0.6})`, boxShadow: `0 0 0 ${pulso * 4}px rgba(194,84,47,0.35)` }}>Añadir</span>
        </div>
        <div style={{ background: '#fff', borderRadius: 22, padding: 16, display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14 }}>
          <IconoApp tam={78} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#111', borderBottom: '2px solid #E5E5EA', paddingBottom: 6, marginBottom: 6 }}>Rincón 502</div>
            <div style={{ fontSize: 14, color: '#8E8E93' }}>{URL_CORTA}</div>
          </div>
        </div>
        <div style={{ fontSize: 15, color: '#6b6b70', lineHeight: 1.4, padding: '0 6px' }}>Se añadirá un ícono a tu pantalla de inicio para que abras el menú de un toque.</div>
      </div>
      <Toque x={338} y={500} en={54} />
    </div>
  );
};

// ── 8 · el pedido ─────────────────────────────────────────────────────────
export const Pedido: React.FC<{ envia?: number }> = ({ envia = 40 }) => {
  const f = useCurrentFrame();
  const t = f - envia;
  const enviado = t > 8;
  const filas: [string, string, string][] = [
    ['rincon-clasica', 'Rincón Clásica', 'Q52.00'],
    ['limonada-con-menta', 'Limonada con Menta', 'Q18.00'],
  ];
  return (
    <div style={{ position: 'absolute', inset: 0, background: FONDO_MENU, fontFamily: FONT_SANS }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 66, left: 20, fontSize: 28, fontWeight: 800, color: '#17161A', fontFamily: FONT_DISPLAY, letterSpacing: '-0.03em' }}>Tu pedido</div>
      <div style={{ position: 'absolute', top: 66, right: 20, fontSize: 15, fontWeight: 700, color: '#2F7D57', padding: '6px 12px', borderRadius: 14, background: '#E6F6EC' }}>Mesa 4</div>
      {filas.map(([foto, nombre, precio], i) => (
        <div key={foto} style={{ position: 'absolute', top: 128 + i * 120, left: 16, right: 16, height: 104, borderRadius: 22, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', display: 'flex', alignItems: 'center', padding: 12, gap: 14 }}>
          <Img src={staticFile(`una-toma/platos/${foto}.webp`)} style={{ width: 80, height: 80, borderRadius: 16, objectFit: 'cover' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#17161A' }}>{nombre}</div>
            <div style={{ fontSize: 15, color: '#6b6b6b', marginTop: 4 }}>1 × {precio}</div>
          </div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{precio}</div>
        </div>
      ))}
      <div style={{ position: 'absolute', top: 384, left: 20, right: 20, display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 800, color: '#17161A' }}>
        <span>Total</span>
        <span>Q70.00</span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 40,
          height: 66,
          borderRadius: 33,
          background: enviado ? '#2F7D57' : '#3B7A57',
          color: '#fff',
          fontWeight: 800,
          fontSize: 20,
          display: 'grid',
          placeItems: 'center',
          transform: `scale(${1 - limitar(1 - Math.abs(t) / 4) * 0.05})`,
        }}
      >
        {enviado ? '✓  ¡Pedido enviado!' : 'Enviar pedido'}
      </div>
      <Toque x={195} y={770} en={envia} />
    </div>
  );
};

/** La comanda que aparece en la pantalla de la cocina, al lado del teléfono. */
export const Comanda: React.FC<{ aparece: number }> = ({ aparece }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, f - aparece), fps, config: { damping: 12, stiffness: 150, mass: 0.8 } });
  if (f < aparece) return null;
  const parpadeo = 0.5 + 0.5 * Math.sin((f - aparece) / 4);
  return (
    <div
      style={{
        position: 'absolute',
        left: 672,
        top: 1010,
        width: 372,
        borderRadius: 36,
        background: '#17161A',
        padding: '26px 28px 30px',
        fontFamily: FONT_SANS,
        color: '#fff',
        boxShadow: '0 30px 60px rgba(60,15,0,0.45)',
        transform: `translateX(${(1 - s) * -220}px) scale(${0.8 + s * 0.2}) rotate(${(1 - s) * -6 + 2}deg)`,
        opacity: limitar(s * 3),
        transformOrigin: 'left center',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ padding: '7px 16px', borderRadius: 16, background: '#22A06B', fontWeight: 800, fontSize: 20, letterSpacing: '0.04em' }}>NUEVO</div>
        <div style={{ width: 16, height: 16, borderRadius: 16, background: '#FFE2A8', opacity: 0.4 + parpadeo * 0.6 }} />
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 64, letterSpacing: '-0.04em', lineHeight: 1 }}>Mesa 4</div>
      <div style={{ height: 2, background: 'rgba(255,255,255,0.14)', margin: '20px 0' }} />
      {['Rincón Clásica', 'Limonada con Menta'].map((n) => (
        <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 25, fontWeight: 700, marginBottom: 12 }}>
          <span style={{ minWidth: 44, height: 40, borderRadius: 12, background: '#2b2a30', display: 'grid', placeItems: 'center', fontSize: 21 }}>1×</span>
          {n}
        </div>
      ))}
      <div style={{ marginTop: 18, fontSize: 20, color: 'rgba(255,255,255,0.55)', fontWeight: 600 }}>Cocina · hace 1 s</div>
    </div>
  );
};

// ── 9 · cuánto te queda de cada Q100 ──────────────────────────────────────
/** `modo` A: app de delivery (se lleva el 25 %). B: tu propia app (te quedas con todo). */
export const TarjetaComision: React.FC<{ modo: 'A' | 'B'; aparece: number; ancho?: number }> = ({ modo, aparece, ancho = 900 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: Math.max(0, f - aparece), fps, config: { damping: 15, stiffness: 130 } });
  if (f < aparece) return null;
  const A = modo === 'A';
  const corte = suave(limitar((f - aparece - 16) / 14));
  const cuenta = Math.round(mezcla(100, A ? 75 : 100, corte));
  const barra = ancho - 96;
  return (
    <div
      style={{
        width: ancho,
        borderRadius: 44,
        padding: '34px 48px 40px',
        background: A ? '#8F3A1D' : '#FFF9EE',
        color: A ? '#fff' : COLORS.ink,
        fontFamily: FONT_SANS,
        boxShadow: '0 24px 50px rgba(60,15,0,0.35)',
        transform: `translateY(${(1 - s) * 80}px) scale(${0.94 + s * 0.06})`,
        opacity: limitar(s * 2),
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 22 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 46, letterSpacing: '-0.03em' }}>{A ? 'App de delivery' : 'Tu propia app'}</div>
        <div style={{ fontSize: 28, fontWeight: 700, opacity: 0.75 }}>Pedido de Q100</div>
      </div>
      <div style={{ position: 'relative', height: 62, width: barra, borderRadius: 31, background: A ? 'rgba(255,255,255,0.14)' : '#EFE6D6', overflow: 'visible' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: barra * (A ? 0.75 : 1) * Math.max(0.0001, suave(limitar((f - aparece) / 14))), borderRadius: 31, background: A ? COLORS.butter : '#22A06B' }} />
        {A && (
          <div
            style={{
              position: 'absolute',
              left: barra * 0.75 - 4,
              top: 0,
              height: 62,
              width: barra * 0.25 + 4,
              borderRadius: '0 31px 31px 0',
              background: '#E5484D',
              transform: `translate(${corte * 30}px, ${corte * -26}px) rotate(${corte * 7}deg)`,
              opacity: corte > 0 ? 1 - Math.max(0, corte - 0.6) * 1.2 : 0,
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
              fontWeight: 800,
              fontSize: 30,
            }}
          >
            −25 %
          </div>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 26 }}>
        <div style={{ fontSize: 30, fontWeight: 700, opacity: 0.75 }}>{A ? 'Comisión: −Q25' : 'Comisión: Q0'}</div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 24, fontWeight: 700, opacity: 0.7 }}>Te quedan</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 92, letterSpacing: '-0.04em', lineHeight: 1, color: A ? COLORS.butter : '#15803D' }}>Q{cuenta}</div>
        </div>
      </div>
    </div>
  );
};

// ── 8b · a domicilio: mapa con zona de reparto y seguimiento en vivo ──────
const Camion: React.FC<{ c: string }> = ({ c }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 6h11v10H2zM13 9h5l3 3v4h-8" /><circle cx="7" cy="17.5" r="2" fill={c} /><circle cx="17" cy="17.5" r="2" fill={c} />
  </svg>
);

export const Domicilio: React.FC<{ confirma?: number; cambia?: number }> = ({ confirma = 50, cambia = 58 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zona = suave(limitar((f - 4) / 16));
  const caida = spring({ frame: Math.max(0, f - 12), fps, config: { damping: 7, stiffness: 170, mass: 0.7 } });
  const chip = spring({ frame: Math.max(0, f - 26), fps, config: { damping: 15, stiffness: 140 } });
  const t = f - confirma;
  const pulso = 0.5 + 0.5 * Math.sin(f / 4);
  const pasos: [string, string, number][] = [
    ['Recibido', '13:38', cambia + 8],
    ['Aceptado', '13:38', cambia + 16],
    ['En preparación', '13:40', cambia + 24],
    ['En camino', 'El repartidor va hacia ti · 6 min', cambia + 36],
    ['Entregado', '', 9999],
  ];
  const sale = suave(limitar((f - cambia) / 10));
  return (
    <div style={{ position: 'absolute', inset: 0, background: FONDO_MENU, fontFamily: FONT_SANS, overflow: 'hidden' }}>
      <BarraEstado />
      <div style={{ position: 'absolute', top: 66, left: 20, fontSize: 25, fontWeight: 800, color: '#17161A', fontFamily: FONT_DISPLAY, letterSpacing: '-0.03em' }}>¿Dónde te lo llevamos?</div>
      {/* mapa dibujado */}
      <div style={{ position: 'absolute', top: 118, left: 16, right: 16, height: 360, borderRadius: 26, overflow: 'hidden', background: '#E9E5DA' }}>
        <svg width="358" height="360" viewBox="0 0 358 360" style={{ position: 'absolute', inset: 0 }}>
          <rect x="226" y="198" width="104" height="82" rx="14" fill="#CFE3C4" />
          <path d="M-10 250 C80 230 150 270 380 150" stroke="#F2C078" strokeWidth="26" fill="none" strokeLinecap="round" />
          <path d="M-10 250 C80 230 150 270 380 150" stroke="#FFF1D6" strokeWidth="20" fill="none" strokeLinecap="round" />
          {[60, 150, 250].map((x) => <path key={x} d={`M${x} -10 L${x + 26} 370`} stroke="#fff" strokeWidth="12" />)}
          {[70, 170, 300].map((y) => <path key={y} d={`M-10 ${y} L370 ${y - 20}`} stroke="#fff" strokeWidth="10" />)}
        </svg>
        {/* zona de reparto */}
        <div style={{ position: 'absolute', left: 150 - 150 * zona, top: 175 - 150 * zona, width: 300 * zona, height: 300 * zona, borderRadius: 300, background: 'rgba(245,158,11,0.16)', border: '3px dashed rgba(245,158,11,0.9)' }} />
        {/* el restaurante */}
        <div style={{ position: 'absolute', left: 104, top: 205, width: 44, height: 44, borderRadius: 44, overflow: 'hidden', border: '3px solid #fff', boxShadow: '0 4px 10px rgba(0,0,0,0.25)', background: '#FFF7EA' }}>
          <Img src={staticFile('app-propia/icono.png')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
        {/* el pin del cliente */}
        <svg width="46" height="60" viewBox="0 0 46 60" style={{ position: 'absolute', left: 190, top: 100 - (1 - caida) * 130, filter: 'drop-shadow(0 6px 6px rgba(0,0,0,0.3))' }}>
          <path d="M23 2C12 2 3 11 3 22c0 15 20 36 20 36s20-21 20-36C43 11 34 2 23 2z" fill="#2563EB" />
          <circle cx="23" cy="22" r="8" fill="#fff" />
        </svg>
      </div>
      <div style={{ position: 'absolute', top: 494, left: 16, right: 16, height: 46, borderRadius: 23, background: '#E6F6EC', color: '#166534', fontWeight: 800, fontSize: 16, display: 'flex', alignItems: 'center', padding: '0 16px', transform: `scale(${0.9 + chip * 0.1})`, opacity: limitar(chip * 2) }}>
        ✓ Dentro del rango · a 0,9 km
      </div>
      <div style={{ position: 'absolute', top: 556, left: 16, right: 16, height: 54, borderRadius: 16, background: '#fff', display: 'flex', alignItems: 'center', padding: '0 16px', fontSize: 16, color: '#444', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>Portón azul, frente al parque</div>
      <div style={{ position: 'absolute', top: 624, left: 16, right: 16, height: 54, borderRadius: 16, background: '#fff', border: '2px solid #17161A', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', fontSize: 16, fontWeight: 800, color: '#17161A' }}>
        <span>Efectivo contra entrega</span><span style={{ color: '#2F7D57' }}>✓</span>
      </div>
      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 40, height: 62, borderRadius: 31, background: '#17161A', color: '#fff', fontWeight: 800, fontSize: 19, display: 'grid', placeItems: 'center', transform: `scale(${1 - limitar(1 - Math.abs(t) / 4) * 0.05})` }}>Confirmar pedido  ›</div>
      <Toque x={195} y={780} en={confirma} />

      {/* seguimiento en vivo */}
      <div style={{ position: 'absolute', inset: 0, background: FONDO_MENU, transform: `translateY(${(1 - sale) * 844}px)` }}>
        <div style={{ position: 'absolute', top: 66, left: 20, fontSize: 30, fontWeight: 800, color: '#17161A', fontFamily: FONT_DISPLAY, letterSpacing: '-0.03em' }}>Tu pedido</div>
        <div style={{ position: 'absolute', top: 72, right: 20, fontSize: 14, fontWeight: 800, color: '#2F7D57', padding: '6px 12px', borderRadius: 14, background: '#E6F6EC' }}>● En vivo</div>
        <div style={{ position: 'absolute', top: 124, left: 16, right: 16, borderRadius: 26, background: '#fff', padding: '22px 22px 10px', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
          {pasos.map(([nombre, nota, en], i) => {
            const hecho = f >= en && i < 3;
            const activo = f >= en && i === 3;
            const e = suave(limitar((f - en) / 8));
            return (
              <div key={nombre} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 16, height: 92 }}>
                {i < pasos.length - 1 && <div style={{ position: 'absolute', left: 19, top: 60, width: 3, height: 44, background: f >= pasos[i + 1][2] ? '#2F7D57' : '#E3E0D8' }} />}
                <div style={{ position: 'relative', width: 42, height: 42, borderRadius: 42, background: hecho ? '#2F7D57' : activo ? COLORS.coral : '#EFEDE6', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 22, transform: `scale(${activo ? 1 + pulso * 0.06 : 1})`, boxShadow: activo ? `0 0 0 ${6 + pulso * 6}px rgba(194,84,47,0.18)` : 'none' }}>
                  {hecho ? '✓' : activo ? <Camion c="#fff" /> : <span style={{ color: '#B8B4A8' }}>·</span>}
                </div>
                <div>
                  <div style={{ fontSize: activo ? 26 : 20, fontWeight: 800, color: f >= en ? '#17161A' : '#B0ACA0', opacity: 0.55 + e * 0.45 }}>{nombre}</div>
                  {nota && f >= en && <div style={{ fontSize: activo ? 17 : 15, color: activo ? COLORS.coral : '#8a867b', fontWeight: activo ? 700 : 500 }}>{nota}</div>}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, top: 640, height: 76, borderRadius: 22, background: '#17161A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px', fontWeight: 800, fontSize: 17 }}>
          <span>A domicilio · Efectivo</span><span style={{ fontFamily: FONT_DISPLAY, fontSize: 24 }}>Q140.00</span>
        </div>
      </div>
    </div>
  );
};
