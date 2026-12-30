import { describe, expect, it } from 'vitest';
import type { OrderWithItems } from '@/lib/db/orders';
import { lineasResueltas, PLAZO_LINEA_MS, porRecibir, sinEmpezar, type LineaEnCamino } from './toques';

type Linea = { cocina_preparada_at?: string | null };

function pedido(parcial: Omit<Partial<OrderWithItems>, 'items'> & { items?: Linea[] } = {}): OrderWithItems {
  const { items = [], ...resto } = parcial;
  return {
    status: 'PREP', order_type: 'PICKUP', table_number: null, created_at: new Date(0).toISOString(),
    cocina_salida_at: null, voids: [], ...resto, id: resto.id ?? 'p1',
    items: items.map((l, i) => ({ id: 'l' + i, cocina_preparada_at: null, ...l })),
  } as unknown as OrderWithItems;
}

describe('lineasResueltas', () => {
  const enCamino = (lista: boolean, desde = 1000): ReadonlyMap<string, LineaEnCamino> => new Map([['l0', { lista, desde }]]);

  it('devuelve el mismo mapa si no hay nada en camino', () => {
    const vacio = new Map<string, LineaEnCamino>();
    expect(lineasResueltas(vacio, [pedido()], 0)).toBe(vacio);
  });

  it('mantiene el plato mientras el servidor no lo confirma', () => {
    const antes = enCamino(true);
    expect(lineasResueltas(antes, [pedido({ items: [{}] })], 2000)).toBe(antes);
  });

  it('lo suelta cuando el servidor ya lo tiene listo', () => {
    const r = lineasResueltas(enCamino(true), [pedido({ items: [{ cocina_preparada_at: 'x' }] })], 2000);
    expect(r.size).toBe(0);
  });

  it('cuenta como listo todo plato de un pedido que ya pasó a Listos', () => {
    const r = lineasResueltas(enCamino(true), [pedido({ status: 'READY', items: [{}] })], 2000);
    expect(r.size).toBe(0);
  });

  it('suelta una reapertura cuando el plato vuelve a estar pendiente', () => {
    const r = lineasResueltas(enCamino(false), [pedido({ items: [{}] })], 2000);
    expect(r.size).toBe(0);
  });

  it('lo suelta si el pedido ya no está en pantalla o si venció', () => {
    expect(lineasResueltas(enCamino(true), [], 2000).size).toBe(0);
    expect(lineasResueltas(enCamino(true), [pedido({ items: [{}] })], 1000 + PLAZO_LINEA_MS).size).toBe(0);
  });
});

describe('sinEmpezar', () => {
  it('cuenta lo nuevo que nadie ha empezado', () => {
    expect(sinEmpezar([pedido({ status: 'NEW' }), pedido({ id: 'p2', status: 'PREP' })]).map((o) => o.id)).toEqual(['p1']);
  });
  it('no cuenta un pedido de mesa por QR que espera al mesero', () => {
    expect(sinEmpezar([pedido({ status: 'NEW', order_type: 'DINE_IN', table_number: 4 })])).toEqual([]);
  });
});

describe('porRecibir', () => {
  const anunciadas = new Map([['p1', 500]]);
  const plato = { quantity: 1 };
  it('suena mientras nadie la haya tocado', () => {
    const r = porRecibir(anunciadas, [pedido({ items: [plato] as Linea[] })]);
    expect(r.map((x) => [x.pedido.id, x.desde])).toEqual([['p1', 500]]);
  });
  it('se calla al marcar un plato, al pasar a Listos o si no se anunció', () => {
    expect(porRecibir(anunciadas, [pedido({ items: [{ ...plato, cocina_preparada_at: 'x' }] as Linea[] })])).toEqual([]);
    expect(porRecibir(anunciadas, [pedido({ status: 'READY', items: [plato] as Linea[] })])).toEqual([]);
    expect(porRecibir(anunciadas, [pedido({ status: 'CANCEL', items: [plato] as Linea[] })])).toEqual([]);
    expect(porRecibir(anunciadas, [pedido({ id: 'otra', items: [plato] as Linea[] })])).toEqual([]);
  });
  it('en una estación solo cuenta lo que lleva platos suyos', () => {
    const o = pedido({ items: [{ ...plato, cocina_estacion_id: 'barra' }] as unknown as Linea[] });
    expect(porRecibir(anunciadas, [o], 'barra')).toHaveLength(1);
    expect(porRecibir(anunciadas, [o], 'plancha')).toEqual([]);
  });
});
