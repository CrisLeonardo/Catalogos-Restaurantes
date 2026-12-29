import { describe, expect, it } from 'vitest';
import { Workbook } from 'exceljs';
import { libroPorPartes } from './excel-por-partes';
import type { DocumentBranding } from './types';

const marca = {
  kind: 'restaurant', name: 'Rincón de prueba', subtitle: null, accentHex: '#C2542F', accentRgb: [194, 84, 47],
  onAccentHex: '#FFFFFF', logoUrl: null, currencySymbol: 'Q', currencyPosition: 'prefix', locale: 'es-GT',
} as unknown as DocumentBranding;

async function abrir(b64: string) {
  const wb = new Workbook();
  await wb.xlsx.load(Buffer.from(b64, 'base64') as unknown as ArrayBuffer);
  return wb;
}

describe('Excel grande por partes', () => {
  it('conserva el encabezado fijo, el dinero como número y el texto raro', async () => {
    const libro = await libroPorPartes(marca);
    await libro.hoja({
      nombre: 'Pedidos', titulo: 'Pedidos', subtitulo: '3 pedidos',
      columnas: ['Número', 'Cliente', 'Total'],
      filas: [['A-1', 'Ñoño & <b>Íñigo</b> 🌮', 1250.5], ['A-2', '=1+1', 0], ['A-3', null, 3]],
      dinero: [3],
    });
    await libro.hoja({ nombre: 'Vacía', titulo: 'Vacía', subtitulo: '', columnas: ['Uno'], filas: [] });
    const wb = await abrir(await libro.terminar());
    const ws = wb.getWorksheet('Pedidos')!;
    expect(ws.getCell('A1').value).toContain('Rincón de prueba');
    expect(ws.getRow(4).values).toEqual([undefined, 'Número', 'Cliente', 'Total']);
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 4 });
    expect(ws.getCell('B5').value).toBe('Ñoño & <b>Íñigo</b> 🌮');
    expect(ws.getCell('B6').value).toBe('=1+1'); // texto, no fórmula
    expect(ws.getCell('C5').value).toBe(1250.5);
    expect(ws.getCell('C5').numFmt).toBe('"Q"#,##0.00');
    expect(ws.getColumn(2).width).toBeGreaterThan(20);
    expect(wb.getWorksheet('Vacía')!.getCell('A4').value).toBe('Uno');
  });

  it('cede el turno mientras escribe: el servidor sigue atendiendo a los demás', async () => {
    const libro = await libroPorPartes(marca);
    let turnos = 0;
    let sigue = true;
    const otro = () => { turnos += 1; if (sigue) setImmediate(otro); };
    setImmediate(otro);
    await libro.hoja({
      nombre: 'Pedidos', titulo: 'Pedidos', subtitulo: '', columnas: ['Número', 'Total'],
      filas: Array.from({ length: 5_000 }, (_, i) => [`A-${i}`, i]),
    });
    sigue = false;
    expect(turnos).toBeGreaterThanOrEqual(10);
    expect((await abrir(await libro.terminar())).getWorksheet('Pedidos')!.actualRowCount).toBeGreaterThan(5_000);
  }, 20_000);
});
