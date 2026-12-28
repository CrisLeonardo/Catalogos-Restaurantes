/* Todo lo que cambia algo desde el super admin deja su nota en la bitácora.
   ------------------------------------------------------------
   Auditoría del 24-dic-2026: cuatro archivos de acciones no anotaban nada
   (cobros, portada, llaves y la cola) y otro solo una parte. Olvidarlo es
   fácil y no se nota hasta que hace falta saber quién cambió un precio. Esto
   lee el código: una acción nueva sin nota no pasa.

   Y de paso, que nadie vuelva a escribir su propio candado: la copia que
   había en cobros no miraba el segundo paso. */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(process.cwd(), 'src', 'lib', 'actions');
const archivos = readdirSync(DIR).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));

/** Solo leen (o entregan lo que ya se ve en pantalla). */
const LECTURAS = new Set(['indiceDelBuscador', 'listThemeTemplates', 'getApiKeys', 'historiaDelAsunto', 'descargarCobrosDelMes', 'excelConAccesos']);

type Accion = { archivo: string; nombre: string; cuerpo: string };
const acciones: Accion[] = archivos.flatMap((archivo) => {
  const texto = readFileSync(join(DIR, archivo), 'utf8');
  return texto.split(/^(?=export async function )/m).slice(1).map((cuerpo) => ({
    archivo, cuerpo, nombre: /^export async function (\w+)/.exec(cuerpo)![1],
  }));
});
/** `objetivo`, `guardar` y `guardarAjustes` son los pasos comunes de cuentas, la cola y los ajustes. */
const delSuper = acciones.filter((a) => /currentSuperAdmin\(|superAdminConfirmado\(|verifySuperAdmin\(|await objetivo\(/.test(a.cuerpo));

describe('acciones del super admin', () => {
  it('encuentra las acciones (si no, esta prueba no prueba nada)', () => {
    expect(delSuper.length).toBeGreaterThan(40);
    expect(delSuper.map((a) => a.nombre)).toEqual(expect.arrayContaining(['voidInvoice', 'createApiKeyAction', 'saveLandingContent', 'deleteAccount']));
  });

  it('cada una que cambia algo deja su nota', () => {
    const sinNota = delSuper
      .filter((a) => !LECTURAS.has(a.nombre) && !/logSuper\(|return guardar\(sesion|await guardarAjustes\(sesion/.test(a.cuerpo))
      .map((a) => `${a.archivo}: ${a.nombre}`);
    expect(sinNota).toEqual([]);
  });

  it('nadie escribe su propio candado de super admin', () => {
    const propios = archivos.filter((f) => /function \w*[sS]uperAdmin\w*\(/.test(readFileSync(join(DIR, f), 'utf8')));
    expect(propios).toEqual([]);
  });
});
