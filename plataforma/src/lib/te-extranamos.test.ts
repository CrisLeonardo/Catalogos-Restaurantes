import { describe, expect, it } from 'vitest';
import { diasSin, leerEnviados, mensajeTeExtranamos, pendientes, premioCercano, type Extranado } from './te-extranamos';

const DIA = 86_400_000;
const AHORA = Date.UTC(2026, 11, 8, 18);

describe('premioCercano', () => {
  const premios = [{ titulo: 'Horchata', puntos: 100 }, { titulo: 'Postre', puntos: 60 }, { titulo: 'Pizza', puntos: 300 }];
  it('nombra el más caro que ya le alcanza', () => {
    expect(premioCercano(120, premios)?.titulo).toBe('Horchata');
  });
  it('sin alcanzar ninguno, el más barato', () => {
    expect(premioCercano(40, premios)?.titulo).toBe('Postre');
  });
  it('sin premios, nada', () => {
    expect(premioCercano(40, [])).toBeNull();
  });
});

describe('mensajeTeExtranamos', () => {
  const base = { nombre: 'Juan Pérez', restaurante: 'Rincón 502', enlace: 'https://rincon502.distleogin.com?o=mensaje' };
  it('dice el saldo real y lo que falta', () => {
    expect(mensajeTeExtranamos({ ...base, puntos: 80, premios: [{ titulo: 'Horchata', puntos: 100 }] })).toBe(
      '¡Hola, Juan! Te extrañamos en Rincón 502.\nTienes 80 puntos: te faltan 20 para tu horchata gratis 🎁\nPide aquí: https://rincon502.distleogin.com?o=mensaje',
    );
  });
  it('si ya le alcanza, lo dice', () => {
    expect(mensajeTeExtranamos({ ...base, puntos: 100, premios: [{ titulo: 'Postre gratis', puntos: 100 }] })).toContain('ya te alcanza para tu postre gratis');
  });
  it('sin premios, solo el saldo', () => {
    expect(mensajeTeExtranamos({ ...base, puntos: 1, premios: [] })).toContain('Tienes 1 punto guardado.');
  });
});

describe('lista', () => {
  const c = (id: string): Extranado => ({ customerId: id, nombre: id, telefono: '5555', puntos: 10, ultimoPedido: new Date(AHORA - 40 * DIA).toISOString() });
  it('cuenta los días sin pedir', () => {
    expect(diasSin(c('a').ultimoPedido, AHORA)).toBe(40);
  });
  it('esconde 30 días a quien ya se le escribió', () => {
    const enviados = { a: AHORA - 2 * DIA, b: AHORA - 31 * DIA };
    expect(pendientes([c('a'), c('b'), c('d')], enviados, AHORA).map((x) => x.customerId)).toEqual(['b', 'd']);
  });
  it('descarta lo guardado viejo o roto', () => {
    expect(leerEnviados({ a: AHORA - DIA, b: AHORA - 40 * DIA, c: 'x' }, AHORA)).toEqual({ a: AHORA - DIA });
    expect(leerEnviados(null, AHORA)).toEqual({});
  });
});
