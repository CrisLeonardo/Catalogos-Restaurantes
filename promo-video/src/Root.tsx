import React from 'react';
import { Composition } from 'remotion';
import { DURACION, PROPS_BASE } from './datos';
import { SoloGancho, VideoLeogin } from './Video';
import { UnaToma } from './una-toma/UnaToma';
import { total as TOTAL } from './una-toma/tiempos-meseros.json';
import { OtraVez } from './otra-vez/OtraVez';
import { T } from './otra-vez/base';
import { UnSoloLugar } from './un-lugar/UnSoloLugar';
import { U } from './un-lugar/guion';
import { LeoginReel } from './presentacion/LeoginReel';
import presentacionTimeline from './presentacion/timeline.json';
import { AppPropia } from './app-propia/AppPropia';
import { totalDe } from './app-propia/base';
import { DUR_GANCHO, PuntosGancho, PuntosGanchos } from './puntos/PuntosGanchos';
import { Puntos, totalPuntos } from './puntos/Puntos';
import { Portada } from './destacados/Portada';

// «Otra vez»: un video por tipo de negocio, en vertical (redes) y horizontal (PC).
const PUBLICOS = ['meseros', 'comedor', 'domicilio'] as const;

// Video principal (gancho A, el recomendado) y sus dos variantes completas,
// más los tres ganchos sueltos de 3 s para pruebas A/B.
export const RemotionRoot: React.FC = () => (
  <>
    {/* «Característica 02 · Puntos» (2026-12-03): gancho 5, dentro de la zona segura de Instagram */}
    <Composition id="Puntos" component={Puntos} durationInFrames={totalPuntos()} fps={30} width={1080} height={1920} defaultProps={{ sinAudio: false }} />
    {/* Portadas de los Destacados de Instagram (2026-12-03) */}
    {(['app', 'lealtad', 'leogin'] as const).map((tipo) => (
      <Composition key={tipo} id={`Portada-${tipo}`} component={Portada} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ tipo }} />
    ))}
    {/* «Puntos» (2026-12-03): seis ganchos para elegir */}
    <Composition id="PuntosGanchos" component={PuntosGanchos} durationInFrames={DUR_GANCHO * 6} fps={30} width={1080} height={1920} />
    {[1, 2, 3, 4, 5, 6].map((n) => (
      <Composition key={n} id={`PuntosGancho-${n}`} component={PuntosGancho} durationInFrames={DUR_GANCHO} fps={30} width={1080} height={1920} defaultProps={{ n }} />
    ))}
    {/* «Tu restaurante, con su propia app» (2026-12-03): menú digital, tres ganchos A/B/C */}
    {(['A', 'B', 'C'] as const).map((v) => (
      <Composition key={v} id={`AppPropia-${v}`} component={AppPropia} durationInFrames={totalDe(v)} fps={30} width={1080} height={1920} defaultProps={{ variante: v, sinAudio: false, conVoz: v === 'A' }} />
    ))}
    <Composition id="AppPropia-A-sin-voz" component={AppPropia} durationInFrames={totalDe('A')} fps={30} width={1080} height={1920} defaultProps={{ variante: 'A' as const, sinAudio: false, conVoz: false }} />
    <Composition id="AppPropia-A-destacados" component={AppPropia} durationInFrames={totalDe('A')} fps={30} width={1080} height={1920} defaultProps={{ variante: 'A' as const, sinAudio: false, conVoz: false, seguro: true }} />
    {PUBLICOS.map((publico) => (
      <React.Fragment key={publico}>
        <Composition id={`OtraVez-${publico}-vertical`} component={OtraVez} durationInFrames={T.fin} fps={30} width={1080} height={1920} defaultProps={{ publico }} />
        <Composition id={`OtraVez-${publico}-horizontal`} component={OtraVez} durationInFrames={T.fin} fps={30} width={1920} height={1080} defaultProps={{ publico }} />
      </React.Fragment>
    ))}
    {/* «Presentación Leogin» (2026-12-02): video principal de portada con voz oficial de marca y versión sin voz */}
    <Composition id="Presentacion-vertical" component={LeoginReel} durationInFrames={presentacionTimeline.totalFrames} fps={30} width={1080} height={1920} defaultProps={{ conVoz: true, format: 'vertical' }} />
    <Composition id="Presentacion-vertical-sin-voz" component={LeoginReel} durationInFrames={presentacionTimeline.totalFrames} fps={30} width={1080} height={1920} defaultProps={{ conVoz: false, format: 'vertical' }} />
    <Composition id="Presentacion-horizontal" component={LeoginReel} durationInFrames={presentacionTimeline.totalFrames} fps={30} width={1920} height={1080} defaultProps={{ conVoz: true, format: 'horizontal' }} />
    <Composition id="Presentacion-horizontal-sin-voz" component={LeoginReel} durationInFrames={presentacionTimeline.totalFrames} fps={30} width={1920} height={1080} defaultProps={{ conVoz: false, format: 'horizontal' }} />
    <Composition id="Presentacion-bucle-16x9" component={LeoginReel} durationInFrames={225} fps={30} width={1920} height={1080} defaultProps={{ conVoz: false, format: 'horizontal', muteAll: true }} />
    <Composition id="Presentacion-bucle-cuadrado" component={LeoginReel} durationInFrames={225} fps={30} width={1080} height={1080} defaultProps={{ conVoz: false, format: 'square', muteAll: true }} />
    {/* «Un solo lugar»: el video general anterior de Leogin */}
    <Composition id="UnSoloLugar-vertical" component={UnSoloLugar} durationInFrames={U.fin} fps={30} width={1080} height={1920} />
    <Composition id="UnSoloLugar-horizontal" component={UnSoloLugar} durationInFrames={U.fin} fps={30} width={1920} height={1080} />
    <Composition id="Leogin-40s-A"component={VideoLeogin} durationInFrames={DURACION} fps={30} width={1080} height={1920}
      defaultProps={{ ...PROPS_BASE, gancho: 'dolor' as const }} />
    <Composition id="Leogin-40s-B" component={VideoLeogin} durationInFrames={DURACION} fps={30} width={1080} height={1920}
      defaultProps={{ ...PROPS_BASE, gancho: 'resultado' as const }} />
    <Composition id="Leogin-40s-C" component={VideoLeogin} durationInFrames={DURACION} fps={30} width={1080} height={1920}
      defaultProps={{ ...PROPS_BASE, gancho: 'cronometro' as const }} />
    <Composition id="Gancho-A-dolor" component={SoloGancho} durationInFrames={90} fps={30} width={1080} height={1920}
      defaultProps={{ ...PROPS_BASE, gancho: 'dolor' as const }} />
    <Composition id="Gancho-B-resultado" component={SoloGancho} durationInFrames={90} fps={30} width={1080} height={1920}
      defaultProps={{ ...PROPS_BASE, gancho: 'resultado' as const }} />
    <Composition id="Gancho-C-cronometro" component={SoloGancho} durationInFrames={90} fps={30} width={1080} height={1920}
      defaultProps={{ ...PROPS_BASE, gancho: 'cronometro' as const }} />
    {/* «Una sola toma» (2026-11-15): tres videos, vertical para redes y horizontal para PC */}
    {(['meseros', 'comedor', 'domicilio'] as const).map((video) => (
      <React.Fragment key={video}>
        <Composition id={`UnaToma-${video}-vertical`} component={UnaToma} durationInFrames={TOTAL} fps={30} width={1080} height={1920}
          defaultProps={{ video, conMusica: true }} />
        <Composition id={`UnaToma-${video}-horizontal`} component={UnaToma} durationInFrames={TOTAL} fps={30} width={1920} height={1080}
          defaultProps={{ video, conMusica: true }} />
      </React.Fragment>
    ))}
  </>
);
