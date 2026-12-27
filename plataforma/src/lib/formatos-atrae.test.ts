import { describe, expect, it } from 'vitest';
import {
  acompanantes, aLas, armarDatosFormato, articuloDe, AVISOS_ATRAE, esAviso, conMoneda, CUANTOS_CARTELES, DE_PLATILLO, enlaceDelPlatillo, enOrdenPara, faltaEnFormato, formatoDelDia, formatoDePieza, formatosQueLeVan,
  FORMATOS_ATRAE, frasesListas, horaCorta, leQueda, lineaDeDescripcion, LISTOS, loQueQueda, nombreCorto, nombreDeFormato, numeroDelPrecio, paraElMenu, paraLaMitad,
  pideRespuesta, resenaPara, seOfrece, SIN_CUENTA, textoDeFormato, type FormatoId,
} from './formatos-atrae';
import { esDeCarta } from './carta-atrae';
import { RETIRADOS } from './formato-ids';
import { enUnRenglon, renglones, TIPOS_DE_PLATILLO } from './frases-atrae';
import type { Pieza, PlatilloAtrae } from './atrae-clientes';

const HOY = new Date(2026, 11, 23);
const PUYAZO: Pieza = { clave: 'platillo:p1', tipo: 'platillo', grupo: 'platillos', ref: 'p1', nombre: 'Puyazo a la parrilla', foto: '/p1.webp' };
const QUE = { ref: 'p1', nombre: PUYAZO.nombre };
const plato = (id: string, nombre: string, foto: string | null = `/${id}.webp`): PlatilloAtrae => ({ id, nombre, precio: 'Q50', foto, categoria: 'Fuertes', pedidos: 0 } as unknown as PlatilloAtrae);
const datos = (x: Partial<Parameters<typeof armarDatosFormato>[0]> = {}) => armarDatosFormato({
  id: 'redondo', restaurante: 'El Rincón', pie: 'rincon.distleogin.com', plato: { nombre: 'Puyazo a la parrilla', precio: 'Q95' },
  otros: [{ nombre: 'Pollo dorado', precio: 'Q55' }, { nombre: 'Sopa de res', precio: 'Q40' }], respuestas: {}, ...x,
});

