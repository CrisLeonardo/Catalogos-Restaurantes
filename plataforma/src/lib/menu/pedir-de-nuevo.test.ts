import { describe, expect, it } from 'vitest';
import { DEMO_PRODUCTS } from '@/lib/demo-menu';
import { pedidosAnterioresDemo } from '@/lib/demo-pedidos';
import type { ProductOptionGroup } from '@/types';
import { avisoDeRepetir, repetirPedido } from './pedir-de-nuevo';

const TAMANO: ProductOptionGroup = {
  id: 'g-t', name: 'Tamaño', type: 'single', required: true,
  choices: [{ id: 'm', name: 'Mediana', priceDelta: 0 }, { id: 'f', name: 'Familiar', priceDelta: 50 }],
};
const CARTA = [
  { id: 'doble', name: 'Doble Bacon', price: 70, is_available: true },
  { id: 'aros', name: 'Aros de Cebolla', price: 30, is_available: true },
  { id: 'papas', name: 'Papas con Queso', price: 35, is_available: true },
  { id: 'pizza', name: 'Pepperoni', price: 85, is_available: true, options: [TAMANO] },
];

describe('«Pedir de nuevo» (D12-03)', () => {
  it('1 · todos disponibles: se agregan sin aviso', () => {
    const r = repetirPedido([{ productId: 'doble', name: 'Doble Bacon', quantity: 2 }, { productId: 'aros', name: 'Aros de Cebolla', quantity: 1 }], CARTA);
    expect(r.lineas.map((l) => [l.item.productId, l.quantity])).toEqual([['doble', 2], ['aros', 1]]);
    expect(avisoDeRepetir(r)).toBeNull();
  });

  it('2 · alguno no está: agrega el resto y dice cuál falta', () => {
    const r = repetirPedido([{ productId: 'doble', name: 'Doble Bacon', quantity: 2 }, { productId: 'viejo', name: 'Aros crujientes', quantity: 1 }], CARTA);
    expect(r.lineas).toHaveLength(1);
    expect(avisoDeRepetir(r)).toBe('Ya no está disponible: Aros crujientes. Agregamos el resto.');
  });

  it('2 · agotado hoy cuenta como no disponible, y varios se enumeran', () => {
    const carta = CARTA.map((p) => (p.id === 'aros' ? { ...p, is_available: false } : p));
    const r = repetirPedido([
      { productId: 'doble', name: 'Doble Bacon', quantity: 1 },
      { productId: 'aros', name: 'Aros de Cebolla', quantity: 1 },
      { name: 'Cold Brew', quantity: 1 },
    ], carta);
    expect(avisoDeRepetir(r)).toBe('Ya no están disponibles: Aros de Cebolla y Cold Brew. Agregamos el resto.');
  });

  it('3 · ninguno está: no agrega nada y lo dice', () => {
    const r = repetirPedido([{ name: 'Clásica Smash', quantity: 1 }], CARTA);
    expect(r.lineas).toEqual([]);
    expect(avisoDeRepetir(r)).toBe('Estos platillos ya no están en la carta.');
  });

  it('4 · cobra el precio de hoy, también en las opciones', () => {
    const r = repetirPedido([
      { productId: 'doble', name: 'Doble Bacon', quantity: 1 },
      { productId: 'pizza', name: 'Pepperoni', quantity: 1, options: [{ group: 'Tamaño', choice: 'Familiar', priceDelta: 40 }] },
    ], CARTA);
    expect(r.lineas.map((l) => l.item.price)).toEqual([70, 135]);
    expect(r.lineas[1].item.options).toMatchObject([{ groupId: 'g-t', choiceId: 'f', priceDelta: 50 }]);
  });

  it('un nombre parecido no sirve: no entra otro platillo', () => {
    expect(repetirPedido([{ name: 'Papas', quantity: 1 }], CARTA).lineas).toEqual([]);
  });

  it('sigue al platillo por su id aunque le cambien el nombre', () => {
    expect(repetirPedido([{ productId: 'aros', name: 'Aros', quantity: 1 }], CARTA).lineas[0].item.name).toBe('Aros de Cebolla');
  });

  it('si la opción ya no existe o falta la obligatoria, no lo agrega a medias', () => {
    expect(repetirPedido([{ productId: 'pizza', name: 'Pepperoni', quantity: 1, options: [{ group: 'Tamaño', choice: 'Gigante', priceDelta: 90 }] }], CARTA).noDisponibles).toEqual(['Pepperoni']);
    expect(repetirPedido([{ productId: 'pizza', name: 'Pepperoni', quantity: 1 }], CARTA).noDisponibles).toEqual(['Pepperoni']);
  });

  it('un combo conserva la variante elegida', () => {
    const combo: ProductOptionGroup = { id: 'c', name: 'Incluye', type: 'combo', choices: [{ id: 'b', name: 'Bebida', priceDelta: 0, variants: [{ id: 'coca', name: 'Coca-Cola', priceDelta: 5 }] }] };
    const carta = [{ id: 'k', name: 'Combo', price: 60, options: [combo] }];
    const r = repetirPedido([{ productId: 'k', name: 'Combo', quantity: 1, options: [{ group: 'Incluye', choice: 'Bebida', priceDelta: 5, variant: 'Coca-Cola' }] }], carta);
    expect(r.lineas[0].item).toMatchObject({ price: 65, options: [{ variantId: 'coca' }] });
  });

  it('un premio canjeado no vuelve como platillo pagado', () => {
    const r = repetirPedido([{ productId: 'papas', name: '🎁 Papas con Queso', quantity: 1, premio: true }], CARTA);
    expect(r.lineas).toEqual([]);
    expect(avisoDeRepetir(r)).toBe('Los premios se canjean desde Puntos.');
  });
});

describe('pedidos anteriores de la demo', () => {
  /* La carta fija y la de Rincón 502 en la base (seed_demo_rincon502.sql). */
  const SEED = [['Rincón Clásica', 52], ['Doble Bacon', 68], ['Papas a la Francesa con Queso', 35], ['Aros de Cebolla', 30], ['Limonada con Menta', 18]]
    .map(([name, price], i) => ({ id: `s${i}`, name: name as string, price: price as number, is_available: true }));

  it.each([['copia fija', DEMO_PRODUCTS], ['base', SEED]])('todo lo que enseñan se puede repetir (%s)', (_n, carta) => {
    const pedidos = pedidosAnterioresDemo(carta as typeof SEED);
    expect(pedidos.map((p) => p.items.length)).toEqual([3, 2]);
    for (const p of pedidos) {
      const r = repetirPedido(p.items, carta as typeof SEED);
      expect(r.noDisponibles).toEqual([]);
      expect(r.lineas.reduce((s, l) => s + l.item.price * l.quantity, 0)).toBe(p.total);
    }
  });

  it('el #97 suma lo que dicen sus platillos', () => {
    expect(pedidosAnterioresDemo(SEED)[1].total).toBe(166);
  });
});
