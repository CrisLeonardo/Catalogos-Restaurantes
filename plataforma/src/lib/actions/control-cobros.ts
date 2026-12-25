'use server';

/* Los pagos de un mes en Excel, para tu contador. Solo lee. */

import { NO_AUTORIZADO, currentSuperAdmin } from '@/lib/auth/super-admin-guard';
import { mesYAnio, fechaCorta } from '@/lib/dates';
import { getCobros } from '@/lib/db/control-cobros';
import { getControl } from '@/lib/db/control';
import { addBrandedHeader, autoFitColumns, createBrandedWorkbook, freezeHeaderRow, workbookToBase64, writeStyledTable } from '@/lib/documents/excel';
import { LEOGIN_BRANDING } from '@/lib/documents/types';
import { mesDelPago } from '@/lib/super/cobros';

export async function descargarCobrosDelMes(mes: string): Promise<{ xlsx: string; nombre: string } | { error: string }> {
  if (!(await currentSuperAdmin())) return NO_AUTORIZADO;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return { error: 'Ese mes no es válido.' };
  const [{ pagados, fallos }, { clientes }] = await Promise.all([getCobros(), getControl()]);
  // Un Excel incompleto para el contador es peor que ninguno.
  if (fallos.includes('los cobros')) return { error: 'No se pudieron leer los cobros. Inténtalo en un momento.' };

  const reales = new Map(clientes.filter((c) => c.etapa !== 'muestra').map((c) => [c.id, c.nombre]));
  const filas = pagados.filter((c) => reales.has(c.restaurantId) && c.pagadoEn && mesDelPago(c.pagadoEn) === mes).reverse();
  const monedas = [...new Set(filas.map((c) => c.moneda))];

  const wb = await createBrandedWorkbook();
  const hoja = wb.addWorksheet('Pagos');
  const columnas = ['Fecha', 'Restaurante', 'Concepto', 'Forma de pago', 'Moneda', 'Monto', 'Recibo'];
  addBrandedHeader(hoja, { branding: LEOGIN_BRANDING, title: `Pagos de ${mesYAnio(mes)}`, subtitle: `${filas.length} ${filas.length === 1 ? 'pago' : 'pagos'}`, columnsSpan: columnas.length });
  const { headerRow } = writeStyledTable(hoja, LEOGIN_BRANDING, columnas, [
    ...filas.map((c) => [fechaCorta(c.pagadoEn!), reales.get(c.restaurantId)!, c.titulo, c.metodo ?? '', c.moneda, c.monto, c.id.slice(0, 8).toUpperCase()]),
    ...monedas.map((m) => ['', '', '', 'Total', m, filas.filter((c) => c.moneda === m).reduce((t, c) => t + c.monto, 0), '']),
  ]);
  hoja.getColumn(6).numFmt = '#,##0.00';
  freezeHeaderRow(hoja, headerRow);
  autoFitColumns(hoja, { max: 46 });
  return { xlsx: await workbookToBase64(wb), nombre: `leogin-pagos-${mes}.xlsx` };
}
