import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_DISPLAY, FONT_MONO, FONT_SANS } from "../brand";
import { KineticHeadline, LeoginLogoLockup, useFormat } from "../components/Primitives";

export const SceneClosingCta: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const format = useFormat();
  const isHoriz = format === "horizontal";

  const logoIn = spring({ frame: frame - 18, fps, config: { damping: 13, stiffness: 160 } });
  const barIn = spring({ frame: frame - 36, fps, config: { damping: 14, stiffness: 175 } });

  const fullUrl = "distleogin.com";
  const typedCount = Math.floor(
    interpolate(frame, [46, 84], [0, fullUrl.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const shownUrl = fullUrl.slice(0, typedCount);
  const showCursor = frame >= 44 && frame < 94 && Math.floor(frame / 6) % 2 === 0;

  const clicked = frame >= 92;
  const clickScale =
    frame >= 88 && frame < 94
      ? interpolate(frame, [88, 91, 94], [1, 0.86, 1.06], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
      : spring({ frame: frame - 92, fps, config: { damping: 12, stiffness: 220 } }) * 0.06 + 0.94;

  const offerIn = spring({ frame: frame - 96, fps, config: { damping: 14, stiffness: 175 } });

  return (
    <AbsoluteFill>
      <KineticHeadline
        theme="cream"
        top={isHoriz ? 132 : 230}
        startFrame={2}
        lineStepFrames={12}
        fontSize={isHoriz ? 78 : 88}
        lines={[
          { words: [{ text: "Tu" }, { text: "restaurante," }] },
          {
            words: [
              { text: "bajo", accent: true, underline: true },
              { text: "control.", accent: true, underline: true },
            ],
          },
        ]}
      />

      <div
        style={{
          position: "absolute",
          top: isHoriz ? 415 : 720,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          transform: `translateY(${interpolate(logoIn, [0, 1], [50, 0])}px) scale(${interpolate(logoIn, [0, 1], [0.86, 1])})`,
          opacity: logoIn,
        }}
      >
        <LeoginLogoLockup size={isHoriz ? 96 : 116} inkColor={COLORS.ink} markColor={COLORS.coral} />
      </div>

      <div
        style={{
          position: "absolute",
          top: isHoriz ? 575 : 980,
          left: isHoriz ? 520 : 92,
          right: isHoriz ? 520 : 92,
          transform: `translateY(${interpolate(barIn, [0, 1], [60, 0])}px) scale(${barIn})`,
          opacity: barIn,
        }}
      >
        <div
          style={{
            background: COLORS.white,
            borderRadius: 999,
            padding: isHoriz ? "14px 16px 14px 36px" : "18px 20px 18px 40px",
            border: `2.5px solid ${clicked ? COLORS.okSolid : COLORS.border}`,
            boxShadow: "0 28px 60px rgba(23, 22, 26, 0.12), 0 6px 16px rgba(23, 22, 26, 0.05)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <rect x="5" y="11" width="14" height="10" rx="3" stroke={COLORS.inkMuted} strokeWidth="2.2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke={COLORS.inkMuted} strokeWidth="2.2" strokeLinecap="round" />
            </svg>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: isHoriz ? 34 : 38,
                fontWeight: 700,
                color: COLORS.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {shownUrl}
              {showCursor && <span style={{ color: COLORS.coral, marginLeft: 2 }}>|</span>}
            </span>
          </div>

          <div
            style={{
              width: isHoriz ? 72 : 82,
              height: isHoriz ? 72 : 82,
              borderRadius: "50%",
              background: clicked ? COLORS.okSolid : COLORS.coral,
              color: COLORS.white,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT_SANS,
              fontSize: isHoriz ? 36 : 40,
              fontWeight: 800,
              transform: `scale(${clicked ? clickScale : 1})`,
              boxShadow: clicked
                ? "0 12px 26px rgba(34, 160, 107, 0.35)"
                : "0 12px 26px rgba(194, 84, 47, 0.34)",
            }}
          >
            {clicked ? "✓" : "→"}
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: isHoriz ? 745 : 1215,
          left: 72,
          right: 72,
          textAlign: "center",
          transform: `translateY(${interpolate(offerIn, [0, 1], [30, 0])}px)`,
          opacity: offerIn,
        }}
      >
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: isHoriz ? 42 : 48,
            fontWeight: 800,
            color: COLORS.ink,
            letterSpacing: "-0.025em",
          }}
        >
          Pruébalo <span style={{ color: COLORS.coral }}>14 días gratis.</span>
        </div>
        <div
          style={{
            marginTop: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            background: COLORS.white,
            border: `1.5px solid ${COLORS.border}`,
            borderRadius: 999,
            padding: "12px 26px",
            fontFamily: FONT_SANS,
            fontSize: isHoriz ? 21 : 24,
            fontWeight: 700,
            color: COLORS.inkMuted,
          }}
        >
          <span>Sin tarjeta</span>
          <span>·</span>
          <span>Carta QR gratis para siempre</span>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: isHoriz ? 44 : 108,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONT_SANS,
          fontSize: isHoriz ? 20 : 23,
          fontWeight: 600,
          color: "rgba(23, 22, 26, 0.50)",
          opacity: offerIn,
        }}
      >
        Hecho para restaurantes en Guatemala · Sin comisiones
      </div>
    </AbsoluteFill>
  );
};
