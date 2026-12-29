/* ============================================================
   EL CÓDIGO QR, DIBUJADO (SOLO CLIENTE)
   ------------------------------------------------------------
   · `codigoConLogo` ....... el código con el logo del restaurante, para los carteles
     (`impreso-art.ts`, que los acomoda en la hoja `hoja-impresa.ts`);
   · `dibujarCodigo` ......... el código solo, 1200 px, con el logo, para
     la imprenta;
   · `cargarLogo` y lo que baja archivos al aparato.
   Con logo, el código se pide con corrección de errores alta (`ecc=H`,
   aguanta ~30 % tapado) y el logo ocupa menos del 6 % del área.
   ============================================================ */

type Ecc = 'M' | 'H';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new window.Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('img'));
    i.src = src;
  });
}

/** El QR llega como SVG desde /api/qr; se pasa a PNG con fondo blanco. */
export async function qrPng(url: string, px = 600, ecc: Ecc = 'M'): Promise<string> {
  const res = await fetch(`/api/qr?url=${encodeURIComponent(url)}${ecc === 'H' ? '&ecc=H' : ''}`);
  if (!res.ok) throw new Error('qr');
  const svgUrl = URL.createObjectURL(await res.blob());
  try {
    const img = await loadImage(svgUrl);
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, px, px);
    ctx.drawImage(img, 0, 0, px, px);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/** Logo del restaurante por el proxy del mismo origen; null si no tiene. */
export async function cargarLogo(restaurantId: string): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(`/api/doc-logo/restaurant/${restaurantId}`);
    if (!res.ok) return null;
    const url = URL.createObjectURL(await res.blob());
    try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
  } catch {
    return null;
  }
}

/** El código para un cartel, con el logo del restaurante si lo tiene; si no, limpio. */
export async function codigoConLogo(url: string, px: number, logo: HTMLImageElement | null): Promise<HTMLImageElement> {
  if (!logo) return loadImage(await qrPng(url, px));
  const canvas = await qrWithLogo(url, logo, px);
  const img = await loadImage(canvas.toDataURL('image/png'));
  // Un local grande junta cien: el lienzo no se queda en la memoria.
  canvas.width = 0;
  return img;
}

/** Un logo claro y sin fondo se perdería sobre el marco blanco. */
function esClaro(logo: HTMLImageElement): boolean {
  const n = 32, [, c] = lienzo(n, n);
  c.drawImage(logo, 0, 0, n, n);
  const { data } = c.getImageData(0, 0, n, n);
  let luz = 0, tinta = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    tinta += a;
    luz += a * (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
  }
  return tinta > 0 && tinta < n * n * 0.9 && luz / tinta > 200;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** QR (+ logo al centro con su marco blanco) dibujado en un canvas, como PNG. */
async function qrWithLogo(url: string, logo: HTMLImageElement | null, px: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(await loadImage(await qrPng(url, px, logo ? 'H' : 'M')), 0, 0, px, px);
  if (logo) {
    // El marco toma la forma del logo —uno alargado se ve igual de bien que uno
    // cuadrado— sin tapar más de lo mismo.
    const ratio = logo.width / logo.height || 1, forma = Math.sqrt(Math.min(2.2, Math.max(1 / 2.2, ratio)));
    const bw = Math.round(px * 0.22 * forma), bh = Math.round((px * 0.22) / forma);
    const lado = Math.min(bw, bh), aire = lado * 0.1;
    const marco = (borde: number, color: string) => {
      ctx.fillStyle = color;
      roundRect(ctx, (px - bw) / 2 + borde, (px - bh) / 2 + borde, bw - borde * 2, bh - borde * 2, lado * 0.2 - borde * 0.5);
      ctx.fill();
    };
    marco(0, '#ffffff');
    const claro = esClaro(logo);
    if (claro) marco(aire * 0.8, '#17161a');
    const dentro = claro ? aire * 2 : aire, k = Math.min((bw - dentro * 2) / logo.width, (bh - dentro * 2) / logo.height);
    const w = logo.width * k, h = logo.height * k;
    ctx.drawImage(logo, (px - w) / 2, (px - h) / 2, w, h);
  }
  return canvas;
}

function lienzo(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  return [canvas, ctx];
}

/** El código solo, 1200 px, con el logo y un margen blanco de lectura. */
export async function dibujarCodigo(m: { url: string; logo: HTMLImageElement | null }): Promise<HTMLCanvasElement> {
  const W = 1200, pad = 72;
  const [canvas, ctx] = lienzo(W, W);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, W);
  ctx.drawImage(await qrWithLogo(m.url, m.logo, W - pad * 2), pad, pad, W - pad * 2, W - pad * 2);
  return canvas;
}

export function blobDe(canvas: HTMLCanvasElement, tipo = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), tipo));
}

/** URL local para enseñar el canvas en la pantalla; el que llama la libera. */
export async function vistaPrevia(canvas: HTMLCanvasElement): Promise<string> {
  return URL.createObjectURL(await blobDe(canvas));
}

function bajar(href: string, nombre: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Guarda el canvas como PNG. Si el archivo no se pudo hacer, lanza. */
export async function descargarPng(canvas: HTMLCanvasElement, nombre: string): Promise<void> {
  descargarBlob(await blobDe(canvas), nombre);
}

/** Guarda un archivo ya armado. */
export function descargarBlob(blob: Blob, nombre: string): void {
  const href = URL.createObjectURL(blob);
  bajar(href, nombre);
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
