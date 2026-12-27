import { describe, expect, it } from 'vitest';
import {
  DE_CARTA_ATRAE, deCartaPara, descripcionDeCartel, esDeCarta, frasesDeCarta, gritoPropio, horaDe, HUECOS_CARTA, loQueTrae, nombraUnDia, nombreDeCartel,
  seOfreceDeCarta, sePresenta, unoDe, type TieneParaCarta,
} from './carta-atrae';
import { formatoPorId } from './formatos-atrae';
import { enElPanel, esFormato, formatoGuardado } from './formato-ids';
import { TIPOS_DE_PLATILLO } from './frases-atrae';

const VIERNES = new Date(2027, 0, 8), LUNES = new Date(2027, 0, 4);
const TODO: TieneParaCarta = { trae: 4, conNombre: true, conEjemplo: true, foto: [1600, 1600] };

describe('los trece que nacen de su carta', () => {
  it('siete de platillo, tres de premio y tres de la primera vez', () => {
    expect(['platillo', 'premio', 'bienvenida', 'horario'].map((de) => deCartaPara(de).length)).toEqual([7, 3, 3, 0]);
    for (const d of DE_CARTA_ATRAE) {
      expect(esFormato(d.id) && esDeCarta(d.id)).toBe(true);
      expect(formatoPorId(d.id)).toBe(d);
      expect(HUECOS_CARTA[d.id]).toBeTruthy();
      // La migración 221 guarda el nombre del cartel en letras, hasta veinte.
      expect(d.id).toMatch(/^[a-z]{1,20}$/);
    }
  });

  it('al premio y a la primera vez siempre les queda uno sin foto', () => {
    for (const de of ['premio', 'bienvenida']) expect(deCartaPara(de).some((d) => d.sinFoto)).toBe(true);
  });

  it('lo que se guardó con un general pasa al suyo, y ninguno se pierde', () => {
    expect([enElPanel('redondo'), enElPanel('mordida'), enElPanel('viernes')]).toEqual(['galeria', 'cruce', 'grito']);
    expect(enElPanel('quedan')).toBe('quedan');
    expect([formatoGuardado('etiqueta'), formatoGuardado('hola'), formatoGuardado('camioneta'), formatoGuardado('nada')]).toEqual(['casa', 'primera', 'cruce', null]);
  });
});

describe('a quién se le ofrece', () => {
  it('no dice lo que no sabe', () => {
    expect(DE_CARTA_ATRAE.every((d) => seOfreceDeCarta(d.id, TODO))).toBe(true);
    expect(seOfreceDeCarta('trae', { ...TODO, trae: 2 })).toBe(false);
    expect(seOfreceDeCarta('gusto', { ...TODO, conNombre: false })).toBe(false);
    expect(seOfreceDeCarta('puntos', { ...TODO, conEjemplo: false })).toBe(false);
  });

  it('una foto chica no se estira: le queda «De galería», y a los que no llevan foto no les importa', () => {
    const chica = { ...TODO, foto: [260, 260] as const };
    expect(DE_CARTA_ATRAE.filter((d) => seOfreceDeCarta(d.id, chica)).map((d) => d.id)).toEqual(['galeria', 'campana', 'lugar']);
    // Mientras no se sabe de qué tamaño es, no se quita ninguno.
    expect(DE_CARTA_ATRAE.every((d) => seOfreceDeCarta(d.id, { ...TODO, foto: null }))).toBe(true);
  });
});

