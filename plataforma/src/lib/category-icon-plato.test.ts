import { describe, expect, it } from 'vitest';
import { iconoDePlatillo, suggestPlatoIcon } from './category-icon';

describe('ícono de un platillo sin foto (auditoría 28-nov, UI-09)', () => {
  it('lo elige el nombre del platillo', () => {
    expect(suggestPlatoIcon('Pollo frito (3 piezas)')).toBe('pollo');
    expect(suggestPlatoIcon('Papas grandes')).toBe('papas');
    expect(suggestPlatoIcon('Limonada con soda')).toBe('limonadas');
    expect(suggestPlatoIcon('Hamburguesa clásica')).toBe('hamburguesa');
    expect(suggestPlatoIcon('Pizza mediana pepperoni')).toBe('pizza');
    expect(suggestPlatoIcon('Café americano')).toBe('cafe');
    expect(suggestPlatoIcon('Flan de la casa')).toBe('flanes');
  });

  it('lo que va después de «con» acompaña: manda la categoría', () => {
    expect(suggestPlatoIcon('Doble con queso')).toBeNull();
    expect(iconoDePlatillo({ name: 'Doble con queso' }, 'hamburguesa')).toBe('hamburguesa');
  });

  it('primero el elegido, luego el nombre, luego la categoría', () => {
    expect(iconoDePlatillo({ name: 'Papas grandes', icon: 'quesos' }, 'entradas')).toBe('quesos');
    expect(iconoDePlatillo({ name: 'Papas grandes', icon: null }, 'entradas')).toBe('papas');
    expect(iconoDePlatillo({ name: 'Rincón Clásica', icon: null }, 'hamburguesa')).toBe('hamburguesa');
    expect(iconoDePlatillo({ name: 'Rincón Clásica', icon: null })).toBe('general');
  });
});
