import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_DISPLAY, FONT_MONO, FONT_SANS } from "../brand";

/**
 * Hilo conductor único en todo el video:
 * Pedido real «Mesa 4 · 2× Rincón Clásica · Q104.00» recorriendo Carta → Mesero (PIN) → Cocina → Caja → Lealtad.
 */
export const RinconMenuScreen: React.FC<{ highlightAdd?: boolean }> = ({ highlightAdd = false }) => {
  const frame = useCurrentFrame();
  const pulse = highlightAdd ? 1 + Math.sin(frame * 0.25) * 0.025 : 1;
  const scrollY = interpolate(frame, [0, 80], [0, -16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "#161512",
        color: "#F7F3EF",
        fontFamily: FONT_SANS,
        padding: "66px 24px 24px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        position: "relative",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Img
          src={staticFile("presentacion/assets/rincon_logo.webp")}
          style={{
            width: 58,
            height: 58,
            borderRadius: "50%",
            objectFit: "cover",
            border: "2px solid #2D2A26",
          }}
        />
        <div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 27, fontWeight: 800, letterSpacing: "-0.02em" }}>
            Rincón 502
          </div>
          <div style={{ fontSize: 15, color: "#ABA49C", marginTop: 2 }}>
            Mesa 4 · Sin descargar app
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
        {["Hamburguesas", "Pizzas", "Bebidas", "Postres"].map((cat, i) => (
          <div
            key={cat}
            style={{
              padding: "8px 15px",
              borderRadius: 999,
              fontSize: 15,
              fontWeight: 700,
              background: i === 0 ? COLORS.terracotta : "#24211E",
              color: i === 0 ? "#0B0A09" : "#D6D0C8",
              whiteSpace: "nowrap",
            }}
          >
            {cat}
          </div>
        ))}
      </div>

      <div
        style={{
          marginTop: 18,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          transform: `translateY(${scrollY}px)`,
        }}
      >
        <div
          style={{
            background: "#221F1C",
            borderRadius: 24,
            overflow: "hidden",
            border: "1px solid #312D29",
          }}
        >
          <div style={{ position: "relative", height: 220 }}>
            <Img
              src={staticFile("presentacion/assets/dish_clasica.webp")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            <div
              style={{
                position: "absolute",
                top: 14,
                left: 14,
                background: COLORS.terracotta,
                color: "#0B0A09",
                fontWeight: 800,
                fontSize: 14,
                padding: "5px 12px",
                borderRadius: 999,
              }}
            >
              #1 Lo más pedido
            </div>
          </div>
          <div style={{ padding: "16px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 800 }}>Rincón Clásica</span>
              <span style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: COLORS.butter }}>
                Q52
              </span>
            </div>
            <div style={{ fontSize: 14, color: "#B8B1A8", marginTop: 4, lineHeight: 1.35 }}>
              Carne 150g, queso cheddar, lechuga, cebolla morada y papas.
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#221F1C",
            borderRadius: 22,
            padding: 14,
            display: "flex",
            gap: 14,
            alignItems: "center",
            border: "1px solid #312D29",
          }}
        >
          <Img
            src={staticFile("presentacion/assets/dish_margarita.webp")}
            style={{ width: 92, height: 92, borderRadius: 16, objectFit: "cover", flexShrink: 0 }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: 800 }}>Margarita (mediana)</div>
            <div style={{ fontSize: 14, color: "#A9A197", marginTop: 3 }}>Mozzarella fresca y albahaca</div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: COLORS.butter, marginTop: 6 }}>
              Q75
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#221F1C",
            borderRadius: 22,
            padding: 14,
            display: "flex",
            gap: 14,
            alignItems: "center",
            border: "1px solid #312D29",
          }}
        >
          <Img
            src={staticFile("presentacion/assets/dish_limonada.webp")}
            style={{ width: 92, height: 92, borderRadius: 16, objectFit: "cover", flexShrink: 0 }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: 800 }}>Limonada con Menta</div>
            <div style={{ fontSize: 14, color: "#A9A197", marginTop: 3 }}>Recién preparada</div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: COLORS.butter, marginTop: 6 }}>
              Q18
            </div>
          </div>
        </div>
      </div>

      {/* Mismo pedido hilo conductor: 2x Rincón Clásica = Q104.00 */}
      <div
        style={{
          position: "absolute",
          left: 22,
          right: 22,
          bottom: 24,
          background: COLORS.terracotta,
          color: "#0B0A09",
          borderRadius: 20,
          padding: "17px 22px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontWeight: 800,
          fontSize: 19,
          boxShadow: "0 14px 32px rgba(228, 87, 46, 0.36)",
          transform: `scale(${pulse})`,
        }}
      >
        <span>2× Rincón Clásica · Pedir</span>
        <span style={{ fontFamily: FONT_MONO }}>Q104.00</span>
      </div>
    </div>
  );
};

