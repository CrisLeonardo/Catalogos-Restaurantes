import { beforeEach, describe, expect, it, vi } from 'vitest';

/* Poner «El combo» en la carta: qué se guarda y cuándo no se guarda nada.
   La base se imita en memoria, solo con lo que usa esta acción. */
type Fila = Record<string, unknown>;
const h = vi.hoisted(() => ({
  tablas: { products: [] as Record<string, unknown>[], categories: [] as Record<string, unknown>[] } as Record<string, Record<string, unknown>[]>,
  escrito: [] as { tabla: string; valor: Record<string, unknown> }[],
  contexto: vi.fn(), tope: vi.fn(), registro: vi.fn(), sinCategorias: false,
}));

const db = {
  from: (tabla: string) => {
    const filtros: [string, unknown][] = [];
    let nueva: Fila | null = null;
    const filas = () => (h.tablas[tabla] ?? []).filter((f) => filtros.every(([c, v]) => f[c] === v));
    const una = async () => {
      if (!nueva) return { data: filas()[0] ?? null, error: null };
      if (tabla === 'categories' && h.sinCategorias) return { data: null, error: { code: '42501', message: 'rls' } };
      h.escrito.push({ tabla, valor: nueva });
      const con = { id: `nueva-${tabla}`, ...nueva };
      h.tablas[tabla].push(con);
      return { data: con, error: null };
    };
    const cadena: Record<string, unknown> = {
      select: () => cadena, eq: (c: string, v: unknown) => { filtros.push([c, v]); return cadena; },
      insert: (v: Fila) => { nueva = v; return cadena; }, single: una, maybeSingle: una,
      then: (listo: (v: unknown) => unknown) => Promise.resolve({ data: filas(), error: null }).then(listo),
    };
    return cadena;
  },
};

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock('@/lib/activity', () => ({ logActivity: h.registro }));
vi.mock('@/lib/catalogo/contexto', () => ({ contextoDeCatalogo: h.contexto, topeDeProductos: h.tope }));

import { crearCombo } from './combo-atrae';

const LOCAL = '11111111-1111-4111-8111-111111111111';
const id = (n: number) => `22222222-2222-4222-8222-22222222222${n}`;
const plato = (n: number, name: string, price: number, x: Fila = {}): Fila => ({
  id: id(n), restaurant_id: LOCAL, name, price, options: null, image_url: `/${n}.webp`, category_id: 'cat-1', station_id: null, is_active: true, is_available: true, sort_order: n, ...x,
});
const poner = (con: number[], precio: number, principal = 1) => crearCombo(LOCAL, { platilloId: id(principal), con: con.map(id), precio });

beforeEach(() => {
  h.tablas = {
    products: [plato(1, 'Pizza suprema', 95), plato(2, 'Pan con ajo', 30), plato(3, 'Gaseosa', 17), plato(4, 'Oculto', 10, { is_active: false }), plato(5, 'De otro', 10, { restaurant_id: 'otro' })],
    categories: [{ id: 'cat-1', restaurant_id: LOCAL, name: 'Pizzas', is_active: true, sort_order: 4, station_id: 'horno' }],
  };
  h.escrito = [];
  h.sinCategorias = false;
  h.contexto.mockReset().mockResolvedValue({ db, restaurantId: LOCAL, role: 'RESTAURANT_OWNER', userId: 'yo' });
  h.tope.mockReset().mockResolvedValue(null);
  h.registro.mockReset();
});

