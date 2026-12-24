import { describe, expect, it } from 'vitest';
import { baseConCartel, conCodigo, esCodigo, estadoOferta, fraseDeVisitas, GRACIA_MS, horaDe, leerOferta, mejorFormato, nuevoCodigo, precioConOferta } from '@/lib/cartel';

const ZONA = 'America/Guatemala';
// El 23 de diciembre de 3 a 5 de la tarde en Guatemala (UTC-6).
const oferta = { productId: 'p1', precio: 25, desde: '2026-12-23T21:00:00.000Z', hasta: '2026-12-23T23:00:00.000Z' };
const a = (hhmm: string) => Date.parse(`2026-12-23T${hhmm}:00.000-06:00`);

describe('el código del cartel', () => {
  it('son seis letras que se pueden dictar', () => {
    let n = 0;
    const c = nuevoCodigo((m) => (n += 7) % m);
    expect(esCodigo(c)).toBe(true);
    for (let i = 0; i < 31; i++) expect(esCodigo(nuevoCodigo(() => i))).toBe(true);
    for (const malo of ['k7m2x', 'k7m2xpp', 'k0m2xp', 'kim2xp', 'klm2xp', 'kom2xp', 'K7M2XP', '', null, 7]) expect(esCodigo(malo)).toBe(false);
  });
  it('va en el enlace en lugar del origen y deja el platillo', () => {
    expect(conCodigo('Pídelo 👉 https://r.distleogin.com/?platillo=puyazo&o=estado', 'k7m2xp')).toBe('Pídelo 👉 https://r.distleogin.com/?platillo=puyazo&c=k7m2xp');
    expect(conCodigo('Pide aquí: https://r.distleogin.com?o=estado', 'k7m2xp')).toBe('Pide aquí: https://r.distleogin.com?c=k7m2xp');
    expect(conCodigo('¿1 o 2? Responde', 'k7m2xp')).toBe('¿1 o 2? Responde');
    expect(conCodigo('x?o=estado', null)).toBe('x?o=estado');
  });
});

describe('la oferta por horas', () => {
  it('sabe si falta, está o ya pasó', () => {
    expect([a('14:59'), a('15:00'), a('16:59'), a('17:00')].map((t) => estadoOferta(oferta, t))).toEqual(['antes', 'activa', 'activa', 'terminada']);
  });
  it('rebaja solo ese platillo y nunca sube un precio', () => {
    expect(precioConOferta(40, 'p1', oferta)).toBe(25);
    expect(precioConOferta(40, 'p2', oferta)).toBe(40);
    expect(precioConOferta(20, 'p1', oferta)).toBe(20);
    expect(precioConOferta(40, 'p1', null)).toBe(40);
  });

  const cobra = (x: Partial<Parameters<typeof baseConCartel>[0]>) => baseConCartel({ precio: 40, delta: 5, visto: 45, productId: 'p1', oferta, ahora: a('16:00'), ...x });
  it('dentro de sus horas cobra la oferta, diga lo que diga el navegador', () => {
    expect(cobra({})).toBe(25);
    expect(cobra({ visto: 1 })).toBe(25);
    expect(cobra({ productId: 'p2' })).toBe(40);
  });
  it('antes y mucho después cobra el normal, aunque el navegador insista', () => {
    expect(cobra({ ahora: a('14:59'), visto: 30 })).toBe(40);
    expect(cobra({ ahora: Date.parse(oferta.hasta) + GRACIA_MS, visto: 30 })).toBe(40);
    expect(cobra({ oferta: null, visto: 30 })).toBe(40);
  });
  it('recién terminada, respeta el precio que vio quien ya estaba pagando', () => {
    expect(cobra({ ahora: a('17:05'), visto: 30 })).toBe(25);
    expect(cobra({ ahora: a('17:05'), visto: 45 })).toBe(40);
    expect(cobra({ ahora: a('17:05'), visto: 29 })).toBe(40);
  });
  it('desde el QR de la mesa, donde se ven los normales, no rebaja a escondidas', () => {
    expect(cobra({ enMesa: true })).toBe(40);
    expect(cobra({ enMesa: true, visto: 30 })).toBe(25);
  });
  it('un pedido tomado sin internet llega horas después', () => {
    expect(cobra({ ahora: a('22:00'), visto: 30, enMesa: true, graciaMs: 86_400_000 })).toBe(25);
    expect(cobra({ ahora: a('22:00'), visto: 45, enMesa: true, graciaMs: 86_400_000 })).toBe(40);
  });
  it('lo guardado en el aparato se limpia', () => {
    expect(leerOferta(oferta)).toEqual(oferta);
    for (const malo of [null, 'x', {}, { ...oferta, precio: 0 }, { ...oferta, precio: 'x' }, { ...oferta, hasta: 'mañana' }]) expect(leerOferta(malo)).toBeNull();
  });
  it('dice la hora del restaurante', () => {
    expect(horaDe(oferta.desde, ZONA)).toBe('3 p. m.');
    expect(horaDe('2026-12-23T17:30:00.000Z', ZONA)).toBe('11:30 a. m.');
    expect(horaDe('2026-12-24T06:00:00.000Z', ZONA)).toBe('12 a. m.');
  });
});

describe('qué cartel funciona', () => {
  it('no declara ganador por casualidad ni con empate', () => {
    expect(mejorFormato([{ formato: 'rotulo', pedidos: 2 }])).toBeNull();
    expect(mejorFormato([{ formato: 'rotulo', pedidos: 3 }, { formato: 'recibo', pedidos: 3 }])).toBeNull();
    expect(mejorFormato([{ formato: 'clasico', pedidos: 9 }])).toBeNull();
    expect(mejorFormato([{ formato: 'rotulo', pedidos: 2 }, { formato: 'recibo', pedidos: 3 }, { formato: 'rotulo', pedidos: 2 }])).toBe('rotulo');
  });
  it('cuenta en palabras', () => {
    expect([0, 1, 41].map(fraseDeVisitas)).toEqual(['Nadie lo ha abierto', '1 lo abrió', '41 lo abrieron']);
  });
});
