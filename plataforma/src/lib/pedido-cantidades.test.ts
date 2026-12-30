import { describe, expect, it } from 'vitest';
import { lineasEnPie } from './pedido-cantidades';

const limonadas = { id: 'a', name_snapshot: 'Limonada', quantity: 5, subtotal: 90 };
const flan = { id: 'b', name_snapshot: 'Flan', quantity: 1, subtotal: 22.25 };

describe('lineasEnPie', () => {
  it('resta lo anulado en cantidad y en importe', () => {
    expect(lineasEnPie([limonadas, flan], [{ item_id: 'a', quantity: 2 }]))
      .toEqual([{ ...limonadas, quantity: 3, subtotal: 54 }, flan]);
  });

  it('suma varias anulaciones de la misma línea y quita la que se anuló entera', () => {
    expect(lineasEnPie([limonadas, flan], [{ item_id: 'a', quantity: 2 }, { item_id: 'a', quantity: 3 }])).toEqual([flan]);
  });

  it('redondea al centavo', () => {
    expect(lineasEnPie([{ id: 'a', quantity: 3, subtotal: 10 }], [{ item_id: 'a', quantity: 1 }])[0].subtotal).toBe(6.67);
  });

  it('sin anulaciones devuelve las mismas líneas; una anulación sin línea no resta nada', () => {
    expect(lineasEnPie([limonadas], [])).toEqual([limonadas]);
    expect(lineasEnPie([limonadas], null)).toEqual([limonadas]);
    expect(lineasEnPie([limonadas], [{ item_id: null, quantity: 1 }])).toEqual([limonadas]);
    expect(lineasEnPie(null, null)).toEqual([]);
  });

  it('una línea sin importe conserva la forma', () => {
    expect(lineasEnPie([{ id: 'a', quantity: 2 }], [{ item_id: 'a', quantity: 1 }])).toEqual([{ id: 'a', quantity: 1 }]);
  });
});
