export const MAX_PREGUNTA_LEO = 240;

const VACIAS = new Set([
  'a', 'acerca', 'al', 'ante', 'buenas', 'bueno', 'como', 'con', 'cual', 'cuanto', 'de', 'del', 'donde',
  'el', 'en', 'es', 'esta', 'este', 'hacer', 'hay', 'hola', 'la', 'las', 'le', 'leogin', 'lo', 'los',
  'mas', 'me', 'mi', 'mis', 'para', 'por', 'puedo', 'puede', 'que', 'quiero', 'se', 'sin', 'sobre',
  'tengo', 'tiene', 'tienen', 'tu', 'un', 'una', 'usar', 'y',
]);

const VERBOS = new Map(Object.entries({
  activa: 'activar', activo: 'activar', agrego: 'agregar', agrega: 'agregar', anado: 'agregar',
  anota: 'anotar', anoto: 'anotar', armo: 'armar', arma: 'armar', busco: 'buscar',
  cambio: 'cambiar', cambia: 'cambiar', cancelo: 'cancelar', cierro: 'cerrar',
  cobra: 'cobrar', cobro: 'cobrar', crea: 'crear', creo: 'crear', creamos: 'crear',
  descargo: 'descargar', emito: 'emitir', imprimo: 'imprimir', imprime: 'imprimir',
  acepta: 'aceptar', aceptan: 'aceptar', acepto: 'aceptar',
  pongo: 'poner', pone: 'poner', registro: 'registrar', registra: 'registrar', salgo: 'salir',
  saco: 'sacar', subo: 'subir', veo: 'ver', vendemos: 'vender', vendo: 'vender',
}));

const FLEXIONES = new Map<string, string[]>();
for (const [forma, base] of VERBOS) {
  const anteriores = FLEXIONES.get(base) ?? [];
  FLEXIONES.set(base, [...anteriores, forma]);
}

export function normalizarConsultaLeo(texto: string): string {
  return texto.slice(0, MAX_PREGUNTA_LEO).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\b(?:(por|x) ?)?(?:w(?:h?at?s+|h?at)\s*a+p+|guasap+|guatsap+|wsp|wsap|wpp)\b/g,
      (_, prefijo: string | undefined) => prefijo ? 'por whatsapp' : 'whatsapp')
    .replace(/\b(?:kiero|quieroo|kieres)\b/g, 'quiero')
    .replace(/\b(?:komo|cm)\b/g, 'como')
    .replace(/\b(?:ke|q)\b/g, 'que');
}

interface Palabra {
  original: string;
  forma: string;
}

function palabras(texto: string): Palabra[] {
  const unicas = new Map<string, Palabra>();
  for (const original of texto.split(' ')) {
    if (!original || VACIAS.has(original)) continue;
    const forma = VERBOS.get(original) ?? original;
    unicas.set(forma, { original, forma });
  }
  return [...unicas.values()];
}

