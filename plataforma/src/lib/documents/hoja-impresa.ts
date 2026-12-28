/* ============================================================
   LA HOJA QUE SALE DE LA IMPRESORA (SOLO CLIENTE)
   ------------------------------------------------------------
   Acomoda las piezas en la hoja carta, con sus líneas de corte y de
   doblez, y arma el PDF. La vista «La hoja» y el archivo son el mismo
   dibujo; el PDF, a diez puntos por milímetro (254 ppp).
   ============================================================ */

import { createDoc } from '@/lib/documents/pdf';
import { dibujarImpreso, type PiezaImpresa } from '@/lib/documents/impreso-art';
import { hojaDe, piezasEnHoja, type Tamano } from '@/lib/impresos';

export const PUNTOS_POR_MM = 10;
const GRIS = '#71717a', CORTE = '#a1a1aa', FUENTE = 'Helvetica, Arial, sans-serif';

/** Dibuja una hoja. `piezaDe` arma la de cada puesto; `null` en `van` = la general. */
export function dibujarHoja(van: readonly (number | null)[], t: Tamano, piezaDe: (mesa: number | null) => PiezaImpresa, porMm = PUNTOS_POR_MM): HTMLCanvasElement {
  const hoja = hojaDe(t), canvas = document.createElement('canvas'), k = porMm, o = t.orilla ?? 0;
  canvas.width = Math.round(hoja.w * k);
  canvas.height = Math.round(hoja.h * k);
  const c = canvas.getContext('2d');
  if (!c) throw new Error('canvas');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = 'high';
  const puestos = piezasEnHoja(t).slice(0, van.length);
  let hecha: { mesa: number | null; im: HTMLCanvasElement } | null = null;
  puestos.forEach((p, i) => {
    if (!hecha || hecha.mesa !== van[i]) { if (hecha) hecha.im.width = 0; hecha = { mesa: van[i], im: dibujarImpreso(piezaDe(van[i]), t.w * k) }; }
    const { im } = hecha, x = Math.round((p.x + o) * k), y = Math.round((p.y + o) * k), w = im.width, h = im.height;
    if (!t.doble) { c.drawImage(im, x, y); return; }
    // La cara de atrás va de cabeza: al doblar por arriba queda derecha.
    c.save();
    c.translate(x + w, y + h);
    c.rotate(Math.PI);
    c.drawImage(im, 0, 0);
    c.restore();
    c.drawImage(im, x, y + h);
    c.fillStyle = GRIS;
    c.textAlign = 'center';
    c.font = `600 ${3.4 * k}px ${FUENTE}`;
    c.fillText('Dobla y pega aquí', x + w / 2, y + 2 * h + 11.4 * k);
  });
  if (hecha) (hecha as { im: HTMLCanvasElement }).im.width = 0;

  c.strokeStyle = CORTE;
  c.lineWidth = Math.max(1, 0.25 * k);
  const linea = (x1: number, y1: number, x2: number, y2: number) => { c.beginPath(); c.moveTo(x1 * k, y1 * k); c.lineTo(x2 * k, y2 * k); c.stroke(); };
  if (o) {
    // La hoja es la pieza: solo se parte si son varias.
    c.setLineDash([1.8 * k, 1.4 * k]);
    for (let i = 1; i < t.columnas; i++) linea(hoja.w / t.columnas * i, 0, hoja.w / t.columnas * i, hoja.h);
    return canvas;
  }
  c.setLineDash([1.8 * k, 1.4 * k]);
  for (const p of puestos) c.strokeRect(p.x * k, p.y * k, p.w * k, p.h * k);
  if (t.doble) {
    c.setLineDash([0.5 * k, 1.1 * k]);
    for (const p of puestos) for (const y of [p.y + t.h, p.y + 2 * t.h]) linea(p.x - 4, y, p.x + p.w + 4, y);
  }
  c.setLineDash([]);
  const fin = Math.max(...puestos.map((p) => p.y + p.h));
  c.fillStyle = GRIS;
  c.textAlign = 'center';
  c.font = `500 ${2.8 * k}px ${FUENTE}`;
  c.fillText(`${t.doble ? 'Corta por la línea, dobla por los puntos y pega la pestaña.' : 'Corta por la línea.'} Imprime en «Tamaño real» o al 100 %.`, (hoja.w / 2) * k, Math.min(fin + 5, hoja.h - 5) * k);
  return canvas;
}

/** El PDF con todas las hojas, listo para bajarlo o mandarlo a la impresora. */
export async function pdfDeHojas(hojas: readonly (readonly (number | null)[])[], t: Tamano, piezaDe: (mesa: number | null) => PiezaImpresa, o: { alAbrir?: boolean; avance?: (n: number) => void } = {}): Promise<Blob> {
  const { w, h } = hojaDe(t), doc = await createDoc({ format: 'letter', orientation: t.apaisada ? 'l' : 'p' });
  for (const [i, van] of hojas.entries()) {
    if (i) doc.addPage('letter', t.apaisada ? 'l' : 'p');
    const canvas = dibujarHoja(van, t, piezaDe);
    doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h, `hoja-${i}`);
    // Un teléfono no aguanta muchas hojas a la vez en la memoria.
    canvas.width = 0;
    o.avance?.(i + 1);
    await new Promise((ok) => setTimeout(ok));
  }
  if (o.alAbrir) doc.autoPrint();
  const blob = doc.output('blob');
  if (!blob.size) throw new Error('pdf');
  return blob;
}
