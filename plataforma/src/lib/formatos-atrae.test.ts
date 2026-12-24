import { describe, expect, it } from 'vitest';
import {
  acompanantes, armarDatosFormato, articuloDe, conMoneda, enlaceDelPlatillo, faltaEnFormato, formatoDelDia, formatoDePieza,
  FORMATOS_ATRAE, horaCorta, lineaDeDescripcion, LISTOS, nombreCorto, numeroDelPrecio, textoDeFormato, type FormatoId,
} from './formatos-atrae';
import type { Pieza, PlatilloAtrae } from './atrae-clientes';

const HOY = new Date(2026, 11, 23);
const PUYAZO: Pieza = { clave: 'platillo:p1', tipo: 'platillo', grupo: 'platillos', ref: 'p1', nombre: 'Puyazo a la parrilla', foto: '/p1.webp' };
const plato = (id: string, nombre: string, foto: string | null = `/${id}.webp`): PlatilloAtrae => ({ id, nombre, precio: 'Q50', foto, categoria: 'Fuertes', pedidos: 0 } as unknown as PlatilloAtrae);
const datos = (x: Partial<Parameters<typeof armarDatosFormato>[0]> = {}) => armarDatosFormato({
  restaurante: 'El Rincón', pie: 'rincon.distleogin.com', plato: { nombre: 'Puyazo a la parrilla', precio: 'Q95' },
  otros: [{ nombre: 'Pollo dorado', precio: 'Q55' }, { nombre: 'Sopa de res', precio: 'Q40' }], respuestas: {}, ...x,
});

describe('qué formato sale', () => {
  it('son doce y siete salen sin preguntar nada', () => {
    expect(FORMATOS_ATRAE).toHaveLength(12);
    expect(new Set(FORMATOS_ATRAE.map((f) => f.id)).size).toBe(12);
    expect(LISTOS).toHaveLength(7);
  });

  it('cambia de un día al otro y nunca toca uno que pide un dato', () => {
    const dias = Array.from({ length: 21 }, (_, i) => formatoDelDia('p1', new Date(2026, 11, 1 + i)));
    expect(new Set(dias).size).toBe(LISTOS.length);
    for (let i = 1; i < dias.length; i++) expect(dias[i]).not.toBe(dias[i - 1]);
    expect(dias.every((d) => LISTOS.includes(d))).toBe(true);
  });

  it('el mismo día de la semana siguiente no repite', () => {
    expect(formatoDelDia('p1', new Date(2026, 11, 3))).not.toBe(formatoDelDia('p1', new Date(2026, 11, 10)));
  });

  it('manda lo que eligió el dueño, incluido el clásico', () => {
    expect(formatoDePieza(PUYAZO, true, { formato: 'recibo' }, HOY)).toBe('recibo');
    expect(formatoDePieza(PUYAZO, true, { formato: 'clasico' }, HOY)).toBeNull();
    expect(formatoDePieza(PUYAZO, true, undefined, HOY)).toBe(formatoDelDia('p1', HOY));
  });

  it('sin foto, o si no es un platillo, se queda el diseño clásico', () => {
    expect(formatoDePieza(PUYAZO, false, { formato: 'recibo' }, HOY)).toBeNull();
    expect(formatoDePieza({ ...PUYAZO, tipo: 'premio' }, true, undefined, HOY)).toBeNull();
  });

  it('quien ya había cambiado la suya la conserva', () => {
    for (const e of [{ titulo: 'Puyazo de la casa' }, { antetitulo: 'Solo hoy' }, { estilo: 'tarjeta' as const }, { color: 2 }, { verPrecio: false }]) {
      expect(formatoDePieza(PUYAZO, true, e, HOY)).toBeNull();
    }
    expect(formatoDePieza(PUYAZO, true, { fotoDe: 'p2' }, HOY)).not.toBeNull();
  });
});

