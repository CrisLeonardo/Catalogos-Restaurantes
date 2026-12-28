import type { Worksheet } from 'exceljs';
import { sinTildes } from '@/lib/super/clientes';
import { COLUMNAS, slugDelEnlace } from '@/lib/super/prospectos';
import { escribirCeldas, type Celda } from './xlsx-celdas';

/* ============================================================
   TU EXCEL, CON LOS ACCESOS
   ------------------------------------------------------------
   A tu propio libro solo se le llenan tres columnas: Panel, Usuario y
   Contraseña. Lo demás (mensajes, fórmulas, listas) se devuelve como
   estaba. Cada fila se reconoce por el enlace de su carta demo y, si no
   lo tiene, por nombre y pueblo.
   ============================================================ */

export type AccesoParaExcel = {
  nombre: string; lugar: string | null; slug: string;
  /** Lo que se lee en la celda y a dónde lleva. */
  panel: string; entrar: string;
  usuario: string; clave: string;
};

const TITULOS = ['Panel', 'Usuario', 'Contraseña'] as const;

const textoDe = (v: unknown): string => {
  if (!v || typeof v !== 'object') return String(v ?? '');
  const o = v as { text?: unknown; result?: unknown; richText?: { text: string }[] };
  if (o.richText) return o.richText.map((r) => r.text).join('');
  return textoDe(o.result ?? o.text ?? '');
};
const plano = (v: unknown) => sinTildes(textoDe(v)).replace(/\s+/g, ' ').trim();
const claveDe = (nombre: unknown, lugar: unknown) => `${plano(nombre)}|${plano(lugar)}`;

function buscarTitulos(hojas: Worksheet[]) {
  for (const hoja of hojas) {
    for (let n = 1; n <= Math.min(10, hoja.rowCount); n += 1) {
      const titulos: string[] = [];
      hoja.getRow(n).eachCell((c, col) => { titulos[col] = plano(c.value); });
      if (titulos.filter(Boolean).length > 1 && titulos.some((t) => (COLUMNAS.nombre as readonly string[]).includes(t))) {
        return { hoja, fila: n, titulos };
      }
    }
  }
  return null;
}

/** La primera celda de la fila que ya es un enlace: el «Panel» se le parece. */
function columnaConEnlace(hoja: Worksheet, fila: number) {
  let col = 0;
  hoja.getRow(fila).eachCell((c, n) => {
    const v = c.value as { formula?: string; hyperlink?: string } | null;
    if (!col && (v?.hyperlink || v?.formula?.startsWith('HYPERLINK'))) col = n;
  });
  return col;
}

/** null: el libro no tiene una lista con los nombres de los negocios. */
export async function anotarAccesos(datos: ArrayBuffer, accesos: AccesoParaExcel[]) {
  const ExcelJS = (await import('exceljs')).default;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(datos.slice(0));
  const lista = buscarTitulos(libro.worksheets);
  if (!lista) return null;
  const { hoja, fila: filaDeTitulos, titulos } = lista;

  const columna = (nombres: readonly string[]) => nombres.map((x) => titulos.indexOf(x)).find((i) => i > 0) ?? 0;
  const cNombre = columna(COLUMNAS.nombre);
  const cLugar = columna(COLUMNAS.lugar);
  const cCarta = columna(COLUMNAS.carta);

  let fin = titulos.length - 1;
  hoja.eachRow((f) => f.eachCell((c, col) => { if (col > fin && textoDe(c.value)) fin = col; }));
  const [cPanel, cUsuario, cClave] = TITULOS.map((t) => columna([plano(t)]) || (fin += 1));
  const nuestras = [cPanel, cUsuario, cClave];
  const cambios: Celda[] = nuestras.map((col, i) => ({ fila: filaDeTitulos, col, texto: TITULOS[i], como: cNombre }));

  const porSlug = new Map(accesos.map((a) => [a.slug, a]));
  const porNombre = new Map(accesos.map((a) => [claveDe(a.nombre, a.lugar), a]));
  const puestos = new Set<AccesoParaExcel>();
  for (let n = filaDeTitulos + 1; n <= hoja.rowCount; n += 1) {
    const f = hoja.getRow(n);
    if (!plano(f.getCell(cNombre).value)) continue;
    const enlace = cCarta ? f.getCell(cCarta).value : null;
    const slug = slugDelEnlace(textoDe(enlace)) ?? slugDelEnlace((enlace as { hyperlink?: string } | null)?.hyperlink ?? '');
    const a = (slug ? porSlug.get(slug) : undefined) ?? porNombre.get(claveDe(f.getCell(cNombre).value, cLugar ? f.getCell(cLugar).value : ''));
    if (!a) {
      // Ya es cliente o se le quitó: la llave vieja no sirve, se borra.
      if (textoDe(f.getCell(cUsuario).value).startsWith('demo@')) {
        cambios.push(...nuestras.map((col) => ({ fila: n, col, texto: null, como: cNombre })));
      }
      continue;
    }
    puestos.add(a);
    cambios.push(
      { fila: n, col: cPanel, texto: a.panel, enlace: a.entrar, como: columnaConEnlace(hoja, n) || cNombre },
      { fila: n, col: cUsuario, texto: a.usuario, como: cNombre },
      { fila: n, col: cClave, texto: a.clave, como: cNombre },
    );
  }

  const salida = await escribirCeldas(datos, hoja.name, cambios, new Map([[cPanel, 40], [cUsuario, 36], [cClave, 16]]));
  return {
    xlsx: salida.toString('base64'),
    puestos: puestos.size,
    sinFila: accesos.filter((a) => !puestos.has(a)).map((a) => a.nombre),
  };
}
