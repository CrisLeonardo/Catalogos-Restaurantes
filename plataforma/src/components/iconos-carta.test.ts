import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICONOS_CARTA } from './icons-carta';
import { ICON_PATHS } from './icons';
import { PALABRAS_ICONO } from '@/lib/category-icon';
import { DIETARY_TAG_OPTIONS } from '@/lib/dietary-tags';
import { GRUPOS_DE_ICONOS } from '@/lib/iconos/catalogo';

/* La carta baja solo su tabla de íconos (auditoría de lanzamiento
   2026-11-23, LZ-12). Si un archivo de la carta pide un ícono que no está
   en ella, se pintaría vacío; si importa la tabla del panel, el teléfono
   vuelve a bajarlos todos. */

const SRC = join(__dirname, '..');
const leer = (ruta: string) => readFileSync(join(SRC, ruta), 'utf8');

function archivos(dir: string): string[] {
  return readdirSync(join(SRC, dir)).flatMap((n) => {
    const ruta = `${dir}/${n}`;
    if (statSync(join(SRC, ruta)).isDirectory()) return archivos(ruta);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [ruta] : [];
  });
}

/** Todo lo que importa la tabla de la carta, en cualquier parte de src. */
const deLaCarta = archivos('.').filter((r) => leer(r).includes("from '@/components/icons-carta'"));

describe('íconos de la carta', () => {
  it('cada ícono que nombra un archivo de la carta está en su tabla', () => {
    const faltan: string[] = [];
    for (const ruta of deLaCarta) {
      for (const [, nombre] of leer(ruta).matchAll(/['"`]([A-Za-z]+)['"`]/g)) {
        if (ICON_PATHS[nombre] && !ICONOS_CARTA[nombre]) faltan.push(`${ruta}: ${nombre}`);
      }
    }
    expect(faltan).toEqual([]);
  });

  it('la carta no importa la tabla del panel ni las piezas de la portada', () => {
    const carta = [
      ...archivos('components/menu'),
      'components/menu-shell.tsx', 'components/menu-client.tsx', 'components/my-orders.tsx',
      'components/active-order-chip.tsx', 'components/install-banner.tsx', 'components/offline-support.tsx',
      'components/brand-pattern.tsx', 'components/ui/hoja-operativa.tsx',
      // Todo lo que carga app/page.tsx (la ruta de la carta) y el error global.
      'app/page.tsx', 'app/error.tsx', 'components/islas-de-la-raiz.tsx',
    ];
    expect(carta.filter((r) => leer(r).includes("from '@/components/icons'"))).toEqual([]);
    // La portada y el selector de sucursal comparten página con la carta:
    // fijos, su código bajaba en cada carta. Van por islas-de-la-raiz.
    const fijos = /from '@\/components\/(landing-demo|landing-intro|landing-planes|site-menu|leogin-install-banner|branch-selector)'/;
    expect(['app/page.tsx', 'components/landing.tsx', 'components/site-chrome.tsx']
      .filter((r) => leer(r).split('\n').some((l) => fijos.test(l) && !l.startsWith('import type')))).toEqual([]);
  });

  it('se pueden pintar todos los íconos elegibles para categorías y platillos', () => {
    const elegibles = GRUPOS_DE_ICONOS.flatMap(([, iconos]) => iconos.map(([clave]) => clave));
    expect(elegibles).toHaveLength(79);
    expect(new Set(elegibles).size).toBe(79);
    expect(elegibles.filter((n) => !ICONOS_CARTA[n])).toEqual([]);
    // Cada uno se encuentra buscando: tiene palabras, y ninguna es de dos.
    expect(Object.keys(PALABRAS_ICONO).sort()).toEqual([...elegibles].sort());
    const palabras = Object.values(PALABRAS_ICONO).flatMap((p) => p.split(','));
    expect(palabras.filter((p, i) => palabras.indexOf(p) !== i)).toEqual([]);
  });

  it('los nombres guardados antes de la familia propia se siguen pintando', () => {
    const guardados = ['coffee', 'bagel', 'croissant', 'ice', 'cookie', 'flame', 'leaf', 'star', 'sparkle', 'milk', 'wheat',
      'utensils', 'chicken', 'fries', 'softDrink', 'pizza', 'burger', 'taco', 'steak', 'rice', 'noodles', 'shrimp', 'sandwich', 'egg'];
    expect(guardados.filter((n) => !ICONOS_CARTA[n])).toEqual([]);
  });

  it('ninguna dieta ni alérgeno se ve igual que otra', () => {
    expect(DIETARY_TAG_OPTIONS.filter((o) => !ICONOS_CARTA[o.icon])).toEqual([]);
    const vistos = DIETARY_TAG_OPTIONS.map((o) => `${o.icon}${o.sin ? ' tachado' : ''}`);
    expect(new Set(vistos).size).toBe(DIETARY_TAG_OPTIONS.length);
    for (const o of DIETARY_TAG_OPTIONS) expect(Boolean(o.sin)).toBe(o.key.startsWith('sin_'));
  });

  it('todo ícono escrito a mano en el código existe', () => {
    const faltan: string[] = [];
    for (const ruta of archivos('.')) {
      const texto = leer(ruta);
      if (!/components\/icons(-carta)?'/.test(texto)) continue;
      for (const [, nombre] of texto.matchAll(/<Icon\s+name="([^"]+)"/g)) {
        if (!ICON_PATHS[nombre]) faltan.push(`${ruta}: ${nombre}`);
      }
    }
    expect(faltan).toEqual([]);
  });

  it('el panel sigue teniendo todos', () => {
    for (const n of Object.keys(ICONOS_CARTA)) expect(ICON_PATHS[n]).toBe(ICONOS_CARTA[n]);
  });
});
