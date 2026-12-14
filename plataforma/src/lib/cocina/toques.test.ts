import { describe, expect, it } from 'vitest';
import type { OrderWithItems } from '@/lib/db/orders';
import { hayComandaOlvidada, lineasResueltas, PLAZO_LINEA_MS, type LineaEnCamino } from './toques';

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

describe('hayComandaOlvidada', () => {
  const ahora = 10 * 60_000;
  it('avisa de una comanda nueva sin aceptar pasado un minuto', () => {
    expect(hayComandaOlvidada([pedido({ status: 'NEW', created_at: new Date(ahora - 61_000).toISOString() })], ahora)).toBe(true);
  });
  it('no avisa antes del minuto ni de las que ya están en preparación', () => {
    expect(hayComandaOlvidada([pedido({ status: 'NEW', created_at: new Date(ahora - 30_000).toISOString() })], ahora)).toBe(false);
    expect(hayComandaOlvidada([pedido({ status: 'PREP' })], ahora)).toBe(false);
  });
  it('no avisa de un pedido de mesa por QR que espera al mesero', () => {
    expect(hayComandaOlvidada([pedido({ status: 'NEW', order_type: 'DINE_IN', table_number: 4 })], ahora)).toBe(false);
  });
});
