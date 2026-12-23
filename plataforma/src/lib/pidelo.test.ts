import { describe, expect, it } from 'vitest';
import {
  ENTREGA_DEMO, entregaDemo,
  MAX_LINEAS, canalDeSala, etapaSiguiente, limpiarEtapa, limpiarPedido, nuevaSala, pedidoDesdeCarrito, salaValida,
} from './pidelo';
import type { CartItem } from '@/types';

const item = (over: Partial<CartItem> = {}): CartItem => ({
  lineId: 'a', productId: 'a', name: 'Rincón Clásica', price: 52, quantity: 2, image_url: null, ...over,
});

describe('sala', () => {
  it('genera 8 caracteres que pasan la validación', () => {
    for (let i = 0; i < 50; i++) expect(salaValida(nuevaSala())).not.toBeNull();
  });

  it('no usa caracteres que se confunden', () => {
    const sala = nuevaSala(() => new Uint8Array(8).map((_, i) => i * 31));
    expect(sala).not.toMatch(/[01ilo]/);
  });

  it('rechaza lo que no tiene forma de sala', () => {
    expect(salaValida(null)).toBeNull();
    expect(salaValida('')).toBeNull();
    expect(salaValida('abc')).toBeNull();
    expect(salaValida('ABCDEFGH')).toBeNull();
    expect(salaValida('abcd efg')).toBeNull();
    expect(salaValida('abcdefgh')).toBe('abcdefgh');
  });

  it('el canal lleva la sala', () => {
    expect(canalDeSala('abcdefgh')).toBe('pidelo:abcdefgh');
  });
});

describe('pedidoDesdeCarrito', () => {
  it('arma líneas con las opciones y el total', () => {
    const p = pedidoDesdeCarrito([
      item({
        options: [
          { groupId: 'g', groupName: 'Término', choiceId: 'm', choiceName: 'Término medio', priceDelta: 0 },
          { groupId: 'e', groupName: 'Extras', choiceId: 't', choiceName: 'Tocino', priceDelta: 10 },
        ],
        price: 62,
      }),
      item({ lineId: 'b', productId: 'b', name: 'Malteada', price: 30, quantity: 1 }),
    ], '  Cris  ', 1000);
    expect(p).toEqual({
      cliente: 'Cris',
      lineas: [
        { nombre: 'Rincón Clásica', cantidad: 2, detalle: 'Término medio · Tocino', importe: 124 },
        { nombre: 'Malteada', cantidad: 1, detalle: '', importe: 30 },
      ],
      total: 154,
      enviado: 1000,
    });
  });
});

describe('limpiarPedido', () => {
  const ahora = 1_000_000;

  it('acepta un pedido bien formado', () => {
    const p = { cliente: 'Ana', lineas: [{ nombre: 'Pizza', cantidad: 1, detalle: '' }], total: 85, enviado: ahora - 2000 };
    expect(limpiarPedido(p, ahora)).toEqual(p);
  });

  it('descarta lo que no es un pedido', () => {
    expect(limpiarPedido(null, ahora)).toBeNull();
    expect(limpiarPedido('hola', ahora)).toBeNull();
    expect(limpiarPedido({ lineas: 'x' }, ahora)).toBeNull();
    expect(limpiarPedido({ lineas: [{ nombre: '' }, 3, null] }, ahora)).toBeNull();
  });

  it('recorta textos, cantidades y número de líneas', () => {
    const p = limpiarPedido({
      cliente: 'x'.repeat(200),
      lineas: Array.from({ length: 40 }, () => ({ nombre: 'y'.repeat(200), cantidad: 9999, detalle: 'z\n\n'.repeat(80) })),
      total: 1e12,
    }, ahora)!;
    expect(p.cliente).toHaveLength(24);
    expect(p.lineas).toHaveLength(MAX_LINEAS);
    expect(p.lineas[0].nombre).toHaveLength(40);
    expect(p.lineas[0].cantidad).toBe(20);
    expect(p.lineas[0].detalle.length).toBeLessThanOrEqual(60);
    expect(p.lineas[0].detalle).not.toMatch(/\n/);
    expect(p.total).toBe(99_999);
  });

  it('no se cree la hora del otro aparato si es rara', () => {
    const base = { lineas: [{ nombre: 'Pizza', cantidad: 1 }] };
    expect(limpiarPedido({ ...base, enviado: ahora + 5000 }, ahora)!.enviado).toBe(ahora);
    expect(limpiarPedido({ ...base, enviado: ahora - 3_600_000 }, ahora)!.enviado).toBe(ahora);
    expect(limpiarPedido({ ...base, enviado: 'ayer' }, ahora)!.enviado).toBe(ahora);
  });

  it('un total raro queda en cero', () => {
    const base = { lineas: [{ nombre: 'Pizza', cantidad: 1 }] };
    expect(limpiarPedido({ ...base, total: -5 }, ahora)!.total).toBe(0);
    expect(limpiarPedido({ ...base, total: 'mucho' }, ahora)!.total).toBe(0);
  });
});


describe('PEDIDOS-02 · la etapa de la demo viaja entre pantallas', () => {
  it('acepta solo las tres etapas', () => {
    expect(limpiarEtapa({ etapa: 'listo' })).toBe('listo');
    expect(limpiarEtapa({ etapa: 'cobrado' })).toBeNull();
    expect(limpiarEtapa('listo')).toBeNull();
    expect(limpiarEtapa(null)).toBeNull();
  });
  it('un aviso viejo no devuelve a «Nuevo» un pedido ya listo', () => {
    expect(etapaSiguiente('listo', 'cocina')).toBe('listo');
    expect(etapaSiguiente('nuevo', 'cocina')).toBe('cocina');
    expect(etapaSiguiente('cocina', 'listo')).toBe('listo');
  });
});

describe('entrega y pago de ejemplo (D12-15)', () => {
  const items = [{ productId: 'p1', name: 'Rincón Clásica', price: 52, quantity: 1, options: [] }] as unknown as CartItem[];

  it('el envío solo se suma a domicilio y sobrevive al canal', () => {
    const p = pedidoDesdeCarrito(items, '', 1000, { tipo: 'DELIVERY' });
    expect(p).toMatchObject({ total: 52 + ENTREGA_DEMO.envio, envio: ENTREGA_DEMO.envio });
    expect(limpiarPedido(p, 1000)).toEqual(p);
    for (const tipo of ['PICKUP', 'DINE_IN'] as const) {
      expect(pedidoDesdeCarrito(items, '', 1000, { tipo })).toMatchObject({ total: 52 });
      expect(pedidoDesdeCarrito(items, '', 1000, { tipo }).envio).toBeUndefined();
    }
  });

  it('descarta un envío ajeno que no cuadra', () => {
    const base = { cliente: '', lineas: [{ nombre: 'Pizza', cantidad: 1, detalle: '' }], total: 50, enviado: 1000 };
    expect(limpiarPedido({ ...base, tipo: 'DELIVERY', envio: 900 }, 1000)!.envio).toBeUndefined();
    expect(limpiarPedido({ ...base, tipo: 'PICKUP', envio: 15 }, 1000)!.envio).toBeUndefined();
  });

  it('cada modalidad dice cómo se entrega y se paga', () => {
    expect(entregaDemo('DELIVERY').filas.map(([k]) => k)).toEqual(['Zona', 'Dirección', 'Pago']);
    expect(entregaDemo('PICKUP').titulo).toBe('Para llevar');
    expect(entregaDemo('DINE_IN', 7).titulo).toBe('Mesa 7');
  });
});
