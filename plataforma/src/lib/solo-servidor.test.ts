import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Ninguna pantalla puede arrastrar al navegador el cliente de servicio ni el
   de sesión del servidor: la página entera deja de compilar, y eso solo se ve
   al construir. Se sigue cada import de valores desde los archivos con
   'use client'; una acción ('use server') es la frontera y ahí se para. */

const RAIZ = join(process.cwd(), 'src');
const PROHIBIDOS = ['lib/supabase/service.ts', 'lib/supabase/server.ts'];

const archivos = new Set(
  readdirSync(RAIZ, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(ts|tsx|mjs)$/.test(f.name))
    .map((f) => relative(RAIZ, join(f.parentPath, f.name)).replace(/\\/g, '/')),
);
const texto = (f: string) => readFileSync(join(RAIZ, f), 'utf8');
const empieza = (t: string, con: string) => new RegExp(`^(?:\\s|//[^\\n]*\\n|/\\*[\\s\\S]*?\\*/)*['"]${con}['"]`).test(t);

function resolver(desde: string, a: string): string | null {
  const base = a.startsWith('@/') ? a.slice(2) : a.startsWith('.') ? join(dirname(desde), a).replace(/\\/g, '/') : null;
  if (!base) return null;
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((c) => archivos.has(c)) ?? null;
}

/** Los import y export … from que siguen ahí al compilar (sin los de solo tipos). */
function valores(t: string): string[] {
  return [...t.matchAll(/^(?:import|export)\s+(?!type\b)([^;'"]*?)from\s*['"]([^'"]+)['"]|^import\s*['"]([^'"]+)['"]/gm)]
    .filter((m) => {
      const llaves = m[1]?.trim().match(/^\{([\s\S]*)\}$/);
      return !llaves || llaves[1].split(',').map((x) => x.trim()).filter(Boolean).some((x) => !x.startsWith('type '));
    })
    .map((m) => m[2] ?? m[3]);
}

describe('lo del servidor no llega al navegador', () => {
  it('ninguna pantalla importa, ni de rebote, los clientes del servidor', () => {
    const malos: string[] = [];
    const vistos = new Set<string>();
    const pendientes: string[][] = [...archivos].filter((f) => empieza(texto(f), 'use client')).map((f) => [f]);
    expect(pendientes.length).toBeGreaterThan(100);
    while (pendientes.length) {
      const camino = pendientes.pop()!;
      const f = camino[camino.length - 1];
      if (vistos.has(f)) continue;
      vistos.add(f);
      const t = texto(f);
      if (empieza(t, 'use server')) continue;
      if (PROHIBIDOS.includes(f)) { malos.push(camino.join(' → ')); vistos.delete(f); continue; }
      for (const a of valores(t)) {
        const destino = resolver(f, a);
        if (destino) pendientes.push([...camino, destino]);
      }
    }
    expect(malos).toEqual([]);
  }, 30_000); // Lee todo `src`: con la máquina ocupada pasa de los 5 s de fábrica.
});
