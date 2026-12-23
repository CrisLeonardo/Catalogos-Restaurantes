import { describe, expect, it } from 'vitest';
import type { TableCall, TableOccupancy } from '@/lib/db/orders';
import type { TableSeating } from '@/lib/db/table-sessions';
import { tableState } from '@/lib/table-state';
import { mesasDeServicio } from './estado';
import { horaCorta, vistaEnPlano } from './plano-estado';
import { teNecesitan } from './te-necesitan';

const AHORA = new Date('2026-12-22T20:00:00Z').getTime();
const hace = (min: number) => new Date(AHORA - min * 60000).toISOString();
const occ = (o: Partial<TableOccupancy>) => ({
  since: hace(30), total: 100, itemCount: 3, status: 'SERVED', paid: 0, readySince: null, cocinaDesde: null, servedAt: hace(2), firedAt: null,
  partySize: 4, waiterName: 'Ana', waiterId: 'a', ...o,
}) as unknown as TableOccupancy;
const seat = (o: Partial<TableSeating>) => ({ id: 's', seatedAt: hace(5), partySize: 3, waiterId: null, waiterName: null, note: null, allergies: null, limpiezaDesde: null, ...o }) as unknown as TableSeating;
const call = (reason: string, min: number) => ({ since: hace(min), reason }) as unknown as TableCall;

function salon(e: { occupancy?: Record<number, TableOccupancy>; calls?: Record<number, TableCall>; seatings?: Record<number, TableSeating> }, n = 6) {
  const { occupancy = {}, calls = {}, seatings = {} } = e;
  return mesasDeServicio({ tableCount: n, occupancy, calls, seatings, sinEnviar: {}, totalSinEnviar: {}, floorPlan: null, now: AHORA })
    .map((mesa) => ({ mesa, estado: tableState(occupancy[mesa.n], calls[mesa.n], AHORA, undefined, seatings[mesa.n]) }));
}
const lista = (e: Parameters<typeof salon>[0], puede: { conPedir?: boolean; conCobrar?: boolean } = {}) =>
  teNecesitan(salon(e), { now: AHORA, money: (v) => `Q${v}`, ...puede });
const vista = (e: Parameters<typeof salon>[0], n = 1) => vistaEnPlano(salon(e).find((s) => s.mesa.n === n)!.mesa, 20);

