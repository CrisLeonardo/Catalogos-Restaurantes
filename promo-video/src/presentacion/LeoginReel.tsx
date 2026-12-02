import React from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Audio } from "@remotion/media";
import timeline from "./timeline.json";
import { AmbientBackdrop, BackdropTheme, FormatContext, NicheTopTag, VideoFormat } from "./components/Primitives";
import { SceneHookPdf, ScenePainCash, ScenePainChaos } from "./scenes/ActoDolor";
import {
  SceneChannelsMenu,
  SceneControlOffline,
  SceneLoyaltyGrowth,
  SceneTurnLeogin,
  SceneWaiterKitchen,
  SceneZeroCommission,
} from "./scenes/ActoLeogin";
import { SceneClosingCta } from "./scenes/ActoCierre";

export type LeoginReelProps = {
  conVoz?: boolean;
  format?: VideoFormat;
  muteAll?: boolean;
};

const getBeat = (id: string) => {
  const b = timeline.beats.find((x) => x.id === id);
  if (!b) throw new Error(`Missing beat ${id}`);
  return b;
};

export const LeoginReel: React.FC<LeoginReelProps> = ({
  conVoz = true,
  format = "vertical",
  muteAll = false,
}) => {
  const frame = useCurrentFrame();

  const b0 = getBeat("hook_pdf");
  const b1 = getBeat("pain_chaos");
  const b2 = getBeat("pain_cash");
  const b3 = getBeat("turn_leogin");
  const b4 = getBeat("channels_menu");
  const b5 = getBeat("waiter_kitchen");
  const b6 = getBeat("control_offline");
  const b7 = getBeat("loyalty_growth");
  const b8 = getBeat("zero_commission");
  const b9 = getBeat("closing_cta");

  const theme: BackdropTheme =
    frame < b3.startFrame ? "dark" : frame < b9.startFrame ? "coral" : "cream";

  const wipeTurn = interpolate(frame, [b3.startFrame - 2, b3.startFrame + 14], [0, 140], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const wipeCta = interpolate(frame, [b9.startFrame - 2, b9.startFrame + 12], [0, 140], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <FormatContext.Provider value={format}>
      <AbsoluteFill>
        {!muteAll && (
          <Audio
            src={staticFile(conVoz ? "presentacion/audio/master_con_voz.mp3" : "presentacion/audio/master_sin_voz.mp3")}
          />
        )}

        {frame < b3.startFrame + 15 && <AmbientBackdrop theme="dark" seed={1} />}
        {frame >= b3.startFrame - 2 && frame < b9.startFrame + 14 && (
          <AbsoluteFill
            style={{
              clipPath:
                frame < b3.startFrame + 14
                  ? `circle(${wipeTurn}% at 50% 60%)`
                  : undefined,
            }}
          >
            <AmbientBackdrop theme="coral" seed={2} />
          </AbsoluteFill>
        )}
        {frame >= b9.startFrame - 2 && (
          <AbsoluteFill
            style={{
              clipPath:
                frame < b9.startFrame + 12
                  ? `circle(${wipeCta}% at 50% 50%)`
                  : undefined,
            }}
          >
            <AmbientBackdrop theme="cream" seed={3} />
          </AbsoluteFill>
        )}

        {/* En cierre 16:9 centramos la etiqueta superior para simetría total */}
        <FormatContext.Provider value={theme === "cream" && format === "horizontal" ? "vertical" : format}>
          <NicheTopTag darkText={theme === "cream"} />
        </FormatContext.Provider>

        <Sequence durationInFrames={b0.endFrame}>
          <SceneHookPdf durationInFrames={b0.endFrame} />
        </Sequence>

        <Sequence from={b1.startFrame} durationInFrames={b1.endFrame - b1.startFrame}>
          <ScenePainChaos durationInFrames={b1.endFrame - b1.startFrame} />
        </Sequence>

        <Sequence from={b2.startFrame} durationInFrames={b2.endFrame - b2.startFrame}>
          <ScenePainCash durationInFrames={b2.endFrame - b2.startFrame} />
        </Sequence>

        <Sequence from={b3.startFrame} durationInFrames={b3.endFrame - b3.startFrame}>
          <SceneTurnLeogin durationInFrames={b3.endFrame - b3.startFrame} />
        </Sequence>

        <Sequence from={b4.startFrame} durationInFrames={b4.endFrame - b4.startFrame}>
          <SceneChannelsMenu durationInFrames={b4.endFrame - b4.startFrame} />
        </Sequence>

        <Sequence from={b5.startFrame} durationInFrames={b5.endFrame - b5.startFrame}>
          <SceneWaiterKitchen durationInFrames={b5.endFrame - b5.startFrame} />
        </Sequence>

        <Sequence from={b6.startFrame} durationInFrames={b6.endFrame - b6.startFrame}>
          <SceneControlOffline durationInFrames={b6.endFrame - b6.startFrame} />
        </Sequence>

        <Sequence from={b7.startFrame} durationInFrames={b7.endFrame - b7.startFrame}>
          <SceneLoyaltyGrowth durationInFrames={b7.endFrame - b7.startFrame} />
        </Sequence>

        <Sequence from={b8.startFrame} durationInFrames={b8.endFrame - b8.startFrame}>
          <SceneZeroCommission durationInFrames={b8.endFrame - b8.startFrame} />
        </Sequence>

        <Sequence from={b9.startFrame} durationInFrames={timeline.totalFrames - b9.startFrame}>
          <SceneClosingCta />
        </Sequence>
      </AbsoluteFill>
    </FormatContext.Provider>
  );
};
