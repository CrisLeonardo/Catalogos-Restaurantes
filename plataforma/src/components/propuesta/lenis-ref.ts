import type Lenis from 'lenis';

/* El scroll suave y la escena fija se cargan por separado y bajo demanda; este
   pequeño puente deja que la escena se entere cuando el scroll suave existe. */
let actual: Lenis | null = null;
const oyentes = new Set<(l: Lenis | null) => void>();

export function fijarLenis(l: Lenis | null) {
  actual = l;
  oyentes.forEach((f) => f(l));
}

/** Avisa con el Lenis actual (ya o cuando exista). Devuelve cómo dejar de escuchar. */
export function alLenis(f: (l: Lenis | null) => void) {
  oyentes.add(f);
  if (actual) f(actual);
  return () => { oyentes.delete(f); };
}