export const OwnerTodayScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Sube exactamente +Q104 (de Q1,741 a Q1,845) conectando con el pedido de Mesa 4
  const totalAnim = Math.round(
    interpolate(frame, [4, 34], [1741, 1845], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  const bars = [38, 52, 46, 68, 60, 82, 96];

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: COLORS.creamWarm,
        color: COLORS.ink,
        fontFamily: FONT_SANS,
        padding: "64px 24px 24px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Img
            src={staticFile("presentacion/assets/rincon_logo.webp")}
            style={{ width: 42, height: 42, borderRadius: "50%", objectFit: "cover" }}
          />
          <div>
            <div style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 800 }}>Hoy</div>
            <div style={{ fontSize: 13, color: COLORS.inkMuted }}>Rincón 502 · En tu celular</div>
          </div>
        </div>
        <div
          style={{
            padding: "6px 12px",
            borderRadius: 999,
            background: COLORS.okBg,
            color: COLORS.okInk,
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          ● Caja cuadrada
        </div>
      </div>

      <div
        style={{
          background: COLORS.white,
          borderRadius: 22,
          padding: "20px 22px",
          border: `1.5px solid ${COLORS.border}`,
          boxShadow: "0 6px 20px rgba(23, 22, 26, 0.05)",
        }}
      >
        <div style={{ fontSize: 15, color: COLORS.inkMuted, fontWeight: 600 }}>Cobrado hoy</div>
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 48,
            fontWeight: 800,
            letterSpacing: "-0.03em",
            fontVariantNumeric: "tabular-nums",
            marginTop: 4,
          }}
        >
          Q{totalAnim.toLocaleString("en-US")}.00
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 14,
            paddingTop: 14,
            borderTop: `1px solid ${COLORS.border}`,
            fontSize: 15,
          }}
        >
          <div>
            <div style={{ color: COLORS.inkMuted, fontSize: 13 }}>Pedidos hoy</div>
            <div style={{ fontWeight: 800, marginTop: 2 }}>24 pedidos</div>
          </div>
          <div>
            <div style={{ color: COLORS.inkMuted, fontSize: 13 }}>Ganancia neta</div>
            <div style={{ fontWeight: 800, color: COLORS.okInk, marginTop: 2 }}>Q782.00</div>
          </div>
          <div>
            <div style={{ color: COLORS.inkMuted, fontSize: 13 }}>Diferencia</div>
            <div style={{ fontWeight: 800, color: COLORS.okInk, marginTop: 2 }}>Q0.00</div>
          </div>
        </div>
      </div>

      <div
        style={{
          background: COLORS.white,
          borderRadius: 22,
          padding: "18px 20px",
          border: `1.5px solid ${COLORS.border}`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 16, fontWeight: 800 }}>Ventas · últimos 7 días</span>
          <span style={{ fontSize: 14, fontWeight: 800, color: COLORS.okInk }}>↑ 41 %</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            height: 120,
            marginTop: 16,
            gap: 10,
          }}
        >
          {bars.map((h, i) => {
            const p = spring({
              frame: frame - i * 3,
              fps,
              config: { damping: 14, stiffness: 180 },
            });
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${h * p}%`,
                  borderRadius: 10,
                  background: i === bars.length - 1 ? COLORS.coral : "#E6E0D7",
                }}
              />
            );
          })}
        </div>
      </div>

      <div
        style={{
          background: COLORS.white,
          borderRadius: 22,
          padding: "16px 20px",
          border: `1.5px solid ${COLORS.border}`,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 800 }}>Lo más vendido hoy</div>
        {[
          { name: "Rincón Clásica", qty: "11 u.", amount: "Q572" },
          { name: "Margarita (mediana)", qty: "6 u.", amount: "Q450" },
          { name: "Limonada con Menta", qty: "14 u.", amount: "Q252" },
        ].map((item) => (
          <div key={item.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}>
            <span style={{ fontWeight: 600 }}>{item.name}</span>
            <span style={{ fontFamily: FONT_MONO, fontWeight: 700 }}>
              <span style={{ color: COLORS.inkMuted, marginRight: 10 }}>{item.qty}</span>
              {item.amount}
            </span>
          </div>
        ))}
      </div>

      <div
        style={{
          background: COLORS.white,
          borderRadius: 22,
          padding: "16px 20px",
          border: `1.5px solid ${COLORS.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 14,
        }}
      >
        <div>
          <div style={{ color: COLORS.inkMuted, fontSize: 13 }}>Tus datos son tuyos</div>
          <div style={{ fontWeight: 800, fontSize: 16, marginTop: 2 }}>Exportar Excel / PDF ✓</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ color: COLORS.inkMuted, fontSize: 13 }}>A domicilio</div>
          <div style={{ fontWeight: 800, fontSize: 17, color: COLORS.coral, marginTop: 2 }}>Q525.00</div>
        </div>
      </div>
    </div>
  );
};

