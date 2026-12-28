import JSZip from 'jszip';

/* ============================================================
   ESCRIBIR UNAS CELDAS SIN REHACER EL LIBRO
   ------------------------------------------------------------
   Volver a guardar un libro con exceljs le cambia las reglas de fecha
   por «NaN», le parte las listas desplegables y le angosta columnas.
   Aquí se abre el .xlsx como lo que es, un zip, y se toca solo lo pedido:
   esas celdas, el ancho de sus columnas y el filtro. El resto no cambia.
   ============================================================ */

export type Celda = {
  fila: number; col: number;
  /** null la vacía. */
  texto: string | null;
  /** Con dirección, la celda es un enlace que se lee como `texto`. */
  enlace?: string;
  /** Columna de la misma fila de la que toma borde, relleno y letra. */
  como: number;
};

export const letra = (col: number): string => (col > 26 ? letra(Math.floor((col - 1) / 26)) : '') + String.fromCharCode(65 + ((col - 1) % 26));
const numero = (letras: string) => [...letras].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);

const xml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const deXml = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const atributo = (etiqueta: string, nombre: string) => new RegExp(`\\s${nombre}="([^"]*)"`).exec(etiqueta)?.[1];

const FILAS = /(<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>))/;
const CELDAS = /<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g;

function celdaXml(c: Celda, estilo: string | undefined) {
  const abre = `<c r="${letra(c.col)}${c.fila}"${estilo ? ` s="${estilo}"` : ''}`;
  if (c.texto === null) return `${abre}/>`;
  if (c.enlace) {
    const comillas = (t: string) => `"${t.replace(/"/g, '""')}"`;
    return `${abre} t="str"><f>${xml(`HYPERLINK(${comillas(c.enlace)},${comillas(c.texto)})`)}</f><v>${xml(c.texto)}</v></c>`;
  }
  return `${abre} t="inlineStr"><is><t xml:space="preserve">${xml(c.texto)}</t></is></c>`;
}

function escribirFila(fila: string, cambios: Celda[]) {
  const abre = /^<row\b[^>]*?(?=\/?>)/.exec(fila)![0].replace(/\sspans="[^"]*"/, '');
  const celdas = new Map<number, string>();
  for (const c of fila.match(CELDAS) ?? []) {
    const ref = /\sr="([A-Z]+)\d+"/.exec(c)?.[1];
    if (!ref) throw new Error('celdas sin referencia');
    celdas.set(numero(ref), c);
  }
  const estilo = (col: number) => { const c = celdas.get(col); return c ? atributo(c.slice(0, c.indexOf('>') + 1), 's') : undefined; };
  // Los estilos se leen antes de escribir: una columna nueva puede copiar de otra.
  const nuevas = cambios.map((c) => [c.col, celdaXml(c, estilo(c.como))] as const);
  for (const [col, c] of nuevas) celdas.set(col, c);
  return `${abre}>${[...celdas].sort((a, b) => a[0] - b[0]).map(([, c]) => c).join('')}</row>`;
}

/** Los anchos van en rangos que no se pueden pisar: se parte el que estorbe. */
function escribirAnchos(hoja: string, anchos: Map<number, number>) {
  let columnas = (/<cols>([\s\S]*?)<\/cols>/.exec(hoja)?.[1].match(/<col\b[^>]*\/>/g) ?? [])
    .map((c) => ({ min: Number(atributo(c, 'min')), max: Number(atributo(c, 'max')), c }));
  const conRango = (c: string, min: number, max: number) => ({ min, max, c: c.replace(/\smin="\d+"/, ` min="${min}"`).replace(/\smax="\d+"/, ` max="${max}"`) });
  for (const [col, ancho] of anchos) {
    columnas = columnas.flatMap((x) => (col < x.min || col > x.max ? [x] : [
      ...(x.min < col ? [conRango(x.c, x.min, col - 1)] : []),
      ...(x.max > col ? [conRango(x.c, col + 1, x.max)] : []),
    ]));
    columnas.push({ min: col, max: col, c: `<col min="${col}" max="${col}" width="${ancho}" customWidth="1"/>` });
  }
  const todas = `<cols>${columnas.sort((a, b) => a.min - b.min).map((x) => x.c).join('')}</cols>`;
  return /<cols>[\s\S]*?<\/cols>/.test(hoja) ? hoja.replace(/<cols>[\s\S]*?<\/cols>/, todas) : hoja.replace('<sheetData', `${todas}<sheetData`);
}

