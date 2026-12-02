import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_DISPLAY, FONT_MONO, FONT_SANS } from "../brand";
import { KineticHeadline, StageBox, useFormat } from "../components/Primitives";

/**
 * BEAT 0 v4 (CORAL LEOGIN DESDE EL FRAME 0 · FLUJO DINÁMICO SIN PDF ABURRIDO):
 * «¿Hora pico y tu restaurante vive regado en cuatro lados?»
 * Cuatro tarjetas táctiles grandes e inconfundibles (WhatsApp +14, PDF viejo, Cocina gritando, Llamadas)
 * orbitando alrededor de un aviso de hora pico sobre el mismo fondo Coral Leogin #C2542F.
 * Sale con un whip-slide rápido hacia la izquierda para encadenar con fluidez al Beat 1.
 */
export const SceneHookPdf: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const format = useFormat();

  // Salida fluida tipo whip-slide (en vez de corte seco con fade)
  const whipOut = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const exitX = -whipOut * whipOut * 1180;
  const exitBlur = whipOut * 10;

  // 4 tarjetas grandes: 2 ya presentes y nítidas en frame 0 (primera impresión brutal),
  // y las otras 2 encajan en el primer medio segundo (< 0.55 s)
  const c1 = 1;
  const c2 = 1;
  const c3 = spring({ frame: frame - 5, fps, config: { damping: 12, stiffness: 240 } });
  const c4 = spring({ frame: frame - 12, fps, config: { damping: 12, stiffness: 240 } });
  const rushBlink = Math.floor(frame / 7) % 2 === 0;
  const floatA = Math.sin(frame * 0.08) * 6;
  const floatB = Math.cos(frame * 0.07) * 6;

  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${exitX}px)`,
        filter: exitBlur > 0.2 ? `blur(${exitBlur}px)` : undefined,
      }}
    >
      {/* Pastilla de hora pico sólida oscura sobre coral (alto contraste) */}
      <div
        style={
          format === "horizontal"
            ? { position: "absolute", top: 270, left: 108, zIndex: 45 }
            : {
                position: "absolute",
                top: format === "square" ? 84 : 142,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                zIndex: 45,
              }
        }
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 11,
            background: COLORS.ink,
            color: COLORS.white,
            padding: format === "square" ? "6px 18px" : "9px 22px",
            borderRadius: 999,
            fontFamily: FONT_MONO,
            fontSize: format === "square" ? 16 : 20,
            fontWeight: 700,
            letterSpacing: "0.04em",
            boxShadow: "0 14px 28px rgba(0,0,0,0.24)",
          }}
        >
          <span
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: "#FF5A52",
              opacity: rushBlink ? 1 : 0.3,
            }}
          />
          VIERNES · 8:15 P. M. · HORA PICO
        </div>
      </div>

      {/* Titular sobre coral con acento crema-mantequilla #FFE2A8 (100% coherente con todo el video) */}
      <KineticHeadline
        theme="coral"
        top={format === "square" ? 236 : 214}
        startFrame={0}
        lineStepFrames={18}
        instantFirstLine
        fontSize={68}
        lines={[
          { words: [{ text: "¿Tu" }, { text: "restaurante" }, { text: "vive" }] },
          { words: [{ text: "regado" }, { text: "en" }, { text: "4", accent: true, underline: true }, { text: "lados?", accent: true, underline: true }] },
        ]}
      />

      {/* Escenario 2.5D limpio y escultórico: 4 tarjetas grandes centradas en el punto visual óptimo */}
      <StageBox horizScale={0.92} horizOffsetY={110} horizOffsetX={-10} squareScale={0.86} squareOffsetY={125}>
        <div
          style={{
            position: "absolute",
            top: 495,
            left: 56,
            right: 56,
            height: 920,
            display: "flex",
            flexDirection: "column",
            gap: 32,
            justifyContent: "center",
          }}
        >
          {/* Fila 1: WhatsApp explotando + PDF estático */}
          <div style={{ display: "flex", gap: 24, alignItems: "stretch" }}>
            {/* Tarjeta 1: WhatsApp +14 */}
            <div
              style={{
                flex: 1.15,
                background: COLORS.white,
                color: COLORS.ink,
                borderRadius: 32,
                padding: "28px 28px",
                boxShadow: "0 34px 66px rgba(0, 0, 0, 0.26)",
                transform: `translateY(${floatA}px) rotate(-2.5deg) scale(${c1})`,
                borderTop: `10px solid ${COLORS.waGreen}`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_SANS, fontSize: 18, fontWeight: 800, color: "#15803D" }}>
                  WHATSAPP
                </span>
                <span
                  style={{
                    background: COLORS.dangerSolid,
                    color: COLORS.white,
                    fontFamily: FONT_MONO,
                    fontSize: 19,
                    fontWeight: 800,
                    padding: "4px 14px",
                    borderRadius: 999,
                  }}
                >
                  +14 sin leer
                </span>
              </div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 33, fontWeight: 800, marginTop: 14, lineHeight: 1.12 }}>
                «2 burgers sin cebolla...»
              </div>
              <div
                style={{
                  marginTop: 18,
                  background: COLORS.creamWarm,
                  borderRadius: 16,
                  padding: "12px 16px",
                  fontFamily: FONT_SANS,
                  fontSize: 18,
                  fontWeight: 700,
                  color: COLORS.inkMuted,
                }}
              >
                ▶ Audio de voz · 2:14
              </div>
            </div>

            {/* Tarjeta 2: PDF viejo en QR */}
            <div
              style={{
                flex: 0.85,
                background: COLORS.ink,
                color: COLORS.white,
                borderRadius: 32,
                padding: "28px 24px",
                boxShadow: "0 34px 66px rgba(0, 0, 0, 0.30)",
                transform: `translateY(${-floatB}px) rotate(3deg) scale(${c2})`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 16, color: "#ABA49C", fontWeight: 700 }}>
                  MENU_V3.pdf
                </span>
                <span style={{ color: "#FF8559", fontSize: 22, fontWeight: 900 }}>✕</span>
              </div>
              <div>
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 30, fontWeight: 800, lineHeight: 1.12 }}>
                  PDF en QR
                </div>
                <div style={{ fontFamily: FONT_SANS, fontSize: 18, color: "#C5BEB5", marginTop: 8, lineHeight: 1.3 }}>
                  Solo lectura. Sin pedidos ni precios al día.
                </div>
              </div>
              <div
                style={{
                  background: "#2A2725",
                  color: COLORS.butter,
                  borderRadius: 12,
                  padding: "8px 12px",
                  fontFamily: FONT_MONO,
                  fontSize: 15,
                  fontWeight: 700,
                  textAlign: "center",
                }}
              >
                Zoom infinito...
              </div>
            </div>
          </div>

          {/* Fila 2: Cocina gritando + Llamada/cliente esperando */}
          <div style={{ display: "flex", gap: 24, alignItems: "stretch" }}>
            {/* Tarjeta 3: Cocina gritando */}
            <div
              style={{
                flex: 0.92,
                background: "#FFF4D6",
                color: "#78350F",
                borderRadius: 32,
                padding: "28px 26px",
                boxShadow: "0 34px 66px rgba(0, 0, 0, 0.26)",
                transform: `translateY(${interpolate(c3, [0, 1], [100, 0]) - floatA}px) rotate(2deg) scale(${c3})`,
                border: "3px solid #F59E0B",
              }}
            >
              <div style={{ fontFamily: FONT_SANS, fontSize: 17, fontWeight: 800, color: "#B45309" }}>
                COCINA EN APUROS
              </div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 34, fontWeight: 800, marginTop: 10, lineHeight: 1.1 }}>
                🔥 ¡Falta la Mesa 4!
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 19, fontWeight: 700, marginTop: 10, lineHeight: 1.3 }}>
                ¿Era con cebolla o sin cebolla?
              </div>
            </div>

            {/* Tarjeta 4: Llamadas y demora */}
            <div
              style={{
                flex: 1.08,
                background: COLORS.white,
                color: COLORS.ink,
                borderRadius: 32,
                padding: "28px 28px",
                boxShadow: "0 34px 66px rgba(0, 0, 0, 0.26)",
                transform: `translateY(${interpolate(c4, [0, 1], [100, 0]) + floatB}px) rotate(-2deg) scale(${c4})`,
                borderTop: `10px solid ${COLORS.dangerSolid}`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_SANS, fontSize: 18, fontWeight: 800, color: COLORS.dangerInk }}>
                  📞 3 LLAMADAS
                </span>
                <span
                  style={{
                    background: COLORS.dangerBg,
                    color: COLORS.dangerInk,
                    fontFamily: FONT_MONO,
                    fontSize: 17,
                    fontWeight: 800,
                    padding: "4px 12px",
                    borderRadius: 999,
                  }}
                >
                  ⏱️ 42 min
                </span>
              </div>
              <div style={{ fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 800, marginTop: 12, lineHeight: 1.12 }}>
                «¿Sí salió mi pedido?»
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 18, color: COLORS.inkMuted, fontWeight: 700, marginTop: 10 }}>
                Mesa 6 pide la cuenta otra vez...
              </div>
            </div>
          </div>
        </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 1 v4 (ENTRADA WHIP-SLIDE CONTINUA SOBRE EL MISMO CORAL):
 * «Chats de WhatsApp, audios eternos y comandas en papel que se pierden.»
 * La comanda real en papel entra en grande con rebote táctil, rodeada de 2 alertas rápidas.
 */
export const ScenePainChaos: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const whipIn = spring({ frame, fps, config: { damping: 14, stiffness: 190 } });
  const whipOut = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const slideX = interpolate(whipIn, [0, 1], [340, 0]) - whipOut * whipOut * 1180;
  const blur = interpolate(whipIn, [0, 0.85, 1], [10, 0, 0]) + whipOut * 10;

  const stampPop = spring({ frame: frame - 18, fps, config: { damping: 10, stiffness: 260 } });
  const dmPop = spring({ frame: frame - 10, fps, config: { damping: 13, stiffness: 210 } });
  const slamShake = frame >= 18 && frame < 26 ? Math.sin(frame * 3.4) * 7 : 0;

  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${slideX}px) translateY(${slamShake}px)`,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
      }}
    >
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={11}
        fontSize={70}
        lines={[
          { words: [{ text: "Chats," }, { text: "audios" }, { text: "y" }, { text: "papel" }] },
          { words: [{ text: "que" }, { text: "se" }, { text: "pierden.", accent: true, underline: true }] },
        ]}
      />

      <StageBox horizScale={0.82} horizOffsetY={40}>
        {/* Alerta de cliente cancelando arriba de la comanda */}
        <div
          style={{
            position: "absolute",
            top: 470,
            left: 82,
            right: 82,
            background: COLORS.white,
            color: COLORS.ink,
            borderRadius: 26,
            padding: "22px 28px",
            boxShadow: "0 28px 54px rgba(0, 0, 0, 0.28)",
            borderLeft: `10px solid ${COLORS.dangerSolid}`,
            transform: `translateY(${interpolate(dmPop, [0, 1], [60, 0])}px) rotate(-1.8deg) scale(${dmPop})`,
            zIndex: 18,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: FONT_SANS, fontSize: 18, fontWeight: 800, color: COLORS.dangerInk }}>
              WhatsApp · 8:29 p. m.
            </span>
            <span
              style={{
                background: COLORS.dangerBg,
                color: COLORS.dangerInk,
                fontFamily: FONT_SANS,
                fontSize: 15,
                fontWeight: 800,
                padding: "5px 14px",
                borderRadius: 999,
              }}
            >
              Pedido cancelado
            </span>
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 25, fontWeight: 700, marginTop: 8 }}>
            «Ya pasó casi una hora, mejor cancele mi pedido 😡»
          </div>
        </div>

        {/* Comanda física real (PNG transparente) protagonista al centro */}
        <div
          style={{
            position: "absolute",
            top: 735,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            zIndex: 25,
          }}
        >
          <div
            style={{
              position: "relative",
              transform: `rotate(${-6 + Math.sin(frame * 0.08) * 1.5}deg)`,
              filter: "drop-shadow(0 46px 68px rgba(0, 0, 0, 0.42))",
            }}
          >
            <Img
              src={staticFile("presentacion/assets/comanda_papel.png")}
              style={{ width: 585, height: "auto", display: "block" }}
            />
            <div
              style={{
                position: "absolute",
                top: 98,
                right: -115,
                background: COLORS.ink,
                color: COLORS.butter,
                borderRadius: 20,
                padding: "16px 26px",
                fontFamily: FONT_DISPLAY,
                fontSize: 29,
                fontWeight: 800,
                boxShadow: "0 24px 48px rgba(0, 0, 0, 0.42)",
                transform: `scale(${stampPop}) rotate(11deg)`,
                border: `3.5px solid ${COLORS.butter}`,
              }}
            >
              ¡COMANDA PERDIDA!
            </div>
          </div>
        </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 2 v4 (WHIP-SLIDE HACIA EL CUADERNO EN QUETZALES SOBRE CORAL):
 * «¡Y al cerrar, la caja en cuaderno nunca cuadra!»
 * Al terminar, se barre limpiamente hacia abajo-izquierda dejando paso en el mismo coral a Leogin.
 */
