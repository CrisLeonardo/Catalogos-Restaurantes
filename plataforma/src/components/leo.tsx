/* Leo, la mascota de Leogin (v5 · «L-Comanda Bistró Retro», calco vectorial
   exacto 1:1 del master limpio en docs/diseno/marca/MAQUETA_LEO_L4_BISTRO_RETRO_FINAL_2026-12-19.html).
   Sin letra «L» redundante en la esquina inferior derecha.

   El brazo, el parpadeo, el brinco feliz y las «zzz» los mueve globals.css
   (.leo-brazo, .leo-ojos, .leo-feliz, .leo-zzz) y se quedan quietos con
   «reducir movimiento».

   Cuatro expresiones:
     saluda — calco exacto 1:1 del master, brazo izquierdo saludando y timbre con «¡ding!».
     senala — mirada alerta y brazo izquierdo en pausa, sin rayitas de timbre.
     feliz  — ojos curvos de alegría sobre el mismo cuerpo exacto + destellos (sin destellos en sticker).
     duerme — ojos cerrados, sonrisa tranquila y «zzz».

   Tres niveles de detalle (mismo personaje exacto con encuadre adaptado al tamaño):
     completo — encuadre completo con brazos, guantes, zapatos, timbre y rayitas (64 px+).
     compacto — encuadre cercano en cuerpo + cara + timbre, sin rayitas sueltas (28 a 63 px).
     minimo   — encuadre muy cercano en cara + moño + cuerpo terracota (< 28 px).

   Leo vive en Leogin (la web, el panel, la billetera), NUNCA dentro del menú
   de un restaurante: ahí la marca es la del restaurante. */

import type { CSSProperties } from 'react';
import { LEO_COLOR, LEO_TRAZOS } from './leo-trazos';

export type LeoExpresion = 'saluda' | 'senala' | 'feliz' | 'duerme';
export type LeoNivel = 'completo' | 'compacto' | 'minimo';

function nivelPorTamano(size?: number): LeoNivel {
  if (size === undefined || size >= 64) return 'completo';
  return size >= 28 ? 'compacto' : 'minimo';
}

