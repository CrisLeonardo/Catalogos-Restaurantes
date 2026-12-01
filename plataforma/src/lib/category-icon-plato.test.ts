import { describe, expect, it } from 'vitest';
import { suggestPlatoIcon } from './category-icon';
import { ICONOS_CARTA } from '@/components/icons-carta';
import { PLATO_ICON_MAP } from './category-icon';

describe('ícono sugerido de un platillo sin foto (UI-09)', () => {
  it('el nombre del platillo manda', () => {
    expect(suggestPlatoIcon('Pollo frito (3 piezas)')).toBe('chicken');
    expect(suggestPlatoIcon('Papas grandes')).toBe('fries');
    expect(suggestPlatoIcon('Limonada con soda')).toBe('softDrink');
    expect(suggestPlatoIcon('Hamburguesa clásica')).toBe('burger');
    expect(suggestPlatoIcon('Pizza mediana pepperoni')).toBe('pizza');
  });
  it('si el platillo no dice nada propio, usa la regla de las categorías', () => {
    expect(suggestPlatoIcon('Café americano')).toBe('coffee');
    expect(suggestPlatoIcon('Flan de la casa')).toBe('cookie');
  });
  it('sin pista, null: la carta cae al ícono de la categoría', () => {
    expect(suggestPlatoIcon('Especial de la casa')).toBe('star');
    expect(suggestPlatoIcon('Plato del día')).toBeNull();
  });
  it('todos los íconos sugeridos existen en la tabla de la carta', () => {
    for (const [icono] of PLATO_ICON_MAP) expect(ICONOS_CARTA[icono]).toBeDefined();
  });
});
