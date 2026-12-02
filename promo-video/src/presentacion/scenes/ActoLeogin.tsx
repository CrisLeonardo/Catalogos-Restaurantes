import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_DISPLAY, FONT_MONO, FONT_SANS } from "../brand";
import { IPhoneFrame, KineticHeadline, LeoginLogoLockup, StageBox, ThermalTicket, useFormat } from "../components/Primitives";
import { OwnerTodayScreen, RinconMenuScreen, WaiterPhoneScreen } from "../components/RinconScreens";

/**
 * BEAT 3: «¡Respira! Con Leogin, todo tu restaurante se conecta en minutos.»
 */
export const SceneTurnLeogin: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 175 } });
  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const blurIn = interpolate(enter, [0, 0.82, 1], [9, 0, 0]);
  const badgePop = spring({ frame: frame - 20, fps, config: { damping: 13, stiffness: 205 } });

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={11}
        fontSize={70}
        lines={[
          { words: [{ text: "¡Respira!", accent: true }, { text: "Con" }, { text: "Leogin," }] },
          { words: [{ text: "todo" }, { text: "se" }, { text: "conecta" }] },
          { words: [{ text: "en" }, { text: "minutos.", accent: true, underline: true }] },
        ]}
      />

      {/* Comanda vieja reducida y superada en esquina inferior izquierda */}
      <StageBox>
      <div
        style={{
          position: "absolute",
          bottom: 130,
          left: 34,
          zIndex: 10,
          transform: `scale(${interpolate(enter, [0, 1], [0.9, 0.46])}) rotate(-14deg)`,
          opacity: interpolate(enter, [0, 1], [0.85, 0.50]),
          filter: "grayscale(0.7) drop-shadow(0 18px 26px rgba(0,0,0,0.28))",
          transformOrigin: "bottom left",
        }}
      >
        <Img src={staticFile("presentacion/assets/comanda_papel.png")} style={{ width: 420, height: "auto" }} />
      </div>

      {/* Teléfono central con la carta apetitosa real de Rincón 502 */}
      <div
        style={{
          position: "absolute",
          top: 525,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          perspective: 1400,
          zIndex: 20,
        }}
      >
        <div
          style={{
            position: "relative",
            transform: `translateY(${interpolate(enter, [0, 1], [260, 0])}px) rotateY(${interpolate(enter, [0, 1], [15, 0]) + Math.sin(frame * 0.05) * 2}deg)`,
            filter: `blur(${blurIn}px)`,
          }}
        >
          <IPhoneFrame width={540} height={1050} screenBg="#161512">
            <RinconMenuScreen highlightAdd />
          </IPhoneFrame>

          <div
            style={{
              position: "absolute",
              top: 106,
              right: -135,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 22,
              padding: "16px 24px",
              boxShadow: "0 24px 48px rgba(0,0,0,0.28)",
              transform: `scale(${badgePop}) rotate(4deg)`,
            }}
          >
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 800, color: COLORS.coral }}>
              Sin bajar apps
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 16, color: COLORS.inkMuted, fontWeight: 700, marginTop: 2 }}>
              Listo para usar hoy mismo
            </div>
          </div>
        </div>
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 4: «Tu carta QR con tus colores: piden en mesa, mostrador, o por WhatsApp e Instagram a domicilio.»
 */
