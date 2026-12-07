import { buscarTemasLeo, hayEmpateLeo, MAX_PREGUNTA_LEO } from './coincidencias-leo';

export interface PreguntaPublica {
  id: string;
  q: string;
  a: string;
  frases: readonly string[];
  enlace?: { href: string; texto: string };
  sugerencia?: string;
  etiqueta?: string;
  siguientes?: readonly string[];
  planRelacionado?: string;
  nombrePlan?: string;
  funcion?: { nombre: string; planes: readonly string[] };
}

/** Solo responde cuando hay un tema con mejor evidencia que el resto. */
export function responderPreguntaPublica(pregunta: string, temas: readonly PreguntaPublica[]): PreguntaPublica | undefined {
  const [mejor, otra] = coincidenciasPublicas(pregunta, temas);
  if (mejor && !hayEmpateLeo(mejor, otra)) return mejor.tema;
}

function coincidenciasPublicas(pregunta: string, temas: readonly PreguntaPublica[]) {
  return buscarTemasLeo(pregunta, temas.map(tema => ({ ...tema, titulo: tema.q })));
}

export function opcionesParaAclarar(pregunta: string, temas: readonly PreguntaPublica[]): PreguntaPublica[] {
  const [mejor, otra] = coincidenciasPublicas(pregunta, temas);
  if (mejor && otra && hayEmpateLeo(mejor, otra)) return [mejor.tema, otra.tema];
  return [];
}

/** Separa preguntas explícitas. Conserva otra intervención si falta información de una parte. */
export function responderPreguntasPublicas(pregunta: string, temas: readonly PreguntaPublica[]) {
  const partes = pregunta.slice(0, MAX_PREGUNTA_LEO).split(/\?|;|\n/)
    .map(p => p.replace(/^[\s¿¡,.]+|[\s!,.]+$/g, '')).filter(Boolean);
  const respuestas = new Map<string, PreguntaPublica>();
  let incompleta = partes.length > 3;
  for (const parte of partes.slice(0, 3)) {
    const segmentos = parte.split(/\s+y\s+/i);
    const porSegmento = segmentos.slice(0, 3).map(s => responderPreguntaPublica(s, temas));
    if (segmentos.length > 1 && segmentos.length <= 3 && porSegmento.every(t => t !== undefined)) {
      for (const tema of porSegmento) respuestas.set(tema.id, tema);
    } else {
      const tema = segmentos.length === 1 ? porSegmento[0] : responderPreguntaPublica(parte, temas);
      if (tema) respuestas.set(tema.id, tema);
      else if (partes.length > 1) incompleta = true;
    }
  }
  return { temas: [...respuestas.values()].slice(0, 3), incompleta: incompleta || respuestas.size > 3 };
}