function destello(x: number, y: number, r: number) {
  return `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;
}

export function Leo({
  id = 'leo',
  className,
  expresion = 'saluda',
  size,
  nivel,
  sticker = false,
}: {
  id?: string;
  className?: string;
  expresion?: LeoExpresion;
  /** Lado en px. Sin él, el tamaño lo pone el CSS de quien lo usa. */
  size?: number;
  /** Nivel de detalle; por defecto sale del tamaño. */
  nivel?: LeoNivel;
  /** Estilo calcomanía, para logros. */
  sticker?: boolean;
}) {
  const lv = nivel ?? nivelPorTamano(size);
  const completo = lv === 'completo';
  const minimo = lv === 'minimo';
  const abiertos = expresion === 'saluda' || expresion === 'senala';
  const bellGradId = `${id}-bg`;

  // En compacto y mínimo acercamos el viewBox sobre el cuerpo, cara y timbre para que siga siendo 100% el mismo personaje.
  const viewBox = completo ? '0 0 100 100' : minimo ? '18 2 74 78' : '15.5 1.5 81.6 81.6';

  const svgClassName =
    [className, expresion === 'feliz' ? 'leo-feliz' : null, sticker ? 'leo-sticker' : null]
      .filter(Boolean)
      .join(' ') || undefined;
  const svgStyle =
    sticker && size
      ? ({ '--leo-borde': `${Math.min(4, Math.max(1.5, size * 0.03))}px` } as CSSProperties)
      : undefined;

  const mostrarRayas = completo && expresion === 'saluda' && !sticker;

  return (
    <svg
      viewBox={viewBox}
      overflow="visible"
      aria-hidden
      width={size}
      height={size}
      className={svgClassName}
      style={svgStyle}
    >
      <defs>
        <linearGradient id={bellGradId} x1="66" y1="50" x2="86" y2="63" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F6C554" />
          <stop offset="56%" stopColor={LEO_COLOR.oro} />
          <stop offset="100%" stopColor="#C8801C" />
        </linearGradient>
      </defs>

      <g className="leo-cuerpo">
        {/* Brazo izquierdo + guante blanco (animado al saludar o celebrar) */}
        {completo && (
          <g className={expresion === 'saluda' || expresion === 'feliz' ? 'leo-brazo' : undefined}>
            <path d={LEO_TRAZOS.fgArm} fill={LEO_COLOR.tinta} fillRule="evenodd" />
            <path d={LEO_TRAZOS.creamGlove} fill={LEO_COLOR.crema} fillRule="evenodd" />
            {mostrarRayas && <path d={LEO_TRAZOS.motion} fill={LEO_COLOR.tinta} fillRule="evenodd" />}
          </g>
        )}

        {/* Silueta principal 1:1 del master (cuerpo L serrado, brazo derecho, guante, timbre y zapatos) */}
        <path d={LEO_TRAZOS.fgRest} fill={LEO_COLOR.tinta} fillRule="evenodd" />
        <path d={LEO_TRAZOS.terra} fill={LEO_COLOR.terracota} fillRule="evenodd" />
        <path d={LEO_TRAZOS.creamOther} fill={LEO_COLOR.crema} fillRule="evenodd" />

        {/* Ojos: calco exacto 1:1 en saluda/senala; arcos alegres en feliz; cerrados en duerme */}
        {abiertos && (
          <g className="leo-ojos">
            <path d={LEO_TRAZOS.creamEyes} fill={LEO_COLOR.crema} fillRule="evenodd" />
          </g>
        )}
        {expresion === 'feliz' && (
          <g>
            <ellipse cx="36.8" cy="26.4" rx="5.5" ry="7.4" fill={LEO_COLOR.terracota} />
            <ellipse cx="49.4" cy="26.8" rx="5.5" ry="7.4" fill={LEO_COLOR.terracota} />
            <g stroke={LEO_COLOR.tinta} strokeWidth="2.2" fill="none" strokeLinecap="round">
              <path d="M32.4 28.4 Q36.6 22.0 40.8 28.4" />
              <path d="M45.0 28.8 Q49.2 22.4 53.4 28.8" />
            </g>
          </g>
        )}
        {expresion === 'duerme' && (
          <g>
            <ellipse cx="36.8" cy="26.4" rx="5.5" ry="7.4" fill={LEO_COLOR.terracota} />
            <ellipse cx="49.4" cy="26.8" rx="5.5" ry="7.4" fill={LEO_COLOR.terracota} />
            <ellipse cx="41.8" cy="40.6" rx="9.4" ry="6.4" fill={LEO_COLOR.terracota} />
            <g stroke={LEO_COLOR.tinta} strokeWidth="2.0" fill="none" strokeLinecap="round">
              <path d="M32.6 27.6 Q36.6 31.2 40.6 27.6" />
              <path d="M45.2 28.0 Q49.2 31.6 53.2 28.0" />
              <path d="M38.4 40.6 Q41.8 43.2 45.2 40.6" />
            </g>
          </g>
        )}

        {/* Lengua, timbre dorado, brillo y sutiles acentos de cachete y moño */}
        {expresion !== 'duerme' && <path d={LEO_TRAZOS.tongue} fill={LEO_COLOR.lengua} fillRule="evenodd" />}
        <path d={LEO_TRAZOS.gold} fill={`url(#${bellGradId})`} fillRule="evenodd" />
        <path d={LEO_TRAZOS.bellHi} fill="#FFF8E6" fillRule="evenodd" />
        {mostrarRayas && <path d={LEO_TRAZOS.ding} fill={LEO_COLOR.tinta} fillRule="evenodd" />}

        <g fill="#F4A582" opacity="0.34">
          <ellipse cx="32.2" cy="34.2" rx="3.2" ry="1.8" />
          <ellipse cx="52.4" cy="34.8" rx="3.2" ry="1.8" />
        </g>
        <g stroke="#453026" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.65">
          <path d="M35.8 53.0 Q38.4 53.6 39.8 53.6 M44.8 53.6 Q46.2 53.6 48.6 53.0" />
        </g>
        <circle cx="42.2" cy="53.7" r="1.4" fill="#3E2A21" opacity="0.55" />

        {completo && expresion === 'feliz' && !sticker && (
          <g className="leo-destellos" fill="#F6C554">
            <path d={destello(11, 13, 3.6)} />
            <path d={destello(82, 16, 3.2)} />
            <path d={destello(91, 36, 2.5)} />
          </g>
        )}
        {completo && expresion === 'duerme' && (
          <g className="leo-zzz" fill={LEO_COLOR.terracota} fontFamily="var(--font-display, 'Arial Black'), sans-serif" fontWeight="800">
            <text x="64" y="21" fontSize="8.5">z</text>
            <text x="71" y="13" fontSize="6.8">z</text>
            <text x="77" y="7" fontSize="5.2">z</text>
          </g>
        )}
      </g>
    </svg>
  );
}
