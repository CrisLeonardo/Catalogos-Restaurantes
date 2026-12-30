import type { Worksheet } from 'exceljs';

/** Tope de lectura: más que cualquier carta, para poder decir cuántas filas sobran. */
const MAX_LEIDAS = 5000;

/* Un .xlsx a filas de celdas (ficha 2.4), con exceljs. Aparte de la acción
   para poder probarlo con un libro armado en memoria. Las celdas con
   fórmula dan su resultado y el texto enriquecido se junta. */
export async function celdasDeXlsx(datos: ArrayBuffer): Promise<unknown[][] | null> {
  return (await hojasDeXlsx(datos, 1))[0] ?? null;
}

/** Todas las hojas del libro, para buscar en cuál viene la lista. */
export async function hojasDeXlsx(datos: ArrayBuffer, cuantas = 10): Promise<unknown[][][]> {
  const ExcelJS = (await import('exceljs')).default;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(datos);
  return libro.worksheets.slice(0, cuantas).map(celdasDe);
}

function celdasDe(hoja: Worksheet): unknown[][] {
  const celdas: unknown[][] = [];
  hoja.eachRow({ includeEmpty: false }, (fila) => {
    if (celdas.length > MAX_LEIDAS) return;
    celdas.push((fila.values as unknown[]).slice(1).map((v) => {
      if (v && typeof v === 'object') {
        const o = v as { text?: unknown; result?: unknown; richText?: { text: string }[] };
        if (o.richText) return o.richText.map((r) => r.text).join('');
        return o.result ?? o.text ?? '';
      }
      return v ?? '';
    }));
  });
  return celdas;
}
