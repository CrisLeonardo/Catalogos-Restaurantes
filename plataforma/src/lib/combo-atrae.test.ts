import { describe, expect, it } from 'vitest';
import type { PlatilloAtrae } from './atrae-clientes';
import { comboDe, esCombo, faltaEnCombo, listaDicha, losQueVan, nombreDelCombo, opcionesDelCombo, paraElCombo, partesDe, renglonesDelCombo, seArmaCombo, traeJusto } from './combo-atrae';
import { problemaDeGrupo } from './catalogo/reglas';
import { grupoPendiente, precioEnCarta, seleccionInicial } from './menu/opciones';
import { resolveItemOptions } from './order-options';
import type { ProductOptionGroup } from '@/types';

const plato = (id: string, nombre: string, precioTexto: string, x: Partial<PlatilloAtrae> = {}): PlatilloAtrae => ({ id, nombre, precioTexto, foto: `/${id}.webp`, puntos: null, masPedido: false, lugar: null, nuevo: false, ...x });
const PIZZA = plato('p', 'Pizza suprema', 'Q95'), PAN = plato('a', 'Pan con ajo', 'Q30'), GASEOSA = plato('g', 'Gaseosa', 'Q17'), CAFE = plato('c', 'Capuchino', 'Q22'), PAY = plato('y', 'Pay de queso', 'Q28');
const CARTA = [PIZZA, PAN, CAFE, PAY, GASEOSA];
const combo = (id: string, nombre: string, precioTexto: string, de: PlatilloAtrae[], x: Partial<PlatilloAtrae> = {}) => plato(id, nombre, precioTexto, { partes: de.map((p) => ({ id: p.id, nombre: p.nombre })), ...x });

describe('con qué se junta', () => {
  it('un plato con algo de tomar y un café con algo dulce', () => {
    expect(paraElCombo(CARTA, PIZZA)[0].id).toBe('g');
    expect(paraElCombo(CARTA, CAFE).slice(0, 2).map((p) => p.id)).toEqual(['a', 'y']);
    expect(paraElCombo(CARTA, PAY)[0].id).toBe('c');
    expect(paraElCombo(CARTA, PIZZA).map((p) => p.id)).not.toContain('p');
  });
  it('un combo dentro de otro no, ni lo que no tiene precio', () => {
    const carta = [...CARTA, combo('k', 'Combo x', 'Q50', [CAFE, PAY]), plato('s', 'Según peso', 'Consultar')];
    expect(paraElCombo(carta, PIZZA).some((p) => p.id === 'k' || p.id === 's')).toBe(false);
    expect(seArmaCombo(carta, carta[5])).toBe(false);
    expect(seArmaCombo(carta, carta[6])).toBe(false);
    expect(seArmaCombo([PIZZA], PIZZA)).toBe(false);
    expect(seArmaCombo(CARTA, PIZZA)).toBe(true);
  });
  it('manda lo que escogió el dueño, hasta dos y sin repetir', () => {
    expect(losQueVan(CARTA, PIZZA, ['a', 'a', 'g', 'c']).map((p) => p.id)).toEqual(['a', 'g']);
    expect(losQueVan(CARTA, PIZZA, ['ya-no-existe'])).toEqual([]);
  });
  it('al volver, sale el combo que ya armó con ese platillo', () => {
    const carta = [...CARTA, combo('k', 'Combo Pizza', 'Q125', [PIZZA, PAN, GASEOSA])];
    expect(losQueVan(carta, PIZZA, undefined).map((p) => p.id)).toEqual(['a', 'g']);
    expect(comboDe(carta, PIZZA, {})).toMatchObject({ precio: 'Q125', enCarta: { id: 'k', nombre: 'Combo Pizza' } });
  });
});

