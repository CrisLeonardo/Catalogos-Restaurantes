/* Íconos de la carta del comensal: dibujos propios de Leogin.
   ------------------------------------------------------------
   Los trazos viven en lib/iconos. Aquí solo se pintan. El panel los usa
   por icons.tsx, que le suma los suyos con la misma firma: la carta nunca
   importa icons.tsx (iconos-carta.test.ts lo vigila). */

import { useId, type CSSProperties } from 'react';
import { ICONOS_CARTA } from '@/lib/iconos/carta';
import type { Trazo } from '@/lib/iconos/trazo';

export { ICONOS_CARTA };

/** Alias para el código de la carta que valida un nombre guardado en la base. */
export const ICON_PATHS = ICONOS_CARTA;

export interface IconProps {
  name: string;
  size?: number;
  strokeWidth?: number;
  style?: CSSProperties;
  className?: string;
}

/** El dibujo sin su `<svg>`, para meterlo en otro (patrón de marca). */
export function FormaIcono({ trazo }: { trazo: Trazo }) {
  const { d, puntos = [], relleno } = trazo;
  const circulos = [];
  for (let i = 0; i < puntos.length; i += 3) {
    circulos.push(<circle key={i} cx={puntos[i]} cy={puntos[i + 1]} r={puntos[i + 2]} fill="currentColor" stroke="none" />);
  }
  return (
    <>
      {d && <path d={d} />}
      {circulos}
      {relleno && <path d={relleno} fill="currentColor" stroke="none" />}
    </>
  );
}

/** Por debajo de 16 px la línea de 1.5 se adelgaza a menos de un píxel. */
const grosor = (size: number) => (size < 16 ? 1.9 : 1.5);

/** Pinta un ícono de la tabla dada; sin ese nombre, nada. */
export function pintarIcono(tabla: Record<string, Trazo>, { name, size = 18, strokeWidth = grosor(size), style, className }: IconProps) {
  const trazo = tabla[name];
  if (!trazo) return null;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      style={{ flexShrink: 0, display: 'block', ...style }} className={className} aria-hidden
    >
      <FormaIcono trazo={trazo} />
    </svg>
  );
}

export function Icon(props: IconProps) {
  return pintarIcono(ICONOS_CARTA, props);
}

/** Dieta o alérgeno. «Sin gluten» y «Contiene gluten» comparten dibujo: el
    que dice «sin» va tachado, con la línea separada del dibujo para que se
    distinga también en chico. El nombre lo pone siempre quien lo usa. */
export function IconoDieta({ icono, sin = false, size = 16 }: { icono: string; sin?: boolean; size?: number }) {
  const mascara = useId();
  const trazo = ICONOS_CARTA[icono];
  if (!trazo) return null;
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={grosor(size)}
      strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, display: 'block' }} aria-hidden
    >
      {sin && (
        <mask id={mascara} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <path d="M0 0h24v24H0z" fill="#fff" stroke="none" />
          <path d="M3.5 3.5l17 17" stroke="#000" strokeWidth="5" />
        </mask>
      )}
      <g mask={sin ? `url(#${mascara})` : undefined}><FormaIcono trazo={trazo} /></g>
      {sin && <path d="M3.5 3.5l17 17" />}
    </svg>
  );
}
