import { afterEach, describe, expect, it } from 'vitest';
import { causaNoGuardado, conEspera, esElMismoCarrito, getQueuedOrders, pasoLaEspera, pedidoParaRetomar, removeQueuedOrder, saveQueuedOrder, sinLoPedido } from './order-queue';
import { noSeEnvio } from '@/components/checkout/checkout-model';

/** localStorage de mentira: guarda en memoria y puede fallar a voluntad. */
function almacen(falla?: () => Error, mudo = false) {
  const datos = new Map<string, string>();
  const s = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (falla) throw falla();
      if (!mudo) datos.set(k, v);
    },
    removeItem: (k: string) => { datos.delete(k); },
  };
  (globalThis as { localStorage?: unknown }).localStorage = s;
  return datos;
}

function cuota() {
  const e = new Error('quota');
  e.name = 'QuotaExceededError';
  return e;
}

const pedido = (clientId: string) => ({ clientId, payload: { a: 1 }, queuedAt: '2026-11-04T12:00:00Z' });

afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

describe('cola de pedidos del aparato (auditoría 0.11)', () => {
  it('guarda, reemplaza por clientId y quita', () => {
    almacen();
    expect(saveQueuedOrder('r1', pedido('a'))).toEqual({ ok: true });
    expect(saveQueuedOrder('r1', { ...pedido('a'), total: 50 })).toEqual({ ok: true });
    expect(saveQueuedOrder('r1', pedido('b'))).toEqual({ ok: true });
    expect(getQueuedOrders('r1').map((o) => o.clientId)).toEqual(['b', 'a']);
    removeQueuedOrder('r1', 'a');
    removeQueuedOrder('r1', 'b');
    expect(getQueuedOrders('r1')).toEqual([]);
  });

  it('la del mesero no se mezcla con la del comensal', () => {
    almacen();
    saveQueuedOrder('r1', pedido('m'), 'waiter');
    expect(getQueuedOrders('r1')).toEqual([]);
    expect(getQueuedOrders('r1', 'waiter')).toHaveLength(1);
  });

  it('con la memoria llena dice que NO se guardó', () => {
    almacen(cuota);
    expect(saveQueuedOrder('r1', pedido('a'))).toEqual({ ok: false, motivo: 'lleno' });
  });

  it('con el almacenamiento bloqueado dice que NO se guardó', () => {
    almacen(() => { const e = new Error('denied'); e.name = 'SecurityError'; return e; });
    expect(saveQueuedOrder('r1', pedido('a'))).toEqual({ ok: false, motivo: 'bloqueado' });
  });

  it('sin localStorage dice que NO se guardó', () => {
    expect(saveQueuedOrder('r1', pedido('a'))).toEqual({ ok: false, motivo: 'bloqueado' });
  });

  it('si la escritura no falla pero no queda nada, tampoco cuenta como guardado', () => {
    almacen(undefined, true);
    expect(saveQueuedOrder('r1', pedido('a'))).toEqual({ ok: false, motivo: 'bloqueado' });
  });

  it('explica la causa', () => {
    expect(causaNoGuardado('lleno')).toMatch(/llena/);
    expect(causaNoGuardado('bloqueado')).toMatch(/no deja guardar/);
  });
});

describe('pedido en espera al volver (LZ-02)', () => {
  const q = (clientId: string, queuedAt: string, snapshot?: unknown) => ({ clientId, payload: {}, queuedAt, snapshot });

  it('retoma el más reciente que trae su resumen', () => {
    const lista = [
      q('viejo', '2026-11-24T10:00:00Z', { totalSnapshot: 10 }),
      q('nuevo', '2026-11-24T11:00:00Z', { totalSnapshot: 20 }),
      q('sin-resumen', '2026-11-24T12:00:00Z'),
    ];
    expect(pedidoParaRetomar(lista)?.clientId).toBe('nuevo');
  });

  it('los de antes, sin resumen, no se retoman en pantalla', () => {
    expect(pedidoParaRetomar([q('a', '2026-11-24T10:00:00Z')])).toBeNull();
    expect(pedidoParaRetomar([])).toBeNull();
  });

  it('si el local lo rechaza, dice que no salió y por qué', () => {
    expect(noSeEnvio('Los pedidos están pausados por el momento. Intenta más tarde.'))
      .toBe('Tu pedido no se envió: los pedidos están pausados por el momento. Intenta más tarde.');
    expect(noSeEnvio('')).toBe('Tu pedido no se envió.');
  });
});