describe('qué formato sale', () => {
  it('a cualquier platillo le salen más de diez, como dice /antojo', () => {
    expect(CUANTOS_CARTELES).toBe('más de diez');
    expect(new Set(FORMATOS_ATRAE.map((f) => f.id)).size).toBe(19);
    for (const tipo of TIPOS_DE_PLATILLO) expect(SIN_CUENTA.filter((f) => seOfrece(f.id, tipo)).length, tipo).toBeGreaterThan(10);
  });

  it('no se ofrece el que no le queda, salvo que no se sepa qué platillo es', () => {
    expect(seOfrece('limon', 'cafe')).toBe(false);
    expect(seOfrece('limon', 'marisco')).toBe(true);
    expect(seOfrece('horno', 'marisco')).toBe(false);
    expect(seOfrece('limon', 'general')).toBe(true);
    expect(leQueda('limon', 'general')).toBe(false);
    for (const tipo of TIPOS_DE_PLATILLO) for (const id of formatosQueLeVan(tipo)) expect(leQueda(id, tipo), `${id} ${tipo}`).toBe(true);
  });

  it('lo que toca por la fecha va de segundo en la tira', () => {
    const orden = (f: Date) => enOrdenPara('alitas', DE_PLATILLO, f).map((x) => x.id).slice(0, 3);
    expect(orden(new Date(2027, 0, 15))).not.toContain('fechas');
    expect(orden(new Date(2027, 4, 4))[1]).toBe('fechas');
  });

  it('los que se quitaron no se ofrecen, y lo que ya se compartió conserva su nombre', () => {
    for (const id of Object.keys(RETIRADOS)) expect(FORMATOS_ATRAE.some((f) => f.id === id)).toBe(false);
    expect(nombreDeFormato('camioneta')).toBe('La camioneta');
    expect(nombreDeFormato('redondo')).toBe('En redondo');
    expect(nombreDeFormato('clasico')).toBeNull();
  });

  it('cambia de un día al otro y nunca toca uno que pide un dato', () => {
    const dias = Array.from({ length: 21 }, (_, i) => formatoDelDia(QUE, new Date(2026, 11, 1 + i)));
    expect(new Set(dias)).toEqual(new Set(formatosQueLeVan('carne')));
    for (let i = 1; i < dias.length; i++) expect(dias[i]).not.toBe(dias[i - 1]);
    expect(dias.every((d) => LISTOS.includes(d))).toBe(true);
  });

  it('a cada tipo de platillo le van al menos tres, ninguno pide un dato y el orden no pierde ninguno', () => {
    for (const tipo of TIPOS_DE_PLATILLO) {
      const van = formatosQueLeVan(tipo);
      expect(van.length).toBeGreaterThanOrEqual(3);
      expect(van.length).not.toBe(7);
      expect(van.every((x) => LISTOS.includes(x) && x !== 'quees')).toBe(true);
      const orden = enOrdenPara(tipo, DE_PLATILLO).map((f) => f.id);
      expect(orden[0]).toBe(van[0]);
      expect(new Set(orden).size).toBe(DE_PLATILLO.length);
      // Los que nacen de su carta van todos delante de los que piden un dato.
      expect(orden.slice(0, 7).every(esDeCarta), tipo).toBe(true);
    }
  });

  it('el mismo día de la semana siguiente no repite', () => {
    expect(formatoDelDia(QUE, new Date(2026, 11, 3))).not.toBe(formatoDelDia(QUE, new Date(2026, 11, 10)));
  });

  it('manda lo que eligió el dueño, incluido el clásico', () => {
    expect(formatoDePieza(PUYAZO, true, { formato: 'galeria' }, HOY)).toBe('galeria');
    expect(formatoDePieza(PUYAZO, true, { formato: 'quedan' }, HOY)).toBe('quedan');
    // Los generales ya no salen en el panel, ni los de otra pieza.
    expect(formatoDePieza(PUYAZO, true, { formato: 'rotulo' }, HOY)).toBe(formatoDelDia(QUE, HOY));
    expect(formatoDePieza(PUYAZO, true, { formato: 'campana' }, HOY)).toBe(formatoDelDia(QUE, HOY));
    expect(formatoDePieza(PUYAZO, true, { formato: 'clasico' }, HOY)).toBeNull();
    expect(formatoDePieza(PUYAZO, true, undefined, HOY)).toBe(formatoDelDia(QUE, HOY));
  });

  it('sin foto, el platillo y el horario se quedan en el clásico; el premio y el regalo salen en el que no la lleva', () => {
    const de = (tipo: Pieza['tipo'], e?: Parameters<typeof formatoDePieza>[2]) => formatoDePieza({ ...PUYAZO, tipo }, false, e, HOY);
    expect([de('platillo'), de('platillo', { formato: 'cruce' }), de('horario')]).toEqual([null, null, null]);
    expect([de('premio'), de('bienvenida')]).toEqual(['campana', 'lugar']);
    expect([de('premio', { formato: 'casa' }), de('bienvenida', { formato: 'primera' })]).toEqual(['campana', 'lugar']);
    expect(de('premio', { formato: 'clasico' })).toBeNull();
  });

  it('si el del día no se le puede ofrecer sale el que sigue, y si ninguno, el que nunca falla', () => {
    const suyo = formatoDelDia(QUE, HOY);
    expect(formatoDelDia(QUE, HOY, (id) => id !== suyo)).not.toBe(suyo);
    expect(formatoDelDia(QUE, HOY, () => false)).toBe('galeria');
    expect(formatoDePieza({ ...PUYAZO, tipo: 'premio' }, true, undefined, HOY, () => false)).toBe('campana');
    // Lo que escogió el dueño tampoco sale si a esa foto no se le puede ofrecer.
    expect(formatoDePieza(PUYAZO, true, { formato: 'tomas' }, HOY, (id) => id !== 'tomas')).not.toBe('tomas');
  });

  it('«Lo que trae» entra en la rueda solo si el platillo enumera lo que lleva', () => {
    for (const tipo of TIPOS_DE_PLATILLO) {
      expect(formatosQueLeVan(tipo)).not.toContain('trae');
      expect(formatosQueLeVan(tipo, true)).toContain('trae');
      expect(formatosQueLeVan(tipo, true).length).not.toBe(7);
    }
  });

  it('el premio y la primera vez salen en los suyos y cambian de día; el horario tiene uno solo', () => {
    const de = (tipo: Pieza['tipo'], e?: Parameters<typeof formatoDePieza>[2]) => formatoDePieza({ ...PUYAZO, tipo }, true, e, HOY);
    expect([de('horario'), de('sin-llamar')]).toEqual(['letrero', 'mesa']);
    for (const [tipo, suyos] of [['premio', ['casa', 'puntos', 'campana']], ['bienvenida', ['lugar', 'gusto', 'primera']]] as const) {
      const dias = Array.from({ length: 6 }, (_, i) => formatoDePieza({ ...PUYAZO, tipo }, true, undefined, new Date(2026, 11, 20 + i)));
      expect(new Set(dias)).toEqual(new Set(suyos));
      for (const id of suyos) expect(de(tipo, { formato: id })).toBe(id);
    }
    // «¿Aló?» es uno más de los de «Pide en línea».
    expect(de('sin-llamar', { formato: 'llamada' })).toBe('llamada');
    expect(de('premio', { formato: 'clasico' })).toBeNull();
    // Una edición del diseño anterior se conserva; un formato que no es suyo, no.
    expect(de('horario', { antetitulo: 'Los domingos' })).toBeNull();
    expect(de('horario', { formato: 'letrero', titulo: 'x' })).toBe('letrero');
    expect(de('horario', { formato: 'rotulo' })).toBe('letrero');
    expect(formatoDePieza(PUYAZO, true, { formato: 'letrero' }, HOY)).toBe(formatoDelDia(QUE, HOY));
    for (const { id } of AVISOS_ATRAE) {
      expect(esAviso(id)).toBe(true);
      expect(FORMATOS_ATRAE.some((f) => f.id === id)).toBe(false);
      expect(nombreDeFormato(id)).toBeTruthy();
    }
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
    expect(nombreCorto('Alitas BBQ 8 unidades')).toBe('Alitas BBQ');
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
    expect(pide('mitades')).not.toBeNull();
    expect(pide('mitades', {}, 1)).toBeNull();
    expect(pide('yaesta', {}, 1)).not.toBeNull();
    expect(pide('yaesta', {}, 2)).toBeNull();
    expect(pide('cual', {}, 2)).not.toBeNull();
    expect(pide('cual', {}, 3)).toBeNull();
    expect(pide('horno')).not.toBeNull();
    expect(pide('horno', { sale: 0 })).toBeNull();
    // La fecha siempre se sabe: está en el calendario.
    expect(pide('fechas')).toBeNull();
    expect(pide('quedan')).not.toBeNull();
    expect(pide('quedan', { quedan: 6 })).toBeNull();
    expect(pide('resena', { resena: '  ' })).not.toBeNull();
    for (const id of LISTOS) expect(pide(id)).toBeNull();
    expect(FORMATOS_ATRAE.filter((f) => pideRespuesta(f.id)).map((f) => f.id)).toEqual(['horno', 'resena', 'quedan', 'hora', 'suma']);
    // «El combo» pide cuenta: en la página pública no hay carta donde ponerlo.
    expect(SIN_CUENTA.some((f) => f.id === 'suma' || f.id === 'cual')).toBe(false);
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
    expect(datos({ respuestas: { resena: 'Todo rico' } }).resena).toEqual({ texto: 'Todo rico', quien: 'Un cliente', estrellas: false });
  });

  it('a cada platillo le toca una reseña que no hable de otro', () => {
    const R = ['La mejor hamburguesa que he probado', 'Todo muy rico', 'El flan me encantó'].map((texto) => ({ texto }));
    expect(resenaPara(R, { nombre: 'Doble Bacon', categoria: 'Hamburguesas' })?.texto).toBe(R[0].texto);
    expect(resenaPara(R, { nombre: 'Limonada con menta' })?.texto).toBe(R[1].texto);
    expect(resenaPara(R, { nombre: 'Flan de coco' })?.texto).toBe(R[2].texto);
    expect(resenaPara([R[0]], { nombre: 'Limonada con menta' })).toBeUndefined();
  });

  it('una reseña larga se corta entre palabras y se nota que sigue', () => {
    const t = datos({ respuestas: { resena: 'La mejor carne que he probado en años, '.repeat(6) } }).resena.texto;
    expect(t.length).toBeLessThanOrEqual(110);
    expect(t).toMatch(/[a-záéíóúñ]…$/);
  });

  it('la hora del horno se dice como se habla', () => {
    expect([13, 16, 12, 0, 7].map(aLas)).toEqual(['a la una', 'a las cuatro', 'al mediodía', 'a medianoche', 'a las siete']);
    const t = (sale: number) => textoDeFormato('horno', datos({ id: 'horno', plato: { nombre: 'Pan de elote', precio: 'Q12' }, respuestas: { sale } }), '');
    expect(t(16)).toBe('Sale del horno hoy a las cuatro de la tarde: pan de elote, Q12.');
    expect(t(12)).toBe('Sale del horno hoy al mediodía: pan de elote, Q12.');
    expect([1, 6, 15, 24].map(loQueQueda)).toEqual(['Queda una', 'Quedan seis', 'Quedan quince', 'Quedan 24']);
  });

  it('ninguno sale vacío ni con datos a medias', () => {
    for (const f of FORMATOS_ATRAE) {
      const t = textoDeFormato(f.id, datos({ id: f.id }), enlace);
      expect(t.length).toBeGreaterThan(20);
      expect(t).not.toMatch(/undefined|null|NaN/);
    }
  });
});

