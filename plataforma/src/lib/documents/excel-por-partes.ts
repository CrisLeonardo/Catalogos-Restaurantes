/* ============================================================
   EXCEL GRANDE, POR PARTES (SOLO SERVIDOR)
   ------------------------------------------------------------
   Para hojas con una fila por pedido, cobro o cliente. `excel.ts` guarda
   el libro entero en memoria hasta el final: con un año de ventas (20,000
   pedidos) agotaba la del servidor y lo reiniciaba para TODOS los
   restaurantes, y mientras lo armaba nadie más era atendido.

   Aquí cada fila se escribe y se suelta, y cada tantas se cede el turno.
   El aspecto es el mismo: banda de marca, encabezado fijo y filas alternas.
   ============================================================ */

import { Writable } from 'node:stream';
import type { Worksheet } from 'exceljs';
import { addBrandedHeader, currencyNumFmt, styleTableHeaderRow } from './excel';
import type { DocumentBranding } from './types';

export type FilaDeHoja = (string | number | null)[];

const FILAS_POR_TURNO = 500;
/** Banda, subtítulo, fila en blanco y encabezado (`addBrandedHeader`). */
const FILA_DEL_ENCABEZADO = 4;
const CEBRA = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAFAFB' } } as const;

const cederElTurno = () => new Promise<void>((sigue) => { setImmediate(sigue); });

export async function libroPorPartes(branding: DocumentBranding) {
  const { stream } = await import('exceljs');
  const trozos: Buffer[] = [];
  const salida = new Writable({
    write(trozo, _codificacion, listo) { trozos.push(Buffer.from(trozo)); listo(); },
  });
  const wb = new stream.xlsx.WorkbookWriter({ stream: salida, useStyles: true, useSharedStrings: false });
  wb.creator = 'Leogin';

  return {
    /** Una hoja completa. Se llama en orden: al terminar, esa hoja ya no se toca. */
    async hoja(h: {
      nombre: string; titulo: string; subtitulo: string; columnas: string[]; filas: FilaDeHoja[];
      /** Columnas de dinero, contando desde 1. */
      dinero?: number[];
      anchoMaximo?: number;
    }): Promise<void> {
      const ws = wb.addWorksheet(h.nombre, { views: [{ state: 'frozen', ySplit: FILA_DEL_ENCABEZADO }] }) as Worksheet;

      // El ancho y el formato van antes que las filas: lo escrito ya no cambia.
      const anchos = h.columnas.map((c) => Math.max(10, c.length));
      for (const fila of h.filas) {
        for (let c = 0; c < anchos.length; c++) {
          const largo = String(fila[c] ?? '').length;
          if (largo > anchos[c]) anchos[c] = largo;
        }
      }
      anchos.forEach((ancho, i) => { ws.getColumn(i + 1).width = Math.min(h.anchoMaximo ?? 42, ancho + 2); });
      for (const c of h.dinero ?? []) ws.getColumn(c).numFmt = currencyNumFmt(branding);

      addBrandedHeader(ws, { branding, title: h.titulo, subtitle: h.subtitulo, columnsSpan: h.columnas.length });
      const encabezado = ws.addRow(h.columnas);
      styleTableHeaderRow(ws, encabezado.number, branding);
      encabezado.commit();

      for (let i = 0; i < h.filas.length; i++) {
        const fila = ws.addRow(h.filas[i]);
        if (i % 2 === 1) for (let c = 1; c <= h.columnas.length; c++) fila.getCell(c).fill = CEBRA;
        fila.commit();
        if (i % FILAS_POR_TURNO === FILAS_POR_TURNO - 1) await cederElTurno();
      }
      ws.commit();
      await cederElTurno();
    },

    /** Cierra el libro y lo devuelve en base64. */
    async terminar(): Promise<string> {
      await wb.commit();
      return Buffer.concat(trozos).toString('base64');
    },
  };
}
