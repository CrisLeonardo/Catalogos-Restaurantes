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

// «Otra vez»: un video por tipo de negocio, en vertical (redes) y horizontal (PC).
const PUBLICOS = ['meseros', 'comedor', 'domicilio'] as const;

// Video principal (gancho A, el recomendado) y sus dos variantes completas,
// más los tres ganchos sueltos de 3 s para pruebas A/B.
export const RemotionRoot: React.FC = () => (
  <>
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
