import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, COMANDA_NORMAL, COMANDA_VIEWBOX, FONT_DISPLAY, FONT_MONO, FONT_SANS, NOMBRE_D, NOMBRE_VIEWBOX } from "../brand";

export type BackdropTheme = "dark" | "coral" | "cream";
export type VideoFormat = "vertical" | "horizontal" | "square";

export const FormatContext = React.createContext<VideoFormat>("vertical");
export const useFormat = () => React.useContext(FormatContext);

/**
 * Contenedor adaptativo del escenario 2.5D:
 * - vertical (1080×1920): escala 1:1 original.
 * - horizontal (1920×1080): proyecta el escenario 2.5D en la mitad derecha panorámica (x: 860..1850) sin chocar con el titular izquierdo.
 * - square (1080×1080): encuadra el escenario completo debajo del titular para la portada y bucle cuadrado móvil.
 */
export const StageBox: React.FC<{
  children: React.ReactNode;
  horizScale?: number;
  horizOffsetY?: number;
  horizOffsetX?: number;
  squareScale?: number;
  squareOffsetY?: number;
}> = ({
  children,
  horizScale = 0.76,
  horizOffsetY = 0,
  horizOffsetX = 0,
  squareScale = 0.56,
  squareOffsetY = 0,
}) => {
  const format = useFormat();
  if (format === "vertical") {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  if (format === "horizontal") {
    return (
      <div
        style={{
          position: "absolute",
          width: 1080,
          height: 1920,
          left: 785 + horizOffsetX,
          top: -580 + horizOffsetY,
          transform: `scale(${horizScale})`,
          transformOrigin: "540px 1120px",
          pointerEvents: "none",
        }}
      >
        {children}
      </div>
    );
  }
  return (
    <div
      style={{
        position: "absolute",
        width: 1080,
        height: 1920,
        left: 0,
        top: -455 + squareOffsetY,
        transform: `scale(${squareScale})`,
        transformOrigin: "540px 1120px",
        pointerEvents: "none",
      }}
    >
      {children}
    </div>
  );
};

export const AmbientBackdrop: React.FC<{ theme: BackdropTheme; seed?: number }> = ({
  theme,
  seed = 0,
}) => {
  const frame = useCurrentFrame();
  const drift = Math.sin((frame + seed * 30) * 0.018) * 18;
  const drift2 = Math.cos((frame + seed * 15) * 0.015) * 22;

  const palette =
    theme === "dark"
      ? {
          bg: "linear-gradient(165deg, #1B1817 0%, #131110 100%)",
          arc1: "rgba(194, 84, 47, 0.14)",
          arc2: "rgba(255, 255, 255, 0.032)",
        }
      : theme === "coral"
      ? {
          bg: "linear-gradient(165deg, #CA5A34 0%, #B44825 100%)",
          arc1: "rgba(255, 226, 168, 0.10)",
          arc2: "rgba(23, 22, 26, 0.085)",
        }
      : {
          bg: "linear-gradient(170deg, #F6F4F0 0%, #ECE9E2 100%)",
          arc1: "rgba(194, 84, 47, 0.075)",
          arc2: "rgba(23, 22, 26, 0.035)",
        };

  return (
    <AbsoluteFill style={{ background: palette.bg, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          width: 1180,
          height: 1180,
          borderRadius: "50%",
          background: palette.arc1,
          top: -360 + drift,
          right: -340 + drift2,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 1260,
          height: 1260,
          borderRadius: "50%",
          background: palette.arc2,
          bottom: -440 - drift,
          left: -380 - drift2,
        }}
      />
    </AbsoluteFill>
  );
};

export const NicheTopTag: React.FC<{ darkText?: boolean }> = ({ darkText = false }) => {
  const format = useFormat();
  if (format === "horizontal") {
    return (
      <div
        style={{
          position: "absolute",
          top: 96,
          left: 108,
          fontFamily: FONT_SANS,
          fontSize: 23,
          fontWeight: 600,
          letterSpacing: "0.01em",
          color: darkText ? "rgba(23, 22, 26, 0.62)" : "rgba(255, 255, 255, 0.78)",
          zIndex: 50,
        }}
      >
        Restaurantes · cafeterías · comida en línea
      </div>
    );
  }
  return (
    <div
      style={{
        position: "absolute",
        top: format === "square" ? 44 : 82,
        left: 0,
        right: 0,
        textAlign: "center",
        fontFamily: FONT_SANS,
        fontSize: format === "square" ? 23 : 26,
        fontWeight: 600,
        letterSpacing: "0.01em",
        color: darkText ? "rgba(23, 22, 26, 0.62)" : "rgba(255, 255, 255, 0.78)",
        zIndex: 50,
      }}
    >
      Restaurantes · cafeterías · comida en línea
    </div>
  );
};

export interface HeadlineLine {
  words: {
    text: string;
    accent?: boolean;
    underline?: boolean;
  }[];
}

/**
 * Tipografía cinética v3:
 * Revela por LÍNEAS / GOLPES DE SENTIDO perfectamente centrados (nunca deja una preposición
 * suelta como «en» o «y» cargada a la izquierda). Con `instantFirstLine`, la línea 0 ya está
 * 100% nítida desde el fotograma 0 para una primera impresión impecable.
 */
export const KineticHeadline: React.FC<{
  lines: HeadlineLine[];
  startFrame?: number;
  lineStepFrames?: number;
  instantFirstLine?: boolean;
  theme?: BackdropTheme;
  fontSize?: number;
  top?: number;
}> = ({
  lines,
  startFrame = 0,
  lineStepFrames = 11,
  instantFirstLine = false,
  theme = "coral",
  fontSize = 74,
  top = 160,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const format = useFormat();

  const textColor = theme === "cream" ? COLORS.ink : COLORS.white;
  const accentColor =
    theme === "dark"
      ? "#FF8559"
      : theme === "coral"
      ? COLORS.butter
      : COLORS.coral;

  const isHoriz = format === "horizontal" && theme !== "cream";
  const effectiveFontSize =
    format === "horizontal"
      ? Math.round(fontSize * (theme === "cream" ? 0.88 : 0.94))
      : format === "square"
      ? Math.round(fontSize * 0.82)
      : fontSize;

  return (
    <div
      style={
        isHoriz
          ? {
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 96,
              width: 650,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "flex-start",
              gap: 12,
              zIndex: 40,
            }
          : {
              position: "absolute",
              top: format === "square" ? Math.round(top * 0.56) : top,
              left: 60,
              right: 60,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              zIndex: 40,
            }
      }
    >
      {lines.map((line, li) => {
        const isInstant = instantFirstLine && li === 0;
        const appearAt = startFrame + li * lineStepFrames;
        const prog = isInstant
          ? 1
          : spring({
              frame: frame - appearAt,
              fps,
              config: { damping: 14, stiffness: 215, mass: 0.72 },
            });
        const y = isInstant ? 0 : interpolate(prog, [0, 1], [28, 0]);
        const scale = isInstant ? 1 : interpolate(prog, [0, 1], [0.93, 1]);
        const opacity = isInstant
          ? 1
          : interpolate(frame, [appearAt, appearAt + 5], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
        const underlineStart = isInstant ? 2 : appearAt + 5;
        const underlineProg = interpolate(frame, [underlineStart, underlineStart + 13], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

        return (
          <div
            key={li}
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: isHoriz ? "flex-start" : "center",
              columnGap: 17,
              rowGap: 6,
              opacity,
              transform: `translateY(${y}px) scale(${scale})`,
              transformOrigin: isHoriz ? "left center" : "center center",
            }}
          >
            {line.words.map((w, wi) => (
              <span
                key={wi}
                style={{
                  position: "relative",
                  display: "inline-block",
                  fontFamily: FONT_DISPLAY,
                  fontSize: effectiveFontSize,
                  fontWeight: 800,
                  lineHeight: 1.07,
                  letterSpacing: "-0.03em",
                  color: w.accent ? accentColor : textColor,
                  textShadow:
                    theme === "cream"
                      ? "none"
                      : "0 8px 24px rgba(0, 0, 0, 0.18)",
                }}
              >
                {w.text}
                {w.underline && (
                  <svg
                    viewBox="0 0 220 18"
                    preserveAspectRatio="none"
                    style={{
                      position: "absolute",
                      left: -4,
                      right: -4,
                      bottom: -10,
                      width: "calc(100% + 8px)",
                      height: 15,
                      overflow: "visible",
                    }}
                  >
                    <path
                      d="M 4 11 Q 38 2, 74 10 T 146 9 T 216 11"
                      fill="none"
                      stroke={accentColor}
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray="240"
                      strokeDashoffset={240 * (1 - underlineProg)}
                    />
                  </svg>
                )}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
};

export const IPhoneFrame: React.FC<{
  children: React.ReactNode;
  width?: number;
  height?: number;
  screenBg?: string;
  style?: React.CSSProperties;
}> = ({ children, width = 540, height = 1040, screenBg = "#161512", style }) => {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 68,
        padding: 15,
        background: "linear-gradient(145deg, #2E2C29 0%, #141312 52%, #242220 100%)",
        boxShadow:
          "0 44px 90px rgba(0, 0, 0, 0.38), 0 12px 26px rgba(0, 0, 0, 0.22), inset 0 0 0 2.5px rgba(255,255,255,0.14)",
        position: "relative",
        boxSizing: "border-box",
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 54,
          background: screenBg,
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 14,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 30,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: 148,
              height: 36,
              borderRadius: 20,
              background: "#0B0A09",
            }}
          />
        </div>
        {children}
      </div>
    </div>
  );
};

export const ThermalTicket: React.FC<{
  title: string;
  subtitle: string;
  lines: { qty: string; item: string; note?: string; price?: string }[];
  footer: string;
  width?: number;
  style?: React.CSSProperties;
}> = ({ title, subtitle, lines, footer, width = 410, style }) => {
  const teethPath =
    "M0,10 L12,0 L24,10 L36,0 L48,10 L60,0 L72,10 L84,0 L96,10 L108,0 L120,10 L132,0 L144,10 L156,0 L168,10 L180,0 L192,10 L204,0 L216,10 L228,0 L240,10 L252,0 L264,10 L276,0 L288,10 L300,0 L312,10 L324,0 L336,10 L348,0 L360,10 L372,0 L384,10 L396,0 L410,10 L410,12 L0,12 Z";

  return (
    <div
      style={{
        width,
        filter: "drop-shadow(0 28px 42px rgba(0, 0, 0, 0.30))",
        ...style,
      }}
    >
      <svg viewBox="0 0 410 12" style={{ display: "block", width: "100%", height: 12 }}>
        <path d={teethPath} fill="#FAF8F3" />
      </svg>
      <div
        style={{
          background: "#FAF8F3",
          padding: "20px 26px 22px",
          fontFamily: FONT_MONO,
          color: COLORS.ink,
        }}
      >
        <div style={{ textAlign: "center", borderBottom: "2px dashed #D3CDC4", paddingBottom: 12 }}>
          <div style={{ fontSize: 21, fontWeight: 700, letterSpacing: "0.06em" }}>{title}</div>
          <div style={{ fontSize: 15, color: COLORS.inkMuted, marginTop: 4 }}>{subtitle}</div>
        </div>
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          {lines.map((l, i) => (
            <div key={i}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 19, fontWeight: 700 }}>
                <span>
                  {l.qty} {l.item}
                </span>
                {l.price && <span>{l.price}</span>}
              </div>
              {l.note && (
                <div style={{ fontSize: 15, color: COLORS.coral, fontWeight: 700, marginTop: 2 }}>
                  → {l.note}
                </div>
              )}
            </div>
          ))}
        </div>
        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: "2px dashed #D3CDC4",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 16,
            fontWeight: 700,
            color: COLORS.okInk,
          }}
        >
          <span>{footer}</span>
          <span>IMPRESO ✓</span>
        </div>
      </div>
      <svg
        viewBox="0 0 410 12"
        style={{ display: "block", width: "100%", height: 12, transform: "rotate(180deg)" }}
      >
        <path d={teethPath} fill="#FAF8F3" />
      </svg>
    </div>
  );
};

export const LeoginLogoLockup: React.FC<{
  size?: number;
  inkColor?: string;
  markColor?: string;
}> = ({ size = 92, inkColor = COLORS.ink, markColor = COLORS.coral }) => {
  const markW = (size * 100) / 110;
  const wordH = size * 0.82;
  const wordW = wordH * 2.7263;
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: size * 0.24 }}>
      <svg viewBox={COMANDA_VIEWBOX} width={markW} height={size}>
        <path d={COMANDA_NORMAL} fill={markColor} fillRule="evenodd" />
      </svg>
      <svg viewBox={NOMBRE_VIEWBOX} width={wordW} height={wordH} style={{ marginTop: size * 0.06 }}>
        <path d={NOMBRE_D} fill={inkColor} />
      </svg>
    </div>
  );
};