export const SceneChannelsMenu: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const phoneIn = spring({ frame, fps, config: { damping: 16, stiffness: 165 } });
  const fan2 = spring({ frame: frame - 18, fps, config: { damping: 13, stiffness: 185 } });
  const fan1 = spring({ frame: frame - 32, fps, config: { damping: 13, stiffness: 185 } });
  const fan3 = spring({ frame: frame - 44, fps, config: { damping: 13, stiffness: 185 } });

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={12}
        fontSize={68}
        lines={[
          { words: [{ text: "Tu" }, { text: "carta" }, { text: "QR," }, { text: "con" }, { text: "tus", accent: true }, { text: "colores.", accent: true, underline: true }] },
          { words: [{ text: "Mesa," }, { text: "mostrador" }, { text: "y" }, { text: "domicilio." }] },
        ]}
      />

      <StageBox>
      <div
        style={{
          position: "absolute",
          top: 465,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          transform: `scale(${interpolate(fan2, [0, 1], [0.92, 0.78])}) translateY(${interpolate(phoneIn, [0, 1], [100, -25])}px)`,
          opacity: interpolate(fan2, [0, 1], [1, 0.84]),
        }}
      >
        <IPhoneFrame width={520} height={980} screenBg="#161512">
          <RinconMenuScreen />
        </IPhoneFrame>
      </div>

      {/* Mismo pedido hilo conductor: 2x Rincón Clásica · Q104 */}
      <div
        style={{
          position: "absolute",
          top: 900,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
          zIndex: 30,
        }}
      >
        <div
          style={{
            width: 465,
            background: COLORS.white,
            color: COLORS.ink,
            borderRadius: 30,
            overflow: "hidden",
            boxShadow: "0 36px 70px rgba(0, 0, 0, 0.36)",
            transform: `translateY(${interpolate(fan2, [0, 1], [120, 0])}px) scale(${fan2})`,
            border: "3px solid #FFFFFF",
          }}
        >
          <div style={{ position: "relative", height: 225 }}>
            <Img
              src={staticFile("presentacion/assets/dish_clasica.webp")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div
              style={{
                position: "absolute",
                top: 14,
                left: 14,
                background: COLORS.ink,
                color: COLORS.white,
                fontFamily: FONT_SANS,
                fontSize: 16,
                fontWeight: 800,
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              Mostrador · Para llevar
            </div>
          </div>
          <div style={{ padding: "18px 22px 22px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 800 }}>2× Rincón Clásica</span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 28, fontWeight: 800, color: COLORS.coral }}>
                Q104
              </span>
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 17, color: COLORS.inkMuted, marginTop: 6 }}>
              Sugiere bebidas y postres · 8 diseños y 26 paletas
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 22, width: 936, justifyContent: "center" }}>
          <div
            style={{
              flex: 1,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 28,
              padding: "24px 24px",
              boxShadow: "0 28px 54px rgba(0, 0, 0, 0.28)",
              transform: `translateY(${interpolate(fan1, [0, 1], [110, 0])}px) rotate(-2deg) scale(${fan1})`,
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "#FCEAE3",
                color: COLORS.coral,
                fontFamily: FONT_SANS,
                fontSize: 15,
                fontWeight: 800,
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              CANAL 1 · SALÓN
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 31, fontWeight: 800, marginTop: 12, lineHeight: 1.1 }}>
              QR en tu mesa
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 18, color: COLORS.inkMuted, marginTop: 8, lineHeight: 1.35 }}>
              Piden desde su mesa o llaman al mesero en 1 toque.
            </div>
            <div
              style={{
                marginTop: 16,
                background: COLORS.creamWarm,
                borderRadius: 14,
                padding: "10px 14px",
                fontFamily: FONT_MONO,
                fontSize: 16,
                fontWeight: 700,
                color: COLORS.ink,
              }}
            >
              Mesa 4 · Q104.00 ●
            </div>
          </div>

          <div
            style={{
              flex: 1,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 28,
              padding: "24px 24px",
              boxShadow: "0 28px 54px rgba(0, 0, 0, 0.28)",
              transform: `translateY(${interpolate(fan3, [0, 1], [110, 0])}px) rotate(2deg) scale(${fan3})`,
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "#DCFCE7",
                color: "#15803D",
                fontFamily: FONT_SANS,
                fontSize: 15,
                fontWeight: 800,
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              CANAL 3 · REDES
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 31, fontWeight: 800, marginTop: 12, lineHeight: 1.1 }}>
              WhatsApp e IG
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 18, color: COLORS.inkMuted, marginTop: 8, lineHeight: 1.35 }}>
              A domicilio con ubicación exacta y rastreo en vivo.
            </div>
            <div
              style={{
                marginTop: 16,
                background: "#DCFCE7",
                borderRadius: 14,
                padding: "10px 14px",
                fontFamily: FONT_SANS,
                fontSize: 16,
                fontWeight: 800,
                color: "#15803D",
              }}
            >
              🛵 En camino · 12 min
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 108,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONT_SANS,
          fontSize: 24,
          fontWeight: 700,
          color: "rgba(255,255,255,0.94)",
          opacity: fan3,
        }}
      >
        Carta QR gratis para siempre · Sin que tus clientes bajen nada
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 5: «Tu mesero entra con un PIN de cuatro números, toca, ¡y cocina lo ve e imprime al instante!»
 * Despeja la objeción de facilidad para el personal y conecta el mismo pedido #128 (Q104.00) con Cocina + Impresión.
 */
