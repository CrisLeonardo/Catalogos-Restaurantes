/**
 * Manda un texto a otra aplicación: la hoja de compartir del teléfono o, en
 * una computadora, el portapapeles. Lo usa el pedido entre amigos.
 *
 * El navegador solo abre la hoja si el toque fue hace un instante: si entre
 * medio hubo que esperar al servidor puede negarse, y entonces se copia.
 */
export async function mandarTexto(texto: string): Promise<'mandado' | 'copiado' | 'cancelado' | 'no'> {
  try {
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text: texto });
      return 'mandado';
    }
  } catch (e) {
    if ((e as { name?: string })?.name === 'AbortError') return 'cancelado';
  }
  try {
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch {
    return 'no';
  }
}