describe('lo que dice el cartel', () => {
  it('mientras no está en la carta: lo que suman y lo que falta', () => {
    const sin = comboDe(CARTA, PIZZA, { con: ['a', 'g'] });
    expect(sin).toMatchObject({ precio: '', suman: 'Q142', separado: 'Q142', enCarta: null, juntas: ['/a.webp', '/g.webp'] });
    expect(faltaEnCombo(sin)).toMatch(/precio/);
    expect(faltaEnCombo(comboDe(CARTA, PIZZA, { con: [], precioCombo: 90 }))).toMatch(/con qué va/);
    expect(faltaEnCombo(comboDe(CARTA, PIZZA, { con: ['a', 'g'], precioCombo: 125 }))).toBeNull();
  });
  it('un combo que no ahorra nada no se puede poner ni se compara', () => {
    for (const precioCombo of [142, 150]) {
      const c = comboDe(CARTA, PIZZA, { con: ['a', 'g'], precioCombo });
      expect(c).toMatchObject({ separado: '', suman: 'Q142' });
      expect(faltaEnCombo(c)).toMatch(/menos/);
    }
  });
  it('el de la carta manda con su precio, aunque se escriba otro', () => {
    const carta = [...CARTA, combo('k', 'Combo Pizza', 'Q125', [PIZZA, GASEOSA])];
    const c = comboDe(carta, PIZZA, { con: ['g'], precioCombo: 60 });
    expect(c.precio).toBe('Q125');
    // Q125 no es menos que Q112: no se dice «por separado».
    expect(c.separado).toBe('');
    expect(faltaEnCombo(c)).toBeNull();
  });
  it('uno que armó en Menú: se nombra el platillo si las partes no lo dicen', () => {
    const de = (nombre: string, ...partes: string[]) => comboDe(CARTA, plato('k', nombre, 'Q55', { partes: partes.map((n, i) => ({ id: `x${i}`, nombre: n })) }), {}).partes.map((p) => p.nombre);
    expect(de('Hamburguesa', 'Papas', 'Bebida')).toEqual(['Hamburguesa', 'Papas', 'Bebida']);
    expect(de('Combo familiar', 'Pizza', 'Bebida')).toEqual(['Pizza', 'Bebida']);
    expect(de('Hamburguesa', 'Hamburguesa', 'Papas')).toEqual(['Hamburguesa', 'Papas']);
  });
  it('sin el precio de cada parte no se inventa cuánto ahorra', () => {
    const c = comboDe(CARTA, plato('k', 'Combo familiar', 'Q55', { partes: [{ id: 'x', nombre: 'Pizza' }, { id: 'z', nombre: 'Bebida' }] }), {});
    expect(c).toMatchObject({ precio: 'Q55', separado: '', juntas: [] });
  });
  it('con una foto propia enseña esa; si a una parte le falta la suya, sale una sola', () => {
    expect(comboDe([...CARTA], combo('k', 'Combo Pizza', 'Q99', [PIZZA, GASEOSA], { foto: '/todo.webp' }), {}).juntas).toEqual([]);
    expect(comboDe([...CARTA], combo('k', 'Combo Pizza', 'Q99', [PIZZA, GASEOSA], { foto: PIZZA.foto }), {}).juntas).toEqual(['/g.webp']);
    expect(comboDe([PIZZA, { ...PAN, foto: null }], PIZZA, { con: ['a'] }).juntas).toEqual([]);
  });
  it('más de cuatro cosas se resumen', () => {
    expect(renglonesDelCombo(['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco'].map((nombre) => ({ nombre })))).toEqual(['Uno', 'Dos', 'Tres', 'y 2 cosas más']);
  });
  it('un grupo de una sola parte no es un combo', () => {
    expect(esCombo({ ...PIZZA, partes: [{ id: 'x', nombre: 'Papas' }] })).toBe(false);
  });
});

