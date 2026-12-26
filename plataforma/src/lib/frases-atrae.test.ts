import { describe, expect, it } from 'vitest';
import { comidaDe, enUnRenglon, frasesDe, momentoDe, renglones, tipoDePlatillo, TIPOS_DE_PLATILLO } from './frases-atrae';

describe('de qué tipo es un platillo', () => {
  it('por su nombre, y manda la palabra que va primero', () => {
    const casos: [string, string][] = [
      ['Capuchino', 'cafe'], ['Caldo de mariscos', 'sopa'], ['Pastel de café', 'postre'], ['Puyazo a la parrilla', 'carne'], ['Pizza suprema', 'pizza'],
      ['Ceviche mixto', 'marisco'], ['Tacos al pastor', 'antojito'], ['Alitas BBQ', 'alitas'], ['Hamburguesa doble', 'hamburguesa'], ['Limonada con soda', 'bebida'],
      ['Desayuno chapín', 'desayuno'], ['Chao mein de pollo', 'asiatico'], ['Frappé de café', 'bebida'], ['Ensalada César', 'ensalada'],
    ];
    for (const [nombre, tipo] of casos) expect(tipoDePlatillo(nombre), nombre).toBe(tipo);
  });

  it('si el nombre no lo dice, por su sección; y si tampoco, general', () => {
    expect(tipoDePlatillo('La Napolitana', 'Pizzas')).toBe('pizza');
    expect(tipoDePlatillo('El Especial', 'Fuertes')).toBe('general');
    expect(tipoDePlatillo('')).toBe('general');
  });
});

describe('las frases', () => {
  it('ninguna promete un dato: ni precio, ni descuento, ni «gratis», ni números', () => {
    for (const t of TIPOS_DE_PLATILLO) {
      for (const corte of ['vuelta', 'grito', 'bocado'] as const) {
        for (const m of [null, 'manana', 'mediodia', 'tarde', 'noche'] as const) {
          const fs = frasesDe(t, corte, m);
          expect(fs.length, `${t} ${corte} ${m}`).toBeGreaterThanOrEqual(2);
          for (const f of fs) expect(f, t).not.toMatch(/\d|gratis|descuento|promo|oferta|Q\d|fresc[oa]s? del d[ií]a|cas[ei]r[oa]/i);
        }
      }
    }
  });

  it('las que hablan de una hora solo salen a esa hora', () => {
    const tarde = 'Las tres de la tarde se arreglan así';
    const de = (h: number) => frasesDe('cafe', 'vuelta', momentoDe(new Date(2026, 11, 23, h, 5))).map(enUnRenglon);
    expect(de(15)).toContain(tarde);
    expect(de(8)).not.toContain(tarde);
    // Un día de la semana que viene no tiene hora: solo las que valen siempre.
    expect(momentoDe(new Date(2026, 11, 28))).toBeNull();
  });

  it('se parten parejo, sin perder palabras ni dejar un «de» colgando', () => {
    expect(renglones('La última rebanada\nse negocia', 2)).toEqual(['La última rebanada', 'se negocia']);
    expect(renglones('El domingo se hizo para esto', 2).join(' ')).toBe('El domingo se hizo para esto');
    expect(renglones('Todos los domingos hay caldo de gallina', 2).every((r) => !/ (de|los|la)$/.test(r))).toBe(true);
    expect(renglones('  ', 2)).toEqual([]);
    expect(renglones('Hola', 3)).toEqual(['Hola']);
  });

  it('un postre no es el almuerzo', () => {
    expect(comidaDe('sopa', 'mediodia')).toBe('almuerzo');
    expect(comidaDe('postre', 'mediodia')).toBe('refacción');
    expect(comidaDe('desayuno', null)).toBe('desayuno');
  });
});
