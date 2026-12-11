/** Reutiliza el motor de formato, nunca la fecha ni su resultado.
 * Los horarios revisan cientos de instantes: crear un DateTimeFormat en
 * cada uno repite la carga de zona e idioma. El límite evita acumular
 * combinaciones de configuración entre restaurantes en el servidor. */
const formatos = new Map<string, Intl.DateTimeFormat>();
const MAX_FORMATOS = 64;

export function formatoFecha(locale: string, opciones: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const clave = JSON.stringify([locale, opciones]);
  const previo = formatos.get(clave);
  if (previo) {
    formatos.delete(clave);
    formatos.set(clave, previo);
    return previo;
  }
  // Una configuración inválida sigue lanzando: cada llamador conserva su
  // propio respaldo y no se guardan errores en la caché.
  const formato = new Intl.DateTimeFormat(locale, opciones);
  formatos.set(clave, formato);
  if (formatos.size > MAX_FORMATOS) formatos.delete(formatos.keys().next().value!);
  return formato;
}
