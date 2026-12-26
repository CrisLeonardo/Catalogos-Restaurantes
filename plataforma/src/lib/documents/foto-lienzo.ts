/* Una foto recién tomada pesa 12 megapíxeles o más. Los formatos la dibujan
   muchas veces (la tira y la pieza) y treinta por segundo en el video: antes se
   reduce al tamaño del cartel. Solo en el navegador; la foto no sale de él. */

const LADO_MAXIMO = 1600;

export type Imagen = HTMLImageElement | HTMLCanvasElement;

/** El tamaño de verdad de una foto, venga de donde venga. */
export const tamano = (im: Imagen): [number, number] => (im instanceof HTMLImageElement ? [im.naturalWidth, im.naturalHeight] : [im.width, im.height]);

/** La foto como lienzo de 1600 px de lado mayor, ya derecha. Lanza si el archivo no es una imagen que el navegador abra. */
export async function fotoALienzo(src: Blob | string): Promise<HTMLCanvasElement> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = new window.Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const c = canvas.getContext('2d');
    if (!c) throw new Error('canvas');
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}