function unCambio(a: string, b: string): boolean {
  if (a.length > b.length) return unCambio(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** Letras cambiadas, omitidas o intercambiadas de posición. Dos cambios solo en palabras largas. */
function distanciaCorta(a: string, b: string): number {
  if (a === b) return 0;
  const corta = Math.min(a.length, b.length);
  const larga = Math.max(a.length, b.length);
  if (corta < 4 || Math.abs(a.length - b.length) > 2 || !/^[a-z]+$/.test(a + b)) return 3;
  if (a.replace(/([a-z])\1{2,}/g, '$1') === b || b.replace(/([a-z])\1{2,}/g, '$1') === a) return 1;
  if (Math.abs(a.length - b.length) <= 1 && unCambio(a, b)) {
    // En cuatro letras acepta transposición, pero no «casa» por «caja».
    if (larga > 4 || [...a].sort().join('') === [...b].sort().join('')) return 1;
  }
  if (corta < 7 || larga < 8 || larga > 24) return 3;

  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  let dosAtras = anterior;
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(anterior[j] + 1, fila[j - 1] + 1, anterior[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        fila[j] = Math.min(fila[j], dosAtras[j - 2] + 1);
      }
    }
    dosAtras = anterior;
    anterior = fila;
  }
  return Math.min(3, anterior[b.length]);
}

/** Corrección de un vocabulario cerrado. Conserva la palabra si dos opciones compiten. */
export function corregirVocabularioLeo(texto: string, vocabulario: ReadonlySet<string>): string {
  return texto.split(' ').map(palabra => {
    if (palabra.length < 4 || vocabulario.has(palabra)) return palabra;
    let mejor = palabra;
    let costo = 3;
    let empate = false;
    for (const candidata of vocabulario) {
      const opcion = distanciaCorta(palabra, candidata);
      if (opcion < costo) {
        mejor = candidata;
        costo = opcion;
        empate = false;
      } else if (opcion < 3 && opcion === costo) empate = true;
    }
    return empate ? palabra : mejor;
  }).join(' ');
}

interface TemaBuscable {
  titulo: string;
  frases: readonly string[];
}

export interface Coincidencia<T> {
  tema: T;
  puntos: number;
  correcciones: number;
}

export function hayEmpateLeo<T>(primera: Coincidencia<T>, segunda?: Coincidencia<T>): boolean {
  if (!segunda) return false;
  return primera.puntos === segunda.puntos ||
    (primera.correcciones > 0 && segunda.correcciones > 0 && primera.puntos - segunda.puntos <= 2);
}

function distanciaEntre(a: Palabra, b: Palabra): number {
  if (a.forma === b.forma) return 0;
  const original = Math.min(distanciaCorta(a.original, b.original), distanciaCorta(a.forma, b.forma));
  if (original <= 1) return original;
  const formas = [...(FLEXIONES.get(a.forma) ?? []), a.forma];
  for (const forma of formas) {
    if (distanciaCorta(forma, b.original) === 1) return 1;
  }
  return original;
}

function costoDeFrase(claves: Palabra[], tokens: Palabra[], comparar: typeof distanciaEntre): number | undefined {
  const restantes = [...tokens];
  const pendientes: Palabra[] = [];
  for (const clave of claves) {
    const indice = restantes.findIndex(t => t.forma === clave.forma);
    if (indice < 0) pendientes.push(clave);
    else restantes.splice(indice, 1);
  }
  let total = 0;
  for (const clave of pendientes) {
    let mejor = 3;
    let indice = -1;
    for (const [i, token] of restantes.entries()) {
      const costo = comparar(clave, token);
      if (costo < mejor) {
        mejor = costo;
        indice = i;
      }
    }
    if (indice < 0) return;
    restantes.splice(indice, 1);
    total += mejor;
  }
  return total;
}

/** Puntúa la mejor forma de decir cada tema, sin sumar variantes del mismo tema. */
export function buscarTemasLeo<T extends TemaBuscable>(consulta: string, temas: readonly T[]): Coincidencia<T>[] {
  const texto = normalizarConsultaLeo(consulta);
  const tokens = palabras(texto);
  const partes = texto.split(' ');
  const textoAcotado = ` ${texto} `;
  if (!texto) return [];
  const distancias = new Map<string, number>();
  const comparar = (a: Palabra, b: Palabra) => {
    const id = `${a.original} ${b.original}`;
    const costo = distancias.get(id) ?? distanciaEntre(a, b);
    distancias.set(id, costo);
    return costo;
  };
  return temas.map(tema => {
    let puntos = 0;
    let correcciones = 0;
    function puntuar(valor: number, costo = 0) {
      if (valor > puntos || (valor === puntos && costo < correcciones)) {
        puntos = valor;
        correcciones = costo;
      }
    }
    for (const frase of [tema.titulo, ...tema.frases]) {
      const normal = normalizarConsultaLeo(frase);
      if (!normal) continue;
      const claves = palabras(normal);
      if (texto === normal) {
        puntuar(frase === tema.titulo ? 205 : 190);
      } else if (textoAcotado.includes(` ${normal} `)) {
        if (normal.includes(' ')) {
          const peso = claves.length < 2 ? 68 : 95 + claves.length * 8 + Math.min(5, normal.split(' ').length);
          puntuar(peso);
        } else if (claves.length && (normal.length >= 4 || tokens.length <= 3)) puntuar(50);
      } else if (normal.includes(' ') && normal.length >= 8 && claves.length && partes.includes(normal.replaceAll(' ', ''))) {
        puntuar(89 + claves.length * 6, 1);
      } else if (claves.length >= 2 && claves.length <= tokens.length) {
        const costo = costoDeFrase(claves, tokens, comparar);
        if (costo !== undefined && costo <= Math.min(3, claves.length)) puntuar(70 + claves.length * 9 - costo * 7, costo);
      } else if (claves.length === 1 && tokens.length <= 3) {
        if (normal.split(' ').some(p => /^(?:con|sin|no)$/.test(p) && !partes.includes(p))) continue;
        const costo = costoDeFrase(claves, tokens, comparar);
        if (costo !== undefined && (tokens.length === 1 || (claves[0].original.length >= 6 && costo <= 1))) {
          puntuar(54 - costo * 4, costo);
        }
      }
    }
    return { tema, puntos, correcciones };
  }).filter(c => c.puntos > 0).sort((a, b) => b.puntos - a.puntos);
}

/** Último recurso del panel: exige varias palabras de la consulta en el mismo paso. */
export function buscarTextoDeGuiasLeo<T extends TemaBuscable & { texto: string }>(
  consulta: string, guias: readonly T[],
): Coincidencia<T>[] {
  const tokens = palabras(normalizarConsultaLeo(consulta)).map(p => p.forma).filter(p => p.length >= 3 && !/^\d+$/.test(p));
  if (tokens.length < 2) return [];

  return guias.map(tema => {
    const titulo = palabras(normalizarConsultaLeo(tema.titulo)).map(p => p.forma);
    const claves = palabras(normalizarConsultaLeo(tema.texto)).map(p => p.forma);
    const coincidencias = tokens.filter(token => titulo.includes(token) || claves.includes(token));
    const puntos = coincidencias.length >= Math.max(2, Math.ceil(tokens.length * 0.65))
      ? 29 + coincidencias.length * 4 + coincidencias.filter(p => titulo.includes(p)).length * 3 : 0;
    return { tema, puntos, correcciones: 0 };
  }).filter(c => c.puntos > 0).sort((a, b) => b.puntos - a.puntos);
}
