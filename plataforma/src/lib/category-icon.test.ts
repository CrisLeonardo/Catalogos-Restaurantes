import { describe, expect, it } from 'vitest';
import { iconoDeCategoria, iconoElegido, suggestIcon } from './category-icon';

describe('suggestIcon', () => {
  it('sugiere por el nombre, sin acentos y en plural', () => {
    expect(suggestIcon('Café')).toBe('cafe');
    expect(suggestIcon('Bebidas')).toBe('bebidas');
    expect(suggestIcon('Tacos')).toBe('tacos');
    expect(suggestIcon('Postres')).toBe('postres');
    expect(suggestIcon('Entradas')).toBe('entradas');
    expect(suggestIcon('PASTAS')).toBe('pasta');
    expect(suggestIcon('Pepián')).toBe('caldos');
  });

  it('casa palabras completas, no trozos', () => {
    expect(suggestIcon('Platos fuertes')).toBe('carnes');
    expect(suggestIcon('Combos de temporada')).toBe('combos');
  });

  it('manda la primera palabra; si empiezan igual, la más larga', () => {
    expect(suggestIcon('Pastel de zanahoria')).toBe('pasteles');
    expect(suggestIcon('Café helado')).toBe('cafefrio');
    expect(suggestIcon('Pan dulce')).toBe('pandulce');
    expect(suggestIcon('Arroz con leche')).toBe('atoles');
  });

  it('sin pista, los cubiertos', () => {
    expect(suggestIcon('Varios')).toBe('general');
    expect(suggestIcon('')).toBe('general');
  });
});

describe('categorías con ícono guardado antes de la familia propia', () => {
  it('si guardó el que se sugería entonces, se vuelve a sugerir', () => {
    // «Pastas» guardaba el trigo sin que nadie lo eligiera.
    expect(iconoDeCategoria({ name: 'Pastas', icon: 'wheat' })).toBe('pasta');
    expect(iconoDeCategoria({ name: 'Tacos', icon: 'flame' })).toBe('tacos');
    expect(iconoDeCategoria({ name: 'Varios', icon: 'utensils' })).toBe('general');
    expect(iconoElegido('wheat', 'Pastas')).toBeNull();
  });

  it('si guardó otro, lo eligió el dueño y se respeta', () => {
    expect(iconoDeCategoria({ name: 'Pastas', icon: 'star' })).toBe('star');
    expect(iconoDeCategoria({ name: 'Pastas', icon: 'quesos' })).toBe('quesos');
    expect(iconoElegido('quesos', 'Pastas')).toBe('quesos');
  });

  it('vacío, emoji viejo o nombre inventado: automático', () => {
    for (const icon of [null, undefined, '', '🍕', 'noExiste', 'constructor']) {
      expect(iconoDeCategoria({ name: 'Pizzas', icon })).toBe('pizza');
    }
  });
});