/** «A1:X134» hasta la columna `ultima`, si se quedaba corto. */
const estirar = (rango: string, ultima: number) => rango.replace(/(:\$?)([A-Z]+)/, (todo, dos: string, col: string) => (numero(col) < ultima ? `${dos}${letra(ultima)}` : todo));

export async function escribirCeldas(datos: ArrayBuffer, nombreDeHoja: string, cambios: Celda[], anchos: Map<number, number>): Promise<Buffer> {
  const zip = await JSZip.loadAsync(datos);
  // Sin entradas de carpeta: un .xlsx no las trae.
  const guardar = (ruta: string, texto: string) => zip.file(ruta, texto, { createFolders: false });
  const leer = async (ruta: string) => {
    const f = zip.file(ruta);
    if (!f) throw new Error(`falta ${ruta}`);
    return f.async('string');
  };
  let libro = await leer('xl/workbook.xml');
  const hojas = libro.match(/<sheet\b[^>]*\/>/g) ?? [];
  const indice = hojas.findIndex((h) => deXml(atributo(h, 'name') ?? '') === nombreDeHoja);
  const id = indice < 0 ? undefined : atributo(hojas[indice], 'r:id');
  const relaciones = await leer('xl/_rels/workbook.xml.rels');
  const destino = (relaciones.match(/<Relationship\b[^>]*>/g) ?? []).find((r) => atributo(r, 'Id') === id);
  const target = destino && atributo(destino, 'Target');
  if (!target) throw new Error('no se halló la hoja');
  const ruta = target.startsWith('/') ? target.slice(1) : `xl/${target}`;

  let hoja = await leer(ruta);
  const datosDeHoja = /<sheetData\b[^>]*>([\s\S]*?)<\/sheetData>/.exec(hoja);
  if (!datosDeHoja) throw new Error('hoja sin datos');
  const porFila = new Map<number, Celda[]>();
  for (const c of cambios) porFila.set(c.fila, [...(porFila.get(c.fila) ?? []), c]);
  const filas = datosDeHoja[1].split(FILAS).map((parte) => {
    if (!parte.startsWith('<row')) return parte;
    const suyos = porFila.get(Number(atributo(parte.slice(0, parte.indexOf('>') + 1), 'r')));
    if (!suyos) return parte;
    porFila.delete(suyos[0].fila);
    return escribirFila(parte, suyos);
  }).join('');
  if (porFila.size) throw new Error('faltan filas en la hoja');
  hoja = hoja.replace(datosDeHoja[1], () => filas);
  hoja = escribirAnchos(hoja, anchos);

  const ultima = Math.max(...anchos.keys());
  hoja = hoja.replace(/(<(?:dimension|autoFilter)\b[^>]*\sref=")([^"]+)(")/g, (_, a: string, rango: string, c: string) => `${a}${estirar(rango, ultima)}${c}`);
  guardar(ruta, hoja);
  libro = libro.replace(/<definedName\b[^>]*name="_xlnm\._FilterDatabase"[^>]*>[^<]*<\/definedName>/g,
    (n) => (atributo(n, 'localSheetId') === String(indice) ? n.replace(/>([^<]*)</, (_, rango: string) => `>${estirar(rango, ultima)}<`) : n));
  guardar('xl/workbook.xml', libro);

  // El orden de cálculo que guardó Excel puede nombrar celdas que ya no tienen fórmula: que lo rehaga.
  if (zip.file('xl/calcChain.xml')) {
    zip.remove('xl/calcChain.xml');
    guardar('xl/_rels/workbook.xml.rels', relaciones.replace(/<Relationship\b[^>]*calcChain[^>]*\/>/, ''));
    guardar('[Content_Types].xml', (await leer('[Content_Types].xml')).replace(/<Override\b[^>]*calcChain[^>]*\/>/, ''));
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
