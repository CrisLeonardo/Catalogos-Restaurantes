import { describe, expect, it } from 'vitest';
import {
  LOCAL_W, alinearMesas, cambiarTamano, convieneGirar, encuadreDelLocal, esAlAire, fondoDelLocal, girarPieza,
  lugarParaMesa, medirLocal, piezaNueva, planoAutomatico, puntoGuardado, trazarLocal,
} from './plano-dibujo';
import type { FloorPlan } from './theme/defaults';

const local: FloorPlan = {
  enabled: true,
  levels: [{ id: 's', name: 'Salón' }, { id: 't', name: 'Terraza' }],
  tables: [
    { n: 1, level: 's', x: 0.09, y: 0.47, seats: 2 },
    { n: 2, level: 's', x: 0.26, y: 0.47, seats: 4 },
    { n: 3, level: 's', x: 0.7, y: 0.7, seats: 8 },
    { n: 4, level: 't', x: 0.3, y: 0.3 },
  ],
  fixtures: [
    { id: 'k', level: 's', kind: 'kitchen', x: 0.18, y: 0.15, w: 0.36, h: 0.22 },
    { id: 'e', level: 's', kind: 'entrance', x: 0.42, y: 0.98, w: 0.16, h: 0.08 },
    { id: 'c', level: 's', kind: 'cashier', x: 0.08, y: 0.92, w: 0.11, h: 0.07 },
  ],
};

describe('medir el local', () => {
  it('solo mide lo de su nivel y las paredes rodean todo', () => {
    const m = medirLocal(local, 's', false);
    expect(m.mesas.map((t) => t.n)).toEqual([1, 2, 3]);
    for (const t of m.mesas) {
      expect(t.cx - t.a).toBeGreaterThan(m.limites.x0);
      expect(t.cy + t.b).toBeLessThan(m.limites.y1);
    }
    expect(m.mesas[2].larga).toBe(true);
    expect(m.mesas[0].larga).toBe(false);
  });

  it('la entrada no empuja la pared', () => {
    const sin = medirLocal({ ...local, fixtures: local.fixtures!.filter((f) => f.kind !== 'entrance') }, 's', false);
    expect(medirLocal(local, 's', false).limites).toEqual(sin.limites);
  });

  it('una mesa más lejos corre la pared', () => {
    const lejos = { ...local, tables: [...local.tables, { n: 9, level: 's', x: 0.95, y: 0.3 }] };
    expect(medirLocal(lejos, 's', false).limites.x1).toBeGreaterThan(medirLocal(local, 's', false).limites.x1);
  });

  it('girado conserva la izquierda y la derecha: gira, no refleja', () => {
    const n = medirLocal(local, 's', false, 800).mesas;
    const g = medirLocal(local, 's', true, 800).mesas;
    const cruz = (a: { cx: number; cy: number }, b: { cx: number; cy: number }, c: { cx: number; cy: number }) =>
      Math.sign((b.cx - a.cx) * (c.cy - a.cy) - (b.cy - a.cy) * (c.cx - a.cx));
    expect(cruz(g[0], g[1], g[2])).toBe(cruz(n[0], n[1], n[2]));
  });

  it('un nivel vacío también tiene paredes', () => {
    const { limites } = medirLocal({ ...local, tables: [], fixtures: [] }, 's', false);
    expect(limites.x1).toBeGreaterThan(limites.x0);
    expect(limites.y1).toBeGreaterThan(limites.y0);
  });
});

describe('ajustar al hueco', () => {
  it('en un teléfono vertical se gira y en una pantalla ancha no', () => {
    expect(convieneGirar(local, 's', 362, 520)).toBe(true);
    expect(convieneGirar(local, 's', 900, 640)).toBe(false);
  });

  it('el fondo se acerca a la forma del hueco', () => {
    const forma = (a: number) => {
      const e = encuadreDelLocal(medirLocal(local, 's', false, fondoDelLocal(local, 's', false, a)).limites);
      return e.w / e.h;
    };
    expect(forma(1.5)).toBeGreaterThan(forma(0.9));
  });
});