describe('lo que trae', () => {
  it('saca los ingredientes solo si la descripción los enumera', () => {
    expect(loQueTrae('Doble carne, doble queso, tocino, salsa especial de la casa')).toEqual(['Doble carne', 'Doble queso', 'Tocino', 'Salsa especial']);
    expect(loQueTrae('Tortillas crujientes con frijol, queso, crema y guacamole. Para compartir.')).toEqual(['Frijol', 'Queso', 'Crema', 'Guacamole']);
    expect(loQueTrae('Receta de la abuela')).toEqual([]);
    expect(loQueTrae('Elige tres sabores, salsa y bebida')).toEqual([]);
    expect(loQueTrae('Pollo, res o cerdo, con arroz')).toEqual([]);
    expect(loQueTrae(null)).toEqual([]);
  });

  it('no repite y no pasa de seis', () => {
    expect(loQueTrae('Queso, queso, tomate')).toEqual(['Queso', 'Tomate']);
    expect(loQueTrae('Uno, dos, tres, cuatro, cinco, seis, siete, ocho')).toHaveLength(6);
  });

  it('una descripción larga se corta donde respira', () => {
    expect(descripcionDeCartel('Con papas.')).toBe('Con papas.');
    expect(descripcionDeCartel(`Carne a las brasas con chirmol. ${'Muy rico '.repeat(20)}`)).toBe('Carne a las brasas con chirmol.');
    const larga = descripcionDeCartel('palabra '.repeat(40));
    expect(larga.length).toBeLessThanOrEqual(120);
    expect(larga).toMatch(/palabra…$/);
  });
});

describe('las palabras', () => {
  it('el nombre en grande no se queda en una palabra que no dice nada', () => {
    expect(nombreDeCartel('Puyazo a la parrilla')).toBe('Puyazo');
    expect(nombreDeCartel('Especialidad de loroco')).toBe('Especialidad de loroco');
  });

  it('concuerda con el platillo', () => {
    expect([unoDe('Parrillada mixta'), unoDe('Nachos'), unoDe('Alitas BBQ'), unoDe('Pepián')]).toEqual(['una', 'unos', 'unas', 'un']);
    expect([sePresenta('Doble Bacon'), sePresenta('Pizza'), sePresenta('Alitas BBQ')]).toEqual(['soy el', 'soy la', 'somos las']);
  });

  it('cada diseño que se puede reescribir trae sus frases, y caben', () => {
    for (const d of DE_CARTA_ATRAE) for (const tipo of TIPOS_DE_PLATILLO) {
      const frases = frasesDeCarta(d.id, { tipo, momento: null });
      expect(frases.length > 0, `${d.id} ${tipo}`).toBe(!!d.frase);
      for (const f of frases) {
        expect(f.split('\n').length, `${d.id}: ${f}`).toBeLessThanOrEqual(d.frase!.renglones);
        expect(f.length, `${d.id}: ${f}`).toBeLessThanOrEqual(d.frase!.max);
      }
    }
  });

  it('el viernes el grito es el día, solo con lo que se pide al salir', () => {
    const grito = (x: { hoy: Date; deSalir: boolean; nombre?: string }) => frasesDeCarta('grito', { tipo: 'alitas', momento: null, ...x })[0];
    expect(grito({ hoy: VIERNES, deSalir: true })).toBe('Ya es\nviernes.');
    expect(grito({ hoy: VIERNES, deSalir: false })).not.toMatch(/viernes/);
    expect(grito({ hoy: LUNES, deSalir: true })).not.toMatch(/lunes/);
    expect(grito({ hoy: LUNES, deSalir: true, nombre: 'Nachos Supremos' })).toBe(gritoPropio('Nachos Supremos'));
    expect([nombraUnDia('Ya es\nviernes.'), nombraUnDia('Hoy\nsí.')]).toEqual([true, false]);
  });
});

describe('la hora', () => {
  it('es una a la que está abierto', () => {
    const soloNoche = (h: number) => h >= 18, soloDia = (h: number) => h < 15;
    const de = (abre: (h: number) => boolean) => horaDe(frasesDeCarta('reloj', { tipo: 'carne', momento: null, abre })[0], 'carne', null, abre);
    expect([de(soloNoche), de(soloDia)]).toEqual(['7:30', '12:45']);
  });

  it('va con la frase, aunque la haya escrito el dueño', () => {
    expect(horaDe('Hora de refaccionar.', 'carne', null)).toBe('4:15');
    expect(horaDe('¿Ya vamos a cenar?', 'carne', null)).toBe('7:30');
    expect(horaDe('A desayunar rico', 'carne', null)).toBe('7:30');
    expect(horaDe('Ya toca', 'postre', null)).toBe('3:45');
  });
});