export const ScenePainCash: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const whipIn = spring({ frame, fps, config: { damping: 14, stiffness: 190 } });
  const whipOut = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const slideX = interpolate(whipIn, [0, 1], [340, 0]) - whipOut * whipOut * 1180;
  const blur = interpolate(whipIn, [0, 0.85, 1], [10, 0, 0]) + whipOut * 10;

  const note1 = spring({ frame: frame - 8, fps, config: { damping: 12, stiffness: 220 } });
  const note2 = spring({ frame: frame - 15, fps, config: { damping: 12, stiffness: 220 } });
  const pillIn = spring({ frame: frame - 22, fps, config: { damping: 11, stiffness: 230 } });
  const shake = frame > 24 && frame < 44 ? Math.sin(frame * 2.0) * 6 : 0;

  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${slideX}px)`,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
      }}
    >
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={10}
        fontSize={74}
        lines={[
          { words: [{ text: "Y" }, { text: "al" }, { text: "cerrar," }] },
          { words: [{ text: "la" }, { text: "caja" }, { text: "en" }, { text: "cuaderno" }] },
          { words: [{ text: "nunca", accent: true, underline: true }, { text: "cuadra.", accent: true, underline: true }] },
        ]}
      />

      <StageBox horizScale={0.88} horizOffsetY={10}>
        <div
          style={{
            position: "absolute",
            top: 635,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
            perspective: 1400,
          }}
        >
          <div
            style={{
              position: "relative",
              transform: `rotateX(5deg) rotateZ(-2.2deg)`,
              filter: "drop-shadow(0 46px 70px rgba(0, 0, 0, 0.42))",
            }}
          >
            <Img
              src={staticFile("presentacion/assets/cuaderno_caja.png")}
              style={{ width: 910, height: "auto", display: "block" }}
            />

            <div
              style={{
                position: "absolute",
                top: -54,
                left: 24,
                background: "#FFF4D6",
                color: "#78350F",
                borderRadius: 18,
                padding: "14px 22px",
                fontFamily: FONT_SANS,
                fontSize: 21,
                fontWeight: 800,
                boxShadow: "0 22px 42px rgba(0,0,0,0.34)",
                transform: `scale(${note1}) rotate(-6deg)`,
                border: "2.5px solid #F59E0B",
              }}
            >
              ❓ ¿Quién cobró la Mesa 3?
            </div>

            <div
              style={{
                position: "absolute",
                top: -42,
                right: 36,
                background: COLORS.white,
                color: COLORS.dangerInk,
                borderRadius: 18,
                padding: "14px 22px",
                fontFamily: FONT_SANS,
                fontSize: 20,
                fontWeight: 800,
                boxShadow: "0 22px 42px rgba(0,0,0,0.34)",
                transform: `scale(${note2}) rotate(5deg)`,
                border: "2.5px solid #EF4444",
              }}
            >
              ✕ Transferencia sin anotar
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 225,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              background: COLORS.ink,
              color: COLORS.white,
              borderRadius: 28,
              padding: "22px 38px",
              boxShadow: "0 28px 56px rgba(0, 0, 0, 0.36)",
              transform: `scale(${pillIn}) translateX(${shake}px)`,
              display: "flex",
              alignItems: "center",
              gap: 18,
              border: "2.5px solid rgba(255,255,255,0.16)",
            }}
          >
            <span style={{ fontFamily: FONT_MONO, fontSize: 42, fontWeight: 800, color: "#FF7B72" }}>
              −Q65.00
            </span>
            <span style={{ fontFamily: FONT_SANS, fontSize: 26, fontWeight: 700, opacity: 0.96 }}>
              Sin cuadrar · ¿Dónde se fue?
            </span>
          </div>
        </div>
      </StageBox>
    </AbsoluteFill>
  );
};
