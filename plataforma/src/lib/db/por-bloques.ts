/* ============================================================
   LEER TODO, POR BLOQUES (auditoría «La carta que vende», CV-09)
   ------------------------------------------------------------
   PostgREST corta cada respuesta en 1,000 filas sin avisar: una carta
   de 1,200 platillos enseñaba 1,000 y el resto desaparecía en silencio.
   Esto pide de 1,000 en 1,000 (`range`) hasta que un bloque llega
   incompleto. Quien llama debe ordenar por algo ESTABLE (con un
   desempate único, p. ej. `id`) para que los bloques no se pisen.
   Un error en cualquier bloque se devuelve tal cual: una lectura a
   medias NO se hace pasar por completa.
   Casi siempre basta el primer bloque; si llega lleno, los demás se piden
   de cuatro en cuatro para que un local grande no espere uno por uno.
   ============================================================ */

export const BLOQUE = 1000;
/** Tope de seguridad: 20 bloques = 20,000 filas. */
const MAX_BLOQUES = 20;

type Respuesta<T> = { data: T[] | null; error: { code?: string; message?: string } | null };

export async function porBloques<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>,
): Promise<Respuesta<T>> {
  const todas: T[] = [];
  for (let i = 0; i < MAX_BLOQUES;) {
    const tanda = i === 0 ? 1 : Math.min(4, MAX_BLOQUES - i);
    const respuestas = await Promise.all(Array.from({ length: tanda }, async (_, k) => pedir((i + k) * BLOQUE, (i + k + 1) * BLOQUE - 1)));
    for (const { data, error } of respuestas) {
      if (error) return { data: null, error };
      todas.push(...(data ?? []));
      if (!data || data.length < BLOQUE) return { data: todas, error: null };
    }
    i += tanda;
  }
  return { data: todas, error: null };
}