export const SceneWaiterKitchen: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const waiterIn = spring({ frame, fps, config: { damping: 14, stiffness: 175 } });
  const pinPop = spring({ frame: frame - 14, fps, config: { damping: 12, stiffness: 215 } });
  const kdsIn = spring({ frame: frame - 24, fps, config: { damping: 14, stiffness: 180 } });
  const ticketPrint = spring({ frame: frame - 40, fps, config: { damping: 16, stiffness: 130 } });

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={12}
        fontSize={64}
        lines={[
          { words: [{ text: "Mesero" }, { text: "con" }, { text: "PIN" }, { text: "fácil." }] },
          {
            words: [
              { text: "Cocina" },
              { text: "lo" },
              { text: "ve" },
              { text: "al", accent: true, underline: true },
              { text: "instante.", accent: true, underline: true },
            ],
          },
        ]}
      />

      <StageBox>
      <div
        style={{
          position: "absolute",
          top: 465,
          left: 52,
          right: 52,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
        }}
      >
        <div
          style={{
            position: "relative",
            transform: `translateX(${interpolate(waiterIn, [0, 1], [-180, 0])}px) rotate(-3deg)`,
            opacity: waiterIn,
          }}
        >
          <IPhoneFrame width={375} height={700} screenBg={COLORS.creamWarm}>
            <WaiterPhoneScreen />
          </IPhoneFrame>

          {/* Pastilla sólida destacando el PIN de 4 números */}
          <div
            style={{
              position: "absolute",
              top: -28,
              left: 16,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 18,
              padding: "10px 18px",
              boxShadow: "0 18px 36px rgba(0,0,0,0.28)",
              transform: `scale(${pinPop}) rotate(-2deg)`,
              display: "flex",
              alignItems: "center",
              gap: 10,
              zIndex: 40,
            }}
          >
            <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 800, color: COLORS.coral }}>
              PIN 4 dígitos
            </span>
            <span style={{ fontFamily: FONT_SANS, fontSize: 15, fontWeight: 700, color: COLORS.inkMuted }}>
              Sin correos
            </span>
          </div>
        </div>

        {/* Pantalla KDS de Cocina */}
        <div
          style={{
            flex: 1,
            background: "#161512",
            color: COLORS.white,
            borderRadius: 32,
            padding: 26,
            boxShadow: "0 34px 66px rgba(0, 0, 0, 0.42), inset 0 0 0 2px rgba(255,255,255,0.12)",
            transform: `translateX(${interpolate(kdsIn, [0, 1], [220, 0])}px) scale(${interpolate(kdsIn, [0, 1], [0.9, 1])})`,
            opacity: kdsIn,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 800 }}>Cocina · KDS</span>
            <span
              style={{
                background: "#263B2D",
                color: "#5AE090",
                fontFamily: FONT_SANS,
                fontSize: 16,
                fontWeight: 800,
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              ● En vivo
            </span>
          </div>

          <div
            style={{
              marginTop: 20,
              background: "#22201D",
              borderRadius: 22,
              padding: 20,
              borderTop: `8px solid ${COLORS.terracotta}`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 800 }}>Mesa 4</span>
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 19,
                  fontWeight: 700,
                  background: "#35261F",
                  color: COLORS.butter,
                  padding: "4px 12px",
                  borderRadius: 10,
                }}
              >
                00:18
              </span>
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 15, color: "#9F988F", marginTop: 4 }}>
              #128 · Planta baja · Parrilla
            </div>

            <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10, fontFamily: FONT_SANS }}>
              <div style={{ fontSize: 22, fontWeight: 800 }}>2× Rincón Clásica</div>
              <div
                style={{
                  display: "inline-block",
                  alignSelf: "flex-start",
                  background: "#3D241C",
                  color: "#FF9B76",
                  fontSize: 16,
                  fontWeight: 800,
                  padding: "4px 12px",
                  borderRadius: 8,
                }}
              >
                Sin cebolla
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#ABA49C", marginTop: 4 }}>
                Total orden: Q104.00
              </div>
            </div>

            <div
              style={{
                marginTop: 18,
                background: COLORS.okSolid,
                color: COLORS.white,
                borderRadius: 14,
                padding: "13px 16px",
                textAlign: "center",
                fontFamily: FONT_SANS,
                fontSize: 19,
                fontWeight: 800,
              }}
            >
              Marcar listo ✓
            </div>
          </div>

          <div
            style={{
              marginTop: 16,
              display: "flex",
              justifyContent: "space-between",
              fontFamily: FONT_SANS,
              fontSize: 16,
              color: "#A8A29A",
              fontWeight: 600,
            }}
          >
            <span>Estaciones: Parrilla · Barra</span>
            <span>Sin gritos ✓</span>
          </div>
        </div>
      </div>

      {/* Impresora térmica escupiendo la misma comanda #128 */}
      <div
        style={{
          position: "absolute",
          bottom: 102,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          zIndex: 35,
        }}
      >
        <div style={{ overflow: "hidden", padding: "20px 30px 0", marginBottom: -8 }}>
          <ThermalTicket
            width={490}
            title="RINCÓN 502 · PARRILLA"
            subtitle="COMANDA #128 · MESA 4 · Q104.00"
            lines={[
              { qty: "2×", item: "Rincón Clásica", note: "Sin cebolla", price: "Q104" },
            ]}
            footer="AUTO-IMPRESIÓN"
            style={{
              transform: `translateY(${interpolate(ticketPrint, [0, 1], [340, 0])}px)`,
            }}
          />
        </div>
        <div
          style={{
            width: 570,
            height: 28,
            borderRadius: 14,
            background: "#1B1917",
            boxShadow: "0 14px 30px rgba(0,0,0,0.45)",
            border: "2px solid rgba(255,255,255,0.14)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: 500, height: 6, borderRadius: 4, background: "#0A0908" }} />
        </div>
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 6: «Ese cobro cuadra tu caja, descuenta inventario y ves tu ganancia en vivo... ¡incluso sin internet!»
 */
export const SceneControlOffline: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const phoneIn = spring({ frame, fps, config: { damping: 15, stiffness: 170 } });
  const pop1 = spring({ frame: frame - 14, fps, config: { damping: 13, stiffness: 200 } });
  const pop2 = spring({ frame: frame - 30, fps, config: { damping: 13, stiffness: 200 } });
  const pop3 = spring({ frame: frame - 46, fps, config: { damping: 13, stiffness: 200 } });

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={11}
        fontSize={68}
        lines={[
          { words: [{ text: "Caja" }, { text: "cuadrada." }] },
          { words: [{ text: "Inventario" }, { text: "al" }, { text: "día." }] },
          {
            words: [
              { text: "Control" },
              { text: "en", accent: true, underline: true },
              { text: "vivo.", accent: true, underline: true },
            ],
          },
        ]}
      />

      <StageBox>
      <div
        style={{
          position: "absolute",
          top: 525,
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
            transform: `translateY(${interpolate(phoneIn, [0, 1], [190, 0])}px) rotateY(${Math.sin(frame * 0.045) * 2.5}deg)`,
          }}
        >
          <IPhoneFrame width={540} height={1040} screenBg={COLORS.creamWarm}>
            <OwnerTodayScreen />
          </IPhoneFrame>

          {/* Pop-out 1: El mismo cobro de Q104 cuadrando la caja */}
          <div
            style={{
              position: "absolute",
              top: 118,
              right: -195,
              width: 345,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 24,
              padding: "18px 22px",
              boxShadow: "0 28px 54px rgba(0,0,0,0.28)",
              transform: `scale(${pop1}) rotate(4deg)`,
              border: `2px solid ${COLORS.border}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  background: COLORS.okBg,
                  color: COLORS.okInk,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 900,
                  fontSize: 20,
                }}
              >
                ✓
              </span>
              <span style={{ fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 800 }}>Caja cuadrada</span>
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 16, color: COLORS.inkMuted, marginTop: 8 }}>
              Mesa 4 +Q104 · Diferencia Q0
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              top: 470,
              left: -205,
              width: 345,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 24,
              padding: "18px 22px",
              boxShadow: "0 28px 54px rgba(0,0,0,0.28)",
              transform: `scale(${pop2}) rotate(-5deg)`,
              border: `2px solid ${COLORS.border}`,
            }}
          >
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 800, color: COLORS.coral }}>
              Inventario y recetas
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 16, color: COLORS.inkMuted, marginTop: 6, fontWeight: 600 }}>
              Cada venta descuenta insumos y calcula tu ganancia real.
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              bottom: 98,
              right: -195,
              width: 385,
              background: COLORS.ink,
              color: COLORS.white,
              borderRadius: 24,
              padding: "20px 24px",
              boxShadow: "0 30px 58px rgba(0,0,0,0.38)",
              transform: `scale(${pop3}) rotate(3deg)`,
              border: "2px solid rgba(255,255,255,0.16)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: COLORS.butter, fontSize: 22 }}>⚡</span>
              <span style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800, color: COLORS.butter }}>
                Opera incluso sin internet
              </span>
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 16, color: "#D6D0C8", marginTop: 6, lineHeight: 1.35 }}>
              Con Leogin Escritorio en tu PC sigue tomando e imprimiendo órdenes.
            </div>
          </div>
        </div>
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 7: «Suma puntos de lealtad, cupones y reservas para que vuelvan más seguido, en uno o varios locales.»
 * Conecta con Mesa 4 (+10 pts por su compra de Q104 -> ¡Te alcanza Volcán de Chocolate!).
 */
export const SceneLoyaltyGrowth: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const c2 = spring({ frame: frame - 10, fps, config: { damping: 13, stiffness: 180 } });
  const c1 = spring({ frame: frame - 26, fps, config: { damping: 14, stiffness: 175 } });
  const c3 = spring({ frame: frame - 38, fps, config: { damping: 14, stiffness: 175 } });
  const branchIn = spring({ frame: frame - 64, fps, config: { damping: 14, stiffness: 185 } });

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={11}
        fontSize={72}
        lines={[
          { words: [{ text: "Haz" }, { text: "que" }, { text: "vuelvan", accent: true, underline: true }] },
          { words: [{ text: "más" }, { text: "seguido." }] },
        ]}
      />

      <StageBox>
      <div
        style={{
          position: "absolute",
          top: 430,
          left: 72,
          right: 72,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 26,
        }}
      >
        <div
          style={{
            width: 560,
            background: COLORS.white,
            color: COLORS.ink,
            borderRadius: 34,
            overflow: "hidden",
            boxShadow: "0 40px 80px rgba(0, 0, 0, 0.36)",
            transform: `translateY(${interpolate(c2, [0, 1], [110, 0]) + Math.sin(frame * 0.06) * 5}px) scale(${c2})`,
            border: "4px solid #FFFFFF",
          }}
        >
          <div style={{ position: "relative", height: 285 }}>
            <Img
              src={staticFile("presentacion/assets/dish_volcan.webp")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div
              style={{
                position: "absolute",
                top: 18,
                left: 18,
                background: COLORS.okSolid,
                color: COLORS.white,
                fontFamily: FONT_SANS,
                fontSize: 18,
                fontWeight: 800,
                padding: "8px 18px",
                borderRadius: 999,
              }}
            >
              +10 pts hoy · ★ ¡Te alcanza!
            </div>
          </div>
          <div style={{ padding: "22px 26px 26px" }}>
            <div style={{ fontFamily: FONT_SANS, fontSize: 15, fontWeight: 800, color: COLORS.coral }}>
              PROGRAMA DE LEALTAD · SIN TARJETAS DE PAPEL
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 34, fontWeight: 800, marginTop: 6 }}>
              Volcán de Chocolate
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 19, color: COLORS.inkMuted, marginTop: 6 }}>
              Cada compra suma puntos y premia a tus clientes frecuentes.
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 24, width: "100%" }}>
          <div
            style={{
              flex: 1,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 28,
              padding: "24px 24px",
              boxShadow: "0 28px 54px rgba(0,0,0,0.28)",
              transform: `translateY(${interpolate(c1, [0, 1], [90, 0])}px) rotate(-1.5deg) scale(${c1})`,
            }}
          >
            <div style={{ fontFamily: FONT_SANS, fontSize: 15, fontWeight: 800, color: COLORS.coral }}>
              CUPONES Y ENCUESTAS
            </div>
            <div
              style={{
                marginTop: 14,
                background: COLORS.creamWarm,
                border: `2px dashed ${COLORS.coral}`,
                borderRadius: 16,
                padding: "14px 12px",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: FONT_MONO, fontSize: 26, fontWeight: 800 }}>BIENVENIDA10</div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 16, color: COLORS.okInk, fontWeight: 800, marginTop: 4 }}>
                10 % OFF · Activo
              </div>
            </div>
            <div style={{ fontFamily: FONT_SANS, fontSize: 18, color: COLORS.inkMuted, marginTop: 14, lineHeight: 1.35 }}>
              Promos rápidas y reseñas reales de tus clientes.
            </div>
          </div>

          <div
            style={{
              flex: 1,
              background: COLORS.white,
              color: COLORS.ink,
              borderRadius: 28,
              padding: "24px 24px",
              boxShadow: "0 28px 54px rgba(0,0,0,0.28)",
              transform: `translateY(${interpolate(c3, [0, 1], [90, 0])}px) rotate(1.5deg) scale(${c3})`,
            }}
          >
            <div style={{ fontFamily: FONT_SANS, fontSize: 15, fontWeight: 800, color: COLORS.coral }}>
              RESERVACIONES
            </div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 800, marginTop: 10, lineHeight: 1.15 }}>
              Mesas llenas sin filas caóticas
            </div>
            <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                ["Vie 20:00 · 4 pers.", "Confirmada"],
                ["Lista de espera", "3 grupos"],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    background: COLORS.creamWarm,
                    borderRadius: 14,
                    padding: "10px 14px",
                    display: "flex",
                    justifyContent: "space-between",
                    fontFamily: FONT_SANS,
                    fontSize: 15,
                    fontWeight: 700,
                  }}
                >
                  <span>{k}</span>
                  <span style={{ color: COLORS.okInk }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 170,
          left: 72,
          right: 72,
          background: COLORS.ink,
          color: COLORS.white,
          borderRadius: 28,
          padding: "24px 30px",
          boxShadow: "0 26px 52px rgba(0,0,0,0.34)",
          transform: `translateY(${interpolate(branchIn, [0, 1], [80, 0])}px) scale(${branchIn})`,
          opacity: branchIn,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 800, color: COLORS.butter }}>
            De 1 local a varias sucursales
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: 19, color: "#D6D0C8", marginTop: 4 }}>
            Todo consolidado en Mi cuenta, sin cambiar de sistema.
          </div>
        </div>
        <div
          style={{
            background: COLORS.coral,
            color: COLORS.white,
            fontFamily: FONT_MONO,
            fontSize: 22,
            fontWeight: 800,
            padding: "12px 18px",
            borderRadius: 16,
            whiteSpace: "nowrap",
          }}
        >
          1 → N
        </div>
      </div>
      </StageBox>
    </AbsoluteFill>
  );
};

/**
 * BEAT 8 v3: Superficies 100% sólidas (regla leogin-diseno), tachado limpio SOLO sobre «−25%»
 * y los 4 casos reales para cualquier tamaño de negocio (Carta QR, Redes, Mostrador, Salón).
 */
export const SceneZeroCommission: React.FC<{ durationInFrames: number }> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const format = useFormat();
  const isHoriz = format === "horizontal";

  const exit = interpolate(frame, [durationInFrames - 9, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cardIn = spring({ frame, fps, config: { damping: 14, stiffness: 175 } });
  const slashProg = interpolate(frame, [14, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const winPop = spring({ frame: frame - 28, fps, config: { damping: 12, stiffness: 190 } });
  const plansPop = spring({ frame: frame - 52, fps, config: { damping: 14, stiffness: 180 } });

  const cardsContent = (
    <div
      style={
        isHoriz
          ? {
              position: "absolute",
              top: 150,
              bottom: 110,
              left: 770,
              right: 88,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 30,
            }
          : {
              position: "absolute",
              top: 550,
              left: 72,
              right: 72,
              display: "flex",
              flexDirection: "column",
              gap: 26,
            }
      }
    >
      {/* Superficie SÓLIDA oscura (#1B1917, cero transparencia) y tachado solo en −25% */}
      <div
        style={{
          background: "#1B1917",
          color: COLORS.white,
          borderRadius: 30,
          padding: isHoriz ? "32px 40px" : "28px 34px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "0 28px 56px rgba(0, 0, 0, 0.30)",
          transform: `scale(${cardIn})`,
        }}
      >
        <div>
          <div style={{ fontFamily: FONT_SANS, fontSize: isHoriz ? 28 : 23, fontWeight: 800, color: "#E7E2DA" }}>
            Otras apps de pedidos
          </div>
          <div style={{ fontFamily: FONT_SANS, fontSize: isHoriz ? 21 : 18, color: "#A8A29A", marginTop: 6 }}>
            Se quedan con parte de cada plato que vendes
          </div>
        </div>

        <div style={{ position: "relative", padding: "4px 10px" }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: isHoriz ? 58 : 48, fontWeight: 800, color: "#FCA5A5" }}>
            −25%
          </span>
          <svg
            viewBox="0 0 180 70"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
          >
            <line
              x1="8"
              y1="58"
              x2="172"
              y2="12"
              stroke={COLORS.butter}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray="190"
              strokeDashoffset={190 * (1 - slashProg)}
            />
          </svg>
        </div>
      </div>

      {/* Tarjeta ganadora sólida de Leogin aprovechando todo el ancho panorámico */}
      <div
        style={{
          background: COLORS.white,
          color: COLORS.ink,
          borderRadius: 36,
          padding: isHoriz ? "44px 44px" : "38px 36px",
          boxShadow: "0 40px 80px rgba(0, 0, 0, 0.34)",
          transform: `scale(${winPop})`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <LeoginLogoLockup size={isHoriz ? 64 : 54} />
          <span
            style={{
              background: COLORS.okBg,
              color: COLORS.okInk,
              fontFamily: FONT_SANS,
              fontSize: isHoriz ? 22 : 19,
              fontWeight: 800,
              padding: isHoriz ? "10px 22px" : "8px 18px",
              borderRadius: 999,
            }}
          >
            100 % tuyo
          </span>
        </div>

        <div
          style={{
            marginTop: isHoriz ? 30 : 26,
            display: "flex",
            alignItems: "baseline",
            gap: 22,
          }}
        >
          <span
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: isHoriz ? 132 : 112,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: COLORS.coral,
              lineHeight: 0.94,
            }}
          >
            0%
          </span>
          <div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: isHoriz ? 42 : 34, fontWeight: 800 }}>de comisión</div>
            <div style={{ fontFamily: FONT_SANS, fontSize: isHoriz ? 24 : 20, color: COLORS.inkMuted, marginTop: 4 }}>
              Un plan para cada tipo de negocio:
            </div>
          </div>
        </div>

        {/* 4 planes grandes y súper legibles */}
        <div
          style={{
            marginTop: isHoriz ? 34 : 30,
            paddingTop: isHoriz ? 28 : 24,
            borderTop: `2px solid ${COLORS.border}`,
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: isHoriz ? 16 : 10,
            opacity: plansPop,
            transform: `translateY(${interpolate(plansPop, [0, 1], [18, 0])}px)`,
          }}
        >
          {[
            { caso: "Solo carta", n: "Básico", p: "Gratis" },
            { caso: "Por redes", n: "En línea", p: "Q75" },
            { caso: "Mostrador", n: "Estándar", p: "Q149" },
            { caso: "Con salón", n: "Premium", p: "Q299" },
          ].map((pl, idx) => (
            <div
              key={pl.n}
              style={{
                background: idx === 3 ? "#FCEAE3" : COLORS.creamWarm,
                borderRadius: 20,
                padding: isHoriz ? "20px 12px" : "14px 8px",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: FONT_SANS, fontSize: isHoriz ? 16 : 13, fontWeight: 800, color: COLORS.coral }}>
                {pl.caso}
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: isHoriz ? 18 : 15, fontWeight: 700, color: COLORS.inkMuted, marginTop: 4 }}>
                {pl.n}
              </div>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: isHoriz ? 36 : 26,
                  fontWeight: 800,
                  color: idx === 3 ? COLORS.coral : COLORS.ink,
                  marginTop: 6,
                }}
              >
                {pl.p}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{ opacity: 1 - exit }}>
      <KineticHeadline
        theme="coral"
        startFrame={1}
        lineStepFrames={11}
        fontSize={72}
        lines={[
          { words: [{ text: "Mensualidad" }, { text: "fija." }] },
          {
            words: [
              { text: "0%", accent: true, underline: true },
              { text: "comisión", accent: true, underline: true },
              { text: "por" },
              { text: "venta." },
            ],
          },
        ]}
      />

      {isHoriz ? cardsContent : <StageBox>{cardsContent}</StageBox>}
    </AbsoluteFill>
  );
};
