import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_DISPLAY, FONT_MONO, FONT_SANS } from "../brand";
import { IPhoneFrame, KineticHeadline, StageBox, useFormat } from "../components/Primitives";

/**
 * BEAT 0 v3 (FOTOGRAMA 0 IMPECABLE):
 * Desde el milisegundo 0 la escena YA está viva, nítida y potente (titular principal visible,
 * franja de hora pico activa, teléfono nítido y primeras alertas presentes), y las demás alertas
 * estallan en los primeros 0.25–0.85 s para enganchar en menos de 1 segundo.
 */
export const SceneHookPdf: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const format = useFormat();

  const exit = interpolate(frame, [durationInFrames - 8, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Sacudidas breves en el primer segundo al estallar el caos
  const jolt1 = frame >= 8 && frame < 16 ? Math.sin(frame * 3.0) * 6 : 0;
  const jolt2 = frame >= 22 && frame < 30 ? Math.sin(frame * 3.2) * 7 : 0;
  const shakeX = jolt1 + jolt2;

  const pdfZoom = interpolate(frame, [0, 28, 56, 84], [1.18, 1.58, 1.26, 1.68], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pdfPanX = interpolate(frame, [0, 28, 56, 84], [-18, -56, 36, -32], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const rushBlink = Math.floor(frame / 7) % 2 === 0;
  // Alertas ultra rápidas: la 1 ya está en frame 0, las otras entran en frames 6, 14 y 22 (< 0.75s)
  const alert1 = 1;
  const alert2 = spring({ frame: frame - 5, fps, config: { damping: 11, stiffness: 250 } });
  const alert3 = spring({ frame: frame - 13, fps, config: { damping: 11, stiffness: 250 } });
  const alert4 = spring({ frame: frame - 21, fps, config: { damping: 11, stiffness: 250 } });

  return (
    <AbsoluteFill style={{ transform: `translateX(${shakeX}px)`, opacity: 1 - exit }}>
      {/* Franja de urgencia visible desde el frame 0 */}
      <div
        style={
          format === "horizontal"
            ? {
                position: "absolute",
                top: 295,
                left: 108,
                zIndex: 45,
              }
            : {
                position: "absolute",
                top: format === "square" ? 86 : 142,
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
            gap: 12,
            background: "#3B1816",
            border: "2px solid #EF4444",
            color: "#FCA5A5",
            padding: format === "square" ? "5px 16px" : "8px 22px",
            borderRadius: 999,
            fontFamily: FONT_MONO,
            fontSize: format === "square" ? 16 : 20,
            fontWeight: 700,
            letterSpacing: "0.04em",
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              background: "#EF4444",
              opacity: rushBlink ? 1 : 0.28,
            }}
          />
          VIERNES · 8:15 P. M. · HORA PICO
        </div>
      </div>

      {/* Primera línea visible al 100% desde el frame 0 (primera imagen perfecta) */}
      <KineticHeadline
        theme="dark"
        top={format === "square" ? 245 : 212}
        startFrame={0}
        lineStepFrames={26}
        instantFirstLine
        fontSize={68}
        lines={[
          { words: [{ text: "¿Hora" }, { text: "pico" }, { text: "y" }, { text: "todo" }, { text: "es" }, { text: "un", accent: true }, { text: "caos?", accent: true, underline: true }] },
          { words: [{ text: "Un" }, { text: "PDF" }, { text: "en" }, { text: "un" }, { text: "QR" }, { text: "no" }, { text: "basta." }] },
        ]}
      />

      {/* Escenario nítido desde el frame 0 */}
      <StageBox>
      <div
        style={{
          position: "absolute",
          top: 560,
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
            transform: `rotateY(-5deg) rotateZ(-2deg)`,
          }}
        >
          <IPhoneFrame width={490} height={940} screenBg="#2B2927">
            <div
              style={{
                padding: "62px 22px 14px",
                background: "#1E1D1B",
                color: "#ABA59C",
                fontFamily: FONT_MONO,
                fontSize: 15,
                display: "flex",
                justifyContent: "space-between",
                borderBottom: "1px solid #35322F",
              }}
            >
              <span>MENU_FINAL_V4.pdf</span>
              <span>1 / 6</span>
            </div>

            <div style={{ height: 820, overflow: "hidden", position: "relative", background: "#3A3734" }}>
              <div
                style={{
                  margin: "28px 24px",
                  background: "#F5F2EB",
                  color: "#433F3A",
                  borderRadius: 6,
                  padding: "22px 18px",
                  boxShadow: "0 14px 30px rgba(0,0,0,0.35)",
                  transform: `scale(${pdfZoom}) translateX(${pdfPanX}px)`,
                  transformOrigin: "center 35%",
                  fontFamily: FONT_SANS,
                }}
              >
                <div style={{ textAlign: "center", fontWeight: 800, fontSize: 14, letterSpacing: "0.14em", borderBottom: "1.5px solid #C8C1B6", paddingBottom: 8 }}>
                  MENÚ DE COMIDAS 2023
                </div>
                {[
                  ["Hamburguesa clásica", "Q48"],
                  ["Hamburguesa doble queso", "Q62"],
                  ["Pizza margarita 12\"", "Q70"],
                  ["Pasta alfredo pollo", "Q60"],
                  ["Panini artesanal pesto", "Q45"],
                  ["Limonada natural vaso", "Q15"],
                  ["Volcán chocolate tibia", "Q28"],
                  ["Papas con cheddar", "Q32"],
                ].map(([n, p], idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 12,
                      padding: "8px 0",
                      borderBottom: "1px dotted #D7D1C7",
                      opacity: 0.78,
                    }}
                  >
                    <span>{n}</span>
                    <span style={{ fontFamily: FONT_MONO }}>{p}</span>
                  </div>
                ))}
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: 34,
                  left: "50%",
                  transform: "translateX(-50%)",
                  background: "#17161A",
                  color: "#FFFFFF",
                  padding: "10px 20px",
                  borderRadius: 999,
                  fontFamily: FONT_MONO,
                  fontSize: 15,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                Zoom {Math.round(pdfZoom * 100)}% · Solo lectura
              </div>
            </div>
          </IPhoneFrame>

          {/* Alerta 1 (presente desde frame 0) */}
          <div
            style={{
              position: "absolute",
              top: 64,
              left: -215,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 22,
              padding: "16px 22px",
              boxShadow: "0 26px 50px rgba(0,0,0,0.48)",
              transform: `scale(${alert1}) rotate(-7deg)`,
              borderLeft: "8px solid #EF4444",
              width: 340,
            }}
          >
            <div style={{ fontFamily: FONT_SANS, fontSize: 15, fontWeight: 800, color: "#DC2626" }}>
              📞 3 LLAMADAS EN ESPERA
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 800, marginTop: 3 }}>
              «¿Sí apuntó mi pedido?»
            </div>
          </div>

          {/* Alerta 2 */}
          <div
            style={{
              position: "absolute",
              top: 230,
              right: -210,
              background: "#111827",
              color: COLORS.white,
              borderRadius: 24,
              padding: "16px 22px",
              boxShadow: "0 28px 56px rgba(0,0,0,0.52)",
              transform: `scale(${alert2}) rotate(6deg)`,
              border: "2px solid #25D366",
              width: 330,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONT_SANS, fontSize: 16, fontWeight: 800, color: "#4ADE80" }}>WhatsApp</span>
              <span style={{ background: "#EF4444", color: "#FFF", fontFamily: FONT_MONO, fontSize: 16, fontWeight: 800, padding: "2px 10px", borderRadius: 999 }}>
                +14
              </span>
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 19, fontWeight: 700, marginTop: 6 }}>
              Mensajes y audios sin leer
            </div>
          </div>

          {/* Alerta 3 */}
          <div
            style={{
              position: "absolute",
              top: 520,
              left: -215,
              background: "#FEF3C7",
              color: "#92400E",
              borderRadius: 22,
              padding: "18px 22px",
              boxShadow: "0 26px 50px rgba(0,0,0,0.48)",
              transform: `scale(${alert3}) rotate(-5deg)`,
              border: "2.5px solid #F59E0B",
              width: 345,
            }}
          >
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 25, fontWeight: 800 }}>
              🔥 ¡FALTA MESA 4!
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 16, fontWeight: 700, marginTop: 3 }}>
              ¿Era con cebolla o sin cebolla?
            </div>
          </div>

          {/* Alerta 4 */}
          <div
            style={{
              position: "absolute",
              bottom: 112,
              right: -200,
              background: COLORS.dangerSolid,
              color: COLORS.white,
              borderRadius: 22,
              padding: "16px 24px",
              boxShadow: "0 28px 54px rgba(229, 62, 62, 0.45)",
              transform: `scale(${alert4}) rotate(5deg)`,
            }}
          >
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 800 }}>
              ⏱️ 42 min esperando
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 16, fontWeight: 700, opacity: 0.92 }}>
              Mesa 6 pide la cuenta otra vez
            </div>
          </div>
        </div>
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};