describe('trazar paredes, puerta y ventanas', () => {
  const m = medirLocal(local, 's', false);
  const t = trazarLocal(m, m.limites, false);

  it('la cocina se pega a las paredes que tiene cerca', () => {
    const k = t.cuartos.find((c) => c.pieza.kind === 'kitchen')!;
    expect(k.pieza.y).toBe(m.limites.y0);
    expect(k.pieza.x).toBe(m.limites.x0);
    expect(k.atras).toBe('top');
    expect(k.pared).toBe(true);
  });

  it('la entrada abre la pared más cercana y ninguna ventana cae encima', () => {
    expect(t.entradas).toHaveLength(1);
    const e = t.entradas[0];
    expect(e.lado).toBe('bottom');
    for (const v of t.ventanas.filter((w) => w.lado === e.lado)) {
      expect(Math.abs(v.centro - e.centro)).toBeGreaterThan(v.medio + 46);
    }
  });

  it('no hay ventanas detrás de la cocina', () => {
    const k = t.cuartos.find((c) => c.pieza.kind === 'kitchen')!.pieza;
    for (const v of t.ventanas.filter((w) => w.lado === 'top')) expect(v.centro - v.medio).toBeGreaterThan(k.x + k.w);
  });

  it('la terraza va sin ventanas ni puerta', () => {
    expect(esAlAire('Terraza')).toBe(true);
    expect(esAlAire('Jardín de atrás')).toBe(true);
    expect(esAlAire('Salón')).toBe(false);
    const a = trazarLocal(m, m.limites, true);
    expect(a.ventanas).toEqual([]);
    expect(a.entradas).toEqual([]);
  });
});

describe('sin plano dibujado', () => {
  it.each([1, 5, 12, 40, 80])('acomoda %i mesas sin encimarlas', (total) => {
    const p = planoAutomatico(Array.from({ length: total }, (_, i) => i + 1));
    expect(p.tables).toHaveLength(total);
    const m = medirLocal(p, p.levels[0].id, false, 1000);
    expect(m.separacion).toBeGreaterThan(2 * m.radio);
    for (const t of p.tables) {
      expect(t.x).toBeGreaterThan(0); expect(t.x).toBeLessThan(1);
      expect(t.y).toBeGreaterThan(0); expect(t.y).toBeLessThan(1);
    }
  });
});

describe('acomodar', () => {
  it('cada mesa nueva cae en un lugar libre', () => {
    let p = local;
    for (let n = 10; n < 22; n++) {
      const { x, y } = lugarParaMesa(p, 's');
      for (const t of p.tables.filter((o) => o.level === 's')) expect(Math.hypot(t.x - x, t.y - y)).toBeGreaterThan(0.08);
      p = { ...p, tables: [...p.tables, { n, level: 's', x, y }] };
    }
  });

  it('la segunda barra no cae encima de la primera', () => {
    const una = piezaNueva(local, 's', 'bar', 'b1');
    const otra = piezaNueva({ ...local, fixtures: [...local.fixtures!, una] }, 's', 'bar', 'b2');
    expect(otra.x).not.toBe(una.x);
  });

  it('alinear pone en fila lo que casi lo está y no encima dos mesas', () => {
    const p: FloorPlan = { ...local, fixtures: [], tables: [
      { n: 1, level: 's', x: 0.1, y: 0.5 }, { n: 2, level: 's', x: 0.3, y: 0.54 }, { n: 3, level: 's', x: 0.13, y: 0.8 },
      { n: 4, level: 's', x: 0.32, y: 0.57 }, { n: 5, level: 't', x: 0.11, y: 0.2 },
    ] };
    const a = alinearMesas(p, 's').tables;
    expect(a[0].y).toBe(a[1].y);
    expect(a[0].x).toBe(a[2].x);
    expect(Math.hypot(a[1].x - a[3].x, a[1].y - a[3].y)).toBeGreaterThan(0);
    expect(a[4]).toEqual(p.tables[4]);
    expect(p.tables[1].y).toBe(0.54);
  });

  it('el muro crece a lo largo y girarlo lo pone de pie', () => {
    const muro = piezaNueva(local, 's', 'wall', 'w');
    const largo = cambiarTamano(muro, 1);
    expect(largo.w).toBeGreaterThan(muro.w);
    expect(largo.h).toBe(muro.h);
    const pie = girarPieza(muro);
    expect(pie.h).toBeGreaterThan(pie.w);
    expect(cambiarTamano(pie, 1).h).toBeGreaterThan(pie.h);
  });

  it('arrastrar guarda el mismo punto que se ve, girado o no', () => {
    for (const girado of [false, true]) {
      const m = medirLocal(local, 's', girado, 760).mesas[1];
      const p = puntoGuardado(m.cx, m.cy, girado, 760);
      expect(p.x).toBeCloseTo(0.26, 2);
      expect(p.y).toBeCloseTo(0.47, 2);
    }
    expect(puntoGuardado(LOCAL_W * 3, -500, false, 800)).toEqual({ x: 0.96, y: 0.05 });
  });
});