describe('teNecesitan', () => {
  it('un salón tranquilo no pide nada', () => {
    expect(lista({ occupancy: { 1: occ({}) }, seatings: { 2: seat({ seatedAt: hace(2) }) } })).toEqual([]);
  });

  it('ordena por lo que más corre: llamada, comida lista, cuenta, sin pedir, limpieza', () => {
    const r = lista({
      occupancy: {
        2: occ({}),
        3: occ({ status: 'READY', readySince: hace(4) }),
        4: occ({}),
      },
      calls: { 2: call('bill', 1), 4: call('waiter', 1) },
      seatings: { 1: seat({ seatedAt: hace(9) }), 5: seat({ limpiezaDesde: hace(1) }) },
    });
    expect(r.map((p) => [p.n, p.texto, p.boton])).toEqual([
      [4, 'Te llama', 'Ya voy'],
      [3, 'Lista hace 4 min', 'Servida'],
      [2, 'Pide la cuenta · Q100', 'Cobrar'],
      [1, '9 min sin pedir', 'Tomar pedido'],
      [5, 'Por limpiar', 'Ya está'],
    ]);
  });

  it('dentro de lo mismo, primero quien más espera', () => {
    const r = lista({ occupancy: { 1: occ({ status: 'READY', readySince: hace(2) }), 2: occ({ status: 'READY', readySince: hace(9) }) } });
    expect(r.map((p) => p.n)).toEqual([2, 1]);
  });

  it('la comida lista cuenta aunque otro platillo siga en cocina', () => {
    const r = lista({ occupancy: { 1: occ({ status: 'PREP', readySince: hace(3), cocinaDesde: hace(6) }) } });
    expect(r[0]).toMatchObject({ n: 1, clase: 'lista' });
  });

  it('una mesa puede pedir dos cosas a la vez', () => {
    const r = lista({ occupancy: { 1: occ({ status: 'READY', readySince: hace(3) }) }, calls: { 1: call('waiter', 1) } });
    expect(r.map((p) => p.clase)).toEqual(['llamada', 'lista']);
  });

  it('sin cobrar solo entra cuando ya se pasó del doble', () => {
    expect(lista({ occupancy: { 1: occ({ servedAt: hace(20) }) } })).toEqual([]);
    expect(lista({ occupancy: { 1: occ({ servedAt: hace(40), since: hace(90) }) } })[0]).toMatchObject({ clase: 'sin-cobrar', texto: 'Sin cobrar · Q100' });
  });

  it('un pedido por QR se revisa desde que entra', () => {
    const r = lista({ occupancy: { 1: occ({ status: 'NEW', porConfirmar: 1, since: hace(1), servedAt: null }) } });
    expect(r[0]).toMatchObject({ n: 1, clase: 'sin-aceptar', texto: 'Pidió por QR · 1 min', boton: 'Ver' });
  });

  it('a cada quien solo le ofrece lo que puede hacer', () => {
    const e = { occupancy: { 1: occ({}) }, calls: { 1: call('bill', 1) }, seatings: { 2: seat({ seatedAt: hace(9) }) } };
    expect(lista(e, { conCobrar: false }).map((p) => p.boton)).toEqual(['Ver', 'Tomar pedido']);
    expect(lista(e, { conPedir: false }).map((p) => p.boton)).toEqual(['Cobrar', 'Ver']);
  });
});

describe('horaCorta', () => {
  it('dice la hora como se dice en voz alta', () => {
    expect(['19:30', '00:05', '12:00', '09:15'].map(horaCorta)).toEqual(['7:30', '12:05', '12:00', '9:15']);
  });
});

describe('vistaEnPlano', () => {
  it('una mesa libre no lleva color, reloj ni gente', () => {
    expect(vista({})).toEqual({ tono: 'libre', dice: '', corto: '', tiempo: null, gente: 0, pide: false });
  });

  it('la llamada gana a todo; la vieja de una mesa libre no cuenta', () => {
    expect(vista({ occupancy: { 1: occ({ status: 'READY', readySince: hace(3) }) }, calls: { 1: call('waiter', 1) } })).toMatchObject({ tono: 'tarde', dice: 'Te llama' });
    expect(vista({ calls: { 1: call('waiter', 5) } })).toMatchObject({ tono: 'tarde', gente: 0, tiempo: null });
    expect(vista({ calls: { 1: call('waiter', 300) } }).tono).toBe('libre');
  });

  it('pedir la cuenta sin haber consumido es una llamada', () => {
    expect(vista({ seatings: { 1: seat({}) }, calls: { 1: call('bill', 1) } }).dice).toBe('Te llama');
    expect(vista({ occupancy: { 1: occ({}) }, calls: { 1: call('bill', 1) } })).toMatchObject({ tono: 'cuenta', dice: 'Pide la cuenta' });
  });

  it('va tarde por lo que lleva en cocina, no por lo que llevan sentados', () => {
    expect(vista({ occupancy: { 1: occ({ status: 'PREP', since: hace(70), cocinaDesde: hace(4) }) } })).toMatchObject({ tono: 'ocupada', dice: 'Falta servir', tiempo: '1 h' });
    expect(vista({ occupancy: { 1: occ({ status: 'PREP', since: hace(26), cocinaDesde: hace(26) }) } })).toMatchObject({ tono: 'tarde', pide: true });
  });

  it('llena la mitad de las sillas cuando nadie anotó cuántos son', () => {
    expect(vista({ occupancy: { 1: occ({ partySize: null }) } }).gente).toBe(2);
  });
});
