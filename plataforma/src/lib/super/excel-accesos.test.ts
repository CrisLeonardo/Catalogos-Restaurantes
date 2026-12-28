import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { anotarAccesos, type AccesoParaExcel } from './excel-accesos';
import { claveDeMuestra, PERMISOS_DE_MUESTRA } from './muestra';

const acceso = (p: Partial<AccesoParaExcel>): AccesoParaExcel => ({
  nombre: 'Pizza Sol', lugar: 'Jutiapa', slug: 'pizza-sol', panel: 'leogin.test/panel/pizza-sol',
  entrar: 'https://leogin.test/panel/pizza-sol/login', usuario: 'demo@pizza-sol', clave: 'mango-4827', ...p,
});

async function libro(filas: unknown[][], titulos = ['#', 'Negocio', 'Pueblo', 'Enlace carta demo', 'Mensaje 1', 'Listo']) {
  const l = new ExcelJS.Workbook();
  l.addWorksheet('Cómo usar').addRow(['Lee esto primero']);
  const h = l.addWorksheet('Prospectos', { views: [{ state: 'frozen', ySplit: 1 }] });
  h.addRow(titulos);
  filas.forEach((f) => h.addRow(f));
  h.autoFilter = 'A1:F20';
  return (await l.xlsx.writeBuffer()) as unknown as ArrayBuffer;
}
async function hojaDe(base64: string) {
  const l = new ExcelJS.Workbook();
  await l.xlsx.load(Buffer.from(base64, 'base64') as unknown as ArrayBuffer);
  return l.getWorksheet('Prospectos')!;
}
const fila = (h: ExcelJS.Worksheet, n: number) => [7, 8, 9].map((c) => h.getRow(n).getCell(c).text);

describe('tu Excel con accesos', () => {
  it('llena las tres columnas por el enlace y, sin enlace, por nombre y pueblo', async () => {
    const datos = await libro([
      [1, 'La Pizzería del Sol', 'Jutiapa', { text: 'https://pizza-sol.distleogin.com', hyperlink: 'https://pizza-sol.distleogin.com' }, 'Hola', { formula: 'E2', result: 'Hola' }],
      [2, 'Café  Los Ámates', 'jutiapa', '', 'Buenas'],
      [3, 'Sin carta todavía', 'Jutiapa', '', 'Qué tal'],
    ]);
    const r = await anotarAccesos(datos, [
      acceso({}),
      acceso({ nombre: 'Cafe los Amates', slug: 'amates', usuario: 'demo@amates', clave: 'canela-1953' }),
      acceso({ nombre: 'Fuera de la lista', slug: 'otro' }),
    ]);
    expect(r).toMatchObject({ puestos: 2, sinFila: ['Fuera de la lista'] });
    const h = await hojaDe(r!.xlsx);
    expect(fila(h, 1)).toEqual(['Panel', 'Usuario', 'Contraseña']);
    expect(fila(h, 2)).toEqual(['leogin.test/panel/pizza-sol', 'demo@pizza-sol', 'mango-4827']);
    expect(h.getRow(2).getCell(7).formula).toBe('HYPERLINK("https://leogin.test/panel/pizza-sol/login","leogin.test/panel/pizza-sol")');
    expect(fila(h, 3).slice(1)).toEqual(['demo@amates', 'canela-1953']);
    expect(fila(h, 4)).toEqual(['', '', '']);
    expect(h.getRow(2).getCell(6).formula).toBe('E2');
    expect(h.getRow(2).getCell(5).text).toBe('Hola');
    expect(h.autoFilter).toBe('A1:I20');
    expect(h.getColumn(9).width).toBe(16);
    expect(h.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });

  it('no toca las listas desplegables ni las reglas de fecha, ni escapa mal un nombre raro', async () => {
    const l = new ExcelJS.Workbook();
    const h = l.addWorksheet('Prospectos');
    h.addRow(['Negocio', 'Estado', 'Fecha']);
    h.addRow(['Sol & <Luna>', 'Carta lista', '']);
    h.getCell('B2').dataValidation = { type: 'list', formulae: ['"Carta lista,Cliente"'] };
    const zip = await JSZip.loadAsync((await l.xlsx.writeBuffer()) as unknown as ArrayBuffer);
    const regla = '<dataValidation type="date" operator="greaterThan" sqref="C2:C9"><formula1>DATE(2026,1,1)</formula1></dataValidation>';
    const ruta = 'xl/worksheets/sheet1.xml';
    zip.file(ruta, (await zip.file(ruta)!.async('string')).replace('</dataValidations>', `${regla}</dataValidations>`));
    const datos = await zip.generateAsync({ type: 'arraybuffer' });
    const reglas = (x: string) => /<dataValidations[\s\S]*<\/dataValidations>/.exec(x)![0];

    const r = await anotarAccesos(datos, [acceso({ nombre: 'Sol & <Luna>', lugar: null, usuario: 'demo@a&b' })]);
    const salida = await (await JSZip.loadAsync(Buffer.from(r!.xlsx, 'base64'))).file(ruta)!.async('string');
    expect(reglas(salida)).toBe(reglas(await (await JSZip.loadAsync(datos)).file(ruta)!.async('string')));
    expect(salida).toContain('demo@a&amp;b');
    expect((await hojaDe(r!.xlsx)).getRow(2).getCell(5).text).toBe('demo@a&b');
  });

  it('al volver a subirlo usa las mismas columnas y borra la llave que ya no sirve', async () => {
    const datos = await libro([[1, 'Pizza Sol', 'Jutiapa', '']]);
    const primera = await anotarAccesos(datos, [acceso({})]);
    const segunda = await anotarAccesos(Buffer.from(primera!.xlsx, 'base64') as unknown as ArrayBuffer, [acceso({ nombre: 'Otro', slug: 'otro' })]);
    const h = await hojaDe(segunda!.xlsx);
    expect(h.getRow(1).actualCellCount).toBe(9);
    expect(fila(h, 2)).toEqual(['', '', '']);
  });

  it('sin una columna con el nombre del negocio no toca nada', async () => {
    expect(await anotarAccesos(await libro([[1, 2]], ['a', 'b']), [acceso({})])).toBeNull();
  });
});

describe('el acceso de muestra', () => {
  it('se dicta fácil: una palabra sin tildes y cuatro cifras', () => {
    let n = 0;
    for (let i = 0; i < 40; i += 1) expect(claveDeMuestra((tope) => (n += 7) % tope)).toMatch(/^[a-z]{3,}-\d{4}$/);
    expect(claveDeMuestra(() => 0).length).toBeGreaterThanOrEqual(8);
  });

  it('lleva el servicio y la carta, sin el equipo ni el plan', () => {
    expect(PERMISOS_DE_MUESTRA).toContain('pedidos');
    expect(PERMISOS_DE_MUESTRA).not.toContain('personal');
    expect(PERMISOS_DE_MUESTRA).not.toContain('suscripcion');
  });
});
