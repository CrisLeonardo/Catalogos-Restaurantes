import { describe, expect, it } from 'vitest';
import type { DatosAtrae, Pieza, PlatilloAtrae, TipoPieza } from './atrae-clientes';
import { avisoDe, datosDeAviso, platilloDelAviso, puntos, sinGratis, turno } from './avisos-atrae';

const plato = (id: string, nombre: string, x: Partial<PlatilloAtrae> = {}): PlatilloAtrae => ({ id, nombre, precioTexto: 'Q50', foto: `/${id}.webp`, puntos: null, masPedido: false, lugar: null, nuevo: false, ...x });
const LUNES = new Date(2027, 0, 4, 9);
const BASE: DatosAtrae = {
  restaurantName: 'Rincón', direccion: 'r.distleogin.com', enlace: 'https://r.distleogin.com', enLinea: true, llevar: true, domicilio: true,
  lealtad: { puntosPorMonto: 1, monto: 10, montoTexto: 'Q10', premio: { titulo: 'Horchata', puntos: 100 }, bienvenida: 50, primerDoble: true },
  platillos: [plato('g', 'Gaseosa'), plato('p', 'Pepián'), plato('h', 'Hilachas'), plato('t', 'Tamal', { foto: null })],
  premios: [{ id: 'r1', titulo: 'Chocoflán', puntos: 30, foto: '/r1.webp', antes: 'Q25' }, { id: 'r2', titulo: 'Una taza', puntos: 1, foto: null }],
  horario: { semana: { '1': [['07:00', '15:00']] }, excepciones: null, zona: 'America/Guatemala' },
};
const pieza = (tipo: TipoPieza, ref?: string): Pieza => ({ clave: tipo, tipo, grupo: 'avisos', nombre: tipo, foto: null, ref } as Pieza);

describe('qué dice cada aviso', () => {
  it('el premio, con lo que cuesta en la carta solo si se sabe', () => {
    expect(datosDeAviso(pieza('premio', 'r1'), BASE, LUNES)).toEqual({ id: 'premio', nombre: 'Chocoflán', puntos: 30, cero: 'Q0', antes: 'Q25', regla: 'Cada Q10 que pides en línea te da 1 punto.', ejemplo: null });
    expect(datosDeAviso(pieza('premio', 'r2'), BASE, LUNES)).toMatchObject({ antes: '' });
    expect(datosDeAviso(pieza('premio', 'otro'), BASE, LUNES)).toBeNull();
  });
  it('el ejemplo es un platillo que lo acerca sin darlo entero', () => {
    const con = (puntos: number) => datosDeAviso(pieza('premio', 'r1'), { ...BASE, platillos: [plato('p', 'Pepián', { puntos })] }, LUNES);
    expect(con(6)).toMatchObject({ ejemplo: { nombre: 'Pepián', lleva: 6 } });
    expect(con(30)).toMatchObject({ ejemplo: null });
    expect(con(0)).toMatchObject({ ejemplo: null });
  });
  it('un premio que ya dice «gratis» no lo repite', () => {
    expect([sinGratis('Postre gratis'), sinGratis('Postre'), sinGratis('Gratis')]).toEqual(['Postre', 'Postre', 'Gratis']);
    expect([puntos(1), puntos(1200)]).toEqual(['1 punto', '1,200 puntos']);
  });
  it('el cero respeta la moneda del restaurante', () => {
    const en = (montoTexto: string) => datosDeAviso(pieza('premio', 'r1'), { ...BASE, lealtad: { ...BASE.lealtad!, montoTexto } }, LUNES);
    expect(en('$1.50')).toMatchObject({ cero: '$0' });
    expect(en('10 GTQ')).toMatchObject({ cero: '0 GTQ' });
    expect(en('Q1,000.00')).toMatchObject({ cero: 'Q0' });
  });
  it('la primera vez, con los puntos de regalo o con el doble', () => {
    expect(datosDeAviso(pieza('bienvenida'), BASE, LUNES)).toEqual({ id: 'regalo', cuanto: '50 puntos', deRegalo: '50 puntos de regalo' });
    expect(datosDeAviso(pieza('bienvenida'), { ...BASE, lealtad: { ...BASE.lealtad!, bienvenida: 0 } }, LUNES)).toMatchObject({ cuanto: 'El doble de puntos' });
    expect(datosDeAviso(pieza('bienvenida'), { ...BASE, lealtad: null }, LUNES)).toBeNull();
  });
  it('las horas, un renglón por turno, y nada si ese día no abre', () => {
    const con = (tramos: [string, string][]) => datosDeAviso(pieza('horario'), { ...BASE, horario: { semana: { '1': tramos }, excepciones: null, zona: '' } }, LUNES);
    expect(con([['07:00', '15:00']])).toEqual({ id: 'letrero', horas: ['7 a. m. a 3 p. m.'] });
    expect(con([['12:00', '15:00'], ['18:00', '22:30']])).toEqual({ id: 'letrero', horas: ['12 a 3 p. m.', 'y 6 a 10:30 p. m.'] });
    expect(con([])).toBeNull();
    expect(datosDeAviso(pieza('horario'), BASE, new Date(2027, 0, 5, 9))).toBeNull();
    // Un feriado manda sobre el horario de la semana.
    expect(datosDeAviso(pieza('horario'), { ...BASE, horario: { ...BASE.horario!, excepciones: { '2027-01-04': [['09:00', '12:00']] } } }, LUNES)).toEqual({ id: 'letrero', horas: ['9 a. m. a 12 p. m.'] });
  });
  it('cruza la medianoche y abre las 24 horas', () => {
    expect(turno(['18:00', '02:00'])).toBe('6 p. m. a 2 a. m.');
    expect(turno(['00:00', '23:59'])).toBe('las 24 horas');
    expect(turno(['08:00', '08:00'])).toBe('las 24 horas');
  });
  it('«pide sin llamar» no promete seguir la entrega si no hay domicilio, ni pedir si no se pide en línea', () => {
    expect(datosDeAviso(pieza('sin-llamar'), BASE, LUNES)).toMatchObject({ apoyo: 'Escoges, pides y ves por dónde va.' });
    expect(datosDeAviso(pieza('sin-llamar'), { ...BASE, domicilio: false }, LUNES)).toMatchObject({ apoyo: 'Escoges, pides y ves cuándo está.' });
    expect(JSON.stringify(datosDeAviso(pieza('sin-llamar'), { ...BASE, enLinea: false }, LUNES))).not.toMatch(/pide/i);
  });
  it('un platillo no lleva aviso', () => {
    expect(avisoDe('platillo')).toBeNull();
    expect(datosDeAviso(pieza('platillo', 'p'), BASE, LUNES)).toBeNull();
  });
});

describe('de quién es la foto', () => {
  it('cada aviso toma otra, de comida antes que de bebida, y el premio ninguna', () => {
    expect(platilloDelAviso('sin-llamar', BASE)?.id).toBe('p');
    expect(platilloDelAviso('bienvenida', BASE)?.id).toBe('h');
    expect(platilloDelAviso('horario', BASE)?.id).toBe('p');
    expect(platilloDelAviso('premio', BASE)).toBeNull();
    expect(platilloDelAviso('platillo', BASE)).toBeNull();
  });
  it('si solo hay bebidas, una bebida; si no hay fotos, nada', () => {
    expect(platilloDelAviso('horario', { ...BASE, platillos: [plato('g', 'Gaseosa')] })?.id).toBe('g');
    expect(platilloDelAviso('horario', { ...BASE, platillos: [plato('t', 'Tamal', { foto: null })] })).toBeNull();
  });
});