/**
 * Pantalla Mesero v3: Incluye badge claro de «PIN 4 dígitos · Botones grandes»
 * despejando la objeción «Mis meseros no saben de tecnología».
 */
export const WaiterPhoneScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const sent = frame > 24;

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: COLORS.creamWarm,
        color: COLORS.ink,
        fontFamily: FONT_SANS,
        padding: "58px 18px 18px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 11,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontSize: 20, fontWeight: 800 }}>Mesero · Salón</div>
        <div
          style={{
            fontSize: 12,
            fontWeight: 800,
            padding: "4px 10px",
            borderRadius: 999,
            background: COLORS.ink,
            color: COLORS.butter,
            fontFamily: FONT_MONO,
          }}
        >
          PIN ••••
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
        {[
          { id: "Mesa 1", st: "Q127 · Comiendo", active: false },
          { id: "Mesa 2", st: "Libre", active: false },
          { id: "Mesa 3", st: "Pide cuenta", active: false },
          { id: "Mesa 4", st: sent ? "En cocina ✓" : "Q104.00", active: true },
        ].map((m) => (
          <div
            key={m.id}
            style={{
              background: m.active ? COLORS.coral : COLORS.white,
              color: m.active ? COLORS.white : COLORS.ink,
              borderRadius: 16,
              padding: "11px 12px",
              border: m.active ? "none" : `1.5px solid ${COLORS.border}`,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 16 }}>{m.id}</div>
            <div style={{ fontSize: 12, opacity: m.active ? 0.94 : 0.65, marginTop: 2 }}>{m.st}</div>
          </div>
        ))}
      </div>

      <div
        style={{
          background: COLORS.white,
          borderRadius: 18,
          padding: 14,
          border: `1.5px solid ${COLORS.border}`,
          marginTop: 2,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: COLORS.coral }}>MESA 4 · #128 · Q104.00</div>
          <div style={{ marginTop: 9, fontSize: 16, fontWeight: 800 }}>2× Rincón Clásica</div>
          <div style={{ fontSize: 13, color: COLORS.coral, fontWeight: 700, marginTop: 2 }}>Sin cebolla</div>
          <div style={{ marginTop: 10, fontSize: 12, color: COLORS.inkMuted, fontWeight: 600 }}>
            Botones grandes · Sin contraseñas
          </div>
        </div>
        <div
          style={{
            background: sent ? COLORS.okSolid : COLORS.coral,
            color: COLORS.white,
            borderRadius: 14,
            padding: "14px 14px",
            textAlign: "center",
            fontWeight: 800,
            fontSize: 15,
          }}
        >
          {sent ? "Enviado a cocina ✓" : "Enviar a cocina →"}
        </div>
      </div>
    </div>
  );
};