describe('la frase y lo que el dueño cambia', () => {
  it('cada cartel con frase trae dos o más listas, y todas caben en él', () => {
    for (const f of FORMATOS_ATRAE) {
      for (const tipo of TIPOS_DE_PLATILLO) {
        for (const momento of [null, 'manana', 'mediodia', 'tarde', 'noche'] as const) {
          const listas = frasesListas(f.id, { tipo, momento });
          if (!f.frase) { expect(listas).toEqual([]); continue; }
          expect(listas.length, `${f.id} ${tipo} ${momento}`).toBeGreaterThanOrEqual(2);
          for (const x of listas) {
            expect(enUnRenglon(x).length, `${f.id}: ${x}`).toBeLessThanOrEqual(f.frase.max);
            expect(renglones(x, f.frase.renglones).length).toBeLessThanOrEqual(f.frase.renglones);
          }
        }
      }
    }
  });

  it('cambia de un día a otro, no al escribir el nombre; la del dueño manda', () => {
    const el = (x: Parameters<typeof datos>[0]) => datos({ ref: 'p1', tipo: 'carne', ...x }).frase;
    const manana = new Date(2026, 11, 24);
    expect(el({ fecha: HOY })).not.toBe(el({ fecha: manana }));
    expect(el({ fecha: HOY, plato: { nombre: 'El favorito de la casa', precio: 'Q95' } })).toBe(el({ fecha: HOY }));
    expect(el({ fecha: HOY, frase: ' Hoy sí hay ' })).toBe('Hoy sí hay');
  });

  it('el menú se llama como la comida de esa hora', () => {
    const a = (h: number) => enUnRenglon(datos({ id: 'yaesta', fecha: new Date(2026, 11, 23, h) }).frase);
    expect([a(12), a(19)]).toEqual(['Ya está el almuerzo', 'Ya está la cena']);
  });

  it('el precio se esconde solo en los carteles que lo permiten', () => {
    expect(datos({ sinPrecio: true }).plato.precio).toBe('');
    expect(textoDeFormato('redondo', datos({ sinPrecio: true }), '')).not.toContain('Q');
    expect(datos({ id: 'rotulo', sinPrecio: true }).plato.precio).toBe('Q95');
  });

  it('el menú se completa con platillos de la misma comida', () => {
    const todos = [plato('p1', 'Caldo de res'), plato('p2', 'Flan'), plato('p3', 'Cerveza'), plato('p4', 'Pollo dorado'), plato('p5', 'Puyazo')];
    expect(paraElMenu(todos, 'p1').slice(0, 3).map((p) => p.id)).toEqual(['p1', 'p4', 'p5']);
  });

  it('la otra mitad es de lo mismo', () => {
    const todos = [plato('p1', 'Sopa de res'), plato('p2', 'Pizza Margarita'), plato('p3', 'Flan'), plato('p4', 'Pizza Pepperoni')];
    expect(acompanantes(paraLaMitad(todos, 'p2'), 'p2', [], 1).map((p) => p.id)).toEqual(['p4']);
    expect(acompanantes(paraLaMitad(todos, 'p2'), 'p2', ['p3'], 1).map((p) => p.id)).toEqual(['p3']);
  });
});
