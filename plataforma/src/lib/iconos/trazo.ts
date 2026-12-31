/** Un ícono de Leogin: línea de 1.5 en un lienzo de 24 y su pieza sólida. */
export interface Trazo {
  /** Contorno. Vacío si el ícono es solo pieza sólida. */
  d: string;
  /** Círculos sólidos: x, y, radio, x, y, radio… */
  puntos?: readonly number[];
  /** Pieza sólida que no es un círculo. */
  relleno?: string;
}