describe('poner el combo en la carta', () => {
  it('queda en «Combos», al precio escrito, con la foto y la cocina del platillo', async () => {
    expect(await poner([2, 3], 125)).toEqual({ ok: true, combo: { id: 'nueva-products', nombre: 'Combo Pizza suprema', precio: 125, linea: 'Pizza suprema, pan con ajo y gaseosa' } });
    expect(h.escrito[0]).toEqual({ tabla: 'categories', valor: { restaurant_id: LOCAL, name: 'Combos', sort_order: 5 } });
    expect(h.escrito[1].valor).toMatchObject({
      restaurant_id: LOCAL, category_id: 'nueva-categories', name: 'Combo Pizza suprema', description: 'Pizza suprema, pan con ajo y gaseosa', price: 125,
      image_url: '/1.webp', station_id: 'horno', is_active: true, is_available: true, sort_order: 6 - 1,
    });
    expect((h.escrito[1].valor.options as { choices: { id: string }[] }[])[0].choices.map((c) => c.id)).toEqual([id(1), id(2), id(3)]);
    expect(h.registro).toHaveBeenCalledOnce();
  });
  it('usa la sección de combos que ya tiene, aunque la llame de otra forma', async () => {
    h.tablas.categories.push({ id: 'oculta', restaurant_id: LOCAL, name: 'Combos', is_active: false, sort_order: 7 }, { id: 'suya', restaurant_id: LOCAL, name: 'Combos y Familiares', is_active: true, sort_order: 8 });
    await poner([2], 100);
    expect(h.escrito.map((e) => e.tabla)).toEqual(['products']);
    expect(h.escrito[0].valor.category_id).toBe('suya');
    h.tablas.categories.push({ id: 'exacta', restaurant_id: LOCAL, name: 'COMBOS ', is_active: true, sort_order: 9 });
    await poner([3], 100);
    expect(h.escrito[1].valor.category_id).toBe('exacta');
  });
  it('sin permiso para crear secciones, va en la del platillo', async () => {
    h.sinCategorias = true;
    await poner([2], 100);
    expect(h.escrito[0].valor.category_id).toBe('cat-1');
  });
  it('tocar dos veces no pone dos', async () => {
    await poner([2, 3], 125);
    const n = h.escrito.length;
    expect(await poner([3, 2], 110)).toMatchObject({ ok: true, combo: { id: 'nueva-products', precio: 125 } });
    expect(h.escrito).toHaveLength(n);
    h.tablas.products.at(-1)!.is_active = false;
    expect(await poner([2, 3], 125)).toMatchObject({ error: expect.stringMatching(/oculto o agotado/) });
  });
  it('no guarda nada si el precio o los platillos no cuadran', async () => {
    const malos: [Promise<unknown>, RegExp][] = [
      [poner([2, 3], 142), /menos/], [poner([2, 3], 0), /precio/], [poner([2, 3], -5), /negativo/], [poner([], 50), /con qué va/], [poner([1], 50), /con qué va/],
      [poner([4], 50), /ya no está/], [poner([5], 50), /ya no está/], [poner([2, 3, 4], 50), /hasta 3/],
      [crearCombo('x', { platilloId: id(1), con: [id(2)], precio: 50 }), /No se pudo/],
    ];
    for (const [r, dice] of malos) expect(await r).toEqual({ error: expect.stringMatching(dice) });
    expect(h.escrito).toEqual([]);
  });
  it('un combo dentro de otro no', async () => {
    await poner([2, 3], 125);
    h.tablas.products.at(-1)!.id = id(9);
    expect(await poner([9], 50)).toMatchObject({ error: expect.stringMatching(/otro combo/) });
  });
  it('sin permiso, en otro restaurante o con el plan lleno, tampoco', async () => {
    h.contexto.mockResolvedValue(null);
    expect(await poner([2], 100)).toMatchObject({ error: expect.stringMatching(/permiso/) });
    h.contexto.mockResolvedValue({ db, restaurantId: 'otro', role: 'RESTAURANT_OWNER', userId: 'yo' });
    expect(await poner([2], 100)).toMatchObject({ error: expect.stringMatching(/permiso/) });
    h.contexto.mockResolvedValue({ db, restaurantId: LOCAL, role: 'RESTAURANT_OWNER', userId: 'yo' });
    h.tope.mockResolvedValue('Llegaste al límite.');
    expect(await poner([2], 100)).toEqual({ error: 'Llegaste al límite.' });
    expect(h.escrito).toEqual([]);
  });
});
