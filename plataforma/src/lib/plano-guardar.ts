/* Lo que se guarda del plano, revisado antes de guardarlo.
   ------------------------------------------------------------------
   El plano llega del navegador: aquí se acota lo que se puede acotar
   (posiciones, tamaños, nombres largos) y se rechaza lo que no tiene
   arreglo. Lo usa la acción `guardarPlano`. */

import { MAX_NUMERO_MESA } from '@/lib/mesa-valida';
import type { FixtureKind, FloorFixture, FloorPlan, FloorTable } from '@/lib/theme/defaults';

export const MAX_NIVELES = 3;
const MAX_PIEZAS = 60;
const TIPOS: FixtureKind[] = ['bar', 'reception', 'cashier', 'kitchen', 'entrance', 'restroom', 'wall'];

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const numero = (v: unknown, min: number, max: number): number | null => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(Math.max(min, Math.min(max, n)) * 1000) / 1000 : null;
};
const lista = (v: unknown): Record<string, unknown>[] =>
  (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []);

/** El plano listo para guardar, o `null` si no se entiende. */
export function limpiarPlano(entrada: unknown): FloorPlan | null {
  if (!entrada || typeof entrada !== 'object') return null;
  const e = entrada as Record<string, unknown>;

  const levels = lista(e.levels)
    .map((l) => ({ id: texto(l.id, 24), name: texto(l.name, 24) }))
    .filter((l, i, todos) => l.id && todos.findIndex((o) => o.id === l.id) === i)
    .map((l, i) => ({ ...l, name: l.name || `Nivel ${i + 1}` }));
  if (levels.length < 1 || levels.length > MAX_NIVELES) return null;
  const nivel = (v: unknown) => (levels.some((l) => l.id === v) ? (v as string) : null);

  const tables: FloorTable[] = [];
  for (const t of lista(e.tables)) {
    const n = Number(t.n);
    const level = nivel(t.level);
    const x = numero(t.x, 0, 1);
    const y = numero(t.y, 0, 1);
    if (!Number.isInteger(n) || n < 1 || n > MAX_NUMERO_MESA || !level || x == null || y == null) return null;
    if (tables.some((o) => o.n === n)) return null; // dos veces la misma mesa: no se adivina cuál vale
    const seats = t.seats == null ? null : numero(t.seats, 1, 40);
    const label = texto(t.label, 24);
    tables.push({
      n, level, x, y, shape: t.shape === 'square' ? 'square' : 'circle',
      ...(seats ? { seats: Math.round(seats) } : {}),
      ...(label ? { label } : {}),
    });
  }

  const fixtures: FloorFixture[] = [];
  for (const f of lista(e.fixtures).slice(0, MAX_PIEZAS)) {
    const kind = TIPOS.find((k) => k === f.kind);
    const id = texto(f.id, 24);
    const level = nivel(f.level);
    const [x, y, w, h] = [numero(f.x, 0, 1), numero(f.y, 0, 1), numero(f.w, 0.005, 1), numero(f.h, 0.005, 1)];
    if (!kind || !id || !level || x == null || y == null || w == null || h == null) return null;
    if (fixtures.some((o) => o.id === id)) continue;
    const label = texto(f.label, 24);
    fixtures.push({ id, level, kind, x, y, w, h, ...(label ? { label } : {}) });
  }

  return { enabled: tables.length > 0, levels, tables, fixtures };
}

/** Cuántas mesas tiene el local después de acomodar: colocar una mesa nueva la crea. */
export function mesasTrasAcomodar(actuales: number, plano: FloorPlan): number {
  return Math.max(actuales, ...plano.tables.map((t) => t.n));
}

/** El número que le toca a la próxima mesa: primero las que ya existen y no están puestas. */
export function siguienteMesa(plano: FloorPlan, actuales: number): number {
  const puestas = new Set(plano.tables.map((t) => t.n));
  let n = 1;
  while (puestas.has(n)) n++;
  return n <= actuales ? n : Math.max(actuales, ...puestas) + 1;
}

/** Las mesas que existen y todavía no tienen lugar. */
export function mesasSinLugar(plano: FloorPlan, actuales: number): number[] {
  const puestas = new Set(plano.tables.map((t) => t.n));
  return Array.from({ length: Math.max(0, actuales) }, (_, i) => i + 1).filter((n) => !puestas.has(n));
}