describe('¿el pedido en espera es el carrito que sigue en el aparato? (H113)', () => {
  const opcion = { groupId: 'g1', groupName: 'Tamaño', choiceId: 'c-grande', choiceName: 'Grande', priceDelta: 5 };
  const carrito = [
    { lineId: 'x', productId: 'p-sopa', name: 'Sopa', price: 40, quantity: 1, note: 'Sin sal' },
    { lineId: 'y', productId: 'p-cafe', name: 'Café', price: 15, quantity: 2, options: [opcion] },
  ];
  const payload = {
    items: [
      { productId: 'p-cafe', name: 'Café', price: 15, quantity: 2, options: [{ groupId: 'g1', choiceId: 'c-grande' }] },
      { productId: 'p-sopa', name: 'Sopa', price: 40, quantity: 1, note: 'Sin sal' },
    ],
  };

  it('el mismo contenido, en cualquier orden, es el mismo carrito', () => {
    expect(esElMismoCarrito(payload, carrito)).toBe(true);
  });

  it('otra cantidad, otra opción u otra nota ya es otro carrito', () => {
    expect(esElMismoCarrito(payload, [carrito[0], { ...carrito[1], quantity: 3 }])).toBe(false);
    expect(esElMismoCarrito(payload, [carrito[0], { ...carrito[1], options: [{ ...opcion, choiceId: 'c-chico' }] }])).toBe(false);
    expect(esElMismoCarrito(payload, [{ ...carrito[0], note: 'Con sal' }, carrito[1]])).toBe(false);
    expect(esElMismoCarrito(payload, [carrito[0]])).toBe(false);
  });

  it('las recompensas del carrito no cuentan y un carrito vacío nunca coincide', () => {
    expect(esElMismoCarrito(payload, [...carrito, { productId: 'p-postre', quantity: 1, rewardId: 'r1' }])).toBe(true);
    expect(esElMismoCarrito(payload, [])).toBe(false);
    expect(esElMismoCarrito({ items: [] }, carrito)).toBe(false);
    expect(esElMismoCarrito(null, carrito)).toBe(false);
  });
});

describe('un pedido guardado sin señal caduca (prueba de fuego 2026-12-29)', () => {
  const ahora = Date.parse('2026-12-29T18:00:00Z');
  it('viaja con los minutos que lleva esperando', () => {
    expect(conEspera({ a: 1 }, '2026-12-29T17:20:00Z', ahora)).toEqual({ a: 1, minutosEnEspera: 40 });
    expect(conEspera({ a: 1 }, '2026-12-28T18:00:00Z', ahora)).toEqual({ a: 1, minutosEnEspera: 1440 });
  });
  it('con el reloj atrasado o sin fecha no inventa una espera', () => {
    expect(conEspera({ a: 1 }, '2026-12-29T19:00:00Z', ahora)).toEqual({ a: 1, minutosEnEspera: 0 });
    expect(conEspera({ a: 1 }, 'ayer', ahora)).toEqual({ a: 1 });
    expect(conEspera({ a: 1 }, null, ahora)).toEqual({ a: 1 });
    expect(conEspera(null, '2026-12-29T17:20:00Z', ahora)).toBeNull();
  });
});

describe('un pedido en espera y el carrito (29-dic)', () => {
  const linea = (productId: string, quantity: number, extra: object = {}) => ({ productId, quantity, ...extra });
  const pedidoDe = (...items: object[]) => ({ items });

  it('con el mismo carrito no queda nada', () => {
    expect(sinLoPedido([linea('a', 2), linea('b', 1)], pedidoDe(linea('b', 1), linea('a', 2)))).toEqual([]);
  });

  it('lo que se agregó después sigue ahí, aunque sea más de lo mismo', () => {
    expect(sinLoPedido([linea('a', 3), linea('c', 1)], pedidoDe(linea('a', 2)))).toEqual([linea('a', 1), linea('c', 1)]);
  });

  it('no confunde otra opción ni otra nota con lo pedido', () => {
    const grande = linea('a', 1, { options: [{ groupId: 'g', choiceId: 'grande' }] });
    const sinCebolla = linea('a', 1, { note: 'sin cebolla' });
    expect(sinLoPedido([grande, sinCebolla], pedidoDe(linea('a', 1)))).toEqual([grande, sinCebolla]);
  });

  it('los premios canjeados salen; los otros se quedan', () => {
    const premio = (rewardId: string) => linea('p', 1, { rewardId });
    expect(sinLoPedido([premio('r1'), premio('r2')], { items: [], rewardLines: [{ rewardId: 'r1' }] })).toEqual([premio('r2')]);
  });

  it('caduca a la media hora, salvo que traiga su hora', () => {
    const ahora = Date.parse('2026-12-29T18:00:00Z');
    const hace = (min: number, payload: object = {}) => ({ clientId: 'x', payload, queuedAt: new Date(ahora - min * 60_000).toISOString() });
    expect(pasoLaEspera(hace(30), ahora)).toBe(false);
    expect(pasoLaEspera(hace(31), ahora)).toBe(true);
    expect(pasoLaEspera(hace(300, { programadoPara: '2026-12-30T18:00:00Z' }), ahora)).toBe(false);
    expect(pasoLaEspera({ ...hace(1), queuedAt: 'ayer' }, ahora)).toBe(false);
  });
});
