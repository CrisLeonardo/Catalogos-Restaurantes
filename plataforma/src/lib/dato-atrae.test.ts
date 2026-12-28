import { describe, expect, it } from 'vitest';
import { enTres, esConDato, filasDelMuro, filasDePorciones, horasDichas, HUECOS_DATO, MAX_PORCIONES, reglaDelDia } from './dato-atrae';
import type { FormatoId } from './formato-ids';
import { formatoPorId, frasesListas } from './formatos-atrae';
import { yDe } from './frases-atrae';

describe('los diez que llevan un dato', () => {
  it('son diez, y todos están entre los carteles', () => {
    const ids = Object.keys(HUECOS_DATO) as FormatoId[];
    expect(ids).toHaveLength(10);
    for (const id of ids) expect(formatoPorId(id)?.id).toBe(id);
    expect([esConDato('yaesta'), esConDato('letrero'), esConDato('llamada'), esConDato('pelicula'), esConDato(null), esConDato(undefined)]).toEqual([true, true, false, false, false, false]);
  });

  it('«Mitad y mitad» y «La hora del antojo» solo llevan frase donde no hay carta', () => {
    for (const id of ['mitades', 'hora'] as const) {
      expect(frasesListas(id, { tipo: 'carne', momento: null }).length).toBeGreaterThan(1);
      expect(frasesListas(id, { tipo: 'carne', momento: null, conCarta: true })).toEqual([]);
    }
  });
});

describe('«Ya está»: las fotos entre las palabras', () => {
  it('la frase termina en dos puntos y cada platillo lleva una foto y un precio', () => {
    const filas = filasDelMuro('Ya está\nla cena.', ['Puyazo', 'Especialidad de loroco', 'Parrillada para dos']);
    expect(filas.slice(0, 2).map((f) => f.t)).toEqual(['Ya está', 'la cena:']);
    for (const de of [0, 1, 2]) {
      const suyas = filas.filter((f) => f.de === de);
      expect(suyas.length).toBeGreaterThanOrEqual(1);
      expect(suyas.length).toBeLessThanOrEqual(2);
      expect(suyas.filter((f) => f.foto)).toHaveLength(1);
      expect(suyas.filter((f) => f.precio)).toHaveLength(1);
      // El precio va al final del nombre.
      expect(suyas.at(-1)!.precio).toBe(true);
    }
  });

  it('una pregunta conserva su signo', () => {
    expect(filasDelMuro('¿Qué hay hoy?', ['Puyazo']).filter((f) => f.de < 0).at(-1)!.t).toMatch(/\?$/);
  });
});

describe('«Sale del horno»: tres renglones parejos', () => {
  it('reparte sin perder ni cambiar palabras', () => {
    expect(enTres('Sale del horno a las seis.')).toEqual(['Sale del', 'horno a', 'las seis.']);
    for (const f of ['Sale del horno al mediodía.', 'Pan recién hecho a medianoche.', 'Calientito, recién salido del horno, a las cuatro.']) {
      const ls = enTres(f);
      expect(ls).toHaveLength(3);
      expect(ls.join(' ')).toBe(f);
    }
  });

  it('con pocas palabras usa los renglones que alcancen', () => {
    expect(enTres('Sale ya.')).toEqual(['Sale', 'ya.']);
  });
});

describe('«Quedan pocas»: una foto por porción', () => {
  it('hay tantas fotos como porciones, hasta donde se distinguen', () => {
    for (let n = 1; n <= MAX_PORCIONES; n++) {
      const filas = filasDePorciones(n);
      expect(filas.reduce((a, b) => a + b, 0), String(n)).toBe(n);
      expect(Math.max(...filas) - Math.min(...filas), String(n)).toBeLessThanOrEqual(1);
    }
    expect(filasDePorciones(300).reduce((a, b) => a + b, 0)).toBe(MAX_PORCIONES);
    expect(filasDePorciones(0)).toEqual([1]);
  });
});

describe('«La hora del antojo»: la regla del día', () => {
  const dichas = (desde: number, hasta: number) => reglaDelDia(desde, hasta, 286, 794).filter((m) => m.dice);

  it('dice la hora de antes y la de después, no las de adentro', () => {
    expect(dichas(15, 17).map((m) => m.dice)).toEqual(['2', '6']);
    for (const m of dichas(15, 17)) expect(m.x < 286 || m.x > 794).toBe(true);
  });

  it('del mediodía y de la medianoche se dice 12', () => {
    expect(dichas(13, 15).map((m) => m.dice)).toEqual(['12', '4']);
    expect(dichas(20, 23).map((m) => m.dice)).toContain('12');
  });

  it('las horas no se enciman, ni en una oferta de todo el día', () => {
    for (let desde = 0; desde < 23; desde++) for (let hasta = desde + 1; hasta <= 23; hasta++) {
      const xs = dichas(desde, hasta).map((m) => m.x);
      xs.slice(1).forEach((x, i) => expect(x - xs[i], `${desde}-${hasta}`).toBeGreaterThanOrEqual(90));
    }
  });
});

describe('«El letrero»: el horario', () => {
  it('un turno, dos turnos o todo el día', () => {
    expect(horasDichas(['11 a. m. a 9 p. m.'])).toEqual(['Hoy, de 11 a. m. a 9 p. m.']);
    expect(horasDichas(['11 a. m. a 3 p. m.', 'y 6 a 10 p. m.'])).toEqual(['Hoy, de 11 a. m. a 3 p. m.', 'y de 6 a 10 p. m.']);
    expect(horasDichas(['las 24 horas'])).toEqual(['Hoy, las 24 horas']);
  });
});

describe('la «y» que une dos platillos', () => {
  it('es «e» antes del sonido i, y no antes de «hielo»', () => {
    expect(['Lomito', 'Hilachas', 'Indio viejo', 'Íntimo', 'Yuca frita', 'Hielo', 'Hierbabuena'].map(yDe)).toEqual(['y', 'e', 'e', 'e', 'y', 'y', 'y']);
  });
});