export const ScenePainChaos: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const exit = interpolate(frame, [durationInFrames - 8, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const c1 = spring({ frame: frame - 1, fps, config: { damping: 12, stiffness: 240 } });
  const c2 = spring({ frame: frame - 7, fps, config: { damping: 12, stiffness: 240 } });
  const c3 = spring({ frame: frame - 13, fps, config: { damping: 12, stiffness: 240 } });
  const c4 = spring({ frame: frame - 19, fps, config: { damping: 12, stiffness: 240 } });
  const slipIn = spring({ frame: frame - 24, fps, config: { damping: 11, stiffness: 185 } });
  const shoutIn = spring({ frame: frame - 34, fps, config: { damping: 11, stiffness: 240 } });

  const slipBlur = interpolate(slipIn, [0, 0.85, 1], [10, 0, 0]);
  const slamShake = frame >= 26 && frame < 35 ? Math.sin(frame * 3.4) * 8 : 0;

  return (
    <AbsoluteFill style={{ opacity: 1 - exit, transform: `translateY(${slamShake}px)` }}>
      <KineticHeadline
        theme="dark"
        startFrame={1}
        lineStepFrames={12}
        fontSize={72}
        lines={[
          { words: [{ text: "Chats," }, { text: "audios" }, { text: "y" }, { text: "comandas" }] },
          { words: [{ text: "que" }, { text: "se" }, { text: "pierden.", accent: true, underline: true }] },
        ]}
      />

      <StageBox>
      <div
        style={{
          position: "absolute",
          top: 455,
          left: 58,
          right: 58,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          zIndex: 12,
        }}
      >
        {[
          {
            prog: c1,
            tag: "WhatsApp · +9 sin leer",
            tagColor: "#15803D",
            border: COLORS.waGreen,
            msg: "Hola! 2 burgers una sin cebolla y otra doble queso porfa",
            badge: "Urgente",
            rot: -2.4,
            xOff: -10,
          },
          {
            prog: c2,
            tag: "Nota de voz · 2:14",
            tagColor: "#15803D",
            border: COLORS.waGreen,
            msg: "▶ ılılıllıılıllı  «Mejor cámbielo a otra dirección...»",
            badge: "Sin oír",
            rot: 2.0,
            xOff: 14,
          },
          {
            prog: c3,
            tag: "Instagram DM · hace 28 min",
            tagColor: "#BE185D",
            border: "#EC4899",
            msg: "Hola ¿sí tienen servicio a domicilio hoy? 😕",
            badge: "Perdido",
            rot: -1.6,
            xOff: -8,
          },
          {
            prog: c4,
            tag: "Cliente molesto · 8:29 p. m.",
            tagColor: "#B91C1C",
            border: "#EF4444",
            msg: "Ya pasó casi una hora, mejor cancele mi pedido 😡",
            badge: "Cancelado",
            rot: 1.8,
            xOff: 10,
          },
        ].map((b, i) => (
          <div
            key={i}
            style={{
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 24,
              padding: "17px 24px",
              boxShadow: "0 24px 48px rgba(0, 0, 0, 0.44)",
              transform: `translateX(${b.xOff}px) translateY(${interpolate(b.prog, [0, 1], [65, 0])}px) scale(${interpolate(b.prog, [0, 1], [0.88, 1])}) rotate(${b.rot}deg)`,
              opacity: b.prog,
              borderLeft: `9px solid ${b.border}`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONT_SANS, fontSize: 17, fontWeight: 800, color: b.tagColor }}>
                {b.tag}
              </span>
              <span
                style={{
                  background: COLORS.dangerBg,
                  color: COLORS.dangerInk,
                  fontFamily: FONT_SANS,
                  fontSize: 14,
                  fontWeight: 800,
                  padding: "4px 12px",
                  borderRadius: 999,
                }}
              >
                {b.badge}
              </span>
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 22, fontWeight: 700, marginTop: 5, lineHeight: 1.28 }}>
              {b.msg}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          top: 985,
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
            transform: `translateY(${interpolate(slipIn, [0, 1], [380, 0])}px) rotate(${interpolate(slipIn, [0, 1], [20, -7]) + Math.sin(frame * 0.08) * 1.5}deg) scale(${interpolate(slipIn, [0, 1], [1.18, 1])})`,
            opacity: interpolate(frame, [22, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            filter: `blur(${slipBlur}px) drop-shadow(0 44px 66px rgba(0, 0, 0, 0.62))`,
          }}
        >
          <Img
            src={staticFile("presentacion/assets/comanda_papel.png")}
            style={{ width: 490, height: "auto", display: "block" }}
          />
          <div
            style={{
              position: "absolute",
              top: 86,
              right: -95,
              background: COLORS.dangerSolid,
              color: COLORS.white,
              borderRadius: 18,
              padding: "14px 22px",
              fontFamily: FONT_DISPLAY,
              fontSize: 26,
              fontWeight: 800,
              boxShadow: "0 20px 40px rgba(229, 62, 62, 0.45)",
              transform: `scale(${shoutIn}) rotate(12deg)`,
              border: "3px solid #FFFFFF",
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

export const ScenePainCash: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 13, stiffness: 175 } });
  const blurIn = interpolate(enter, [0, 0.85, 1], [8, 0, 0]);
  const exit = interpolate(frame, [durationInFrames - 8, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const note1 = spring({ frame: frame - 10, fps, config: { damping: 12, stiffness: 220 } });
  const note2 = spring({ frame: frame - 18, fps, config: { damping: 12, stiffness: 220 } });
  const pillIn = spring({ frame: frame - 26, fps, config: { damping: 11, stiffness: 230 } });
  const shake = frame > 28 && frame < 48 ? Math.sin(frame * 2.0) * 6 : 0;

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="dark"
        startFrame={1}
        lineStepFrames={10}
        fontSize={74}
        lines={[
          { words: [{ text: "Y" }, { text: "al" }, { text: "cerrar," }] },
          { words: [{ text: "la" }, { text: "caja" }, { text: "en" }, { text: "cuaderno" }] },
          { words: [{ text: "nunca", accent: true, underline: true }, { text: "cuadra.", accent: true }] },
        ]}
      />

      <StageBox>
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
            transform: `translateY(${interpolate(enter, [0, 1], [240, 0])}px) rotateX(${interpolate(enter, [0, 1], [20, 6])}deg) rotateZ(${interpolate(enter, [0, 1], [-10, -2.5])}deg)`,
            filter: `blur(${blurIn}px) drop-shadow(0 46px 70px rgba(0, 0, 0, 0.62))`,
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
              background: "#FEF3C7",
              color: "#78350F",
              borderRadius: 18,
              padding: "14px 22px",
              fontFamily: FONT_SANS,
              fontSize: 21,
              fontWeight: 800,
              boxShadow: "0 22px 42px rgba(0,0,0,0.45)",
              transform: `scale(${note1}) rotate(-6deg)`,
              border: "2px solid #F59E0B",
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
              boxShadow: "0 22px 42px rgba(0,0,0,0.45)",
              transform: `scale(${note2}) rotate(5deg)`,
              border: "2px solid #EF4444",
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
            background: COLORS.dangerSolid,
            color: COLORS.white,
            borderRadius: 28,
            padding: "22px 38px",
            boxShadow: "0 28px 56px rgba(229, 62, 62, 0.45)",
            transform: `scale(${pillIn}) translateX(${shake}px)`,
            display: "flex",
            alignItems: "center",
            gap: 18,
          }}
        >
          <span style={{ fontFamily: FONT_MONO, fontSize: 42, fontWeight: 800 }}>−Q65.00</span>
          <span style={{ fontFamily: FONT_SANS, fontSize: 26, fontWeight: 700, opacity: 0.96 }}>
            Sin cuadrar · ¿Dónde se fue?
          </span>
        </div>
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};