describe('las palabras', () => {
  it('acorta por la última preposición que cabe, sin cortar palabras', () => {
    expect(nombreCorto('Caldo de res con verduras')).toBe('Caldo de res');
    expect(nombreCorto('Puyazo a la parrilla')).toBe('Puyazo a la parrilla');
    expect(nombreCorto('Puyazo a la parrilla', 13)).toBe('Puyazo');
    expect(nombreCorto('Hamburguesa doble especial supermonstruo')).toBe('Hamburguesa doble');
    expect(nombreCorto('Pizza Pepperoni (familiar)')).toBe('Pizza Pepperoni');
  });

  it('pone el artículo', () => {
    expect(['Pizza', 'Tacos al pastor', 'Alitas BBQ', 'Pollo', 'Agua de jamaica', 'Carne asada'].map(articuloDe)).toEqual(['La', 'Los', 'Las', 'El', 'El', 'La']);
  });

  it('lee y escribe precios', () => {
    expect(numeroDelPrecio('Q1,250.50')).toBe(1250.5);
    expect(numeroDelPrecio('Q1,250')).toBe(1250);
    expect(numeroDelPrecio('55,5')).toBe(55.5);
    expect(numeroDelPrecio('Consultar')).toBeNull();
    expect(conMoneda('Q95.00', 0)).toBe('Q0');
    expect([0, 12, 15].map(horaCorta)).toEqual(['12', '12', '3']);
  });

  it('usa la descripción solo si cabe entera', () => {
    expect(lineaDeDescripcion('Con papas y ensalada.')).toBe('Con papas y ensalada');
    expect(lineaDeDescripcion('Doce onzas a la brasa. Con papas, ensalada, cebollines y una salsa de la casa.')).toBe('Doce onzas a la brasa');
    expect(lineaDeDescripcion(null)).toBe('');
  });
});

describe('los que piden un dato', () => {
  it('no se comparten sin él', () => {
    const pide = (id: FormatoId, r = {}, otros = 0) => faltaEnFormato(id, r, otros, 'Q95');
    expect(pide('lucha')).not.toBeNull();
    expect(pide('lucha', {}, 1)).toBeNull();
    expect(pide('pizarra', {}, 1)).not.toBeNull();
    expect(pide('pizarra', {}, 2)).toBeNull();
    expect(pide('quedan')).not.toBeNull();
    expect(pide('quedan', { quedan: 6 })).toBeNull();
    expect(pide('servilleta', { resena: '  ' })).not.toBeNull();
    for (const id of LISTOS) expect(pide(id)).toBeNull();
  });

  it('la oferta tiene que ser menor y terminar después de empezar', () => {
    expect(faltaEnFormato('hora', {}, 0, 'Q95')).toMatch(/precio/);
    expect(faltaEnFormato('hora', { precioOferta: 95 }, 0, 'Q95')).toMatch(/menos que Q95/);
    expect(faltaEnFormato('hora', { precioOferta: 75, desde: 17, hasta: 15 }, 0, 'Q95')).toMatch(/terminar/);
    expect(faltaEnFormato('hora', { precioOferta: 75 }, 0, 'Q95')).toBeNull();
  });

  it('acompaña con lo elegido y completa con los más pedidos que tengan foto', () => {
    const todos = [plato('p1', 'Puyazo'), plato('p2', 'Pollo'), plato('p3', 'Sopa', null), plato('p4', 'Tacos')];
    expect(acompanantes(todos, 'p1', [], 2).map((p) => p.id)).toEqual(['p2', 'p4']);
    expect(acompanantes(todos, 'p1', ['p4'], 2).map((p) => p.id)).toEqual(['p4', 'p2']);
    expect(acompanantes(todos, 'p1', [], 2, false).map((p) => p.id)).toEqual(['p2', 'p3']);
  });
});

describe('lo que acompaña', () => {
  const enlace = 'https://rincon.distleogin.com/?platillo=puyazo-a-la-parrilla&o=estado';

  it('el enlace abre ese platillo y dice de dónde vino', () => {
    const uno = { id: 'p1', nombre: 'Puyazo a la parrilla' };
    expect(enlaceDelPlatillo('https://rincon.distleogin.com', uno, [uno])).toBe(enlace);
    expect(enlaceDelPlatillo('https://rincon.distleogin.com', uno, [uno, { id: 'p9', nombre: 'Puyazo a la Parrilla' }])).toContain('platillo=p1&');
  });

  it('la oferta lleva el enlace solo cuando quedó puesta en la carta', () => {
    const d = datos({ respuestas: { precioOferta: 75 } });
    expect(textoDeFormato('hora', d, '')).toMatch(/Q75.*Responde y te lo apartamos/);
    expect(textoDeFormato('hora', d, '')).not.toContain('http');
    expect(textoDeFormato('hora', d, enlace)).toContain(`ya con ese precio 👉 ${enlace}`);
  });

  it('una reseña sin nombre se firma como un cliente', () => {
    expect(datos({ respuestas: { resena: 'Todo rico' } }).resena).toEqual({ texto: 'Todo rico', quien: 'un cliente' });
  });

  it('ninguno sale vacío ni con datos a medias', () => {
    for (const f of FORMATOS_ATRAE) {
      const t = textoDeFormato(f.id, datos(), enlace);
      expect(t.length).toBeGreaterThan(20);
      expect(t).not.toMatch(/undefined|null|NaN/);
    }
  });
});