describe('para crearlo en la carta', () => {
  const tamano: ProductOptionGroup = { id: 't', name: 'Tamaño', type: 'single', required: true, defaultChoiceId: 'g', choices: [{ id: 'g', name: 'Grande', priceDelta: 30 }, { id: 'm', name: 'Mediana', priceDelta: 10 }] };
  const masa: ProductOptionGroup = { id: 'm', name: 'Masa', type: 'single', required: true, defaultChoiceId: 'q', choices: [{ id: 'q', name: 'Con queso', priceDelta: 15 }, { id: 'd', name: 'Delgada', priceDelta: 0 }] };
  const extras: ProductOptionGroup = { id: 'e', name: 'Extras', type: 'multi', max: 3, choices: [{ id: 'q', name: 'Queso', priceDelta: 5 }] };

  it('se nombra solo y no repite un nombre', () => {
    const ns = ['Pizza suprema', 'Pan con ajo', 'Gaseosa'];
    expect(listaDicha(ns)).toBe('Pizza suprema, pan con ajo y gaseosa');
    expect(nombreDelCombo(ns, [])).toBe('Combo Pizza suprema');
    expect(nombreDelCombo(ns, ['combo pizza SUPREMA '])).toBe('Combo Pizza suprema con pan con ajo y gaseosa');
    expect(nombreDelCombo(ns, ['Combo Pizza suprema', 'Combo Pizza suprema con pan con ajo y gaseosa'])).toMatch(/ 2$/);
    expect(nombreDelCombo(['x'.repeat(120), 'y'.repeat(120)], []).length).toBeLessThanOrEqual(120);
  });
  it('se abre en la carta al precio que dice el cartel, y pregunta lo que la cocina necesita', () => {
    const gs = opcionesDelCombo([{ id: 'p', name: 'Pizza', options: [tamano, masa, extras] }, { id: 'g', name: 'Gaseosa', options: null }]);
    expect(precioEnCarta(125, gs)).toBe(125);
    expect(gs.map((g) => [g.name, g.type])).toEqual([['Incluye', 'combo'], ['Masa · Pizza', 'single']]);
    expect(gs[0].choices[0].variants).toEqual([{ id: 'm', name: 'Mediana', priceDelta: 0 }, { id: 'g', name: 'Grande', priceDelta: 20 }]);
    // La masa con queso cuesta más: ya no viene marcada.
    expect(gs[1].defaultChoiceId).toBeUndefined();
    for (const g of gs) expect(problemaDeGrupo(g)).toBeNull();
    expect(new Set(gs.map((g) => g.id)).size).toBe(gs.length);
    expect(partesDe(gs)).toEqual([{ id: 'p', nombre: 'Pizza' }, { id: 'g', nombre: 'Gaseosa' }]);
    // Al abrirlo, lo primero que pide es la masa: no viene ninguna marcada.
    expect(grupoPendiente(gs, seleccionInicial(gs))?.name).toBe('Masa · Pizza');
  });
  it('lo que cobra el servidor es lo que dice el cartel; la pizza grande, lo que cuesta de más', () => {
    const gs = opcionesDelCombo([{ id: 'p', name: 'Pizza', options: [tamano, masa] }, { id: 'g', name: 'Gaseosa', options: null }]);
    const cobra = (tam: string) => resolveItemOptions(gs, [
      { groupId: 'combo', choiceId: 'p', variantId: tam }, { groupId: 'combo', choiceId: 'g' },
      { groupId: gs[1].id, choiceId: gs[1].choices.find((c) => c.name === 'Delgada')!.id },
    ], 'Combo');
    expect(cobra('m')).toMatchObject({ delta: 0, snapshot: [{ choice: 'Pizza', variant: 'Mediana' }, { choice: 'Gaseosa' }, { choice: 'Delgada' }] });
    expect(cobra('g')).toMatchObject({ delta: 20 });
  });
  it('se reconoce por sus partes, en cualquier orden', () => {
    const partes = [{ id: 'a' }, { id: 'b' }];
    expect(traeJusto(partes, ['b', 'a'])).toBe(true);
    expect(traeJusto(partes, ['a'])).toBe(false);
    expect(traeJusto(undefined, [])).toBe(false);
  });
});
