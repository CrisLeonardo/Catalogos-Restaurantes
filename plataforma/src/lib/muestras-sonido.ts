/* Muestras de audio (los .mp3 de /public/sonidos), cargadas y decodificadas
   una sola vez por pestaña. Solo cliente.

   Se decodifican con un OfflineAudioContext, que no necesita el toque del
   usuario: así el sonido ya está listo en memoria cuando llega el aviso,
   aunque el AudioContext del panel siga dormido. El AudioBuffer resultante
   lo puede tocar cualquier AudioContext.

   Si la carga falla (sin señal, archivo ausente, navegador viejo) devuelve
   null y quien llama toca su tono sintetizado de siempre: el aviso nunca
   se queda mudo. Un fallo se reintenta, pero no más de una vez cada 15 s. */

const REINTENTO_MS = 15_000;

const listas = new Map<string, AudioBuffer>();
const enCurso = new Map<string, Promise<AudioBuffer | null>>();
const ultimoIntento = new Map<string, number>();

type OfflineCtor = new (canales: number, largo: number, frecuencia: number) => OfflineAudioContext;

function decodificar(datos: ArrayBuffer): Promise<AudioBuffer> {
  const Off = (window as unknown as { OfflineAudioContext?: OfflineCtor }).OfflineAudioContext
    ?? (window as unknown as { webkitOfflineAudioContext?: OfflineCtor }).webkitOfflineAudioContext;
  if (!Off) return Promise.reject(new Error('sin OfflineAudioContext'));
  const ctx = new Off(1, 1, 44100);
  // Forma con funciones de respuesta: Safari antiguo no devuelve promesa.
  return new Promise((ok, falla) => { ctx.decodeAudioData(datos, ok, falla); });
}

/** La muestra ya decodificada, o null si todavía no está lista. */
export function muestraLista(url: string): AudioBuffer | null {
  return listas.get(url) ?? null;
}

/** Carga (una vez) y decodifica la muestra. Nunca lanza: null si falla. */
export function cargarMuestra(url: string): Promise<AudioBuffer | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const lista = listas.get(url);
  if (lista) return Promise.resolve(lista);
  const previa = enCurso.get(url);
  if (previa) return previa;

  const ahora = Date.now();
  if (ahora - (ultimoIntento.get(url) ?? 0) < REINTENTO_MS) return Promise.resolve(null);
  ultimoIntento.set(url, ahora);

  const promesa = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const buf = await decodificar(await res.arrayBuffer());
      listas.set(url, buf);
      return buf;
    } catch {
      return null;
    } finally {
      enCurso.delete(url);
    }
  })();
  enCurso.set(url, promesa);
  return promesa;
}
