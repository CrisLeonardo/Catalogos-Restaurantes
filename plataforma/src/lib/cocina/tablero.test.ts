import { describe, expect, it } from 'vitest';
import type { OrderWithItems } from '@/lib/db/orders';
import { totalesPorHacer, PASE } from './tablero';

const linea = (id: string, plato: string, quantity: number, extra = {}) => ({
  id, name_snapshot: plato, quantity, cocina_estacion_id: null, cocina_preparada_at: null, ...extra,
});
const pedido = (status: string, items: unknown[], voids: unknown[] = []) => ({ status, items, voids }) as unknown as OrderWithItems;

describe('totalesPorHacer', () => {
  it('suma el mismo platillo de todas las comandas, primero el que más falta', () => {
    const r = totalesPorHacer([
      pedido('PREP', [linea('a', 'Papas', 1), linea('b', 'Club Sandwich', 2)]),
      pedido('PREP', [linea('c', 'Papas', 3)]),
    ], PASE);
    expect(r).toEqual([{ plato: 'Papas', cantidad: 4 }, { plato: 'Club Sandwich', cantidad: 2 }]);
  });

  it('no cuenta lo listo, lo anulado, lo sin aceptar ni lo de otra estación', () => {
    const r = totalesPorHacer([
      pedido('PREP', [
        linea('a', 'Papas', 2), linea('b', 'Latte', 1, { cocina_estacion_id: 'barra' }), linea('c', 'Sopa', 1, { cocina_preparada_at: '2026-01-01' }),
      ], [{ item_id: 'a', quantity: 1 }]),
      pedido('NEW', [linea('d', 'Papas', 5)]),
      pedido('READY', [linea('e', 'Papas', 5)]),
    ], 'general');
    expect(r).toEqual([{ plato: 'Papas', cantidad: 1 }]);
  });

  it('lo que se acaba de tocar deja de contar al momento', () => {
    expect(totalesPorHacer([pedido('PREP', [linea('a', 'Papas', 2)])], PASE, () => true)).toEqual([]);
  });
});
